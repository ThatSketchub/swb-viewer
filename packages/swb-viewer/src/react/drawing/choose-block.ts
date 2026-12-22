/** Choosing the blocks of a script with the keyboard. */
import type { PlacedBlock } from "../../core/blocks/layout";

/** What the keys do, for screen readers. */
export const KEYS_DESCRIPTION =
  "Press Enter or the up and down arrow keys to choose a block. Press Escape to clear the choice.";

/**
 * The place of the block that a key leads to, in the order of the script. `null` clears the choice,
 * and `undefined` is for a key that does nothing here.
 */
export function blockForKey(
  key: string,
  blockCount: number,
  selected: number | null,
  firstVisible: () => number,
): number | null | undefined {
  if (key === "Escape") return selected === null ? undefined : null;
  const isArrow = key === "ArrowDown" || key === "ArrowUp";
  if (blockCount === 0 || !(isArrow || key === "Enter")) return undefined;
  if (selected === null) return firstVisible();
  if (!isArrow) return undefined;
  const next = selected + (key === "ArrowDown" ? 1 : -1);
  return Math.min(blockCount - 1, Math.max(0, next));
}

/** The words of a block and of the values in it, for screen readers. */
export function describeBlock(blocks: readonly PlacedBlock[], index: number): string {
  const block = blocks[index];
  if (!block) return "";
  const words = wordsOf(block);
  // The values of a block come right after it.
  for (let next = index + 1; next < blocks.length; next++) {
    const value = blocks[next]!;
    if (!isValue(value) || value.x > block.x + block.width) break;
    words.push(...wordsOf(value));
  }
  const text = words
    .sort((a, b) => a.x - b.x)
    .map((word) => word.text.trim())
    .filter((word) => word !== "")
    .join(" ");
  return `Block ${index + 1} of ${blocks.length}: ${text}`;
}

const isValue = ({ shape }: PlacedBlock) =>
  shape === "boolean" || shape === "number" || shape === "rectangle";

function wordsOf({ x, labels, fields }: PlacedBlock): { x: number; text: string }[] {
  // The word "else" stands further down.
  const firstRow = labels.filter((label) => label.y === labels[0]!.y);
  return [
    ...firstRow.map((label) => ({ x: x + label.x, text: label.text })),
    ...fields.map((field) => ({
      x: x + field.x,
      text: field.texts.map(({ text }) => text).join(""),
    })),
  ];
}
