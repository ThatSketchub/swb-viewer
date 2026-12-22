/** Clocks with hands, and the clock to choose a time from. All of them show ten past ten. */
import { fade } from "../resources/colors";
import type { PreviewContext, Shape } from "../types";
import type { Widget, WidgetInput } from "../widget";
import { drawChosenBackground } from "./background";
import { areaInside, fill, fit, paddingOf, type Area } from "./box";
import { icon } from "./icons";
import { drawLabel } from "./label";
import { circle, rectangle, round } from "./shapes";
import { themeOf } from "./theme";

interface Point {
  x: number;
  y: number;
}

/** The angle starts at twelve o'clock and goes to the right. 1 is a whole turn. */
function pointOnCircle(middle: Point, radius: number, turn: number): Point {
  const angle = turn * Math.PI * 2;
  return { x: middle.x + radius * Math.sin(angle), y: middle.y - radius * Math.cos(angle) };
}

function line(from: Point, to: Point, width: number, color: string): Shape {
  const d = `M0 0L${round(to.x - from.x)} ${round(to.y - from.y)}`;
  return { kind: "path", d, x: from.x, y: from.y, stroke: color, strokeWidth: width };
}

const HOUR_TURN = (10 + 10 / 60) / 12;
const MINUTE_TURN = 10 / 60;

/** The size of the dial that Android has. A clock without enough room is smaller. */
const DIAL = 380;

/** A clock with two hands. */
export const analogClock: Widget = {
  measure(input, width, height) {
    const { left, top, right, bottom } = paddingOf(input);
    const roomX = width.mode === "unlimited" ? DIAL : width.size - left - right;
    const roomY = height.mode === "unlimited" ? DIAL : height.size - top - bottom;
    const side = Math.max(0, Math.min(DIAL, roomX, roomY));
    return { width: fit(side + left + right, width), height: fit(side + top + bottom, height) };
  },
  draw(input, width, height) {
    const { color } = themeOf(input.context);
    const area = areaInside(width, height, paddingOf(input));
    const radius = Math.min(area.width, area.height, DIAL) / 2;
    const background = drawChosenBackground(input, width, height);
    if (radius <= 0) return background;

    const middle = { x: area.x + area.width / 2, y: area.y + area.height / 2 };
    const hand = (turn: number, part: number): Shape =>
      line(
        middle,
        pointOnCircle(middle, radius * part, turn),
        radius * 0.06,
        color("textColorSecondary"),
      );
    const marks = Array.from({ length: 12 }, (_, hour) => {
      const from = pointOnCircle(middle, radius * 0.84, hour / 12);
      const to = pointOnCircle(middle, radius * 0.92, hour / 12);
      return line(from, to, radius * 0.02, color("textColorSecondary"));
    });
    return [
      ...background,
      circle(middle.x, middle.y, radius, fade(color("textColorPrimary"), 0.08)),
      ...marks,
      hand(HOUR_TURN, 0.5),
      hand(MINUTE_TURN, 0.68),
      circle(middle.x, middle.y, radius * 0.05, color("textColorSecondary")),
    ];
  },
};

const HEADER_HEIGHT = 100;
const DIAL_IN_PICKER = 224;
const ROOM_AROUND_DIAL = 16;
const BUTTON_ROW = 48;
const PICKER_HEIGHT = HEADER_HEIGHT + ROOM_AROUND_DIAL + DIAL_IN_PICKER + BUTTON_ROW;

/** The dial to choose a time, below a band with that time. */
export const timePicker: Widget = {
  measure(input, width, height) {
    const { left, top, right, bottom } = paddingOf(input);
    const smallest = DIAL_IN_PICKER + ROOM_AROUND_DIAL * 2 + left + right;
    return { width: fill(width, smallest), height: fit(PICKER_HEIGHT + top + bottom, height) };
  },
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input));
    const headerHeight = Math.min(HEADER_HEIGHT, area.height);
    const dialTop = area.y + headerHeight + ROOM_AROUND_DIAL;
    const room = area.y + area.height - dialTop;
    const dialHeight = Math.min(DIAL_IN_PICKER, area.width - ROOM_AROUND_DIAL * 2, room);
    const buttonTop = dialTop + DIAL_IN_PICKER;
    const hasButton = buttonTop + BUTTON_ROW <= area.y + area.height + 1;
    const keyboardColor = themeOf(input.context).color("colorControlNormal");
    return [
      ...drawChosenBackground(input, width, height),
      ...drawTime(input.context, { ...area, height: headerHeight }),
      ...drawDial(input, { ...area, y: dialTop, height: dialHeight }),
      ...(hasButton ? [icon("keyboard", area.x + 24, buttonTop + 12, 24, keyboardColor)] : []),
    ];
  },
};

function drawTime(context: PreviewContext, header: Area): Shape[] {
  const { color } = themeOf(context);
  const active = color("colorOnPrimary");
  const faint = fade(active, 0.7);
  const middle = header.x + header.width / 2;
  const digits = { size: 60, color: active };
  const right = { horizontal: "end", vertical: "center" } as const;
  const left = { horizontal: "start", vertical: "center" } as const;
  const minutes = { ...header, x: middle + 10, width: 90 };
  const half = { x: middle + 90, y: header.y + header.height / 2 - 24, width: 40, height: 24 };
  return [
    rectangle(header, { fill: color("colorAccent") }),
    ...drawLabel(
      context,
      "10",
      { ...header, x: middle - 100, width: 90 },
      { ...digits, placement: right },
    ),
    ...drawLabel(context, ":", { ...header, y: header.y - 4 }, { ...digits, color: faint }),
    ...drawLabel(context, "10", minutes, { ...digits, color: faint, placement: left }),
    ...drawLabel(context, "AM", half, { size: 16, color: active, weight: 500, placement: left }),
    ...drawLabel(
      context,
      "PM",
      { ...half, y: half.y + half.height },
      { size: 16, color: faint, weight: 500, placement: left },
    ),
  ];
}

const NUMBER_INSET = 22;
const CHOSEN_RADIUS = 20;
const CHOSEN_HOUR = 10;

function drawDial(input: WidgetInput, area: Area): Shape[] {
  const { color, isDark } = themeOf(input.context);
  const radius = area.height / 2;
  const numberRadius = radius - NUMBER_INSET;
  if (numberRadius <= CHOSEN_RADIUS) return [];

  const middle = { x: area.x + area.width / 2, y: area.y + radius };
  const accent = color("colorControlActivated");
  const chosen = pointOnCircle(middle, numberRadius, CHOSEN_HOUR / 12);
  const numbers = Array.from({ length: 12 }, (_, index) => index + 1).flatMap((hour) => {
    const { x, y } = pointOnCircle(middle, numberRadius, hour / 12);
    const place = { x: x - 20, y: y - 12, width: 40, height: 24 };
    const isChosen = hour === CHOSEN_HOUR;
    const numberColor = color(isChosen ? "colorOnPrimary" : "textColorPrimary");
    return drawLabel(input.context, String(hour), place, { size: 16, color: numberColor });
  });
  return [
    circle(middle.x, middle.y, radius, isDark ? "#ffffff1f" : "#eeeeee"),
    line(middle, chosen, 2, accent),
    circle(middle.x, middle.y, 3, accent),
    circle(chosen.x, chosen.y, CHOSEN_RADIUS, accent),
    ...numbers,
  ];
}
