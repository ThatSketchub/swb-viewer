/**
 * Vector pictures. Sketchware Pro makes them from SVG files, and keeps the SVG file as well, because
 * its editor shows that one.
 */
export interface VectorPicture {
  /** The shapes on a square of 24 by 24, with the fill color of each one. */
  paths: readonly { data: string; color: string }[];
}

const SIZE = 24;

export function vectorDrawable({ paths }: VectorPicture): Uint8Array {
  const attributes = [
    'xmlns:android="http://schemas.android.com/apk/res/android"',
    `android:width="${SIZE * 2}dp"`,
    `android:height="${SIZE * 2}dp"`,
    `android:viewportWidth="${SIZE}.0"`,
    `android:viewportHeight="${SIZE}.0"`,
  ];
  const shapes = paths.map(
    ({ data, color }) => `<path android:pathData="${data}" android:fillColor="${color}" />`,
  );
  return encoded(
    "<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>" +
      `<vector ${attributes.join(" ")}>${shapes.join("")}</vector>`,
  );
}

export function svgFile({ paths }: VectorPicture): Uint8Array {
  const shapes = paths.map(({ data, color }) => `<path fill="${color}" d="${data}"/>`);
  return encoded(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" ` +
      `viewBox="0 0 ${SIZE} ${SIZE}">${shapes.join("")}</svg>\n`,
  );
}

function encoded(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}
