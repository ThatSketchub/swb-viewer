// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { addMissingBrowserParts } from "../../../test/support/browser";
import { render, type Rendered } from "../../../test/support/render";
import { CodeView } from "./CodeView";

describe("CodeView", () => {
  let rendered: Rendered;
  const show = async (code: string) => {
    rendered = await render(<CodeView code={code} language="java" label="Code" />);
    return rendered.element.querySelector("code")!;
  };

  beforeAll(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    addMissingBrowserParts();
  });
  afterEach(() => rendered.remove());

  it("marks letters that turn the reading direction and keeps them in the text", async () => {
    const code = "int a; /* \u202eb\u2066 */";
    const element = await show(code);
    const marks = [...element.querySelectorAll<HTMLElement>("[data-mark]")];

    expect(marks.map((mark) => mark.dataset.mark)).toEqual(["[U+202E]", "[U+2066]"]);
    expect(element.textContent).toBe(`${code}\n`);
  });

  it("shows very long lines without colors, and marks the letters in the text itself", async () => {
    const element = await show(`${'"a" '.repeat(50_000)}\u202e`);

    expect(element.querySelector("span")).toBeNull();
    expect(element.textContent).toContain("[U+202E]");
  });
});
