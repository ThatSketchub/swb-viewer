// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { block, buildSwb, onCreate, view, viewEvent } from "../support/build-swb";
import {
  button,
  click,
  placeFarBelow,
  prepareViewerTests,
  show,
  type,
  update,
} from "./show-viewer";

const source = buildSwb({
  screens: [{ name: "main" }],
  layouts: {
    "main.xml": [
      view("LinearLayout", "box", {}, [
        view("TextView", "title", { text: "Hello" }),
        view("TextView", "subtitle", { text: "Welcome" }),
      ]),
    ],
  },
  logic: {
    "MainActivity.java": {
      scripts: [
        onCreate([
          block("setText", "title", "Good morning"),
          block("setText", "subtitle", "Good evening"),
        ]),
        ...Array.from({ length: 12 }, (_, index) =>
          viewEvent("Button", `button${index}`, "onClick", [block("finishActivity")]),
        ),
      ],
    },
  },
});

describe("the tab Design", () => {
  prepareViewerTests();

  const rowOf = (element: HTMLElement, name: string) =>
    element.querySelector(`[role=treeitem][aria-label="${name}"]`);
  const boxWithText = (element: HTMLElement, text: string) =>
    [...element.querySelectorAll("[data-view]")].findLast((box) => box.textContent === text);

  it("shows the settings of a view that is clicked in the preview, and marks it in the list", async () => {
    const element = await show({ source });
    await click(boxWithText(element, "Hello")?.querySelector("text"));

    expect(rowOf(element, "title TextView")?.getAttribute("aria-selected")).toBe("true");
    expect(element.querySelector(".swb-settings h3")?.textContent).toBe("title");
    expect(element.querySelectorAll("[data-view][data-selected]")).toHaveLength(1);
  });

  it("marks a view in the preview that is clicked in the list", async () => {
    const element = await show({ source });
    await click(rowOf(element, "subtitle TextView"));

    expect(element.querySelector("[data-view][data-selected]")).toBe(
      boxWithText(element, "Welcome"),
    );
  });

  it("opens a closed view in the list when a view inside it is clicked in the preview", async () => {
    const element = await show({ source });
    await click(button(element, "Hide what is inside"));
    expect(rowOf(element, "title TextView")).toBeNull();

    await click(boxWithText(element, "Hello")?.querySelector("text"));
    expect(rowOf(element, "title TextView")?.getAttribute("aria-selected")).toBe("true");
  });

  it("makes the preview larger and smaller", async () => {
    const element = await show({ source });
    const width = () =>
      Number.parseFloat(element.querySelector<HTMLElement>(".swb-screen")!.style.width);
    const start = width();

    await click(button(element, "Make larger"));
    expect(width()).toBeGreaterThan(start);
    await click(button(element, "Make smaller"));
    await click(button(element, "Make smaller"));
    expect(width()).toBeLessThan(start);
  });

  it("starts large enough to be read on a phone held sideways", async () => {
    const element = await show({ source }, 844, 300);
    expect(element.querySelector(".swb-zoom-value")?.textContent).toBe("60%");
  });

  it("shows the settings from the file that the author put in place of the layout", async () => {
    const own = buildSwb({
      layouts: {
        "main.xml": [
          view("TextView", "title", { text: "Hello" }),
          view("TextView", "subtitle", { text: "Welcome" }),
        ],
      },
      files: {
        "data/files/resource/layout/main.xml":
          '<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools"><TextView android:id="@+id/title" android:text="Good night" tools:text="Sleep well"/></LinearLayout>',
      },
    });
    const element = await show({ source: own });
    const settings = () => element.querySelector(".swb-settings")?.textContent;

    await click(rowOf(element, "title TextView"));
    expect(settings()).toContain("textGood night");
    // This one is not a setting of Android, so its name stays whole.
    expect(settings()).toContain("tools:textSleep well");
    await click(rowOf(element, "subtitle TextView"));
    expect(settings()).toContain(
      "This view was not found in the XML file that the app gets for this layout.",
    );
  });

  it("names the views that are not in the preview, also on a small screen", async () => {
    const hidden = buildSwb({
      layouts: {
        "main.xml": [
          view("TextView", "title", { text: "Hello" }),
          view("TextView", "secret", { inject: 'android:visibility="gone"' }),
        ],
      },
    });
    const element = await show({ source: hidden }, 390);
    await click(button(element, "Show the views"));

    expect(element.querySelector("[role=dialog] .swb-notes")?.textContent).toContain("secret");
  });
});

describe("the tab Blocks", () => {
  prepareViewerTests();
  const view = { page: "screen", screen: "main", tab: "blocks" } as const;

  const outline = (element: HTMLElement) => element.querySelector(".swb-script-selection");
  const markedCode = (element: HTMLElement) =>
    [...element.querySelectorAll(".swb-code [data-selected]")]
      .map(({ textContent }) => textContent)
      .join("");
  const blocksOf = (element: HTMLElement) => element.querySelectorAll(".swb-script [data-block]");

  it("marks the code of a block that is clicked", async () => {
    const element = await show({ source, defaultView: view });
    const second = [...blocksOf(element)].find(({ textContent }) =>
      textContent?.includes("Good evening"),
    );
    await click(second?.querySelector("path"));

    expect(outline(element)).not.toBeNull();
    expect(markedCode(element)).toContain('subtitle.setText("Good evening");');
    expect(markedCode(element)).not.toContain("Good morning");
  });

  it("marks the block of a line of code that is clicked", async () => {
    const element = await show({ source, defaultView: view });
    const code = element.querySelector(".swb-code code")!;
    const text = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    let line: Node | null = text.nextNode();
    while (line && !line.textContent?.includes("subtitle")) line = text.nextNode();
    const offset = line!.textContent!.indexOf("subtitle") + 1;
    Object.assign(document, {
      caretPositionFromPoint: () => ({ offsetNode: line, offset }),
    });
    await click(line!.parentElement);

    const marked = outline(element)?.getAttribute("transform");
    const second = [...blocksOf(element)].find(({ textContent }) =>
      textContent?.includes("Good evening"),
    );
    expect(marked).toBe(second?.getAttribute("transform"));
    expect(markedCode(element)).toContain("subtitle");
  });

  it("finds scripts by a part of their title", async () => {
    const element = await show({ source, defaultView: view });
    const titles = () =>
      [...element.querySelectorAll(".swb-scripts .swb-row-label")].map(
        ({ textContent }) => textContent,
      );
    expect(titles().length).toBeGreaterThan(12);

    await type(element.querySelector("input")!, "BUTTON11");
    expect(titles()).toEqual(["button11 clicked"]);
    await type(element.querySelector("input")!, "nothing like this");
    expect(element.querySelector(".swb-scripts")?.textContent).toContain("No script has this text");
  });

  it("moves the list only when another script becomes the current one", async () => {
    const script = "button5_onClick";
    const element = await show({ source, defaultView: { ...view, script } });
    const list = element.querySelector(".swb-blocks > .swb-side")!;
    placeFarBelow("[aria-current]");

    await type(element.querySelector("input")!, "button11");
    await type(element.querySelector("input")!, "");
    expect(element.querySelector(".swb-scripts [aria-current]")?.textContent).toContain("button5");
    expect(list.scrollTop).toBe(0);

    await click(element.querySelector(".swb-scripts .swb-row:not([aria-current])"));
    expect(list.scrollTop).toBeGreaterThan(0);
  });

  it("closes the list of scripts when another script opens below it, as with Back", async () => {
    const element = await show({ source, view: { ...view, script: "button5_onClick" } }, 390);
    await click(element.querySelector(".swb-bottom-name"));
    expect(element.querySelector("[role=dialog]")).not.toBeNull();

    await update({ view: { ...view, script: "button6_onClick" } });
    expect(element.querySelector("[role=dialog]")).toBeNull();
  });

  it("keeps the chosen block in view when the code takes a part of its place", async () => {
    const element = await show({ source, defaultView: view }, 390);
    const surface = element.querySelector(".swb-zoom-area")!;
    await click(blocksOf(element)[2]?.querySelector("path"));
    placeFarBelow("[data-block]");

    await click(button(element, "Show the Java code"));
    expect(surface.scrollTop).toBeGreaterThan(0);
    surface.scrollTop = 0;
    await click(button(element, "Hide the Java code"));
    expect(surface.scrollTop).toBe(0);
  });

  it("starts without the code on a small screen and shows it on request", async () => {
    const element = await show({ source, defaultView: view }, 390);
    expect(element.querySelector(".swb-code-panel")).toBeNull();

    await click(button(element, "Show the Java code"));
    expect(element.querySelector(".swb-code")?.textContent).toContain("title.setText");
  });
});

describe("the list of files", () => {
  prepareViewerTests();

  it("stays where it is when the folder of the open file is closed and opened again", async () => {
    const file = "data/logic";
    const element = await show({ source, defaultView: { page: "files", file } });
    const list = element.querySelector(".swb-file-list")!;
    const folder = () =>
      [...list.querySelectorAll("[aria-expanded]")].find(
        ({ textContent }) => textContent === "data",
      );
    placeFarBelow("[aria-current]");

    await click(folder());
    expect(list.querySelector("[aria-current]")).toBeNull();
    await click(folder());
    expect(list.querySelector("[aria-current]")?.textContent).toBe("logic");
    expect(list.scrollTop).toBe(0);
  });
});
