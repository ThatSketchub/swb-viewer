/**
 * The positions where a text stands in another one, one after the other.
 *
 * `indexOf` compares from the beginning again after every near miss. With texts that repeat
 * themselves, that can take minutes, and here both texts can come from a stranger. So this
 * remembers how much of the wanted text a near miss already has (Knuth, Morris and Pratt).
 */
export function* positionsOf(wanted: string, text: string): Generator<number> {
  if (wanted === "") return;
  const lengths = repeatedStarts(wanted);
  let matched = 0;
  for (let at = 0; at < text.length; at++) {
    matched = extendMatch(wanted, lengths, matched, text.charCodeAt(at));
    if (matched < wanted.length) continue;
    yield at + 1 - matched;
    matched = 0;
  }
}

/** For every start of a text: how long its longest end is with which it also starts. */
function repeatedStarts(text: string): Int32Array {
  const lengths = new Int32Array(text.length);
  for (let at = 1; at < text.length; at++) {
    lengths[at] = extendMatch(text, lengths, lengths[at - 1]!, text.charCodeAt(at));
  }
  return lengths;
}

/** How many letters match after the next one, when `matched` letters did before it. */
function extendMatch(wanted: string, lengths: Int32Array, matched: number, letter: number): number {
  let length = matched;
  while (length > 0 && wanted.charCodeAt(length) !== letter) length = lengths[length - 1]!;
  return wanted.charCodeAt(length) === letter ? length + 1 : 0;
}
