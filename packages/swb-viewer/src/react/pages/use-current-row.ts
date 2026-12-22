import { useEffect, useRef, type RefObject } from "react";

import { reveal } from "../ui/hooks";

/**
 * For the element around the rows of a list. The list scrolls to its current row when it opens and
 * when another row becomes the current one. `current` names that row. A row that only comes back,
 * for example after a search, moves nothing.
 */
export function useCurrentRow<T extends HTMLElement>(current: string | null): RefObject<T | null> {
  const list = useRef<T>(null);
  useEffect(() => {
    if (current !== null) reveal(list.current?.querySelector("[aria-current]"));
  }, [current]);
  return list;
}
