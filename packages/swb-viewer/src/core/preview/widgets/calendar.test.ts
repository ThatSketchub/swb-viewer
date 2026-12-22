import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import { view, type SwbDescription } from "../../../../test/support/build-swb";
import type { TextMeasurer } from "../../text/measure";
import { readExtraAttributes } from "../resources/attributes";
import { createPreviewContext } from "../resources/resources";
import type { Shape } from "../types";
import type { Limit } from "../widget";
import { widgetFor } from "../widgets";

/** Every letter is half as wide as the text is high. */
const advance: TextMeasurer["advance"] = (text, { size }) => Array.from(text).length * size * 0.5;
const measurer: TextMeasurer = { advance, ink: advance };

const APP: SwbDescription = { info: { colors: { accent: 0xffff4081 | 0 } } };

/** Measures and draws a view that may be as large as `room` says. */
function show(convert: string, inject = "", room: [number, number] = [360, 640]) {
  const project = buildProject({
    ...APP,
    layouts: { "main.xml": [view("CalendarView", "it", { convert, inject })] },
  });
  const node = project.layouts["main.xml"]!.views[0]!;
  const attributes = readExtraAttributes(node).all;
  const input = { view: node, attributes, context: createPreviewContext(project, measurer) };
  const widget = widgetFor(node)!;
  const [width, height] = room.map((size): Limit => ({ mode: "atMost", size }));
  const size = widget.measure(input, width!, height!);
  const shapes = widget.draw(input, size.width, size.height);
  return { size: [size.width, size.height], shapes, texts: textsIn(shapes) };
}

type TextShape = Extract<Shape, { kind: "text" }>;

function textsIn(shapes: Shape[]): TextShape[] {
  return shapes.filter((shape) => shape.kind === "text");
}

const wordsOf = (texts: TextShape[]) => texts.map(({ text }) => text).join(" ");

const placeOf = (texts: TextShape[], wanted: string) => {
  const { x, y } = texts.find(({ text }) => text === wanted)!;
  return { x, y };
};

describe("a calendar", () => {
  it("shows a whole month with a chosen day", () => {
    const { size, shapes, texts } = show("CalendarView");

    expect(size).toEqual([348, 338]);
    expect(wordsOf(texts)).toBe(
      "January 2026 S M T W T F S 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 " +
        "25 26 27 28 29 30 31",
    );
    // The first of January is a Thursday, the fifth day of a week that starts on Sunday.
    expect(placeOf(texts, "1").x).toBe(20 + 4.5 * 44);
    expect(shapes).toContainEqual(
      expect.objectContaining({ kind: "rect", x: 198, y: 98, radius: 20, fill: "#ff4081" }),
    );
  });

  it("can start its weeks on another day", () => {
    const { texts } = show("CalendarView", 'android:firstDayOfWeek="2"');

    expect(texts[1]).toMatchObject({ text: "M" });
    expect(placeOf(texts, "1").x).toBe(20 + 3.5 * 44);
    expect(placeOf(texts, "5").x).toBe(20 + 0.5 * 44);
    expect(placeOf(texts, "5").y).toBeGreaterThan(placeOf(texts, "4").y);
  });

  it("moves its rows together when it has less room", () => {
    const low = show("CalendarView", "", [360, 200]);

    expect(low.size).toEqual([348, 200]);
    expect(placeOf(low.texts, "31").y).toBeLessThan(200);
    expect(show("CalendarView", "", [360, 40]).texts).toEqual([]);
  });
});

describe("a date picker", () => {
  it("has the chosen day above the month", () => {
    const { size, shapes, texts } = show("DatePicker");

    expect(size[0]).toBe(348);
    expect(size[1]).toBeCloseTo(430.6, 1);
    expect(wordsOf(texts)).toMatch(/^2026 Thu, Jan 1 January 2026 S M T/);
    expect(shapes[0]).toMatchObject({ kind: "rect", x: 0, y: 0, width: 348, fill: "#ff4081" });
  });
});

describe("a time picker", () => {
  it("has the time above a clock", () => {
    const { size, shapes, texts } = show("TimePicker");

    expect(size).toEqual([360, 388]);
    expect(wordsOf(texts)).toBe("10 : 10 AM PM 1 2 3 4 5 6 7 8 9 10 11 12");
    expect(shapes[0]).toMatchObject({ kind: "rect", width: 360, height: 100, fill: "#ff4081" });
    const twelve = placeOf(texts, "12");
    const six = placeOf(texts, "6");
    expect(twelve.x).toBeCloseTo(180, 2);
    expect(six.x).toBeCloseTo(180, 2);
    expect(six.y - twelve.y).toBeCloseTo(2 * 90, 2);
  });
});

describe("a clock with hands", () => {
  it("is round and shows ten past ten", () => {
    const { size, shapes } = show("AnalogClock", "", [200, 640]);

    expect(size).toEqual([200, 200]);
    expect(shapes[0]).toMatchObject({ kind: "rect", width: 200, height: 200, radius: 100 });
    const lines = shapes.filter((shape) => shape.kind === "path");
    expect(lines).toHaveLength(12 + 2);
    // The short hand points up to the left, and the long one up to the right.
    expect(lines[12]).toMatchObject({ x: 100, y: 100, d: expect.stringMatching(/^M0 0L-\S+ -/) });
    expect(lines[13]).toMatchObject({ x: 100, y: 100, d: expect.stringMatching(/^M0 0L\d\S* -/) });
  });

  it("is never larger than the picture of its dial", () => {
    expect(show("AnalogClock", "", [600, 900]).size).toEqual([380, 380]);
  });
});
