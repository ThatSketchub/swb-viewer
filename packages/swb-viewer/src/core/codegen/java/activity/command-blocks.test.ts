import { describe, expect, it } from "vitest";

import type { CodeSpan, GeneratedFile } from "../../types";
import { runCommandBlocks } from "./command-blocks";

const JAVA_COMMAND = [
  "/*-JX4UA2y_f1OckjjvxWI.bQwRei-sLEsBmds7ArsRfi0xSFEP3Php97kjdMCs5ed",
  "BpWI8U4flOpx8Ke66QTlZYBA_NEusQ7BN-D0wvZs7ArsRfi0.EP3Php97kjdMCs*/",
];
const XML_COMMAND = [
  "/*AXAVajPNTpbJjsz-NGVTp08YDzfI-04kA7ZsuCl4GHqTQQiuWL45sV6Vf4gwK",
  "Ui5_PNTJb21WO6OuGwQ3psk3su1LIvyXo_OAol-kVQBC5jtN_DcPLaRCJ0yXp*/",
];

const CODE = ["class Main {", "\tint first;", "\tint second;", "}"];

/** The comment that a command block leaves in the code. */
function command(...lines: string[]): string[] {
  const [first = "", last = ""] = JAVA_COMMAND;
  return [first, ...lines, last];
}

function fileOf(lines: string[], spans: CodeSpan[] = []): GeneratedFile {
  return {
    path: "app/src/main/java/com/example/Main.java",
    language: "java",
    text: lines.join("\n"),
    spans,
  };
}

/** The code after the commands in it have run. */
function run(...lines: string[]): string[] {
  const [head = "", ...rest] = CODE;
  return runCommandBlocks(fileOf([head, ...lines, ...rest])).text.split("\n");
}

describe("runCommandBlocks", () => {
  it("leaves code without commands as it is", () => {
    const file = fileOf(CODE);

    expect(runCommandBlocks(file)).toEqual(file);
  });

  it("adds, replaces and removes lines", () => {
    expect(run(...command('>["first"]', ">0", ">0", ">0", ">add", "\tint third;"))).toEqual([
      "class Main {",
      "\tint first;",
      "\tint third;",
      "\tint second;",
      "}",
    ]);
    expect(run(...command('>["class"]', ">1", ">0", ">0", ">replace", "\tlong first;"))).toEqual([
      "class Main {",
      "\tlong first;",
      "\tint second;",
      "}",
    ]);
  });

  it("replaces words everywhere", () => {
    expect(run(...command('>["int"]', ">0", ">0", ">0", ">find-replace", "long"))).toEqual([
      "class Main {",
      "\tlong first;",
      "\tlong second;",
      "}",
    ]);
  });

  it("finds a text with a tab and a word without quotes", () => {
    for (const reference of ['>["\tint first"]', ">[first]"]) {
      expect(run(...command(reference, ">0", ">0", ">0", ">replace", "\t// gone"))).toEqual([
        "class Main {",
        "\t// gone",
        "\tint second;",
        "}",
      ]);
    }
  });

  it("does nothing when one of the commands is damaged, but takes the comments out", () => {
    const good = command('>["int"]', ">0", ">0", ">0", ">find-replace", "long");

    expect(run(...good, ...command('>["int"]', ">two", ">0", ">0", ">add", "x"))).toEqual(CODE);
    expect(run(...good, ...command(">int", ">0", ">0", ">0", ">add", "x"))).toEqual(CODE);
    expect(run(...good, ...command())).toEqual(CODE);
  });

  it("takes out the commands for XML files", () => {
    const [first = "", last = ""] = XML_COMMAND;

    expect(run(first, '>["TextView"]', ">0", ">0", ">0", ">add", "main.xml", last)).toEqual(CODE);
  });

  it("takes out everything behind a command that has no end", () => {
    expect(run(JAVA_COMMAND[0]!, '>["int"]')).toEqual(["class Main {", ""]);
  });

  it("moves the spans along with their code", () => {
    const lines = [...command('>["first"]', ">0", ">0", ">0", ">insert", "\tint zero;"), ...CODE];
    const start = lines.join("\n").indexOf("int second;");
    const span = { kind: "block", script: "onCreate_initializeLogic", id: "10" } as const;
    const file = fileOf(lines, [{ ...span, start, end: start + "int second;".length }]);

    const { text, spans } = runCommandBlocks(file);
    expect(spans.map((moved) => text.slice(moved.start, moved.end))).toEqual(["int second;"]);
  });

  it("does nothing when a command ends before all its settings", () => {
    const cut = command('>["second"]', ">0", ">0", ">0");
    const complete = command('>["second"]', ">0", ">0", ">0", ">add", "\tint third;");

    expect(run(...cut, ...complete)).toEqual(CODE);
    expect(run(...complete)).toContain("\tint third;");
  });
});
