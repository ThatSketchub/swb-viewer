import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

interface ScrollBoxProps {
  /** What is inside, for screen readers. */
  label: string;
  className: string;
  children: ReactNode;
}

/** A part of a page that scrolls. While there is something to scroll, the Tab key reaches it. */
export function ScrollBox({ label, className, children }: ScrollBoxProps) {
  const box = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState(false);
  const measure = useCallback(() => {
    const element = box.current;
    if (!element) return;
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = element;
    setCanScroll(scrollWidth > clientWidth || scrollHeight > clientHeight);
  }, []);

  // Other content can need more space, and so can the same content in a smaller box.
  useEffect(measure);
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [measure]);

  const reachable = canScroll ? { tabIndex: 0, role: "group", "aria-label": label } : {};
  return (
    <div className={`swb-scroll-box ${className}`} ref={box} {...reachable}>
      {children}
    </div>
  );
}
