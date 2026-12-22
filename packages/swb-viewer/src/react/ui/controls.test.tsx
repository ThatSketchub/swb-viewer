// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { press, render, type Rendered } from "../../../test/support/render";
import { CopyButton, MenuButton, Sheet, Tabs } from "./controls";

let rendered: Rendered;
const button = () => rendered.element.querySelector("button")!;
const click = (element: HTMLElement) => act(async () => element.click());

beforeAll(() => vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true));

afterEach(async () => {
  await rendered.remove();
  Reflect.deleteProperty(globalThis, "CloseWatcher");
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("MenuButton", () => {
  const items = ["One", "Two", "Three"];
  const open = async (onSelect = () => {}) => {
    rendered = await render(
      <MenuButton
        label="Open the menu"
        icon="menu"
        items={items.map((label) => ({ label, icon: "file", onSelect }))}
      />,
    );
    await click(button());
  };

  it("moves with the arrow keys, Home and End", async () => {
    await open();
    const visited = [document.activeElement?.textContent];
    for (const key of ["ArrowDown", "End", "ArrowDown", "ArrowUp", "Home"]) {
      expect(await press(key)).toBe(false);
      visited.push(document.activeElement?.textContent);
    }
    expect(visited).toEqual(["One", "Two", "Three", "One", "Three", "One"]);
  });

  it("gives the focus back after a choice and after Escape", async () => {
    const onSelect = vi.fn();
    await open(onSelect);
    await click(document.activeElement as HTMLElement);
    expect(onSelect).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(button());

    await click(button());
    expect(await press("Escape")).toBe(false);
    expect(rendered.element.querySelector("[role=menu]")).toBeNull();
    expect(document.activeElement).toBe(button());
  });

  it("closes when the focus goes somewhere else", async () => {
    await open();
    const other = document.createElement("button");
    document.body.append(other);
    await act(async () => other.focus());

    expect(rendered.element.querySelector("[role=menu]")).toBeNull();
    other.remove();
  });

  it("lets a click on an entry count inside of a shadow root", async () => {
    const onSelect = vi.fn();
    await open(onSelect);
    const host = document.createElement("div");
    document.body.append(host);
    host.attachShadow({ mode: "open" }).append(rendered.element);
    const entry = rendered.element.querySelector<HTMLElement>("[role=menuitem]")!;
    await act(async () => {
      entry.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, composed: true }));
    });

    expect(rendered.element.querySelector("[role=menu]")).not.toBeNull();
    host.remove();
  });
});

describe("Tabs", () => {
  it("goes to the first and the last tab with Home and End", async () => {
    const onSelect = vi.fn();
    const items = ["a", "b", "c"].map((id) => ({ id, label: id }));
    rendered = await render(
      <Tabs label="Parts" items={items} selected="b" onSelect={onSelect} panelId="panel" />,
    );
    rendered.element.querySelector<HTMLElement>("[aria-selected=true]")!.focus();
    await press("End");
    await press("Home");

    expect(onSelect.mock.calls).toEqual([["c"], ["a"]]);
  });
});

describe("Sheet", () => {
  it("closes with Escape and keeps the key from a dialog around it", async () => {
    const onClose = vi.fn();
    rendered = await render(
      <Sheet title="Views" onClose={onClose}>
        {null}
      </Sheet>,
    );

    expect(await press("Escape")).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes when the browser asks for it, as Android does for Back", async () => {
    const watchers: EventTarget[] = [];
    const destroy = vi.fn();
    vi.stubGlobal(
      "CloseWatcher",
      class extends EventTarget {
        constructor() {
          super();
          watchers.push(this);
        }
        destroy = destroy;
      },
    );
    const onClose = vi.fn();
    rendered = await render(
      <Sheet title="Views" onClose={onClose}>
        {null}
      </Sheet>,
    );
    watchers[0]!.dispatchEvent(new Event("close"));
    expect(onClose).toHaveBeenCalledOnce();

    await rendered.update(null);
    expect(destroy).toHaveBeenCalledOnce();
  });
});

describe("CopyButton", () => {
  const show = async (writeText?: (text: string) => Promise<void>) => {
    const clipboard = writeText && { writeText };
    Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
    rendered = await render(<CopyButton text="code" what="the code" />);
    await click(button());
    return button().textContent;
  };

  const spoken = () => rendered.element.querySelector("[role=status]")?.textContent;

  it("copies the text and says so", async () => {
    const writeText = vi.fn(() => Promise.resolve());

    expect(await show(writeText)).toBe("Copied");
    expect(writeText).toHaveBeenCalledWith("code");
    expect(button().getAttribute("aria-label")).toBe("Copy the code");
    expect(spoken()).toBe("The code was copied.");
    expect(button().title).toBe("");
  });

  it.each([
    ["has no clipboard", undefined],
    ["does not allow it", () => Promise.reject(new Error("no"))],
  ])("says what to do when a page %s", async (_, writeText) => {
    const help = "The code could not be copied. Select the text and copy it.";

    expect(await show(writeText)).toBe("Not copied");
    expect(spoken()).toBe(help);
    expect(button().title).toBe(help);
  });
});
