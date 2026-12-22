import { memo, useId, type CSSProperties, type MouseEvent } from "react";

import type { Gradient, PreviewBox, ScreenPreview, Shape } from "../../core/preview/types";
import { canSpread, MONOSPACE_FONT_STACK } from "../../core/text/measure";

/** Where the drawing gets pictures and fonts from. */
export interface DrawingAssets {
  /** The address of a picture in the project, or `null` when it cannot be shown. */
  imageUrl(name: string): string | null;
  /** The CSS name of a font in the project, or `null` when it cannot be used. */
  fontFamily(name: string): string | null;
}

interface ScreenDrawingProps {
  screen: ScreenPreview;
  assets: DrawingAssets;
  /** 1 draws one dp as one pixel. */
  scale: number;
  label: string;
  selectedKey?: string | null;
  showOutlines?: boolean;
  /** Called with the key of the box that was clicked, or `null` when it belongs to no view. */
  onSelect?(key: string | null): void;
}

/** Draws a screen with positioned elements, so that lists and long screens can be scrolled. */
export function ScreenDrawing(props: ScreenDrawingProps) {
  const { screen, assets, scale, label, selectedKey = null, showOutlines, onSelect } = props;
  const select = (event: MouseEvent) => {
    if (!onSelect || !(event.target instanceof Element)) return;
    onSelect(event.target.closest("[data-view]")?.getAttribute("data-view") ?? null);
  };

  return (
    <div
      className="swb-screen"
      style={{ width: screen.width * scale, height: screen.height * scale }}
      data-outlines={showOutlines || undefined}
      role="img"
      aria-label={label}
      onClick={select}
    >
      <div
        className="swb-screen-content"
        style={{
          width: screen.width,
          height: screen.height,
          transform: `scale(${scale})`,
          ["--swb-scale" as string]: scale,
        }}
      >
        <Box box={screen.root} assets={assets} selectedKey={selectedKey} />
      </div>
    </div>
  );
}

interface BoxProps {
  box: PreviewBox;
  assets: DrawingAssets;
  selectedKey: string | null;
}

const Box = memo(function Box({ box, assets, selectedKey }: BoxProps) {
  const style: CSSProperties = {
    left: box.x,
    top: box.y,
    width: box.width,
    height: box.height,
    opacity: box.opacity,
    transform: transformOf(box),
    overflow: box.clip && box.scroll === "none" ? "hidden" : undefined,
    borderRadius: cssRadius(box.clipRadius),
  };
  const children = box.children.map((child) => (
    <Box key={child.key} box={child} assets={assets} selectedKey={selectedKey} />
  ));

  return (
    <div
      className="swb-box"
      style={style}
      data-view={box.view ? box.key : undefined}
      data-hidden={box.isHidden || undefined}
      data-selected={box.key === selectedKey || undefined}
    >
      {box.shapes.length > 0 && (
        <svg className="swb-box-shapes" width={box.width} height={box.height}>
          {box.shapes.map((shape, index) => (
            <ShapeDrawing key={index} shape={shape} assets={assets} />
          ))}
        </svg>
      )}
      {box.scroll === "none" ? (
        children
      ) : (
        // Only the content moves. The background of the view stays where it is.
        <div
          className="swb-box-content"
          style={box.scroll === "vertical" ? { overflowY: "auto" } : { overflowX: "auto" }}
        >
          {children}
        </div>
      )}
    </div>
  );
});

function cssRadius(radius: PreviewBox["clipRadius"]): string | number | undefined {
  return typeof radius === "object" ? radius.map((corner) => `${corner}px`).join(" ") : radius;
}

function transformOf(box: PreviewBox): string | undefined {
  const parts: string[] = [];
  if (box.translationX || box.translationY) {
    parts.push(`translate(${box.translationX ?? 0}px, ${box.translationY ?? 0}px)`);
  }
  if (box.rotation) parts.push(`rotate(${box.rotation}deg)`);
  if ((box.scaleX ?? 1) !== 1 || (box.scaleY ?? 1) !== 1) {
    parts.push(`scale(${box.scaleX ?? 1}, ${box.scaleY ?? 1})`);
  }
  return parts.length > 0 ? parts.join(" ") : undefined;
}

function ShapeDrawing({ shape, assets }: { shape: Shape; assets: DrawingAssets }) {
  switch (shape.kind) {
    case "rect":
      return <RectDrawing shape={shape} />;
    case "path":
      return <PathDrawing shape={shape} />;
    case "text":
      return <TextDrawing shape={shape} assets={assets} />;
    case "image":
      return <ImageDrawing shape={shape} assets={assets} />;
  }
}

type TextShape = Shape & { kind: "text" };

function TextDrawing({ shape, assets }: { shape: TextShape; assets: DrawingAssets }) {
  const ownFont = shape.font && assets.fontFamily(shape.font);
  const fontFamily = ownFont || (shape.isMonospace ? MONOSPACE_FONT_STACK : undefined);
  return (
    <text
      x={shape.x}
      y={shape.y}
      fill={shape.color}
      fontSize={shape.size}
      fontWeight={shape.weight ?? 400}
      fontStyle={shape.italic ? "italic" : undefined}
      style={{ fontFamily, letterSpacing: shape.letterSpacing }}
      textDecoration={shape.underline ? "underline" : undefined}
      direction={shape.isRightToLeft ? "rtl" : undefined}
      textAnchor={textAnchor(shape)}
      textLength={shape.width && canSpread(shape.text) ? shape.width : undefined}
      xmlSpace="preserve"
    >
      {shape.text}
    </text>
  );
}

/** SVG counts from where the reader starts, and `align` names the side. */
function textAnchor({ align, isRightToLeft = false }: TextShape): "start" | "middle" | "end" {
  if (align === "center") return "middle";
  return (align === "right") === isRightToLeft ? "start" : "end";
}

function PathDrawing({ shape }: { shape: Shape & { kind: "path" } }) {
  const { x, y, scale = 1 } = shape;
  // The browser places a gradient relative to the path, and ours is relative to the box.
  const [paint, definition] = usePaint(shape, `scale(${1 / scale}) translate(${-x} ${-y})`);
  return (
    <>
      {definition}
      <path d={shape.d} transform={`translate(${x} ${y}) scale(${scale})`} {...paint} />
    </>
  );
}

function RectDrawing({ shape }: { shape: Shape & { kind: "rect" } }) {
  const [paint, definition] = usePaint(shape);
  const elevation = shape.elevation ?? 0;
  const look = {
    ...paint,
    style: elevation > 0 ? { filter: shadowOf(elevation) } : undefined,
  };
  const { x, y, width, height, radius = 0 } = shape;
  return (
    <>
      {definition}
      {typeof radius === "number" ? (
        <rect x={x} y={y} width={width} height={height} rx={cornerOf(shape, radius)} {...look} />
      ) : (
        <path d={roundedRect(x, y, width, height, radius)} {...look} />
      )}
    </>
  );
}

/** SVG limits both sides of a corner on their own, which makes it an oval. Android keeps it round. */
function cornerOf({ width, height }: { width: number; height: number }, radius: number): number {
  return Math.min(radius, width / 2, height / 2);
}

/** What fills a shape, and the element that it needs next to it when that is a gradient. */
function usePaint(shape: Shape & { kind: "rect" | "path" }, gradientTransform?: string) {
  const id = useSvgId();
  const { fill = "none", gradient, stroke, strokeWidth } = shape;
  const paint = { fill: gradient ? `url(#${id})` : fill, stroke, strokeWidth };
  const definition = gradient && (
    <GradientDefinition id={id} gradient={gradient} transform={gradientTransform} />
  );
  return [paint, definition] as const;
}

/** An id that can stand in `url(#…)`. The ones of React have signs that not every browser reads. */
function useSvgId(): string {
  return `swb-${useId().replace(/[^\w-]/g, "")}`;
}

interface GradientDefinitionProps {
  id: string;
  gradient: Gradient;
  transform?: string;
}

function GradientDefinition({ id, gradient, transform }: GradientDefinitionProps) {
  const common = {
    id,
    gradientUnits: "userSpaceOnUse",
    gradientTransform: transform,
  } as const;
  const stops = gradient.stops.map(({ offset, color }, index) => (
    <stop key={index} offset={offset} stopColor={color} />
  ));
  if (gradient.kind === "radial") {
    const { centerX, centerY, radius } = gradient;
    return (
      <radialGradient {...common} cx={centerX} cy={centerY} r={radius}>
        {stops}
      </radialGradient>
    );
  }
  const { fromX, fromY, toX, toY } = gradient;
  return (
    <linearGradient {...common} x1={fromX} y1={fromY} x2={toX} y2={toY}>
      {stops}
    </linearGradient>
  );
}

function roundedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: readonly [number, number, number, number],
): string {
  const [topLeft, topRight, bottomRight, bottomLeft] = radius.map((corner) =>
    cornerOf({ width, height }, corner),
  ) as [number, number, number, number];
  const corner = (r: number, toX: number, toY: number) => `a${r} ${r} 0 0 1 ${toX} ${toY}`;
  return (
    `M${x + topLeft} ${y}H${x + width - topRight}${corner(topRight, topRight, topRight)}` +
    `V${y + height - bottomRight}${corner(bottomRight, -bottomRight, bottomRight)}` +
    `H${x + bottomLeft}${corner(bottomLeft, -bottomLeft, -bottomLeft)}` +
    `V${y + topLeft}${corner(topLeft, topLeft, -topLeft)}Z`
  );
}

/** Close to the two shadows that Android draws below a raised view. */
function shadowOf(elevation: number): string {
  const depth = Math.min(elevation, 24);
  return (
    `drop-shadow(0 ${depth / 2}px ${depth / 2}px rgb(0 0 0 / .2)) ` +
    `drop-shadow(0 0 ${Math.max(0.5, depth / 6)}px rgb(0 0 0 / .14))`
  );
}

function ImageDrawing({
  shape,
  assets,
}: {
  shape: Shape & { kind: "image" };
  assets: DrawingAssets;
}) {
  const id = useSvgId();
  const url = assets.imageUrl(shape.name);
  if (!url) return null;
  const { clip, tint } = shape;
  return (
    <>
      {clip && (
        <clipPath id={`${id}clip`}>
          <rect
            x={clip.x}
            y={clip.y}
            width={clip.width}
            height={clip.height}
            rx={cornerOf(clip, clip.radius ?? 0)}
          />
        </clipPath>
      )}
      {tint && (
        <filter id={`${id}tint`} colorInterpolationFilters="sRGB">
          <feFlood floodColor={tint} />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      )}
      <g clipPath={clip && `url(#${id}clip)`}>
        <image
          href={url}
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          preserveAspectRatio="none"
          opacity={shape.opacity}
          filter={tint && `url(#${id}tint)`}
        />
      </g>
    </>
  );
}
