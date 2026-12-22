/** Reads the size of a picture from the first bytes of its file, without decoding it. */
import type { Size } from "../widget";

/** The size in pixels, or `null` when the file is damaged or of an unknown kind. */
export function readImageSize(bytes: Uint8Array): Size | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = readPng(view) ?? readGif(view) ?? readWebp(view) ?? readBmp(view) ?? readJpeg(view);
  return size && size.width > 0 && size.height > 0 ? size : null;
}

function startsWith(view: DataView, position: number, text: string): boolean {
  if (view.byteLength < position + text.length) return false;
  for (let index = 0; index < text.length; index++) {
    if (view.getUint8(position + index) !== text.charCodeAt(index)) return false;
  }
  return true;
}

function readPng(view: DataView): Size | null {
  if (!startsWith(view, 1, "PNG") || view.byteLength < 24) return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

function readGif(view: DataView): Size | null {
  if (!startsWith(view, 0, "GIF8") || view.byteLength < 10) return null;
  return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
}

function readBmp(view: DataView): Size | null {
  if (!startsWith(view, 0, "BM") || view.byteLength < 26) return null;
  // The height is negative when the rows go from top to bottom.
  return { width: view.getInt32(18, true), height: Math.abs(view.getInt32(22, true)) };
}

/** A WebP file has one of three forms, and each keeps the size in another way. */
function readWebp(view: DataView): Size | null {
  if (!startsWith(view, 0, "RIFF") || !startsWith(view, 8, "WEBP") || view.byteLength < 30) {
    return null;
  }
  if (startsWith(view, 12, "VP8X")) {
    const read24Bits = (position: number) =>
      view.getUint16(position, true) + view.getUint8(position + 2) * 0x10000;
    return { width: read24Bits(24) + 1, height: read24Bits(27) + 1 };
  }
  if (startsWith(view, 12, "VP8L")) {
    const bits = view.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (startsWith(view, 12, "VP8 ")) {
    return {
      width: view.getUint16(26, true) & 0x3fff,
      height: view.getUint16(28, true) & 0x3fff,
    };
  }
  return null;
}

/** A JPEG file is a row of segments. One of them starts the picture and has its size. */
function readJpeg(view: DataView): Size | null {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
  let position = 2;
  while (position + 9 <= view.byteLength) {
    if (view.getUint8(position) !== 0xff) return null;
    const marker = view.getUint8(position + 1);
    if (marker === 0xff) {
      position += 1;
    } else if (isStartOfPicture(marker)) {
      return { width: view.getUint16(position + 7), height: view.getUint16(position + 5) };
    } else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      position += 2;
    } else {
      position += 2 + Math.max(2, view.getUint16(position + 2));
    }
  }
  return null;
}

function isStartOfPicture(marker: number): boolean {
  const isTable = marker === 0xc4 || marker === 0xc8 || marker === 0xcc;
  return marker >= 0xc0 && marker <= 0xcf && !isTable;
}
