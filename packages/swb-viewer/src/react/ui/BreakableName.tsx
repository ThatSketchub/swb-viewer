import { Fragment } from "react";

/** A text that is longer than this is no name from code. */
const LONGEST_NAME = 200;

/**
 * A name from code, such as `overScrollMode`, `@drawable/ic_search` or `center|top`. When it needs a
 * second line, it breaks in front of a capital letter or behind one of `_`, `/`, `.` and `|`, and not
 * in the middle of a word.
 */
export function BreakableName({ name }: { name: string }) {
  return partsOfName(name).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}

export function partsOfName(name: string): string[] {
  if (name.length > LONGEST_NAME) return [name];
  // Several capital letters in a row, as in "URL", stay together.
  return name.match(/[_/.|]+|(?:[A-Z]+|[^A-Z_/.|])[^A-Z_/.|]*[_/.|]*/g) ?? [];
}
