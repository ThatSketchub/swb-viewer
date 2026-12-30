import { Inflate } from "fflate";
import { damagedArchive, damagedFile, SwbError } from "../errors";

/** A file inside a zip archive. Folders are left out. */
export interface ZipEntry {
  /** The name as it is written in the archive. */
  name: string;
  size: number;
  compressedSize: number;
  /** The CRC-32 of the content, as the archive has it. `read` does not compare it. */
  checksum: number;
  /** Unpacks the file. An error calls it by `shownName`, or by its name in the archive. */
  read(shownName?: string): Uint8Array;
}

export interface ZipLimits {
  /** The most files that an archive may have. */
  maxEntries: number;
}

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const LOCAL_ENTRY = 0x04034b50;
const END_OF_DIRECTORY_SIZE = 22;
const MAX_COMMENT = 0xffff;
/** Room for 50,000 files with names of 300 letters. */
const MAX_DIRECTORY_SIZE = 16 * 1024 * 1024;

/** An archive with these values keeps the real ones in a place of its own. */
const ZIP64_COUNT = 0xffff;
const ZIP64_OFFSET = 0xffffffff;

const STORED = 0;
const DEFLATED = 8;

const utf8 = new TextDecoder("utf-8", { fatal: true });
const latin1 = new TextDecoder("latin1");

/** Zip programs write names in UTF-8, but not every program says so. */
function decodeName(bytes: Uint8Array): string {
  try {
    return utf8.decode(bytes);
  } catch {
    return latin1.decode(bytes);
  }
}

export function looksLikeZip(data: Uint8Array): boolean {
  // "PK" followed by a file, an empty archive or a spanned archive.
  return (
    data.length >= END_OF_DIRECTORY_SIZE &&
    data[0] === 0x50 &&
    data[1] === 0x4b &&
    (data[2] === 0x03 || data[2] === 0x05 || data[2] === 0x07)
  );
}

/** Reads the list of files in a zip archive. Nothing is unpacked until `read` is called. */
export function readZip(data: Uint8Array, limits: ZipLimits): ZipEntry[] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

  const end = findEnd(view);
  if (end === null) throw damagedArchive();

  const count = view.getUint16(end + 10, true);
  const directorySize = view.getUint32(end + 12, true);
  const directoryOffset = view.getUint32(end + 16, true);
  if (count === ZIP64_COUNT || directoryOffset === ZIP64_OFFSET) {
    throw new SwbError(
      "too-large",
      "This file is in the Zip64 format for very large archives, which cannot be opened. " +
        "Pack the project again as a normal ZIP file.",
    );
  }
  // Bytes in front of the archive move everything. The directory always ends where the end record
  // starts, so that shows by how much.
  const shift = end - directorySize - directoryOffset;
  if (shift < 0) throw damagedArchive();
  if (count > limits.maxEntries) {
    throw new SwbError(
      "too-large",
      "This archive has too many files inside to be opened. " +
        `The limit is ${limits.maxEntries.toLocaleString("en")} files.`,
    );
  }
  if (directorySize > MAX_DIRECTORY_SIZE) {
    throw new SwbError("too-large", "The list of files in this archive is too large to be opened.");
  }

  const entries: ZipEntry[] = [];
  let position = directoryOffset + shift;
  try {
    for (let i = 0; i < count; i++) {
      if (view.getUint32(position, true) !== DIRECTORY_ENTRY) throw damagedArchive();
      const flags = view.getUint16(position + 8, true);
      const method = view.getUint16(position + 10, true);
      const checksum = view.getUint32(position + 16, true);
      const compressedSize = view.getUint32(position + 20, true);
      const size = view.getUint32(position + 24, true);
      const nameLength = view.getUint16(position + 28, true);
      const extraLength = view.getUint16(position + 30, true);
      const commentLength = view.getUint16(position + 32, true);
      const localOffset = view.getUint32(position + 42, true) + shift;
      const name = decodeName(data.subarray(position + 46, position + 46 + nameLength));
      position += 46 + nameLength + extraLength + commentLength;

      if (name.endsWith("/") || name.endsWith("\\")) continue;

      entries.push({
        name,
        size,
        compressedSize,
        checksum,
        read(shownName = name) {
          if (flags & 1) {
            throw new SwbError("damaged", `The file ${shownName} is protected with a password.`);
          }
          try {
            return unpack(data, view, localOffset, method, compressedSize, size);
          } catch (cause) {
            throw damagedFile(shownName, cause);
          }
        },
      });
    }
  } catch (error) {
    // A directory that points outside the file ends in a RangeError.
    throw error instanceof SwbError ? error : damagedArchive(error);
  }
  // Java reads the directory to its end and ignores the count, so both have to agree.
  if (position !== end) throw damagedArchive();
  return entries;
}

/** The end record is followed by a comment, which could itself look like an end record. */
function findEnd(view: DataView): number | null {
  const last = view.byteLength - END_OF_DIRECTORY_SIZE;
  const earliest = Math.max(0, last - MAX_COMMENT);
  for (let end = last; end >= earliest; end--) {
    if (view.getUint32(end, true) !== END_OF_DIRECTORY) continue;
    const commentLength = view.getUint16(end + 20, true);
    const directorySize = view.getUint32(end + 12, true);
    if (end + END_OF_DIRECTORY_SIZE + commentLength > view.byteLength) continue;
    if (directorySize > end && directorySize !== ZIP64_OFFSET) continue;
    const isLast = end + END_OF_DIRECTORY_SIZE + commentLength === view.byteLength;
    if (isLast || pointsToAnArchive(view, end)) return end;
  }
  return null;
}

/**
 * Whether the directory and the first file are where the end record says. Java takes an end record
 * with more bytes behind its comment only then, and everybody has to find the same archive.
 */
function pointsToAnArchive(view: DataView, end: number): boolean {
  const directory = end - view.getUint32(end + 12, true);
  const firstFile = directory - view.getUint32(end + 16, true);
  return (
    firstFile >= 0 &&
    view.getUint32(directory, true) === DIRECTORY_ENTRY &&
    view.getUint32(firstFile, true) === LOCAL_ENTRY
  );
}

/** Throws any error when the bytes are not what the directory says. */
function unpack(
  data: Uint8Array,
  view: DataView,
  localOffset: number,
  method: number,
  compressedSize: number,
  size: number,
): Uint8Array {
  if (view.getUint32(localOffset, true) !== LOCAL_ENTRY) {
    throw new Error("There is no file at this place.");
  }
  const start =
    localOffset +
    30 +
    view.getUint16(localOffset + 26, true) +
    view.getUint16(localOffset + 28, true);
  if (start + compressedSize > data.length) throw new Error("The archive ends inside this file.");
  const packed = data.subarray(start, start + compressedSize);

  if (method === DEFLATED) return inflate(packed, size);
  if (method !== STORED) throw new Error(`The compression method ${method} is not supported.`);
  if (compressedSize !== size) throw wrongSize();
  return packed;
}

/** Unpacks in steps, so that a file that says it is small cannot fill up the memory. */
function inflate(packed: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let written = 0;
  const inflater = new Inflate((chunk) => {
    if (written + chunk.length > size) throw wrongSize();
    out.set(chunk, written);
    written += chunk.length;
  });

  const step = 1 << 16;
  for (let at = 0; at < packed.length; at += step) {
    inflater.push(packed.subarray(at, at + step), at + step >= packed.length);
  }
  if (written !== size) throw wrongSize();
  return out;
}

function wrongSize(): Error {
  return new Error("The file has another size than the archive says.");
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

/** The checksum that zip archives keep for every file. */
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff]!;
  return ~crc >>> 0;
}
