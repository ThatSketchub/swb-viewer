import { describe, expect, it } from "vitest";

import { createCodeMarks } from "../marks";
import { formatTemplate, type FormatProblem } from "./string-format";

describe("formatTemplate", () => {
  it.each<[template: string, values: string[], text: string]>([
    ["%s.setText(%s);", ["title", '"Hi"'], 'title.setText("Hi");'],
    ["%2$s.put(%1$s, %1$s);", ["key", "map"], "map.put(key, key);"],
    // A place with a number does not use up a value for the ones without.
    ["%2$s %s %s", ["a", "b"], "b a b"],
    ["no place", ["unused"], "no place"],
    ["", [], ""],
  ])("puts values into %j", (template, values, text) => {
    expect(formatTemplate(template, values)).toEqual({ isComplete: true, text });
  });

  it.each<[template: string, text: string]>([
    ["100%%", "100%"],
    ["a%nb", "a\nb"],
    ["[%6s]", "[  Fern]"],
    ["[%-6s]", "[Fern  ]"],
    ["[%2s]", "[Fern]"],
    ["[%.2s]", "[Fe]"],
    ["[%1$-4.2s]", "[Fe  ]"],
    ["%S", "FERN"],
    // Java takes every text for true.
    ["%b", "true"],
  ])("knows the form %j", (template, text) => {
    expect(formatTemplate(template, ["Fern"])).toEqual({ isComplete: true, text });
  });

  it.each<[template: string, problem: FormatProblem]>([
    ["%s, %s and %s", { kind: "missingValue", needed: 3 }],
    ["%7$s", { kind: "missingValue", needed: 7 }],
    ["%d", { kind: "unknownPlace", place: "%d" }],
    ["%1$.2f", { kind: "unknownPlace", place: "%1$.2f" }],
    ["100% of %s", { kind: "unknownPlace", place: "% o" }],
    ["%s is 5 %", { kind: "unknownPlace", place: "%" }],
    ["%05s", { kind: "unknownPlace", place: "%05s" }],
    ["%-s", { kind: "unknownPlace", place: "%-s" }],
    ["%0$s", { kind: "unknownPlace", place: "%0$s" }],
  ])("says what is wrong with %j", (template, problem) => {
    expect(formatTemplate(template, ["Fern"])).toEqual({ isComplete: false, problem });
  });

  it("does not count marks when it makes a value wider", () => {
    const marks = createCodeMarks();
    const result = formatTemplate("[%6s]", [marks.block("s", "1", "Fern")]);

    expect(result.isComplete && marks.finish(result.text)).toEqual({
      text: "[  Fern]",
      spans: [{ kind: "block", script: "s", id: "1", start: 3, end: 7 }],
    });
  });

  it("gives up when the text would get too long", () => {
    const template = "%1$s".repeat(10_000);

    expect(formatTemplate(template, ["x".repeat(100_000)])).toEqual({
      isComplete: false,
      problem: { kind: "tooLong" },
    });
  });
});
