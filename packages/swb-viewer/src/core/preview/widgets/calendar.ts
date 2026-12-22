/** A month to choose a day from, alone or below the date that is chosen. */
import { ROBOTO } from "../../text/layout";
import { fade } from "../resources/colors";
import type { PreviewContext, Shape } from "../types";
import type { Size, Widget, WidgetInput } from "../widget";
import { numberAttribute } from "./attributes";
import { drawChosenBackground } from "./background";
import { areaInside, paddingOf, sizeAround, type Area } from "./box";
import { icon } from "./icons";
import { drawLabel } from "./label";
import { circle, rectangle } from "./shapes";
import { themeOf } from "./theme";

/** Always the same month, so that a picture of a screen never changes by itself. */
const SAMPLE = { year: "2026", month: "January 2026", date: "Thu, Jan 1", days: 31, chosen: 1 };
/** Counted from Sunday as 1, as Android does. */
const FIRST_WEEKDAY_OF_SAMPLE = 5;
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

const TOP_PADDING = 6;
const SIDE_PADDING = 20;
const MONTH_HEIGHT = 56;
const WEEKDAY_HEIGHT = 36;
const DAY: Size = { width: 44, height: 40 };
const WEEKS = 6;
const DAY_RADIUS = 20;
const ARROW_SIZE = 24;

const CONTENT_HEIGHT = MONTH_HEIGHT + WEEKDAY_HEIGHT + DAY.height * WEEKS;
const MONTH: Size = {
  width: DAY.width * 7 + SIDE_PADDING * 2,
  height: TOP_PADDING + CONTENT_HEIGHT,
};

/** A month with one chosen day. */
export const calendarView: Widget = {
  measure: (input, width, height) => sizeAround(input, MONTH, paddingOf(input), width, height),
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input));
    return [...drawChosenBackground(input, width, height), ...drawMonth(input, area)];
  },
};

const YEAR_SIZE = 16;
const DATE_SIZE = 34;
const HEADER_PADDING = { top: 16, bottom: 18, side: 24 };
const LINE_HEIGHT = ROBOTO.ascent + ROBOTO.descent;
const HEADER_HEIGHT =
  HEADER_PADDING.top + (YEAR_SIZE + DATE_SIZE) * LINE_HEIGHT + HEADER_PADDING.bottom;

/** A month below a band with the chosen date. */
export const datePicker: Widget = {
  measure(input, width, height) {
    const content = { width: MONTH.width, height: HEADER_HEIGHT + MONTH.height };
    return sizeAround(input, content, paddingOf(input), width, height);
  },
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input));
    const header = { ...area, height: Math.min(HEADER_HEIGHT, area.height) };
    const month = {
      ...area,
      y: header.y + header.height,
      height: Math.max(0, area.height - header.height),
    };
    return [
      ...drawChosenBackground(input, width, height),
      ...drawHeader(input.context, header),
      ...(month.height >= MONTH_HEIGHT ? drawMonth(input, month) : []),
    ];
  },
};

function drawHeader(context: PreviewContext, header: Area): Shape[] {
  const { color } = themeOf(context);
  const x = header.x + HEADER_PADDING.side;
  const width = Math.max(0, header.width - HEADER_PADDING.side * 2);
  const yearArea = { x, y: header.y + HEADER_PADDING.top, width, height: YEAR_SIZE * LINE_HEIGHT };
  const dateArea = {
    x,
    y: yearArea.y + yearArea.height,
    width,
    height: DATE_SIZE * LINE_HEIGHT,
  };
  const onHeader = color("colorOnPrimary");
  const style = { weight: 500, placement: { horizontal: "start", vertical: "center" } } as const;
  const year = { ...style, size: YEAR_SIZE, color: fade(onHeader, 0.7) };
  const date = { ...style, size: DATE_SIZE, color: onHeader };
  return [
    rectangle(header, { fill: color("colorAccent") }),
    ...drawLabel(context, SAMPLE.year, yearArea, year),
    ...drawLabel(context, SAMPLE.date, dateArea, date),
  ];
}

/** Where the parts of a month stand. */
interface MonthGrid {
  left: number;
  cellWidth: number;
  nameTop: number;
  weekdayTop: number;
  dayTop: number;
  rowHeight: number;
}

/** A calendar with another height moves its rows, and leaves the letters as they are. */
function gridIn(area: Area): MonthGrid | null {
  const stretch = Math.max(0, area.height - TOP_PADDING) / CONTENT_HEIGHT;
  const cellWidth = Math.max(0, area.width - SIDE_PADDING * 2) / 7;
  if (stretch < 0.3 || cellWidth < 8) return null;
  const nameTop = area.y + TOP_PADDING;
  const weekdayTop = nameTop + MONTH_HEIGHT * stretch;
  const dayTop = weekdayTop + WEEKDAY_HEIGHT * stretch;
  const rowHeight = DAY.height * stretch;
  return { left: area.x + SIDE_PADDING, cellWidth, nameTop, weekdayTop, dayTop, rowHeight };
}

function drawMonth(input: WidgetInput, area: Area): Shape[] {
  const grid = gridIn(area);
  if (!grid) return [];
  return [
    ...drawMonthName(input.context, grid),
    ...drawWeekdays(input, grid),
    ...drawDays(input, grid),
  ];
}

/** The arrows beside the name stand above the first and the last day of the week. */
function drawMonthName(context: PreviewContext, grid: MonthGrid): Shape[] {
  const { left, cellWidth, nameTop, weekdayTop } = grid;
  const color = themeOf(context).color("textColorPrimary");
  const height = weekdayTop - nameTop;
  const place = { x: left + cellWidth, y: nameTop, width: cellWidth * 5, height };
  const arrowSize = Math.min(ARROW_SIZE, cellWidth);
  const arrowLeft = left + (cellWidth - arrowSize) / 2;
  const arrowTop = nameTop + (height - arrowSize) / 2;
  return [
    ...drawLabel(context, SAMPLE.month, place, { size: 14, color, weight: 500 }),
    icon("previous", arrowLeft, arrowTop, arrowSize, color),
    icon("next", arrowLeft + cellWidth * 6, arrowTop, arrowSize, color),
  ];
}

function drawWeekdays(input: WidgetInput, grid: MonthGrid): Shape[] {
  const { left, cellWidth, weekdayTop, dayTop } = grid;
  const style = { size: 12, color: themeOf(input.context).color("textColorSecondary") };
  const start = firstDayOfWeek(input) - 1;
  return WEEKDAYS.flatMap((_, column) => {
    const x = left + column * cellWidth;
    const place = { x, y: weekdayTop, width: cellWidth, height: dayTop - weekdayTop };
    return drawLabel(input.context, WEEKDAYS[(start + column) % 7]!, place, style);
  });
}

function drawDays(input: WidgetInput, grid: MonthGrid): Shape[] {
  const { left, cellWidth, dayTop, rowHeight } = grid;
  const { color } = themeOf(input.context);
  const emptyCells = (FIRST_WEEKDAY_OF_SAMPLE - firstDayOfWeek(input) + 7) % 7;
  const shapes: Shape[] = [];
  for (let day = 1; day <= SAMPLE.days; day++) {
    const cell = emptyCells + day - 1;
    const x = left + (cell % 7) * cellWidth;
    const y = dayTop + Math.floor(cell / 7) * rowHeight;
    const isChosen = day === SAMPLE.chosen;
    if (isChosen) {
      const radius = Math.min(DAY_RADIUS, cellWidth / 2, rowHeight / 2);
      const middle = { x: x + cellWidth / 2, y: y + rowHeight / 2 };
      shapes.push(circle(middle.x, middle.y, radius, color("colorControlActivated")));
    }
    const place = { x, y, width: cellWidth, height: rowHeight };
    const style = { size: 12, color: color(isChosen ? "colorOnPrimary" : "textColorPrimary") };
    shapes.push(...drawLabel(input.context, String(day), place, style));
  }
  return shapes;
}

function firstDayOfWeek(input: WidgetInput): number {
  const day = numberAttribute(input, "android:firstDayOfWeek") ?? input.view.firstDayOfWeek;
  return Number.isInteger(day) && day >= 1 && day <= 7 ? day : 1;
}
