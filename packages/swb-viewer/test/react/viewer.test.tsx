// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { fitView, openSwb, SwbViewer, type SwbViewerProps } from "../../src";
import {
  block,
  buildSwb,
  encrypt,
  onCreate,
  packArchive,
  swbFiles,
  view,
  type SwbDescription,
} from "../support/build-swb";
import { buildSh } from "../support/build-sh";
import { button, click, prepareViewerTests, show, showLoading, update } from "./show-viewer";

const garden: SwbDescription = {
  info: { appName: "Garden", packageName: "com.example.garden" },
  screens: [{ name: "main" }, { name: "plant" }],
  layouts: { "main.xml": [view("TextView", "title", { text: "Hello" })] },
  logic: { "MainActivity.java": { scripts: [onCreate([block("finishActivity")])] } },
};
const source = buildSwb(garden);

const headingOf = (element: HTMLElement) => element.querySelector("h1")?.textContent;

describe("SwbViewer", () => {
  prepareViewerTests();

  it("opens a project and lists its screens", async () => {
    const onLoad = vi.fn();
    const element = await show({ source, onLoad });

    expect(headingOf(element)).toBe("Garden");
    expect(element.querySelector("nav")?.textContent).toContain("plant");
    expect(onLoad).toHaveBeenCalledOnce();
  });

  it("shows the screens and the blocks of an export from Sketchub", async () => {
    const file = new File([Uint8Array.from(buildSh(garden))], "garden.sh");
    const element = await show({ source: file });

    expect(headingOf(element)).toBe("Garden");
    expect(element.querySelector(".swb-screen")?.textContent).toContain("Hello");
    await click(button(element, "Blocks"));
    expect(element.querySelector(".swb-script")?.getAttribute("aria-label")).toContain("1 block");
  });

  it("goes from page to page and tells the page around it", async () => {
    const onViewChange = vi.fn();
    const element = await show({ source, onViewChange });

    await click(button(element, "Blocks"));
    expect(onViewChange).toHaveBeenLastCalledWith({
      page: "screen",
      screen: "main",
      tab: "blocks",
    });
    expect(element.querySelector(".swb-script")?.getAttribute("aria-label")).toContain("1 block");

    await click(button(element, "App details"));
    expect(onViewChange).toHaveBeenLastCalledWith({ page: "details" });
    expect(element.querySelector(".swb-details")?.textContent).toContain("com.example.garden");
  });

  it("starts where it is told to", async () => {
    const element = await show({
      source,
      defaultView: { page: "screen", screen: "plant", tab: "code" },
    });

    expect(element.querySelector(".swb-code")?.getAttribute("aria-label")).toBe(
      "PlantActivity.java",
    );
  });

  it("starts with the first screen when a link names one that is gone", async () => {
    const element = await show({ source, defaultView: { page: "screen", screen: "old" } });

    expect(element.querySelector("[aria-current=page]")?.textContent).toBe("main");
  });

  it("uses the theme that it is given, and changes it later", async () => {
    const element = await show({ source, theme: "dark" });
    const viewer = element.querySelector<HTMLElement>(".swb-viewer")!;

    expect(viewer.dataset.theme).toBe("dark");
    await update({ theme: "light" });
    expect(viewer.dataset.theme).toBe("light");
  });

  it("leaves the theme to the style sheet while the device is not known, as on a server", async () => {
    const themeIn = (props: Partial<SwbViewerProps>) =>
      /data-theme="(\w+)"/.exec(renderToString(<SwbViewer source="notes.swb" {...props} />))?.[1];

    expect(themeIn({})).toBe("system");
    expect(themeIn({ theme: "dark" })).toBe("dark");
    const element = await show({ source });
    expect(element.querySelector<HTMLElement>(".swb-viewer")!.dataset.theme).toBe("light");
  });

  it("opens another project without a new mount", async () => {
    const element = await show({ source });
    await update({ source: buildSwb({ info: { appName: "Kitchen" } }) });

    expect(headingOf(element)).toBe("Kitchen");
  });

  it("opens the pages from the title on a small screen", async () => {
    const element = await show({ source }, 390);
    expect(element.querySelector("nav")).toBeNull();

    await click(button(element, "main"));
    expect(element.querySelector("[role=dialog] h2")?.textContent).toBe("Pages");
    await click(button(element, "App details"));

    expect(element.querySelector("[role=dialog]")).toBeNull();
    expect(element.querySelector(".swb-title")?.textContent).toBe("App details");
  });

  it("closes the pages when another page opens below them, as with Back", async () => {
    const element = await show({ source, view: { page: "details" } }, 390);
    await click(button(element, "App details"));
    expect(element.querySelector("[role=dialog]")).not.toBeNull();

    await update({ view: { page: "source" } });
    expect(element.querySelector("[role=dialog]")).toBeNull();
    await update({ view: { page: "details" } });
    expect(element.querySelector("[role=dialog]")).toBeNull();
  });

  it("marks letters that turn the reading direction in the names of a project", async () => {
    const element = await show({
      source: buildSwb({ info: { appName: "photo\u202egpj.exe" } }),
    });

    expect(headingOf(element)).toBe("photo[U+202E]gpj.exe");
  });

  it("has headings in order, a panel with the name of its tab, and leaves <main> to the page", async () => {
    const element = await show({ source });
    const levels = [...element.querySelectorAll("h1, h2, h3")].map(({ tagName }) =>
      Number(tagName[1]),
    );

    expect(element.querySelector("main")).toBeNull();
    expect(element.querySelector("[role=tabpanel]")?.getAttribute("aria-label")).toBe("Design");
    for (const [index, level] of levels.entries()) {
      expect(level).toBeLessThanOrEqual((levels[index - 1] ?? 0) + 1);
    }
  });
});

describe("the focus after a project has opened", () => {
  prepareViewerTests();

  it("stays where it was, and the page can move it to the name of the project", async () => {
    const element = await show({ source });
    expect(headingOf(element)).toBe("Garden");
    expect(document.activeElement).toBe(document.body);

    const heading = element.querySelector("h1")!;
    heading.focus();
    expect(document.activeElement).toBe(heading);
  });
});

describe("a project that is not there yet", () => {
  prepareViewerTests();

  it("names the file and already shows the buttons of the page", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const onClose = vi.fn();
    const element = await show({
      source: "https://example.com/files/my%20notes.swb?download=1",
      actions: (
        <button type="button" onClick={onClose}>
          Close
        </button>
      ),
    });

    expect(element.querySelector(".swb-status [role=status]")?.textContent).toBe(
      "my notes.swb is being downloaded.",
    );
    expect(element.querySelector("progress")).not.toBeNull();
    await click(button(element, "Close"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("says that a chosen file is being opened", async () => {
    const element = await showLoading({ source: new File([source as BlobPart], "garden.swb") });
    expect(element.querySelector(".swb-status")?.textContent).toBe("garden.swb is being opened.");
  });

  it("explains why a file cannot be opened", async () => {
    const onError = vi.fn();
    const element = await show({ source: new Uint8Array([1, 2, 3]), onError });

    expect(onError.mock.calls[0]?.[0]).toMatchObject({ code: "not-an-archive" });
    expect(element.querySelector("[role=alert]")?.textContent).toBe(
      onError.mock.calls[0]?.[0].message,
    );
    expect(element.querySelector(".swb-status a")).toBeNull();
  });

  it("says that a chosen file cannot be read any more", async () => {
    const file = new File([source as BlobPart], "garden.swb");
    file.arrayBuffer = () => Promise.reject(new DOMException("", "NotReadableError"));
    const onError = vi.fn();
    await show({ source: file, onError });

    expect(onError.mock.calls[0]?.[0]).toMatchObject({ code: "unreadable-file" });
  });

  it.each([null, undefined])("explains that %s is not a project", async (nothing) => {
    const onError = vi.fn();
    const element = await show({ source: nothing, onError } as unknown as SwbViewerProps);

    expect(onError).toHaveBeenCalledOnce();
    expect(element.querySelector("[role=alert]")).not.toBeNull();
  });

  it("offers the file for download when its server keeps other websites out", async () => {
    vi.stubGlobal("fetch", (_: URL, { method }: RequestInit) =>
      method === "HEAD" ? Promise.resolve(new Response()) : Promise.reject(new TypeError()),
    );
    const element = await show({ source: "https://example.com/notes.swb" });
    const link = element.querySelector<HTMLAnchorElement>(".swb-status a");

    expect(link?.textContent).toBe("Download the file");
    expect(link?.href).toBe("https://example.com/notes.swb");
  });
});

describe("a project with a damaged part", () => {
  prepareViewerTests();
  const damaged = () => {
    const files = Object.entries(swbFiles({ screens: [{ name: "main" }] }));
    return packArchive({
      ...Object.fromEntries(files.map(([path, content]) => [path, encrypt(content)])),
      "data/logic": new Uint8Array([1, 2, 3]),
    });
  };

  const warningOf = (element: HTMLElement) => element.querySelector(".swb-warning")?.textContent;

  it("says so on every page, with the way to the details", async () => {
    const { warnings } = openSwb(damaged());
    expect(warnings).toHaveLength(1);
    const element = await show({ source: damaged() });

    expect(warningOf(element)).toContain(warnings[0]);
    await click(button(element, "Open App details"));
    expect(element.querySelector(".swb-details")?.textContent).toContain(
      "Notes about the project file",
    );
    expect(document.activeElement).toBe(element.querySelector(".swb-main"));
    expect(warningOf(element)).toBe(warnings[0]);
  });

  it("does not speak of damage when a file only has no screens", async () => {
    const { project } = swbFiles({});
    const element = await show({ source: packArchive({ project: encrypt(project!) }) });

    expect(warningOf(element)).toContain("There are no screens and no blocks in this file.");
    expect(warningOf(element)).not.toContain("damaged");
  });

  it("has one sentence for several damaged parts", async () => {
    const broken = new Uint8Array([1, 2, 3]);
    const files = Object.entries(swbFiles({ screens: [{ name: "main" }] }));
    const element = await show({
      source: packArchive({
        ...Object.fromEntries(files.map(([path, content]) => [path, encrypt(content)])),
        "data/logic": broken,
        "data/view": broken,
      }),
    });

    expect(warningOf(element)).toContain("Some parts of this project are missing or damaged.");
  });

  it("says nothing when the project is complete", async () => {
    const element = await show({ source });
    expect(element.querySelector(".swb-warning")).toBeNull();
  });
});

describe("fitView", () => {
  it("gives the place that the viewer opens for a view", () => {
    const project = openSwb(
      buildSwb({ screens: [{ name: "main" }, { name: "plant" }], customViews: ["row"] }),
    );
    const first = { page: "screen", screen: "main", tab: "design" };

    expect(fitView(project, null)).toEqual(first);
    expect(fitView(project, { page: "screen", screen: "old" })).toEqual(first);
    expect(fitView(project, { page: "screen", screen: "plant" }).screen).toBe("plant");
    expect(fitView(project, { page: "screen", screen: "row", tab: "blocks" }).tab).toBe("design");
    expect(fitView(project, { page: "images" })).toEqual({ page: "images" });
  });
});
