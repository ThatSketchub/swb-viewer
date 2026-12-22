// @vitest-environment jsdom
import { unzipSync } from "fflate";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

import type { ViewerPage } from "../../src";
import { block, buildSwb, onCreate } from "../support/build-swb";
import { plainPicture, pngFile } from "../support/png";
import {
  blobs,
  button,
  chooseCode,
  click,
  noticeOf,
  prepareViewerTests,
  saved,
  settle,
  show,
} from "./show-viewer";

const picture = pngFile(plainPicture(2, 2, 0xff0000));
const gif = new TextEncoder().encode("GIF89a and more");
const source = buildSwb({
  info: { appName: "Garden: spring" },
  logic: { "MainActivity.java": { scripts: [onCreate([block("finishActivity")])] } },
  resources: {
    images: { "fern.png": picture },
    sounds: { "rain.mp3": new Uint8Array([1, 2, 3]), "dance.mp3": gif },
    fonts: { "round.ttf": new Uint8Array([1, 2, 3]) },
  },
});

const showPage = (page: ViewerPage) => show({ source, defaultView: { page } });

describe("pictures, sounds and fonts", () => {
  prepareViewerTests();

  it("shows a picture with its own bytes, and large after a click", async () => {
    const element = await showPage("images");
    const small = element.querySelector<HTMLImageElement>(".swb-images img");
    const blob = blobs.get(small!.src)!;

    expect(blob.type).toBe("image/png");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array(picture));
    await click(element.querySelector(".swb-image"));
    expect(element.querySelector<HTMLImageElement>("[role=dialog] img")?.src).toBe(small!.src);
  });

  it("gives a player to a sound, and says so when the browser cannot play it", async () => {
    const element = await showPage("sounds");
    const players = element.querySelectorAll("audio");
    expect(players).toHaveLength(1);
    expect(blobs.get(players[0]!.src)?.type).toBe("audio/mpeg");

    await act(async () => void players[0]!.dispatchEvent(new Event("error")));
    expect(element.querySelector("audio")).toBeNull();
    expect(element.querySelector(".swb-main")?.textContent).toContain(
      "The browser cannot play this sound.",
    );
  });

  it("shows a GIF with the ending of a sound as a picture", async () => {
    const element = await showPage("sounds");
    const image = element.querySelector<HTMLImageElement>(".swb-entries img");

    expect(image?.alt).toBe("dance");
    expect(blobs.get(image!.src)?.type).toBe("image/gif");
  });

  it("says that a font cannot be shown only when the browser has refused it", async () => {
    let refuse = () => {};
    vi.stubGlobal(
      "FontFace",
      class {
        load() {
          return new Promise((_, reject) => (refuse = () => reject(new Error())));
        }
      },
    );
    const element = await showPage("fonts");
    const text = () => element.querySelector(".swb-main")?.textContent;

    expect(text()).not.toContain("cannot show this font");
    refuse();
    await settle();
    expect(text()).toContain("The browser cannot show this font.");
  });
});

describe("the menu with the code of the app", () => {
  prepareViewerTests();

  it("saves a ZIP file with the files of the app", async () => {
    const element = await showPage("screen");
    await chooseCode(element, "Download as a ZIP file");

    const zip = saved.get("Garden spring.zip")!;
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
    const path = Object.keys(files).find((name) => name.endsWith("/MainActivity.java"));
    expect(new TextDecoder().decode(files[path!])).toContain("finish();");
  });

  it("saves one text with the code of the app", async () => {
    const element = await showPage("screen");
    await chooseCode(element, "Download as one Markdown file");

    expect(await saved.get("Garden spring.md")!.text()).toContain("finish();");
  });

  it("copies the code and says so", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const element = await showPage("screen");
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await chooseCode(element, "Copy all code");
    await settle();

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("finish();"));
    expect(noticeOf(element)).toBe("The code was copied.");
  });

  it("says what else can be done when copying is not possible", async () => {
    const element = await showPage("screen");
    vi.stubGlobal("navigator", {});
    await chooseCode(element, "Copy all code");
    await settle();

    expect(noticeOf(element)).toBe("The code could not be copied. Download it as a file.");
  });

  it("says when a file could not be made", async () => {
    const element = await showPage("screen");
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
      throw new Error("There is no memory left.");
    });
    await chooseCode(element, "Download as a ZIP file");

    expect(noticeOf(element)).toContain("The ZIP file could not be made.");
  });

  it("gives the focus back to its button", async () => {
    const element = await showPage("screen");
    await chooseCode(element, "Download as a ZIP file");
    expect(document.activeElement).toBe(button(element, "Get the code"));
  });
});
