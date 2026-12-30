import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSh } from "../../test/support/build-sh";
import { buildSwb, view, type SwbDescription } from "../../test/support/build-swb";
import { buildZip } from "../../test/support/build-zip";
import { loadSwb, openSwb, SwbError, type SwbProject } from "./index";

const diary: SwbDescription = {
  info: { appName: "Diary" },
  layouts: { "main.xml": [view("TextView", "title", { text: "Hello" })] },
};
const swb = buildSwb(diary);

/** The bytes in an `ArrayBuffer` of their own. */
const buffer = Uint8Array.from(swb).buffer;

function expectDiary(project: SwbProject) {
  expect(project.info.appName).toBe("Diary");
  expect(project.layouts["main.xml"]!.views[0]!.text.text).toBe("Hello");
  expect(project.warnings).toEqual([]);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("openSwb", () => {
  it("opens the bytes of a project", () => {
    expectDiary(openSwb(swb));
    expectDiary(openSwb(buffer));
  });

  it("opens an export from Sketchub", () => {
    expectDiary(openSwb(buildSh(diary)));
    expectDiary(openSwb(buildSh(diary, { isOld: true })));
  });

  it("opens bytes that lie in the middle of a larger buffer", () => {
    const large = new Uint8Array(swb.length + 20);
    large.set(swb, 10);
    expectDiary(openSwb(large.subarray(10, 10 + swb.length)));
  });

  it("can have other limits", () => {
    expect(() => openSwb(swb, { maxArchiveSize: 10 })).toThrow(SwbError);
    expect(() => openSwb(swb, { maxEntries: 2 })).toThrow(
      "This archive has too many files inside to be opened. The limit is 2 files.",
    );
    expect(() => openSwb(swb, { maxFileSize: 1 })).toThrow("is too large");
  });

  it("keeps the usual limit when another one is not given", () => {
    const limits = { maxArchiveSize: undefined, maxEntries: undefined, maxFileSize: undefined };
    const archive = buildZip([{ name: "project" }, { name: "a", listedSize: 65 * 1024 * 1024 }]);
    expect(() => openSwb(archive, limits)).toThrow(expect.objectContaining({ code: "too-large" }));
    expectDiary(openSwb(swb, limits));
  });

  it("throws a SwbError for everything that goes wrong", () => {
    const cause = new RangeError("Something else");
    const data = new Proxy(new Uint8Array(), {
      get() {
        throw cause;
      },
    });
    expect(() => openSwb(data)).toThrow(
      expect.objectContaining({ name: "SwbError", code: "damaged", cause }),
    );
  });

  it("explains a file that is not a project", () => {
    expect(() => openSwb(new Uint8Array(100))).toThrow(
      expect.objectContaining({ name: "SwbError", code: "not-an-archive" }),
    );
  });
});

describe("loadSwb", () => {
  it("opens a chosen file and bytes", async () => {
    expectDiary(await loadSwb(new Blob([buffer])));
    expectDiary(await loadSwb(new File([buffer], "diary.swb")));
    expectDiary(await loadSwb(buffer));
    expectDiary(await loadSwb(swb));
  });

  it("does not read a chosen file that is too large", async () => {
    const file = new File([buffer], "diary.swb");
    const read = vi.spyOn(file, "arrayBuffer");
    await expect(loadSwb(file, { maxArchiveSize: 100 })).rejects.toThrow(
      expect.objectContaining({ code: "too-large" }),
    );
    expect(read).not.toHaveBeenCalled();
  });

  it("explains a file that the browser cannot read", async () => {
    const cause = new DOMException("A folder", "NotFoundError");
    const folder = new File([], "diary");
    vi.spyOn(folder, "arrayBuffer").mockRejectedValue(cause);
    await expect(loadSwb(folder)).rejects.toThrow(
      expect.objectContaining({ code: "unreadable-file", cause }),
    );
  });

  it("opens a link", async () => {
    const link = "https://files.example.com/diary.swb";
    const fetch = vi.fn(async (_url: URL) => new Response(buffer));
    vi.stubGlobal("fetch", fetch);
    const onProgress = vi.fn();
    expectDiary(await loadSwb(link, { onProgress }));
    expectDiary(await loadSwb(new URL(link)));
    expect(fetch.mock.calls.map(([url]) => url.href)).toEqual([link, link]);
    expect(onProgress).toHaveBeenLastCalledWith(swb.length, null);
  });

  it("uses the same limit for a download", async () => {
    vi.stubGlobal("fetch", async () => new Response(buffer));
    const loading = loadSwb("https://files.example.com/diary.swb", { maxArchiveSize: 100 });
    await expect(loading).rejects.toThrow(expect.objectContaining({ code: "too-large" }));
  });

  it("does not open anything after somebody stopped it", async () => {
    const controller = new AbortController();
    const loading = loadSwb(new Blob([buffer]), { signal: controller.signal });
    controller.abort();
    await expect(loading).rejects.toMatchObject({ name: "AbortError" });
  });
});
