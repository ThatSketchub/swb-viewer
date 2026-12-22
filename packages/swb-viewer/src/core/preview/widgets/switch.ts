/** Switches, in the looks of Android, Material 2 and Material 3. */
import { drawDrawable, drawableSize } from "../resources/drawable-shapes";
import { fade } from "../resources/colors";
import type { Shape } from "../types";
import type { Size, Widget, WidgetInput } from "../widget";
import { colorAttribute, sizeAttribute } from "./attributes";
import { drawableAttribute, drawChosenBackground } from "./background";
import { CENTER_LEFT, paddingOf, type Area, type Side } from "./box";
import { circle, rectangle } from "./shapes";
import { fadeWhenDisabled, isChecked, isEnabled } from "./states";
import { textLookOf } from "./text-look";
import { textWidget } from "./text-widget";
import { themeOf } from "./theme";

interface SwitchLook {
  size: Size;
  /** The room between the text and the switch. */
  gap: number;
  minimum: Size;
  draw(input: WidgetInput, area: Area): Shape[];
}

const CLASSIC: SwitchLook = {
  size: { width: 46.67, height: 27 },
  gap: 0,
  minimum: { width: 0, height: 27 },
  draw: (input, area) => drawFlatSwitch(input, area, classicColors(input)),
};

const MATERIAL_2: SwitchLook = {
  ...CLASSIC,
  minimum: { width: 48, height: 48 },
  draw: (input, area) => drawFlatSwitch(input, area, materialColors(input)),
};

const MATERIAL_3: SwitchLook = {
  size: { width: 52, height: 32 },
  gap: 16,
  minimum: { width: 48, height: 48 },
  draw: drawMaterial3Switch,
};

/** The switch of Android. It stays the same in every theme. */
export const plainSwitch = switchWidget(CLASSIC);
export const switchMaterial = switchWidget(MATERIAL_2);
export const materialSwitch = switchWidget(MATERIAL_3);

function switchWidget(standard: SwitchLook): Widget {
  const widget = switchWithText(standard);
  return {
    ...widget,
    measure(input, width, height) {
      const size = widget.measure(input, width, height);
      // Android never makes the view lower than its switch, whatever the author wants.
      const { size: switchSize } = ownSwitch(input) ?? standard;
      return { ...size, height: Math.max(size.height, switchSize.height) };
    },
  };
}

function switchWithText(standard: SwitchLook): Widget {
  return textWidget((input) => {
    const own = ownSwitch(input);
    const { size, draw } = own ?? standard;
    const theme = themeOf(input.context);
    const look = textLookOf(input, {
      size: 14,
      color: fadeWhenDisabled(
        input,
        theme.design === "material3" ? theme.color("colorOnSurface") : "#000000",
      ),
      placement: CENTER_LEFT,
    });
    const gap = sizeAttribute(input, "app:switchPadding", "android:switchPadding") ?? standard.gap;
    const padding = paddingOf(input);
    const taken = size.width + (look.text === "" ? 0 : gap);
    return {
      look,
      padding: { ...padding, right: padding.right + taken },
      minimum: own ? own.size : standard.minimum,
      decoration: (width, height) => {
        // The switch stands at the right side, on the same side as the text from top to bottom. It
        // reaches into the padding when it is higher than the text.
        const free = height - padding.top - padding.bottom - size.height;
        const y = padding.top + free * PART_ABOVE[look.placement.vertical];
        const area = { x: width - padding.right - size.width, y, ...size };
        return [...drawChosenBackground(input, width, height), ...draw(input, area)];
      },
    };
  });
}

/** How much of the free room lies above the switch. */
const PART_ABOVE = { start: 0, left: 0, center: 0.5, end: 1 } satisfies Record<Side, number>;

interface SwitchColors {
  track: string;
  thumb: string;
}

function classicColors(input: WidgetInput): SwitchColors {
  const theme = themeOf(input.context);
  const isOn = isChecked(input);
  const active = theme.color("colorControlActivated");
  if (!isEnabled(input)) return { track: "#0000001a", thumb: "#bdbdbd" };
  return {
    track: fade(isOn ? active : "#000000", 0.3),
    thumb: isOn ? active : theme.color("colorSwitchThumbNormal"),
  };
}

function materialColors(input: WidgetInput): SwitchColors {
  const theme = themeOf(input.context);
  const active = theme.color("colorControlActivated");
  const colors = isChecked(input)
    ? { track: fade(active, 0.54), thumb: active }
    : { track: fade(theme.color("colorOnSurface"), 0.32), thumb: theme.color("colorSurface") };
  return isEnabled(input) ? colors : { ...colors, track: fade(colors.track, 0.4) };
}

/** The thumb hangs over both ends of the track. */
const TRACK_INSET = 11.33;

/** A thin track with a round thumb that is higher than the track. */
function drawFlatSwitch(input: WidgetInput, area: Area, colors: SwitchColors): Shape[] {
  const track = colorAttribute(input, "app:trackTint", "android:trackTint") ?? colors.track;
  const thumb = colorAttribute(input, "app:thumbTint", "android:thumbTint") ?? colors.thumb;
  const middle = area.y + area.height / 2;
  const x = isChecked(input) ? area.x + area.width - 13.5 : area.x + 13.5;
  const line = {
    x: area.x + TRACK_INSET,
    y: middle - 7,
    width: area.width - TRACK_INSET * 2,
    height: 14,
  };
  return [
    rectangle(line, { radius: 7, fill: track }),
    { ...circle(x, middle, 10, thumb), elevation: 1 },
  ];
}

/** A high track that holds the thumb. */
function drawMaterial3Switch(input: WidgetInput, area: Area): Shape[] {
  const theme = themeOf(input.context);
  const isOn = isChecked(input);
  const middle = area.y + area.height / 2;
  const track = fadeWhenDisabled(
    input,
    colorAttribute(input, "app:trackTint") ??
      theme.color(isOn ? "colorPrimary" : "colorSurfaceContainerHighest"),
  );
  const thumb = fadeWhenDisabled(
    input,
    colorAttribute(input, "app:thumbTint") ?? theme.color(isOn ? "colorOnPrimary" : "colorOutline"),
  );
  const shape = rectangle(area, { radius: area.height / 2, fill: track });
  if (isOn) return [shape, circle(area.x + area.width - 16, middle, 12, thumb)];
  const line = fadeWhenDisabled(input, theme.color("colorOutline"));
  const outline = rectangle(
    { x: area.x + 1, y: area.y + 1, width: area.width - 2, height: area.height - 2 },
    { radius: area.height / 2 - 1, stroke: line, strokeWidth: 2 },
  );
  return [shape, outline, circle(area.x + 16, middle, 8, thumb)];
}

/**
 * A switch from the author's own drawables. Its width is twice the width of the thumb, or that of
 * the track when it is wider.
 */
function ownSwitch(input: WidgetInput): Pick<SwitchLook, "size" | "draw"> | null {
  const thumb = drawableAttribute(input, "android:thumb", "app:thumb");
  const track = drawableAttribute(input, "app:track", "android:track");
  if (!thumb || !track) return null;
  const thumbSize = drawableSize(thumb);
  const trackSize = drawableSize(track);
  const size = {
    width: Math.max(thumbSize.width * 2, trackSize.width),
    height: Math.max(thumbSize.height, trackSize.height),
  };
  return {
    size,
    draw: (_input, area) => {
      const x = isChecked(input) ? area.x + area.width - thumbSize.width : area.x;
      const y = area.y + (area.height - thumbSize.height) / 2;
      return [...drawDrawable(track, area), ...drawDrawable(thumb, { x, y, ...thumbSize })];
    },
  };
}
