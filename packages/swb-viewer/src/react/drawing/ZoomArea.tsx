import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { IconButton } from "../ui/controls";

interface ZoomAreaProps {
  /** What is inside, for screen readers. */
  label: string;
  scale: number;
  onScale(scale: number): void;
  children: ReactNode;
  /** Buttons for the lower right corner, one above the other. */
  tools?: ReactNode;
}

/** No drawing gets smaller than this, also when it has to fit into a small place at the start. */
export const MIN_SCALE = 0.3;
const MAX_SCALE = 4;
const STEP = 1.25;
/** A pointer that moves less than this many pixels is a click. */
const CLICK_DISTANCE = 4;

const limit = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** A point of the drawing, and the place in the window where it has to be after a zoom. */
interface Anchor {
  /** Parts of the width and the height of the drawing, from 0 to 1. */
  across: number;
  down: number;
  clientX: number;
  clientY: number;
}

const drawingIn = (area: HTMLElement) => area.firstElementChild?.firstElementChild;

function anchorAt(area: HTMLElement, clientX: number, clientY: number): Anchor | null {
  const box = drawingIn(area)?.getBoundingClientRect();
  if (!box || box.width === 0 || box.height === 0) return null;
  const across = (clientX - box.left) / box.width;
  const down = (clientY - box.top) / box.height;
  return { across, down, clientX, clientY };
}

function anchorInMiddle(area: HTMLElement): Anchor | null {
  const box = area.getBoundingClientRect();
  return anchorAt(area, box.left + area.clientWidth / 2, box.top + area.clientHeight / 2);
}

function scrollToAnchor(area: HTMLElement, { across, down, clientX, clientY }: Anchor): void {
  const box = drawingIn(area)?.getBoundingClientRect();
  if (!box) return;
  area.scrollLeft += box.left + across * box.width - clientX;
  area.scrollTop += box.top + down * box.height - clientY;
}

/** What a drawing does with the keys while the surface around it has the focus. */
interface SurfaceKeys {
  /** For screen readers. */
  description: string;
  onKey(event: KeyboardEvent<HTMLElement>): void;
}

const SurfaceKeysContext = createContext<(keys: SurfaceKeys | null) => void>(() => {});

/**
 * Lets a drawing answer the keys that are pressed while the surface around it has the focus.
 * Without a description it does not listen.
 */
export function useSurfaceKeys(description: string | null, onKey: SurfaceKeys["onKey"]): void {
  const setKeys = useContext(SurfaceKeysContext);
  const latest = useRef(onKey);
  useEffect(() => {
    latest.current = onKey;
  });
  useEffect(() => {
    if (description === null) return;
    setKeys({ description, onKey: (event) => latest.current(event) });
    return () => setKeys(null);
  }, [description, setKeys]);
}

/**
 * A surface that can be moved and zoomed. The browser does the moving, because it scrolls smoothly
 * on every device. Zooming works with Ctrl and the mouse wheel, with two fingers, and with
 * `ZoomButtons`.
 */
export function ZoomArea({ label, scale, onScale, children, tools }: ZoomAreaProps) {
  const area = useRef<HTMLDivElement>(null);
  const [keys, setKeys] = useState<SurfaceKeys | null>(null);
  const descriptionId = useId();

  /** The scale that is drawn now. */
  const drawn = useRef(scale);
  /** The newest scale that was asked for. Quick steps can come before the last one is drawn. */
  const wanted = useRef(scale);
  /** What stays in its place when the wanted scale is drawn. Without one, it is the middle. */
  const anchor = useRef<Anchor | null>(null);
  const middle = useRef<Anchor | null>(null);
  const latestOnScale = useRef(onScale);
  useEffect(() => {
    latestOnScale.current = onScale;
  });

  const zoomAt = useCallback((next: number, at: Anchor | null) => {
    const to = limit(next);
    if (to !== wanted.current) {
      anchor.current = at;
      wanted.current = to;
      latestOnScale.current(to);
    } else if (area.current && at && !anchor.current) {
      // Two fingers that keep their distance only move the drawing.
      scrollToAnchor(area.current, at);
    }
  }, []);

  useLayoutEffect(() => {
    wanted.current = scale;
    if (!area.current || scale === drawn.current) return;
    drawn.current = scale;
    const at = anchor.current ?? middle.current;
    anchor.current = null;
    if (at) scrollToAnchor(area.current, at);
  }, [scale]);

  // The middle is only measured when it can have changed: here, and after scrolling. Measuring it
  // after every render would make the browser lay out a long script twice.
  const measureMiddle = useCallback(() => {
    if (area.current && !anchor.current) middle.current = anchorInMiddle(area.current);
  }, []);
  useEffect(() => {
    const content = area.current?.firstElementChild;
    if (!area.current || !content) return;
    const observer = new ResizeObserver(measureMiddle);
    observer.observe(area.current);
    observer.observe(content);
    return () => observer.disconnect();
  }, [measureMiddle]);

  useGestures(area, wanted, zoomAt);

  return (
    <div className="swb-zoom">
      <div
        className="swb-zoom-area"
        ref={area}
        tabIndex={0}
        role="region"
        aria-label={label}
        aria-describedby={keys ? descriptionId : undefined}
        onPointerDown={dragToScroll}
        onScroll={measureMiddle}
        onKeyDown={(event) => {
          if (event.target === event.currentTarget) keys?.onKey(event);
        }}
      >
        <div className="swb-zoom-content">
          <SurfaceKeysContext.Provider value={setKeys}>{children}</SurfaceKeysContext.Provider>
        </div>
      </div>
      {keys && (
        <p id={descriptionId} hidden>
          {keys.description}
        </p>
      )}
      {tools && <div className="swb-zoom-tools">{tools}</div>}
    </div>
  );
}

interface ZoomButtonsProps {
  scale: number;
  onScale(scale: number): void;
  /** The scale that the middle button goes back to. */
  startScale: number;
  /** Whether the buttons stand next to each other, and not one above the other. */
  isRow?: boolean;
}

export function ZoomButtons({ scale, onScale, startScale, isRow }: ZoomButtonsProps) {
  const larger = (
    <IconButton
      className="swb-zoom-step"
      icon="plus"
      label="Make larger"
      disabled={scale >= MAX_SCALE}
      onClick={() => onScale(limit(scale * STEP))}
    />
  );
  const smaller = (
    <IconButton
      className="swb-zoom-step"
      icon="minus"
      label="Make smaller"
      disabled={scale <= MIN_SCALE}
      onClick={() => onScale(limit(scale / STEP))}
    />
  );
  return (
    <>
      {isRow ? smaller : larger}
      <button
        type="button"
        className="swb-zoom-value"
        title="Go back to the normal size"
        data-start={scale === startScale || undefined}
        onClick={() => onScale(startScale)}
      >
        {Math.round(scale * 100)}%
      </button>
      {isRow ? larger : smaller}
    </>
  );
}

/** Lets a mouse move the surface by dragging. Fingers and pens already scroll it. */
function dragToScroll(event: PointerEvent<HTMLDivElement>): void {
  if (event.pointerType !== "mouse" || event.button !== 0) return;
  const element = event.currentTarget;
  const { clientX, clientY, pointerId } = event;
  const { scrollLeft, scrollTop } = element;
  let isDragging = false;

  const move = (next: globalThis.PointerEvent) => {
    // The button was let go somewhere else, where this surface did not hear of it.
    if ((next.buttons & 1) === 0) return stop();
    const x = next.clientX - clientX;
    const y = next.clientY - clientY;
    if (!isDragging && Math.hypot(x, y) < CLICK_DISTANCE) return;
    if (!isDragging) {
      isDragging = true;
      element.setPointerCapture(pointerId);
      element.dataset.dragging = "";
    }
    element.scrollLeft = scrollLeft - x;
    element.scrollTop = scrollTop - y;
  };
  const stop = () => {
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", stop);
    element.removeEventListener("pointercancel", stop);
    delete element.dataset.dragging;
    // The browser sends a click after the drag. It must not select anything.
    if (isDragging) {
      const swallow = (click: MouseEvent) => click.stopPropagation();
      element.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => element.removeEventListener("click", swallow, { capture: true }), 0);
    }
  };
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", stop);
  element.addEventListener("pointercancel", stop);
}

interface Pinch {
  /** The distance between the fingers at the start. */
  distance: number;
  scale: number;
  anchor: Anchor | null;
}

/** Zooms with Ctrl and the mouse wheel, and with two fingers. */
function useGestures(
  area: RefObject<HTMLElement | null>,
  wanted: RefObject<number>,
  zoomAt: (scale: number, at: Anchor | null) => void,
): void {
  useEffect(() => {
    const element = area.current;
    if (!element) return;

    // While the mouse rests, every step keeps the point that was below it at the first one. A drawing
    // that fits cannot be scrolled, and the steps after that put the point back.
    let atMouse: Anchor | null = null;
    const forgetMouse = () => {
      atMouse = null;
    };
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return forgetMouse();
      event.preventDefault();
      const { clientX, clientY } = event;
      if (atMouse?.clientX !== clientX || atMouse.clientY !== clientY) {
        atMouse = anchorAt(element, clientX, clientY);
      }
      const factor = Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.004));
      zoomAt(wanted.current * factor, atMouse);
    };

    let pinch: Pinch | null = null;
    const touch = (event: TouchEvent) => {
      const [first, second] = event.touches;
      if (!first || !second || event.touches.length > 2) {
        pinch = null;
        return;
      }
      const clientX = (first.clientX + second.clientX) / 2;
      const clientY = (first.clientY + second.clientY) / 2;
      const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
      // The first finger can be on one of the buttons, and then only its movement arrives here.
      pinch ??= {
        distance: Math.max(1, distance),
        scale: wanted.current,
        anchor: anchorAt(element, clientX, clientY),
      };
      if (event.type !== "touchmove") return;
      if (event.cancelable) event.preventDefault();
      const at = pinch.anchor && { ...pinch.anchor, clientX, clientY };
      zoomAt((pinch.scale * distance) / pinch.distance, at);
    };

    element.addEventListener("wheel", wheel, { passive: false });
    element.addEventListener("pointerdown", forgetMouse);
    element.addEventListener("touchstart", touch, { passive: true });
    element.addEventListener("touchmove", touch, { passive: false });
    element.addEventListener("touchend", touch);
    element.addEventListener("touchcancel", touch);
    return () => {
      element.removeEventListener("wheel", wheel);
      element.removeEventListener("pointerdown", forgetMouse);
      element.removeEventListener("touchstart", touch);
      element.removeEventListener("touchmove", touch);
      element.removeEventListener("touchend", touch);
      element.removeEventListener("touchcancel", touch);
    };
  }, [area, wanted, zoomAt]);
}
