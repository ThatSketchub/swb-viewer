import { describe, expect, it } from "vitest";

import { canEndWithoutReturn } from "./fallback-return";

describe("canEndWithoutReturn", () => {
  it.each([
    ["nothing", ""],
    ["a comment", "// return true;\n"],
    ["an if without else", "if (isOpen) {\nreturn true;\n}"],
    ["an if with only one return", "if (isOpen) {\nreturn true;\n} else {\n}"],
    ["a switch without default", "switch (_id) {\ncase 1:\nreturn true;\n}"],
    ["a switch that can break", "switch (_id) {\ncase 1:\nbreak;\ndefault:\nreturn true;\n}"],
    [
      "a break before the return",
      "switch (_id) {\ndefault:\nif (isOpen) {\nbreak;\n}\nreturn true;\n}",
    ],
    [
      "a break in only one part of an if",
      "switch (_id) {\ndefault:\nif (isOpen) {\nbreak;\n} else {\nreturn true;\n}\n}",
    ],
    [
      "a branch that goes on in the next one",
      "switch (_id) {\ncase 1:\nif (isOpen) return true;\ndefault:\nreturn true;\n}",
    ],
    ["a switch whose last branch is empty", "switch (_id) {\ncase 1:\nreturn true;\ndefault:\n}"],
  ])("is true for %s", (_name, script) => {
    expect(canEndWithoutReturn(script)).toBe(true);
  });

  it.each([
    ["a return", "return true;"],
    ["a return with a text that looks like code", "return (\"} if (\") + '}';"],
    ["a return in a block", "{\nreturn true;\n}"],
    ["an if with two returns", "if (isOpen) {\nreturn true;\n} else {\nreturn false;\n}"],
    [
      "a chain of conditions",
      "if (isOpen) return true;\nelse if (isNew) return false;\nelse return true;",
    ],
    [
      "a switch where every branch returns",
      "switch (_id) {\ncase 1:\ncase 2:\nreturn true;\ndefault:\nreturn false;\n}",
    ],
  ])("is false for %s", (_name, script) => {
    expect(canEndWithoutReturn(script)).toBe(false);
  });

  it("does not mix up a break in a switch with the switch around it", () => {
    const inner = (code: string) => `switch (_day) {\ndefault:\n${code}\n}`;
    const script = (code: string) => `switch (_id) {\ndefault:\n${inner(code)}\nreturn true;\n}`;

    expect(canEndWithoutReturn(script("break;"))).toBe(false);
    expect(canEndWithoutReturn(inner(inner("return true;")))).toBe(false);
    expect(canEndWithoutReturn(inner(inner("break;")))).toBe(true);
  });

  it("takes other statements inside of a block as ones that go on", () => {
    expect(canEndWithoutReturn("if (isOpen) {\ncount++;\n} else {\nreturn true;\n}")).toBe(true);
    expect(canEndWithoutReturn("{\nfor (;;) {\nbreak;\n}\nreturn true;\n}")).toBe(false);
  });

  it.each([
    ["other statements", "count++;"],
    ["other statements behind an if", "if (isOpen) {\nreturn true;\n}\ncount++;"],
    ["a loop", "while (isOpen) {\n}"],
    ["a loop with its condition at the end", "do {\ncount++;\n} while (isOpen);"],
    ["a try", "try {\nreturn true;\n} catch (Exception e) {\n} finally {\n}"],
    ["an open bracket", "if (isOpen) {"],
    ["one bracket too many", "}"],
    ["an open text", 'return "true;'],
    ["an open comment", "/* return true;"],
    ["a comment that swallows the bracket behind the script", "if (isOpen) {\n}\n// the end"],
    ["a branch that has no name", "switch (_id) {\nreturn true;\n}"],
  ])("leaves %s alone", (_name, script) => {
    expect(canEndWithoutReturn(script)).toBe(false);
  });

  it("does not run out of space for code that is inside of itself too often", () => {
    const script = `${"if (isOpen) {\n".repeat(50_000)}${"}\n".repeat(50_000)}`;

    expect(canEndWithoutReturn(script)).toBe(false);
  });
});
