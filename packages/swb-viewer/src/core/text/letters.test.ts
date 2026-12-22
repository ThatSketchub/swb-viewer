import { afterEach, expect, test, vi } from "vitest";
import { splitLetters } from "./letters";

afterEach(() => vi.unstubAllGlobals());

test("a letter keeps its marks, and an emoji all its parts", () => {
  expect(splitLetters("ae\u0301")).toEqual(["a", "e\u0301"]);
  expect(splitLetters("\u{1F468}\u200d\u{1F33E}!")).toEqual(["\u{1F468}\u200d\u{1F33E}", "!"]);
});

test("without help from the browser, no character is cut in two", () => {
  vi.stubGlobal("Intl", {});

  expect(splitLetters("a\u{1F331}").join("|")).toBe("a|\u{1F331}");
});
