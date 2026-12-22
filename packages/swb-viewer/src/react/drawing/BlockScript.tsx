import { memo, useRef, type KeyboardEvent, type MouseEvent } from "react";

import type { PlacedBlock, PlacedField, PlacedText, ScriptLayout } from "../../core/blocks/layout";
import { HIGHLIGHT_WIDTH, SHADOW_WIDTH } from "../../core/blocks/shapes";
import { markDirectionLetters } from "../../core/text/direction";
import { canSpread } from "../../core/text/measure";
import { blockForKey, describeBlock, KEYS_DESCRIPTION } from "./choose-block";
import { useSurfaceKeys } from "./ZoomArea";

interface BlockScriptProps {
  layout: ScriptLayout;
  /** 1 draws a block as large as on a phone. */
  scale: number;
  label: string;
  selectedId?: string | null;
  /**
   * Called with the id of the block that was clicked or chosen with the keyboard. `null` is for a
   * click next to the blocks and for the Escape key.
   */
  onSelect?(id: string | null): void;
}

/** Room around the blocks, so that the outline of a selected block is not cut off. */
const MARGIN = 2;

/** The room that stays free around a block that `scrollToBlock` shows. */
const ROOM_AROUND_CHOICE = 16;

/** Draws a script with the shapes, colors and texts of Sketchware Pro. */
export function BlockScript({ layout, scale, label, selectedId, onSelect }: BlockScriptProps) {
  const { blocks } = layout;
  const svg = useRef<SVGSVGElement>(null);
  const width = layout.width + MARGIN * 2;
  const height = layout.height + MARGIN * 2;
  const selectedIndex = selectedId ? blocks.findIndex((block) => block.id === selectedId) : -1;
  const selected = blocks[selectedIndex];

  const select = (event: MouseEvent) => {
    if (!onSelect || !(event.target instanceof Element)) return;
    onSelect(event.target.closest("[data-block]")?.getAttribute("data-block") ?? null);
  };

  const selectWithKeys = (event: KeyboardEvent<HTMLElement>) => {
    const surface = event.currentTarget;
    const drawing = svg.current;
    if (!onSelect || !drawing || event.ctrlKey || event.metaKey || event.altKey) return;
    const firstVisible = () => {
      const hidden = surface.getBoundingClientRect().top - drawing.getBoundingClientRect().top;
      const index = blocks.findIndex((block) => (block.y + MARGIN) * scale >= hidden);
      return index < 0 ? blocks.length - 1 : index;
    };
    const current = selected ? selectedIndex : null;
    const next = blockForKey(event.key, blocks.length, current, firstVisible);
    if (next === undefined) return;
    event.preventDefault();
    onSelect(next === null ? null : blocks[next]!.id);
    const chosen = next !== null && drawing.querySelectorAll("[data-block]")[next];
    if (chosen) scrollToBlock(surface, chosen);
  };
  useSurfaceKeys(onSelect ? KEYS_DESCRIPTION : null, selectWithKeys);

  return (
    <>
      <svg
        className="swb-script"
        ref={svg}
        width={width * scale}
        height={height * scale}
        viewBox={`${-MARGIN} ${-MARGIN} ${width} ${height}`}
        role="img"
        aria-label={label}
        onClick={select}
      >
        <Blocks blocks={blocks} />
        {selected && (
          <path
            className="swb-script-selection"
            d={selected.outline}
            transform={`translate(${selected.x} ${selected.y})`}
          />
        )}
      </svg>
      {onSelect && (
        <p className="swb-unseen" role="status">
          {selected && describeBlock(blocks, selectedIndex)}
        </p>
      )}
    </>
  );
}

/**
 * Shows a block that was chosen without a click on it. It moves the surface no further than needed.
 * Of a block with others inside, the top is enough.
 */
export function scrollToBlock(surface: HTMLElement, block: Element): void {
  const outside = surface.getBoundingClientRect();
  const inside = block.getBoundingClientRect();
  const above = inside.top - outside.top - ROOM_AROUND_CHOICE;
  const height = Math.min(inside.height, outside.height / 2);
  const below = inside.top + height - outside.bottom + ROOM_AROUND_CHOICE;
  if (above < 0) surface.scrollTop += above;
  else if (below > 0) surface.scrollTop += below;
  if (inside.left < outside.left || inside.left > outside.right - 40) {
    surface.scrollLeft += inside.left - outside.left - ROOM_AROUND_CHOICE;
  }
}

const Blocks = memo(function Blocks({ blocks }: { blocks: readonly PlacedBlock[] }) {
  return blocks.map((block) => (
    <g key={block.id} transform={`translate(${block.x} ${block.y})`} data-block={block.id}>
      <path d={block.outline} fill={block.color} />
      <path
        d={block.shadow}
        fill="none"
        stroke="#000"
        strokeOpacity={0.627}
        strokeWidth={SHADOW_WIDTH}
      />
      {block.highlight && (
        <path
          d={block.highlight}
          fill="none"
          stroke="#fff"
          strokeOpacity={0.627}
          strokeWidth={HIGHLIGHT_WIDTH}
        />
      )}
      {block.labels.map((label, index) => (
        <Text key={index} text={label} />
      ))}
      {block.fields.map((field) => (
        <Field key={field.index} field={field} />
      ))}
    </g>
  ));
});

function Field({ field }: { field: PlacedField }) {
  const lastText = field.texts[field.texts.length - 1];
  const isCut = field.value !== "" && lastText !== undefined && lastText.text !== field.value;
  // An <svg> cuts off what is larger than itself, as the app does with a value that is too long.
  return (
    <svg x={field.x} y={field.y} width={field.width} height={field.height}>
      {isCut && <title>{markDirectionLetters(field.value)}</title>}
      <path d={field.outline} fill={field.color} />
      {field.arrow && <path d={field.arrow} fill="#000" fillOpacity={0.878} />}
      {field.texts.map((text, index) => (
        <Text key={index} text={text} />
      ))}
    </svg>
  );
}

function Text({ text }: { text: PlacedText }) {
  return (
    <text
      x={text.x}
      y={text.y}
      fontSize={text.size}
      fontWeight={text.isBold ? 700 : 400}
      fill={text.color}
      textAnchor={text.isCentered ? "middle" : "start"}
      textLength={canSpread(text.text) ? text.width : undefined}
      xmlSpace="preserve"
    >
      {text.text}
    </text>
  );
}
