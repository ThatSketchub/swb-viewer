/** Helpers for the tests of the whole viewer: put it on the page, use it, and take it off again. */
import { act } from "react";
import { afterEach, beforeEach, vi } from "vitest";

import { mountSwbViewer, type MountedSwbViewer, type SwbViewerProps } from "../../src";
import { addMissingBrowserParts } from "../support/browser";

let mounted: MountedSwbViewer | null = null;

/** What the viewer made addresses for, by address. */
export const blobs = new Map<string, Blob>();
/** The files that the viewer has saved, by name. */
export const saved = new Map<string, Blob>();

/** Prepares the page before every test, and cleans it up afterwards. */
export function prepareViewerTests(): void {
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.set(this.download, blobs.get(this.href)!);
    });
  });
  afterEach(async () => {
    await act(async () => mounted?.unmount());
    mounted = null;
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    blobs.clear();
    saved.clear();
  });
}

/** Puts a viewer of this size on the page, and waits until its project is there. */
export async function show(
  props: SwbViewerProps,
  width = 1200,
  height = 800,
): Promise<HTMLElement> {
  const element = await showLoading(props, width, height);
  await settle();
  return element;
}

/** Puts a viewer on the page without waiting for its project. */
export async function showLoading(
  props: SwbViewerProps,
  width = 1200,
  height = 800,
): Promise<HTMLElement> {
  addMissingBrowserParts({ width, height });
  URL.createObjectURL = (blob: Blob) => {
    const address = `blob:${blobs.size}`;
    blobs.set(address, blob);
    return address;
  };
  const element = document.createElement("div");
  document.body.append(element);
  await act(async () => {
    mounted = mountSwbViewer(element, props);
  });
  return element;
}

export async function update(props: Partial<SwbViewerProps>): Promise<void> {
  await act(async () => mounted?.update(props));
  await settle();
}

/** A project is opened after a short pause, so that the browser can show the message before it. */
export async function settle(): Promise<void> {
  await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
}

/** Finds a button by its accessible name. */
export function button(element: HTMLElement, name: string): HTMLButtonElement {
  const found = [...element.querySelectorAll("button")].find(
    (candidate) => (candidate.getAttribute("aria-label") ?? candidate.textContent)?.trim() === name,
  );
  if (!found) throw new Error(`There is no button "${name}".`);
  return found;
}

export async function click(target: Element | null | undefined): Promise<void> {
  if (!target) throw new Error("There is nothing to click.");
  await act(async () => {
    target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
}

/**
 * Puts the elements that a selector finds far below everything else in the window. jsdom does not lay
 * out anything, so nothing would have to scroll.
 */
export function placeFarBelow(selector: string): void {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return new DOMRect(
      0,
      this.matches(selector) ? 5000 : 0,
      100,
      this.matches(selector) ? 30 : 400,
    );
  });
}

/** Chooses an entry of the menu that has the code of the whole app. */
export async function chooseCode(element: HTMLElement, label: string): Promise<void> {
  await click(button(element, "Get the code"));
  const entry = [...element.querySelectorAll("[role=menuitem]")].find((candidate) =>
    candidate.textContent?.startsWith(label),
  );
  await click(entry);
}

export function noticeOf(element: HTMLElement): string | null | undefined {
  return element.querySelector(".swb-notice")?.textContent;
}

/** Writes into a field as a visitor does. */
export async function type(field: HTMLInputElement, text: string): Promise<void> {
  // React compares with the value that it has set itself, so its own setter has to be passed by.
  const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
  await act(async () => {
    set!.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
