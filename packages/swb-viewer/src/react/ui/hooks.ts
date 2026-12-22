import { useCallback, useEffect, useRef, useState, type RefCallback, type RefObject } from "react";

export interface ElementSize {
  width: number;
  height: number;
}

/** Follows the size of an element. `null` until the element is on the page. */
export function useElementSize<T extends Element>(): [RefCallback<T>, ElementSize | null] {
  const [size, setSize] = useState<ElementSize | null>(null);
  const observer = useRef<ResizeObserver | null>(null);

  const ref = useCallback((element: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!element) return;
    const update = (width: number, height: number) => {
      // An element that is not shown has no size yet.
      if (width === 0) return;
      setSize((last) =>
        last?.width === width && last.height === height ? last : { width, height },
      );
    };
    observer.current = new ResizeObserver(([entry]) => {
      if (entry) update(entry.contentRect.width, entry.contentRect.height);
    });
    observer.current.observe(element);
    update(element.clientWidth, element.clientHeight);
  }, []);

  return [ref, size];
}

/**
 * Whether the visitor's system prefers dark colors. `null` until that is known, because a server
 * that writes the page cannot know it.
 */
export function useSystemDark(): boolean | null {
  const [isDark, setIsDark] = useState<boolean | null>(null);
  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setIsDark(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isDark;
}

/**
 * Whether an element is in the visible area, or close to it, for things that are only made then. It
 * stays true after that. `margin` is a CSS length, or one for above and below and one for the sides.
 */
export function useIsNear<T extends Element>(margin: string): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [isNear, setIsNear] = useState(false);
  useEffect(() => {
    if (!ref.current || isNear) return;
    // The margin only counts at the edges of the element that scrolls, so the browser has to know it.
    const root = scrollerAround(ref.current);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setIsNear(true);
      },
      { root, rootMargin: margin },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [margin, isNear]);
  return [ref, isNear];
}

function scrollerAround(element: Element): Element | null {
  let around = element.parentElement;
  while (around && !/auto|scroll/.test(getComputedStyle(around).overflowY)) {
    around = around.parentElement;
  }
  return around;
}

/**
 * Whether something is open on top of a place. It closes when the place below it changes, for example
 * because the visitor went back in the history of the browser.
 */
export function useOpenOn(place: string): [boolean, (isOpen: boolean) => void] {
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  // Forgotten at once, so that it does not open again when the visitor comes back.
  if (openedOn !== null && openedOn !== place) setOpenedOn(null);
  return [openedOn === place, (isOpen) => setOpenedOn(isOpen ? place : null)];
}

/**
 * Calls a function when the visitor asks to close what lies on top, for as long as `isActive` is
 * true. That is the Escape key, and also Back on Android in browsers with a `CloseWatcher`.
 */
export function useCloseRequest(isActive: boolean, onClose: () => void): void {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    if (!isActive) return;
    if (typeof CloseWatcher === "function") {
      const watcher = new CloseWatcher();
      watcher.addEventListener("close", () => latest.current());
      return () => watcher.destroy();
    }
    const listen = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      // A dialog around the viewer stays open.
      event.preventDefault();
      latest.current();
    };
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, [isActive]);
}

/** Scrolls the list around an element until the element shows. Nothing outside of the viewer moves. */
export function reveal(element: Element | null | undefined): void {
  const box = element?.closest(".swb-side, .swb-sidebar, .swb-sheet-body");
  if (!element || !box) return;
  const inside = element.getBoundingClientRect();
  const outside = box.getBoundingClientRect();
  if (inside.top < outside.top) box.scrollTop += inside.top - outside.top - 8;
  else if (inside.bottom > outside.bottom) box.scrollTop += inside.bottom - outside.bottom + 8;
}
