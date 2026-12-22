/** TextInputLayout: a text field with a box around it and room for a label above it. */
import { ROBOTO } from "../../text/layout";
import { fade } from "../resources/colors";
import { drawableName } from "../resources/references";
import type { ProjectResources } from "../resources/resources";
import type { CssColor, PreviewContext, Shape } from "../types";
import type { Attributes, WidgetInput } from "../widget";
import { chosenBackground } from "../widgets/background";
import type { Design } from "../resources/theme";
import { CENTER_LEFT } from "../widgets/box";
import { drawLabel } from "../widgets/label";
import { themeOf } from "../widgets/theme";
import { baselineOf, type LayoutNode } from "./node";

type BoxKind = "none" | "outline" | "filled";

const LABEL_SIZE = 12;
/** How high the letters of the small label reach above the line that they stand on. */
const LABEL_ASCENT = LABEL_SIZE * ROBOTO.ascent;
const LABEL_ROOM = { none: LABEL_ASCENT, outline: LABEL_ASCENT / 2, filled: 0 };
/** Where the text starts in a field without a padding from the author. */
const TEXT_START = { none: 4, outline: 16, filled: 16 };
/** The space between the label and the ends of the line that it interrupts. */
const LABEL_GAP = 4;

const RADIUS = 4;
const ICON_SPACE = 48;
const ICON_SIZE = 24;

/** By the value of `app:endIconMode`. The other ones only show up while somebody types. */
const END_ICONS: ReadonlyMap<string, { d: string; isLine: boolean }> = new Map([
  ["dropdown_menu", { d: "M7 10H17L12 15Z", isLine: false }],
  [
    "password_toggle",
    {
      d: "M2.5 12C6 6.5 18 6.5 21.5 12C18 17.5 6 17.5 2.5 12ZM15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0M4.5 4.5L19.5 19.5",
      isLine: true,
    },
  ],
]);

/** In dp. A field is at least as high as the button in it. */
const LOWEST_WITH_ICON = 48;

/** Draws the box, the label and the icons around the text field in a TextInputLayout. */
export function styleTextInput(
  node: LayoutNode,
  { attributes, context }: WidgetInput,
  resources: ProjectResources,
): void {
  node.settings.orientation = "vertical";
  const field = node.children.find(({ label }) => /(?:EditText|AutoCompleteTextView)$/.test(label));
  if (!field?.view) return;

  const kind = readBoxKind(attributes, themeOf(context).design);
  const { settings, view } = field;
  const hasLabel = attributes.get("app:hintEnabled") !== "false";
  const labelRoom = hasLabel ? LABEL_ROOM[kind] : 0;
  // The room for the label takes the place of the margin that the author chose.
  if (kind !== "filled") settings.margin = { ...settings.margin, top: labelRoom };
  node.container = {
    ...node.container,
    baseline: () => {
      const baseline = baselineOf(field);
      return baseline === null ? null : node.settings.padding.top + labelRoom + baseline;
    },
  };

  const startIcon = drawableName(attributes.get("app:startIconDrawable") ?? "");
  const endIcon = END_ICONS.get(readEndIconMode(attributes));
  if (startIcon || endIcon) settings.minHeight = Math.max(settings.minHeight, LOWEST_WITH_ICON);
  const hint = attributes.get("android:hint") ?? attributes.get("app:hint");
  settings.attributes = new Map([
    ...(hint === undefined ? [] : ([["android:hint", hint]] as const)),
    ...(startIcon ? ([["android:paddingStart", `${ICON_SPACE}dp`]] as const) : []),
    ...(endIcon ? ([["android:paddingEnd", `${ICON_SPACE}dp`]] as const) : []),
    ...settings.attributes,
  ]);

  // A field with a background of its own keeps it instead of the box.
  const input = { view, attributes: settings.attributes, context };
  const box = chosenBackground(input) ? "none" : kind;
  const color = (name: string) => resources.color(`?attr/${name}`) ?? "#000000";
  const content = color("colorOnSurface");
  const label = context.text(input.attributes.get("android:hint") ?? view.text.hint);
  const text = context.text(input.attributes.get("android:text") ?? view.text.text);
  // The hint only moves up when there is a text in its place.
  const labelWidth = text && hasLabel ? context.measurer.advance(label, { size: LABEL_SIZE }) : 0;
  if (hasLabel) moveHint(field, readHintColor(attributes, resources), context);

  const { draw } = node;
  node.draw = (layout) => {
    const shapes = draw(layout);
    const { x, y, width, height } = field;
    const labelX = x + (settings.padding.left || TEXT_START[kind]);
    if (box === "outline") {
      const stroke = resources.theme.isMaterial3 ? color("colorOutline") : fade(content, 0.38);
      const gap = { from: labelX - LABEL_GAP, to: labelX + labelWidth + LABEL_GAP };
      shapes.push(outline(field, labelWidth > 0 ? gap : null, stroke));
    }
    if (box === "filled") {
      const fill = resources.theme.isMaterial3
        ? color("colorSurfaceContainerHighest")
        : fade(content, 0.12);
      shapes.push(
        { kind: "rect", x, y, width, height, radius: [RADIUS, RADIUS, 0, 0], fill },
        { kind: "rect", x, y: y + height - 1, width, height: 1, fill: fade(content, 0.42) },
      );
    }
    if (labelWidth > 0) {
      const top = box === "filled" ? y + 8 : y - LABEL_ROOM[kind];
      const place = { x: labelX, y: top + LABEL_ASCENT, size: LABEL_SIZE };
      shapes.push({ kind: "text", text: label, ...place, color: fade(content, 0.6) });
    }

    const iconY = y + (height - ICON_SIZE) / 2;
    const inset = (ICON_SPACE - ICON_SIZE) / 2;
    const iconColor = fade(content, 0.6);
    if (startIcon) {
      const place = { x: x + inset, y: iconY, width: ICON_SIZE, height: ICON_SIZE };
      shapes.push({ kind: "image", name: startIcon, ...place, tint: iconColor });
    }
    if (endIcon) {
      const paint = endIcon.isLine ? { stroke: iconColor, strokeWidth: 1.5 } : { fill: iconColor };
      const iconX = x + width - inset - ICON_SIZE;
      shapes.push({ kind: "path", d: endIcon.d, x: iconX, y: iconY, ...paint });
    }
    return shapes;
  };
}

function readBoxKind(attributes: Attributes, design: Design): BoxKind {
  const style = attributes.get("style") ?? "";
  if (style.includes("OutlinedBox")) return "outline";
  if (style.includes("FilledBox")) return "filled";
  if (design === "classic") return "none";
  return design === "material3" ? "outline" : "filled";
}

function readEndIconMode(attributes: Attributes): string {
  const mode = attributes.get("app:endIconMode");
  if (mode !== undefined) return mode;
  if (attributes.get("app:passwordToggleEnabled") === "true") return "password_toggle";
  return attributes.get("style")?.includes("ExposedDropdownMenu") ? "dropdown_menu" : "";
}

/** The color of the hint as a value for an attribute. The box ignores the one of the field. */
function readHintColor(attributes: Attributes, { theme, color }: ProjectResources): string {
  const own = attributes.get("android:textColorHint");
  if (own !== undefined) return own;
  if (theme.isMaterial3) return "?attr/colorOnSurfaceVariant";
  return `#99${(color("?attr/colorOnSurface") ?? "#000000").slice(1, 7)}`;
}

/**
 * The box draws the hint and not the field. So it is always one line, in the color of the box, and
 * the size of the field does not depend on it.
 */
function moveHint(field: LayoutNode, color: string, context: PreviewContext): void {
  const { draw, settings } = field;
  const attributes = new Map(settings.attributes);
  const hint = attributes.get("android:hint") ?? field.view?.text.hint ?? "";
  const isEmpty = !(attributes.get("android:text") ?? field.view?.text.text);
  settings.attributes = new Map([...attributes, ["android:hint", ""]]);
  if (!isEmpty || !hint) return;

  // Only the first line of the hint shows.
  const [firstLine = "", ...others] = context.text(hint).split("\n");
  const line = others.length > 0 ? `${firstLine}…` : firstLine;
  attributes.set("android:hint", line);
  attributes.set("android:singleLine", "true");
  attributes.set("android:textColorHint", color);
  field.draw = (node) => {
    const shapes = draw({ ...node, settings: { ...node.settings, attributes } });
    // A field cuts its text off at the edge, but the box ends a long hint with `…`.
    return shapes.map((shape) => {
      if (shape.kind !== "text" || (shape.align ?? "left") !== "left") return shape;
      const { x, size, weight } = shape;
      const end = attributes.has("android:paddingEnd") ? ICON_SPACE : settings.padding.right || x;
      const area = { x, y: 0, width: Math.max(0, node.width - x - end), height: node.height };
      const [cut] = drawLabel(context, line, area, {
        size,
        weight,
        color: shape.color,
        placement: CENTER_LEFT,
      });
      return cut?.kind === "text" ? { ...shape, text: cut.text, width: cut.width } : shape;
    });
  };
}

/** A line around the field, half a line inside its edge. The label can interrupt it at the top. */
function outline(
  { x, y, width, height }: LayoutNode,
  gap: { from: number; to: number } | null,
  stroke: CssColor,
): Shape {
  const [left, top, right, bottom] = [x + 0.5, y + 0.5, x + width - 0.5, y + height - 0.5];
  const size = { width: Math.max(0, width - 1), height: Math.max(0, height - 1) };
  // The corners stay whole when the label starts close to the edge.
  const from = Math.max(gap?.from ?? 0, left + RADIUS);
  const to = Math.min(gap?.to ?? 0, right - RADIUS);
  if (from >= to || size.height < RADIUS * 2) {
    return { kind: "rect", x: left, y: top, ...size, radius: RADIUS, stroke, strokeWidth: 1 };
  }
  const corner = (endX: number, endY: number) => `A${RADIUS} ${RADIUS} 0 0 1 ${endX} ${endY}`;
  const d =
    `M${to} ${top}H${right - RADIUS}${corner(right, top + RADIUS)}` +
    `V${bottom - RADIUS}${corner(right - RADIUS, bottom)}` +
    `H${left + RADIUS}${corner(left, bottom - RADIUS)}` +
    `V${top + RADIUS}${corner(left + RADIUS, top)}H${from}`;
  return { kind: "path", d, x: 0, y: 0, stroke, strokeWidth: 1 };
}
