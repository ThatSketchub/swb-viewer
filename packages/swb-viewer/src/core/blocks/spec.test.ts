import { describe, expect, it } from "vitest";
import { splitSpec, type SpecToken } from "./spec";

const label = (text: string): SpecToken => ({ kind: "label", text });
const field = (type: "b" | "d" | "s" | "m", name = ""): SpecToken => ({
  kind: "field",
  type,
  name,
});

describe("splitSpec", () => {
  it("splits a text into words and values", () => {
    expect(splitSpec("if %b then")).toEqual([label("if"), field("b"), label("then")]);
    expect(splitSpec("Finish Activity")).toEqual([label("Finish"), label("Activity")]);
    expect(splitSpec("repeat %d")).toEqual([label("repeat"), field("d")]);
  });

  it("keeps the names of menus and values", () => {
    expect(splitSpec("%m.textview setText %s")).toEqual([
      field("m", "textview"),
      label("setText"),
      field("s"),
    ]);
    expect(splitSpec("add source directly %s.inputOnly")).toEqual([
      label("add"),
      label("source"),
      label("directly"),
      field("s", "inputOnly"),
    ]);
    expect(splitSpec("show %m.listview.list %d.position")).toEqual([
      label("show"),
      field("m", "listview.list"),
      field("d", "position"),
    ]);
  });

  it("takes a percent sign without a known letter for a word", () => {
    expect(splitSpec("%d % %d")).toEqual([field("d"), label("%"), field("d")]);
    expect(splitSpec("100 %")).toEqual([label("100"), label("%")]);
    expect(splitSpec("%x")).toEqual([label("%x")]);
  });

  it("starts a value in the middle of a word, and drops a character that is stuck to its end", () => {
    expect(splitSpec("(%d, %s)")).toEqual([label("("), field("d"), field("s")]);
    expect(splitSpec("a%s%d")).toEqual([label("a"), field("s"), field("d")]);
  });

  it("ends a value at a question mark or a minus sign", () => {
    expect(splitSpec("is %b? yes")).toEqual([label("is"), field("b"), label("?"), label("yes")]);
    expect(splitSpec("%d-%d")).toEqual([field("d"), label("-"), field("d")]);
    expect(splitSpec("well-known what?")).toEqual([label("well-known"), label("what?")]);
  });

  it("takes the character after a backslash as it is", () => {
    expect(splitSpec("100\\% done")).toEqual([label("100%"), label("done")]);
    expect(splitSpec("two\\ words")).toEqual([label("two words")]);
    expect(splitSpec("back\\\\slash")).toEqual([label("back\\slash")]);
    expect(splitSpec("end\\")).toEqual([label("end\\")]);
  });

  it("takes a word of any length", () => {
    const longest = "a".repeat(10_000_000);
    expect(splitSpec(`%${longest} ${longest}`)).toEqual([label(`%${longest}`), label(longest)]);
  });

  it("ignores more than one space, and spaces at the ends", () => {
    expect(splitSpec("  a   %s  ")).toEqual([label("a"), field("s")]);
    expect(splitSpec("")).toEqual([]);
    expect(splitSpec("   ")).toEqual([]);
  });
});
