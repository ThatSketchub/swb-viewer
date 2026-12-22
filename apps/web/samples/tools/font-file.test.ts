import { expect, it } from "vitest";

import { fontFile, type Letter } from "./font-file";

/** A letter that starts at a point between two units, so everything around it has to be rounded. */
const DOTTED: Letter = [300, "150.4,20.6", "40.3,300.7 260.2,500.1"];

it("writes a box around each letter that fits its points", () => {
  const font = fontFile({
    name: "Test",
    shortName: "Test",
    thickness: 73,
    ascent: 800,
    descent: 200,
    letters: { i: DOTTED },
  });
  const { box, points } = readLastGlyph(Buffer.from(font));

  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  expect(points.length).toBeGreaterThan(8);
  expect(box).toEqual([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
});

function readLastGlyph(font: Buffer): { box: number[]; points: [number, number][] } {
  const table = (name: string) => {
    const entry = Array.from({ length: font.readUInt16BE(4) }, (_, index) => 12 + index * 16).find(
      (at) => font.toString("latin1", at, at + 4) === name,
    )!;
    return { start: font.readUInt32BE(entry + 8), length: font.readUInt32BE(entry + 12) };
  };
  const places = table("loca");
  let at = table("glyf").start + font.readUInt32BE(places.start + places.length - 8);
  const word = () => font.readInt16BE((at += 2) - 2);

  const contours = word();
  const box = [word(), word(), word(), word()];
  const ends = Array.from({ length: contours }, word);
  word();
  const flags = Array.from({ length: ends.at(-1)! + 1 }, () => font[at++]!);
  /** Each number is the difference to the one before it, in one byte or in two. */
  const read = (isShort: number, isSameOrPositive: number) => {
    let value = 0;
    return flags.map((flag) => {
      if (flag & isShort) value += flag & isSameOrPositive ? font[at++]! : -font[at++]!;
      else if (!(flag & isSameOrPositive)) value += word();
      return value;
    });
  };
  const xs = read(0x02, 0x10);
  const ys = read(0x04, 0x20);
  return { box, points: xs.map((x, index) => [x, ys[index]!]) };
}
