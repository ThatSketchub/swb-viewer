import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import {
  MATCH_PARENT,
  view,
  type ViewDescription,
  type ViewProperties,
} from "../../../../test/support/build-swb";
import type { TextMeasurer } from "../../text/measure";
import { previewScreen, type PreviewBox } from "../index";

const measurer: TextMeasurer = {
  advance: (text, style) => text.length * style.size * 0.5,
  ink: (text, style) => text.length * style.size * 0.5,
};

const OUTLINED = 'style="@style/Widget.MaterialComponents.TextInputLayout.OutlinedBox"';

/** The boxes of a text field, 200 wide, and of the frame around it. */
function show(inject: string, field: ViewProperties, children?: ViewDescription[]) {
  const fields = children ?? [view("EditText", "field", { width: MATCH_PARENT, ...field })];
  const views = [view("TextInputLayout", "frame", { width: MATCH_PARENT, inject }, fields)];
  const { root } = previewScreen(buildProject({ layouts: { "main.xml": views } }), "main.xml", {
    measurer,
    width: 200,
    height: 400,
    showSystemBars: false,
  });
  const boxes = new Map<string, PreviewBox>();
  const visit = (box: PreviewBox) => {
    boxes.set(box.key, box);
    box.children.forEach(visit);
  };
  visit(root);
  return { frame: boxes.get("frame")!, field: boxes.get("field") };
}

const textsIn = (box: PreviewBox | undefined) =>
  box!.shapes.filter((shape) => shape.kind === "text");

describe("a text field in a TextInputLayout", () => {
  it("shows its hint on one line, however long it is", () => {
    const short = show(OUTLINED, { hint: "Name" });
    const long = show(OUTLINED, { hint: "The name of the plant ".repeat(5) });

    expect(textsIn(long.field)).toHaveLength(1);
    expect(textsIn(long.field)[0]!.text).toMatch(/^The name .*…$/);
    expect(long.field!.height).toBe(short.field!.height);
  });

  it("shows only the first line of its hint", () => {
    const [hint] = textsIn(show(OUTLINED, { hint: "Name\nof the plant" }).field);

    expect(hint!.text).toBe("Name…");
  });

  it("has its hint in the color of the frame", () => {
    const hint = { hint: "Name", hintColor: 0xff00ff00 | 0 };
    const colorOf = (inject: string) => textsIn(show(inject, hint).field)[0]!.color;

    expect(colorOf(OUTLINED)).toBe("#00000099");
    expect(colorOf(`${OUTLINED}\nandroid:textColorHint="#ff0000"`)).toBe("#ff0000");
  });

  it("has a label above its text", () => {
    const { frame, field } = show(OUTLINED, { hint: "Name", text: "Rose" });

    expect(textsIn(frame)).toMatchObject([{ text: "Name", size: 12 }]);
    expect(textsIn(field)).toMatchObject([{ text: "Rose" }]);
  });

  it("interrupts its line for a label that starts close to the edge", () => {
    const { frame } = show(OUTLINED, { hint: "Name", text: "Rose", paddingLeft: 5 });
    const line = frame.shapes[0]!;

    // The label is 24 wide and starts at 5. The corner ends at 4.5.
    expect(line).toMatchObject({ kind: "path" });
    expect(line.kind === "path" && line.d).toMatch(/^M33 .*H4\.5$/);
  });

  it.each([
    'app:endIconMode="password_toggle"',
    'app:passwordToggleEnabled="true"',
    'app:startIconDrawable="@drawable/leaf"',
  ])("is as high as the icon that comes with %s", (icon) => {
    const field = { padding: 1, textSize: 10 };

    expect(show(OUTLINED, field).field!.height).toBeLessThan(48);
    expect(show(`${OUTLINED}\n${icon}`, field).field!.height).toBe(48);
  });

  it("is the only view that gets a box", () => {
    const { frame } = show(OUTLINED, {}, [
      view("LinearLayout", "other", { width: MATCH_PARENT, height: 40 }),
    ]);

    expect(frame).toMatchObject({ height: 40, shapes: [] });
  });
});
