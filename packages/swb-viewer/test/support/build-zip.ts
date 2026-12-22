/**
 * Writes zip files by hand, for tests that need what a normal zip program does not make: wrong
 * sizes, two files with the same name, files with a password or a Zip64 archive.
 */
import { crc32, deflateRawSync } from "node:zlib";

export interface ZipFileDescription {
  name: string | Uint8Array;
  content?: string | Uint8Array;
  method?: "stored" | "deflated";
  /** The unpacked size in the list of files, when it is not the real one. */
  listedSize?: number;
  hasPassword?: boolean;
  /** Java writes the sizes behind the content, with zeros in front of it. */
  sizesBehindContent?: boolean;
}

export interface ZipOptions {
  /** Bytes in front of the archive. */
  prefix?: string;
  /** The comment at the end of the archive. */
  comment?: string;
  /** Writes the sizes and offsets the way that very large archives need it. */
  zip64?: boolean;
}

const STORED = 0;
const DEFLATED = 8;
const HAS_PASSWORD = 1;
const SIZES_BEHIND_CONTENT = 8;
/** 1 January 2026, noon. */
const DOS_TIME = ((2026 - 1980) << 25) | (1 << 21) | (1 << 16) | (12 << 11);
const SEE_ZIP64 = 0xffffffff;

export function buildZip(files: ZipFileDescription[], options: ZipOptions = {}): Uint8Array {
  const { prefix = "", comment = "", zip64 = false } = options;
  const start = bytesOf(prefix);
  const contents: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const name = bytesOf(file.name);
    const content = bytesOf(file.content ?? "");
    const isStored = file.method !== "deflated";
    const packed = isStored ? content : new Uint8Array(deflateRawSync(content));
    const size = file.listedSize ?? content.length;
    const flags =
      (file.hasPassword ? HAS_PASSWORD : 0) | (file.sizesBehindContent ? SIZES_BEHIND_CONTENT : 0);
    const common = [
      uint16(20),
      uint16(flags),
      uint16(isStored ? STORED : DEFLATED),
      uint32(DOS_TIME),
    ];
    const checksum = uint32(crc32(content));
    const sizes = [checksum, uint32(packed.length), uint32(content.length)];

    const local = join([
      uint32(0x04034b50),
      ...common,
      ...(file.sizesBehindContent ? [uint32(0), uint32(0), uint32(0)] : sizes),
      uint16(name.length),
      uint16(0),
      name,
      packed,
      ...(file.sizesBehindContent ? [uint32(0x08074b50), ...sizes] : []),
    ]);
    const extra = zip64
      ? join([uint16(1), uint16(24), uint64(size), uint64(packed.length), uint64(offset)])
      : new Uint8Array();
    directory.push(
      join([
        uint32(0x02014b50),
        uint16(20),
        ...common,
        checksum,
        uint32(zip64 ? SEE_ZIP64 : packed.length),
        uint32(zip64 ? SEE_ZIP64 : size),
        uint16(name.length),
        uint16(extra.length),
        uint16(0),
        uint16(0),
        uint16(0),
        uint32(0),
        uint32(zip64 ? SEE_ZIP64 : offset),
        name,
        extra,
      ]),
    );
    contents.push(local);
    offset += local.length;
  }

  const directorySize = directory.reduce((sum, entry) => sum + entry.length, 0);
  const largeEnd = zip64
    ? [
        uint32(0x06064b50),
        uint64(44),
        uint16(45),
        uint16(45),
        uint32(0),
        uint32(0),
        uint64(files.length),
        uint64(files.length),
        uint64(directorySize),
        uint64(offset),
        // Tells where the record above starts.
        uint32(0x07064b50),
        uint32(0),
        uint64(offset + directorySize),
        uint32(1),
      ]
    : [];
  return join([
    start,
    ...contents,
    ...directory,
    ...largeEnd,
    uint32(0x06054b50),
    uint16(0),
    uint16(0),
    uint16(zip64 ? 0xffff : files.length),
    uint16(zip64 ? 0xffff : files.length),
    uint32(zip64 ? SEE_ZIP64 : directorySize),
    uint32(zip64 ? SEE_ZIP64 : offset),
    uint16(bytesOf(comment).length),
    bytesOf(comment),
  ]);
}

function bytesOf(value: string | Uint8Array): Uint8Array {
  return typeof value === "string" ? new TextEncoder().encode(value) : value;
}

function uint16(value: number): Uint8Array {
  return new Uint8Array(Uint16Array.of(value).buffer);
}

function uint32(value: number): Uint8Array {
  return new Uint8Array(Uint32Array.of(value).buffer);
}

function uint64(value: number): Uint8Array {
  return new Uint8Array(BigUint64Array.of(BigInt(value)).buffer);
}

export function join(parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    result.set(part, at);
    at += part.length;
  }
  return result;
}
