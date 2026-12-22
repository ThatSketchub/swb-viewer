import { describe, expect, it } from "vitest";

import { completeLink, readAddress, writeAddress } from "./address";

const at = (address: string) => {
  const { pathname, search, hash } = new URL(address, "https://viewer.example/");
  return { pathname, search, hash };
};

const linkAt = (address: string) => readAddress(at(address)).project?.link;

describe("the address of the page", () => {
  it("has the link and the open part of a project", () => {
    const address = readAddress(
      at("/?url=https%3A%2F%2Ffiles.example%2Fapp.swb%3Fv%3D1%26x%3D2#screen/main/blocks"),
    );

    expect(address).toEqual({
      project: { link: "https://files.example/app.swb?v=1&x=2", isAfterHash: false },
      view: { page: "screen", screen: "main", tab: "blocks" },
      isEmbedded: false,
      theme: null,
    });
  });

  it.each([
    "https://files.example/app.swb?key=a%2Bb%20c&token=x+y",
    "https://files.example/a+b%231.swb",
    "https://files.example/my%20app.swb?v=1",
  ])("takes the link %s after the ? as it is", (link) => {
    expect(linkAt(`/?url=${link}`)).toBe(link);
    expect(readAddress(at(`/?url=${link}&embed=1&theme=dark#images`))).toEqual({
      project: { link, isAfterHash: false },
      view: { page: "images" },
      isEmbedded: true,
      theme: "dark",
    });
  });

  it("leaves out what another website added to the address", () => {
    expect(linkAt("/?url=https://files.example/app.swb&source=mail")).toBe(
      "https://files.example/app.swb",
    );
  });

  it("also takes a link after the #, encoded or as it is", () => {
    expect(linkAt("/#url=https://files.example/app.swb?v=1&x=2")).toBe(
      "https://files.example/app.swb?v=1&x=2",
    );
    expect(linkAt("/#url=https%3A%2F%2Ffiles.example%2Fmy%20app.swb")).toBe(
      "https://files.example/my app.swb",
    );
    expect(linkAt("/#url=https://files.example/my%20app.swb")).toBe(
      "https://files.example/my%20app.swb",
    );
    expect(linkAt("/#url=samples%2Fnotes.swb")).toBe("samples/notes.swb");
  });

  it("takes the open part next to a link after the #", () => {
    const view = { page: "screen", screen: "main", tab: "blocks" };
    for (const link of ["https%3A%2F%2Ffiles.example%2Fapp.swb", "https://files.example/app.swb"]) {
      const address = readAddress(at(`/#url=${link}&view=screen/main/blocks`));
      expect(address).toMatchObject({ project: { link: "https://files.example/app.swb" }, view });
    }
    expect(readAddress(at("/#url=https://files.example/app?id=1&view=raw"))).toMatchObject({
      project: { link: "https://files.example/app?id=1&view=raw" },
      view: null,
    });
  });

  it("can ask for the viewer alone and for a theme", () => {
    expect(readAddress(at("/?embed=1&theme=dark"))).toMatchObject({
      project: null,
      isEmbedded: true,
      theme: "dark",
    });
    expect(readAddress(at("/?embed=0&theme=pink"))).toMatchObject({
      isEmbedded: false,
      theme: null,
    });
  });

  it("keeps everything else when the project changes", () => {
    const place = at("/viewer/?theme=dark&url=old#images");
    const project = { link: "https://files.example/a b.swb", isAfterHash: false };
    const next = writeAddress(place, project, { page: "sounds" });

    expect(next).toBe("/viewer/?theme=dark&url=https%3A%2F%2Ffiles.example%2Fa+b.swb#sounds");
    expect(linkAt(next)).toBe(project.link);
    expect(writeAddress(place, null, null)).toBe("/viewer/?theme=dark");

    const plain = at("/viewer/?url=https://files.example/app.swb?a=1&b=2&theme=dark");
    expect(writeAddress(plain, null, null)).toBe("/viewer/?theme=dark");
  });

  it("keeps a link after the # there", () => {
    const project = { link: "https://files.example/a b.swb?key=1&view=2#3", isAfterHash: true };
    const view = { page: "screen", screen: "main", tab: "blocks" } as const;
    const next = writeAddress(at("/viewer/?theme=dark&url=old"), project, view);

    expect(next).toMatch(/^\/viewer\/\?theme=dark#url=https%3A%2F%2F/);
    expect(readAddress(at(next))).toMatchObject({ project, view });
    expect(readAddress(at(writeAddress(at("/"), project, null)))).toMatchObject({ project });
  });
});

describe("a link that somebody typed", () => {
  it.each([
    ["  https://files.example/app.swb ", "https://files.example/app.swb"],
    ["files.example/apps/app.swb", "https://files.example/apps/app.swb"],
    ["www.files.example:8443/app.swb", "https://www.files.example:8443/app.swb"],
    ["//files.example/app.swb", "https://files.example/app.swb"],
    ["localhost:8080/app.swb", "http://localhost:8080/app.swb"],
    ["127.0.0.1/app.swb", "http://127.0.0.1/app.swb"],
    // The viewer explains which kinds of links it can open.
    ["ftp://files.example/app.swb", "ftp://files.example/app.swb"],
  ])("completes %j", (typed, link) => {
    expect(completeLink(typed)).toBe(link);
  });

  it.each([
    "notes",
    "notes.swb",
    "/storage/emulated/0/.sketchware/backups/Notes/Notes.swb",
    ".sketchware/backups/Notes.swb",
    "My app: https://files.example/app.swb",
  ])("does not take %j for a link", (typed) => {
    expect(completeLink(typed)).toBeNull();
  });
});
