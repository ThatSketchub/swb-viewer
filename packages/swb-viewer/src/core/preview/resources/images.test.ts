import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import { pngFile } from "../../../../test/support/png";
import { readImageSize } from "./image-size";
import { createImageFinder } from "./images";

const png = (width: number, height: number) =>
  pngFile({ width, height, pixels: new Uint8Array(width * height * 4) });

const bytesOf = (...parts: (string | number[])[]) =>
  new Uint8Array(
    parts.flatMap((part) =>
      typeof part === "string" ? Array.from(part, (letter) => letter.charCodeAt(0)) : part,
    ),
  );
const zeros = (count: number) => Array.from({ length: count }, () => 0);

const vector = (width: string, height: string) =>
  `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${width}" android:height="${height}" android:viewportWidth="24" android:viewportHeight="24"><path android:fillColor="#ff0000" android:pathData="M0,0h24v24h-24z"/></vector>`;

describe("readImageSize", () => {
  it.each([
    ["PNG", png(30, 20)],
    ["GIF", bytesOf("GIF89a", [30, 0, 20, 0], zeros(8))],
    ["BMP", bytesOf("BM", zeros(16), [30, 0, 0, 0], [0xec, 0xff, 0xff, 0xff], zeros(8))],
    ["WebP with losses", bytesOf("RIFF", zeros(4), "WEBPVP8 ", zeros(10), [30, 0, 20, 0])],
    // 14 bits for the width minus one, and 14 bits for the height minus one.
    [
      "WebP without losses",
      bytesOf("RIFF", zeros(4), "WEBPVP8L", zeros(5), [29, 0xc0, 4, 0], zeros(8)),
    ],
    ["large WebP", bytesOf("RIFF", zeros(4), "WEBPVP8X", zeros(8), [29, 0, 0], [19, 0, 0])],
    [
      "JPEG",
      bytesOf(
        [0xff, 0xd8],
        [0xff, 0xe0, 0, 6, 1, 2, 3, 4],
        // Any number of 0xff may stand before the kind of a segment.
        [0xff, 0xff, 0xc4, 0, 3, 0],
        [0xff, 0xc2, 0, 8, 8, 0, 20, 0, 30, 3],
      ),
    ],
  ])("finds the size of a %s picture", (_, bytes) => {
    expect(readImageSize(bytes)).toEqual({ width: 30, height: 20 });
  });

  it.each([
    ["an empty file", bytesOf()],
    ["text", bytesOf("This is no picture at all, only text.")],
    ["a PNG that ends too early", png(30, 20).slice(0, 20)],
    ["a WebP that ends too early", bytesOf("RIFF", zeros(4), "WEBPVP8X", zeros(4))],
    ["a JPEG without a picture", bytesOf([0xff, 0xd8], [0xff, 0xe0, 0, 4, 0, 0], [0xff, 0xd9])],
    ["a JPEG whose segments have no length", bytesOf([0xff, 0xd8], [0xff, 0xe0, 0, 0], zeros(20))],
    ["a picture without a width", bytesOf("GIF89a", [0, 0, 20, 0], zeros(8))],
  ])("finds nothing in %s", (_, bytes) => {
    expect(readImageSize(bytes)).toBeNull();
  });
});

describe("createImageFinder", () => {
  it("shows two pixels of a picture as one dp", () => {
    const project = buildProject({ resources: { images: { "flower.png": png(30, 20) } } });
    const { image } = createImageFinder(project);

    expect(image("flower")).toEqual({
      name: "flower",
      path: "resources/images/flower.png",
      width: 15,
      height: 10,
      kind: "bitmap",
    });
    expect(image("FLOWER")).toMatchObject({ name: "FLOWER", width: 15 });
    expect(image("tree")).toBeNull();
    expect(image("__proto__")).toBeNull();
  });

  it("uses the size that a vector picture asks for, whatever its file is called", () => {
    const { image } = createImageFinder(
      buildProject({
        resources: {
          images: {
            "leaf.xml": new TextEncoder().encode(vector("24dp", "18dp")),
            "root.png": new TextEncoder().encode(vector("12dp", "12dp")),
            "broken.png": bytesOf("no picture"),
          },
        },
      }),
    );

    expect(image("leaf")).toMatchObject({ width: 24, height: 18, kind: "vector" });
    expect(image("root")).toMatchObject({ width: 12, height: 12, kind: "vector" });
    expect(image("broken")).toBeNull();
  });

  it("finds the author's own files, and takes the version for the best screen", () => {
    const { image, drawable } = createImageFinder(
      buildProject({
        files: {
          "data/files/resource/drawable/star.png": png(30, 30),
          "data/files/resource/drawable-xxhdpi/star.png": png(90, 90),
          "data/files/resource/drawable-hdpi/moon.png": png(30, 30),
          "data/files/resource/drawable-v24/sun.xml": vector("20dp", "20dp"),
          "data/files/resource/drawable/card.xml": "<shape/>",
        },
      }),
    );

    expect(image("star")).toMatchObject({
      path: "data/files/resource/drawable-xxhdpi/star.png",
      width: 30,
    });
    expect(image("moon")).toMatchObject({ width: 20 });
    expect(image("sun")).toMatchObject({ width: 20, kind: "vector" });
    expect(image("card")).toBeNull();
    expect(drawable("card")).toMatchObject({ name: "shape" });
    expect(drawable("star")).toBeNull();
  });
});
