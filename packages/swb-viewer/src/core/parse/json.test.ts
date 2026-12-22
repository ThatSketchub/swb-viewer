import { describe, expect, it } from "vitest";
import {
  color,
  flag,
  integer,
  isObject,
  number,
  parseJson,
  text,
  textMap,
  textOrNull,
} from "./json";

describe("values of the wrong kind", () => {
  const odd = [undefined, null, [], {}, () => 1];

  it("count as missing", () => {
    for (const value of odd) {
      expect(text(value, "fallback")).toBe("fallback");
      expect(textOrNull(value)).toBeNull();
      expect(number(value, 7)).toBe(7);
      expect(integer(value, 7)).toBe(7);
      expect(color(value, 7)).toBe(7);
      expect(flag(value, true)).toBe(true);
      expect(textMap(value)).toEqual({});
    }
    expect(number(Number.NaN, 7)).toBe(7);
    expect(number("Infinity", 7)).toBe(7);
    expect(number(" ", 7)).toBe(7);
    expect(number("12 dp", 7)).toBe(7);
  });

  it("are read when their meaning is clear", () => {
    expect(text(12)).toBe("12");
    expect(text(false)).toBe("false");
    expect(number(" -1.5 ")).toBe(-1.5);
    expect(integer(2.9)).toBe(2);
    expect(integer(-2.9)).toBe(-2);
    expect(flag(1, false)).toBe(true);
    expect(flag(0, true)).toBe(false);
  });
});

describe("color", () => {
  it("is a signed number with 32 bits, however it is written", () => {
    expect(color(-14575885)).toBe(-14575885);
    expect(color(parseJson("-1.4575885E7"))).toBe(-14575885);
    expect(color(0xff2196f3)).toBe(-14575885);
    expect(color("-14575885")).toBe(-14575885);
  });
});

describe("parseJson", () => {
  it("gives nothing for damaged JSON", () => {
    expect(parseJson('{"a":1')).toBeUndefined();
    expect(parseJson("")).toBeUndefined();
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
  });

  it("has no halves of letters", () => {
    const pairs: [json: string, value: string][] = [
      ["\\ud83c\\udf31", "🌱"],
      ["\\uD83C\\uDF31", "🌱"],
      ["a\\ud83c", "a\ufffd"],
      ["\\udf31b", "\ufffdb"],
      ["\\udf31\\ud83c", "\ufffd\ufffd"],
      ["\\ud83c\\ud83c\\udf31", "\ufffd🌱"],
      ["\\\\ud83c", "\\ud83c"],
      ["\\\\\\ud83c", "\\\ufffd"],
      ["\\u00e9\\n", "é\n"],
    ];
    for (const [json, value] of pairs) {
      expect(parseJson(`"${json}"`), json).toBe(value);
      expect(parseJson(`{"${json}":1}`), json).toEqual({ [value]: 1 });
    }
  });
});

describe("isObject", () => {
  it("does not take a list or null for an object", () => {
    expect([{}, [], null, "a", 1].map(isObject)).toEqual([true, false, false, false, false]);
  });
});

describe("textMap", () => {
  it("has no names of its own", () => {
    const map = textMap(parseJson('{"__proto__":"a","min_sdk":21,"nested":{}}'));
    expect(Object.entries(map)).toEqual([
      ["__proto__", "a"],
      ["min_sdk", "21"],
      ["nested", ""],
    ]);
    expect(map.toString).toBeUndefined();
  });
});
