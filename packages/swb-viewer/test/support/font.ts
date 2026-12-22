/** Makes the file of a font that has only the tables with its heights, and no letters. */

export interface FontDescription {
  unitsPerSize?: number;
  /** The heights in the table `hhea`. The descent is below zero. */
  ascent: number;
  descent: number;
  /** The highest and the lowest point of all letters. As high as the line when left out. */
  highest?: number;
  lowest?: number;
  /** Heights in the table `OS/2`, which count before those in `hhea`. */
  typographic?: { ascent: number; descent: number };
}

export function fontFile(description: FontDescription): Uint8Array {
  const { ascent, descent, typographic, unitsPerSize = 1000 } = description;
  const tables: [name: string, content: DataView][] = [
    ["head", new DataView(new ArrayBuffer(54))],
    ["hhea", new DataView(new ArrayBuffer(36))],
  ];
  const [head, hhea] = tables.map(([, content]) => content) as [DataView, DataView];
  head.setUint16(18, unitsPerSize);
  head.setInt16(38, description.lowest ?? descent);
  head.setInt16(42, description.highest ?? ascent);
  hhea.setInt16(4, ascent);
  hhea.setInt16(6, descent);
  if (typographic) {
    const os2 = new DataView(new ArrayBuffer(96));
    os2.setUint16(62, 0x80);
    os2.setInt16(68, typographic.ascent);
    os2.setInt16(70, typographic.descent);
    tables.push(["OS/2", os2]);
  }

  const start = 12 + tables.length * 16;
  const size = tables.reduce((sum, [, content]) => sum + content.byteLength, start);
  const file = new Uint8Array(size);
  const view = new DataView(file.buffer);
  view.setUint32(0, 0x00010000);
  view.setUint16(4, tables.length);
  let position = start;
  tables.forEach(([name, content], index) => {
    const entry = 12 + index * 16;
    file.set(new TextEncoder().encode(name), entry);
    view.setUint32(entry + 8, position);
    view.setUint32(entry + 12, content.byteLength);
    file.set(new Uint8Array(content.buffer), position);
    position += content.byteLength;
  });
  return file;
}
