/** Views from the small libraries that Sketchware offers next to the ones of Android. */
import { NO_COLOR } from "../../color";
import type { Shape } from "../types";
import type { Limit, Size, Widget, WidgetInput } from "../widget";
import { attribute, colorAttribute, numberAttribute, sizeAttribute } from "./attributes";
import { drawChosenBackground, savedColor } from "./background";
import { areaInside, fill, fit, paddingOf, sizeAround } from "./box";
import { drawLabel } from "./label";
import { circle, rectangle } from "./shapes";
import { takeAll } from "./placeholder";
import { textLookOf } from "./text-look";
import { textWidget } from "./text-widget";
import { themeOf } from "./theme";

const MOST_DOTS = 10;

/** The field of dots for an unlock pattern. The dots are white, as in the library. */
export const patternLock: Widget = {
  measure: takeAll,
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input));
    const wanted = numberAttribute(input, "app:dotCount") ?? 3;
    const count = Math.max(1, Math.min(MOST_DOTS, Math.round(wanted)));
    const size = sizeAttribute(input, "app:dotNormalSize") ?? 10;
    const color = colorAttribute(input, "app:normalStateColor") ?? "#ffffff";
    const step = { x: area.width / count, y: area.height / count };
    const dots = Array.from({ length: count * count }, (_, index) => {
      const x = area.x + ((index % count) + 0.5) * step.x;
      const y = area.y + (Math.floor(index / count) + 0.5) * step.y;
      return circle(x, y, size / 2, color);
    });
    return [...drawChosenBackground(input, width, height), ...dots];
  },
};

const LETTERS = Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index));
const LETTER_LINE = 1.3271;

/** The letters at the side of a long list, to jump to a part of it. */
export const sideBar: Widget = {
  measure: takeAll,
  draw(input, width, height) {
    const { text } = input.view;
    const size = sizeAttribute(input, "app:sidebar_text_size") ?? (text.textSize || 14);
    const saved = text.textColor === NO_COLOR ? null : savedColor(text.textColor);
    const color = colorAttribute(input, "app:sidebar_text_color") ?? saved ?? "#888888";
    const step = size * LETTER_LINE;
    const top = (height - step * LETTERS.length) / 2;
    const isLeft = attribute(input, "app:sidebar_position") === "left";
    const x = isLeft ? 0 : Math.max(0, width - size * 1.5);
    const letters = LETTERS.flatMap((letter, index) => {
      const place = { x, y: top + index * step, width: size * 1.5, height: step };
      const isVisible = place.y >= -step / 2 && place.y + step / 2 <= height;
      return isVisible ? drawLabel(input.context, letter, place, { size, color }) : [];
    });
    return [...drawChosenBackground(input, width, height), ...letters];
  },
};

const CODE_FIELDS = 6;
const CODE_FIELD_WIDTH = 36;
const CODE_FIELD_GAP = 10;
const CODE_SIZE: Size = {
  width: CODE_FIELDS * (CODE_FIELD_WIDTH + CODE_FIELD_GAP),
  height: 51,
};

/** Six fields for the code from a message. The first one is waiting for its number. */
export const codeFields: Widget = {
  measure: (input, width, height) => sizeAround(input, CODE_SIZE, paddingOf(input), width, height),
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input));
    const fields = Array.from({ length: CODE_FIELDS }, (_, index) => {
      const x = area.x + CODE_FIELD_GAP / 2 + index * (CODE_FIELD_WIDTH + CODE_FIELD_GAP);
      const field = { x, y: area.y, width: CODE_FIELD_WIDTH, height: CODE_SIZE.height };
      const line = { ...field, y: field.y + field.height - 2, height: 2 };
      return [
        rectangle(field, { fill: "#fafafa" }),
        rectangle(line, { fill: index === 0 ? "#2b44ff" : "#7c8ba2" }),
      ];
    });
    return [...drawChosenBackground(input, width, height), ...fields.flat()];
  },
};

const BADGE_COLOR = "#f44336";
const BADGE_HEIGHT = 20;

/** The red dot with the number of new things. */
export const badge = textWidget((input) => {
  const look = textLookOf(input, {
    text: "1",
    size: 11,
    color: "#ffffff",
    weight: 700,
    placement: { horizontal: "center", vertical: "center" },
    isSingleLine: true,
  });
  return {
    look,
    padding: { left: 5, top: 1, right: 5, bottom: 1 },
    minimum: { width: BADGE_HEIGHT, height: BADGE_HEIGHT },
    decoration: (width, height) => {
      const radius = Math.min(width, height) / 2;
      return [rectangle({ x: 0, y: 0, width, height }, { fill: BADGE_COLOR, radius })];
    },
  };
});

const CODE_LINES = [0.55, 0.8, 0.65, 0.4];
const CODE_LINE_HEIGHT = 18;

/** A text with the colors of a programming language. Its lines are only hinted at. */
export const codeView: Widget = {
  measure(_input: WidgetInput, width: Limit, height: Limit): Size {
    const wanted = CODE_LINES.length * CODE_LINE_HEIGHT + 24;
    return { width: fill(width, 240), height: fit(wanted, height) };
  },
  draw(input, width, height) {
    const { color } = themeOf(input.context);
    const palette = [color("colorAccent"), "#9e9e9e", "#66bb6a", "#9e9e9e"];
    const lines = CODE_LINES.map((part, index): Shape => {
      const y = 16 + index * CODE_LINE_HEIGHT;
      const area = {
        x: 12 + (index % 3) * 12,
        y,
        width: Math.max(0, (width - 48) * part),
        height: 6,
      };
      return rectangle(area, { fill: palette[index]!, radius: 3 });
    });
    const visible = lines.filter(
      (shape) => shape.kind === "rect" && shape.y + shape.height <= height,
    );
    return [...drawChosenBackground(input, width, height), ...visible];
  },
};
