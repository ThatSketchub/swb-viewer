import { expect } from "vitest";

/**
 * In milliseconds. The work in these tests takes a good computer two seconds at most, and a computer of
 * GitHub several times as long. A search that starts again at every letter would need far more than
 * this, even on a good one.
 */
const LONG = 20_000;

/** For work on texts of strangers, who could make them as long and as difficult as they like. */
export function expectQuick(work: () => void): void {
  const start = performance.now();
  work();
  expect(performance.now() - start).toBeLessThan(LONG);
}
