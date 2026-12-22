import { expect, test } from "vitest";

import { isRightToLeft, markDirectionLetters } from "./direction";

test("letters that turn the reading direction become visible", () => {
  expect(markDirectionLetters("pay \u202e001$ ot\u202c now")).toBe(
    "pay [U+202E]001$ ot[U+202C] now",
  );
  expect(markDirectionLetters("\u2066a\u2069")).toBe("[U+2066]a[U+2069]");
});

test("ordinary text stays as it is, also from right to left", () => {
  expect(markDirectionLetters("שלום and مرحبا")).toBe("שלום and مرحبا");
});

test("the first letter that has a direction decides about the whole paragraph", () => {
  expect(isRightToLeft("1. שלום and more")).toBe(true);
  expect(isRightToLeft("Hello مرحبا")).toBe(false);
  expect(isRightToLeft("123 !")).toBe(false);
});
