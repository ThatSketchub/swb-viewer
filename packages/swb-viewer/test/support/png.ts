/** Writes PNG files, for the pictures of small projects. */
import { crc32 } from "node:zlib";
import { zlibSync } from "fflate";

export interface Picture {
  width: number;
  height: number;
  /** Red, green, blue and opacity of each pixel, from 0 to 255, starting at the top left. */
  pixels: Uint8Array;
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const COLOR_TABLE = 3;
const RGB_WITH_OPACITY = 6;

/** The same picture always gives the same bytes, on every computer. */
export function pngFile({ width, height, pixels }: Picture): Uint8Array {
  const table = colorTable(pixels);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, table ? COLOR_TABLE : RGB_WITH_OPACITY, 0, 0, 0], 8);

  const content = table ? table.pixels : pixels;
  const rowLength = content.length / height;
  // Each row starts with a byte that says how the row was prepared for the compression. Pictures
  // with large areas of one color are smallest without any preparation, which is a 0.
  const rows = new Uint8Array((rowLength + 1) * height);
  for (let row = 0; row < height; row++) {
    rows.set(content.subarray(row * rowLength, (row + 1) * rowLength), row * (rowLength + 1) + 1);
  }

  return new Uint8Array(
    Buffer.concat([
      Buffer.from(SIGNATURE),
      chunk("IHDR", header),
      ...(table ? [chunk("PLTE", table.colors), chunk("tRNS", table.opacities)] : []),
      chunk("IDAT", zlibSync(rows, { level: 9 })),
      chunk("IEND", new Uint8Array()),
    ]),
  );
}

/** A picture of one color, `0xRRGGBB`. */
export function plainPicture(width: number, height: number, color: number): Picture {
  const pixel = [(color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff, 0xff];
  const pixels = Uint8Array.from({ length: width * height * 4 }, (_, index) => pixel[index % 4]!);
  return { width, height, pixels };
}

interface ColorTable {
  colors: Uint8Array;
  opacities: Uint8Array;
  /** The number of the color of each pixel. */
  pixels: Uint8Array;
}

/** With 256 colors or fewer, a pixel only needs the number of its color, which is much smaller. */
function colorTable(pixels: Uint8Array): ColorTable | null {
  const view = new DataView(pixels.buffer, pixels.byteOffset, pixels.byteLength);
  const numbers = new Map<number, number>();
  const numbered = new Uint8Array(pixels.length / 4);
  for (let index = 0; index < numbered.length; index++) {
    const color = view.getUint32(index * 4);
    let number = numbers.get(color);
    if (number === undefined) {
      number = numbers.size;
      if (number === 256) return null;
      numbers.set(color, number);
    }
    numbered[index] = number;
  }
  const colors = [...numbers.keys()];
  return {
    colors: Uint8Array.from(
      colors.flatMap((color) => [color >>> 24, (color >> 16) & 0xff, (color >> 8) & 0xff]),
    ),
    opacities: Uint8Array.from(colors, (color) => color & 0xff),
    pixels: numbered,
  };
}

function chunk(name: string, content: Uint8Array): Buffer {
  const named = Buffer.concat([Buffer.from(name, "latin1"), content]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(content.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(named));
  return Buffer.concat([length, named, checksum]);
}
