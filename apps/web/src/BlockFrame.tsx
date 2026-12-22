import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { HIGHLIGHT_WIDTH, SHADOW_WIDTH, shapePaths, type BlockShape } from "swb-viewer";

/** The blocks of this page are larger than on a phone, because their values are real controls. */
const SCALE = 2;
/** From `shapePaths`: a block reaches three units into the one below it. */
const NOTCH = 3 * SCALE;
/** The dark and the light edge of a block, as the viewer draws them. */
const EDGE = { fill: "none", strokeOpacity: 0.627 } as const;

interface BlockFrameProps {
  shape: Extract<BlockShape, "header" | "statement" | "loop">;
  color: string;
  children: ReactNode;
  /** The blocks inside a loop. */
  inside?: ReactNode;
  isGhost?: boolean;
}

/** One of Sketchware's blocks with HTML in it, so that a value can be a button or a field. */
export function BlockFrame({ shape, color, children, inside, isGhost }: BlockFrameProps) {
  const top = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, top: 0, stack: 0 });

  useLayoutEffect(() => {
    const measure = () => {
      const width = top.current?.offsetWidth ?? 0;
      const next = {
        width: width / SCALE,
        top: (top.current?.offsetHeight ?? 0) / SCALE,
        stack: ((stack.current?.offsetHeight ?? 0) + NOTCH) / SCALE,
      };
      setSize((last) =>
        last.width === next.width && last.top === next.top && last.stack === next.stack
          ? last
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (top.current) observer.observe(top.current);
    if (stack.current) observer.observe(stack.current);
    return () => observer.disconnect();
  }, []);

  const paths = size.width > 0 ? shapePaths(shape, size.width, size.top, size.stack, 0) : null;
  return (
    <div className="block" data-shape={shape} data-ghost={isGhost || undefined}>
      {paths && (
        <svg className="block-shape" aria-hidden="true">
          <g transform={`scale(${SCALE})`}>
            <path d={paths.outline} fill={color} />
            <path d={paths.shadow} stroke="#000" strokeWidth={SHADOW_WIDTH} {...EDGE} />
            <path d={paths.highlight} stroke="#fff" strokeWidth={HIGHLIGHT_WIDTH} {...EDGE} />
          </g>
        </svg>
      )}
      <div className="block-top" ref={top}>
        {children}
      </div>
      {inside && (
        <div className="block-inside" ref={stack}>
          {inside}
        </div>
      )}
    </div>
  );
}
