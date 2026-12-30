// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { addMissingBrowserParts } from "../../../packages/swb-viewer/test/support/browser";
import { buildSh } from "../../../packages/swb-viewer/test/support/build-sh";
import { buildSwb } from "../../../packages/swb-viewer/test/support/build-swb";
import { App } from "./App";

const LINK = "https://files.example/garden.swb";

const garden = project("Garden");
const kitchen = project("Kitchen");
const cellar = project("Cellar", buildSh);

function project(appName: string, build = buildSwb): Uint8Array<ArrayBuffer> {
  const screens = [{ name: "main" }, { name: "plant" }];
  return new Uint8Array(build({ info: { appName }, screens }));
}

let root: Root | null = null;
let visits = 0;
/** What the server of the link answers. */
let answer: () => Response | Promise<Response>;

/** Starts the website at an address, as a new tab or a reload would. */
async function visit(address?: string): Promise<void> {
  await act(async () => root?.unmount());
  if (address !== undefined) window.history.pushState(null, "", address);
  vi.resetModules();
  visits++;
  vi.spyOn(performance, "timeOrigin", "get").mockReturnValue(visits);
  const page: { App: typeof App } = await import("./App");
  const element = document.createElement("div");
  document.body.replaceChildren(element);
  root = createRoot(element);
  await act(async () => root?.render(<page.App />));
  await settle();
}

/** The viewer waits a moment before it opens a file, and the history of a browser is not instant. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 80)));

const text = (selector: string) => document.querySelector(selector)?.textContent ?? null;
const openName = () => text(".viewer-page h1");
const openPage = () => text(".swb-nav [aria-current], nav [aria-current]");
const address = () => window.location.search + window.location.hash;

async function press(name: string): Promise<void> {
  const button = [...document.querySelectorAll("button")].find(
    (candidate) =>
      (candidate.ariaLabel ?? candidate.getAttribute("aria-label")) === name ||
      candidate.textContent?.trim() === name,
  );
  if (!button) throw new Error(`There is no button "${name}".`);
  await act(async () => button.click());
  await settle();
}

async function go(steps: number): Promise<void> {
  await act(async () => window.history.go(steps));
  await settle();
}

async function choose(data: Uint8Array<ArrayBuffer>, name = "app.swb"): Promise<void> {
  const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
  const files = [new File([data], name)];
  Object.defineProperty(input, "files", { value: files, configurable: true });
  Object.defineProperty(input, "value", { value: "", configurable: true, writable: true });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
  await settle();
}

async function drop(...files: File[]): Promise<void> {
  const event = new Event("drop", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: { types: ["Files"], files } });
  await act(async () => window.dispatchEvent(event));
  await settle();
}

async function typeLink(link: string): Promise<void> {
  const field = document.querySelector<HTMLInputElement>("#link")!;
  const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
  await act(async () => {
    set!.call(field, link);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await press("Open the link");
}

describe("the website", () => {
  beforeAll(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    addMissingBrowserParts();
  });

  beforeEach(() => {
    localStorage.clear();
    answer = () => new Response(garden);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => answer()),
    );
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    root = null;
  });

  it("goes back and forward between the start page and the pages of a file", async () => {
    await visit("/");
    const title = document.title;
    await choose(garden);
    expect(openName()).toBe("Garden");
    expect(address()).toBe("#screen/main/design");
    expect(document.title).toBe("Garden | swb-viewer");

    await press("plant");
    await press("App details");
    await go(-1);
    expect([openPage(), address()]).toEqual(["plant", "#screen/plant/design"]);
    await go(-2);
    expect(openName()).toBeNull();
    expect(document.title).toBe(title);
    await go(3);
    expect([openName(), openPage()]).toEqual(["Garden", "App details"]);
  });

  it("asks for the file again after a reload, and never shows another one in its place", async () => {
    await visit("/");
    await choose(garden);
    await press("plant");
    await visit();
    expect(text("[role=status]")).toContain("Choose the project file");

    await choose(kitchen);
    expect([openName(), openPage()]).toEqual(["Kitchen", "plant"]);
    await go(-1);
    expect(openName()).toBeNull();
  });

  it("keeps the file when somebody changes the address by hand", async () => {
    await visit("/");
    await choose(garden);
    await act(async () => {
      window.location.hash = "#details";
    });
    await settle();
    expect([openName(), openPage()]).toEqual(["Garden", "App details"]);
  });

  it("leaves a link in the part of the address that it came in", async () => {
    await visit(`/#url=${LINK}`);
    await press("plant");
    expect(address()).toBe(`#url=${encodeURIComponent(LINK)}&view=screen/plant/design`);

    await visit(`/?url=${LINK}`);
    await press("plant");
    expect(address()).toBe(`?url=${encodeURIComponent(LINK)}#screen/plant/design`);
  });

  it("keeps a link that failed, so that it can be tried again", async () => {
    answer = () => new Response("", { status: 503 });
    const start = `?url=${encodeURIComponent(LINK)}#screen/plant/blocks`;
    await visit(`/${start}`);
    expect(text("[role=alert]")).toContain("503");
    expect(address()).toBe(start);
    expect(document.querySelector<HTMLInputElement>("#link")?.value).toBe(LINK);

    answer = () => new Response(garden);
    await press("Open the link");
    expect([openName(), openPage(), address()]).toEqual(["Garden", "plant", start]);
  });

  it("offers the file as a download when the page may not read it", async () => {
    answer = () => Promise.reject(new TypeError("Failed to fetch"));
    vi.mocked(fetch).mockImplementation(async (_, options) => {
      if (options?.mode === "no-cors") return new Response();
      throw new TypeError("Failed to fetch");
    });
    await visit(`/?url=${LINK}`);
    const link = document.querySelector<HTMLAnchorElement>("[role=alert] a");
    expect(link?.href).toBe(LINK);
    expect(text("[role=alert]")).toContain("Download the file, then choose it here.");

    await visit(`/?embed=1&url=${LINK}`);
    expect(document.querySelector<HTMLAnchorElement>("[role=alert] a")?.href).toBe(LINK);
    expect(text("[role=alert]")).not.toContain("choose it here");
  });

  it("completes a typed link and refuses what is none", async () => {
    await visit("/");
    await typeLink("My Notes.swb");
    expect(text("[role=alert]")).toContain("This link is not complete.");
    expect(fetch).not.toHaveBeenCalled();

    await typeLink("files.example/garden.swb");
    expect(openName()).toBe("Garden");
    expect(address()).toBe(`?url=${encodeURIComponent(LINK)}#screen/main/design`);
  });

  it("takes a link in the address without its beginning, and one relative to the website", async () => {
    await visit("/?url=files.example/garden.swb");
    expect(openName()).toBe("Garden");
    await visit("/?url=samples/notes.swb");
    expect(openName()).toBe("Garden");
    expect(vi.mocked(fetch).mock.calls.map(([link]) => String(link))).toEqual([
      LINK,
      new URL("samples/notes.swb", document.baseURI).href,
    ]);
  });

  it("keeps the open project when the dropped file is none", async () => {
    await visit("/");
    await choose(garden);
    const steps = window.history.length;
    await drop(new File(["picture"], "picture.png"));
    expect(openName()).toBe("Garden");
    expect(text("[role=alert]")).toContain("The dropped file was not opened.");
    expect(window.history.length).toBe(steps);

    await press("Close this message");
    expect(document.querySelector("[role=alert]")).toBeNull();
    await drop(new File(["picture"], "picture.png"), new File([kitchen], "kitchen.SWB"));
    expect(openName()).toBe("Kitchen");
    await go(-1);
    expect(openName()).toBe("Garden");
  });

  it("opens an export from Sketchub that is chosen, dropped or behind a link", async () => {
    await visit("/");
    await choose(cellar, "Cellar.zip");
    expect(openName()).toBe("Cellar");

    await visit("/");
    await drop(new File(["picture"], "picture.png"), new File([cellar], "Cellar.sh"));
    expect(openName()).toBe("Cellar");
    await drop(new File(["#!/bin/sh"], "build.sh"), new File([kitchen], "Kitchen.swb"));
    expect(openName()).toBe("Kitchen");

    answer = () => new Response(cellar);
    await visit("/?url=files.example/cellar.sh");
    expect(openName()).toBe("Cellar");
  });

  it("stops a download when the visitor closes it", async () => {
    answer = () => new Promise(() => {});
    await visit(`/?url=${LINK}`);
    await press("Close the project");
    const { signal } = vi.mocked(fetch).mock.calls[0]![1]!;
    expect(signal?.aborted).toBe(true);
    expect(address()).toBe("");
  });

  it("adds nothing to the history of a page that it is embedded in", async () => {
    await visit(`/?embed=1&url=${LINK}`);
    const steps = window.history.length;
    await press("plant");
    await press("App details");
    expect(window.history.length).toBe(steps);
    expect(address()).toContain("#details");
  });

  it("moves the focus to the title when the button that had it is gone", async () => {
    await visit("/");
    await choose(garden);
    expect(document.activeElement).toBe(document.querySelector(".viewer-page h1"));

    await press("Close the project");
    expect(document.activeElement).toBe(document.querySelector(".start h1"));

    answer = () => new Response("", { status: 404 });
    await typeLink("files.example/garden.swb");
    expect(document.activeElement).toBe(document.querySelector(".start h1"));
  });

  it("leaves the focus alone in a page that it is embedded in", async () => {
    await visit(`/?embed=1&url=${LINK}`);
    expect(openName()).toBe("Garden");
    expect(document.activeElement).toBe(document.body);
  });

  it("changes the colors although the address names a theme", async () => {
    await visit("/?theme=dark");
    await press("Use light colors");
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
