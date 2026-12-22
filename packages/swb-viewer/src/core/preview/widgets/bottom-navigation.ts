/** The bar at the bottom of a screen, with the entries of its menu or with sample ones. */
import { fade } from "../resources/colors";
import { drawableName, parseReference } from "../resources/references";
import { childElements, readXmlFile } from "../resources/xml";
import type { CssColor, PreviewImage, Shape } from "../types";
import type { Widget, WidgetInput } from "../widget";
import { attribute, colorAttribute } from "./attributes";
import { chosenBackground, drawBackground, elevationOf } from "./background";
import { areaInside, fill, fit, paddingOf, type Area } from "./box";
import { icon as drawIcon, type IconName } from "./icons";
import { drawLabel } from "./label";
import { rectangle } from "./shapes";
import { themeOf } from "./theme";

interface MenuEntry {
  title: string;
  picture: PreviewImage | null;
  /** Stands in for a picture that the app sets with its code. */
  icon: IconName;
}

const SAMPLE_ICONS: readonly IconName[] = ["circle", "square", "triangle"];
const SAMPLE_ENTRIES: readonly MenuEntry[] = SAMPLE_ICONS.map((icon, index) => ({
  title: `Item ${index + 1}`,
  picture: null,
  icon,
}));
const MOST_ENTRIES = 5;

const ICON_SIZE = 24;
const LARGEST_ENTRY = 168;

interface BarLook {
  height: number;
  background: CssColor | null;
  elevation: number;
  selected: CssColor;
  other: CssColor;
  selectedIcon: CssColor;
  /** The rounded shape behind the icon of the selected entry. */
  pill: CssColor | null;
  iconTop: number;
  labelSize: number;
  selectedLabelSize: number;
}

function barLook(input: WidgetInput): BarLook {
  const { design, color } = themeOf(input.context);
  const classic: BarLook = {
    height: 56,
    background: null,
    elevation: 8,
    selected: color("colorPrimary"),
    other: color("textColorSecondary"),
    selectedIcon: color("colorPrimary"),
    pill: null,
    iconTop: 8,
    labelSize: 12,
    selectedLabelSize: 14,
  };
  if (design === "classic") return classic;
  if (design === "material2") {
    const other = fade(color("colorOnSurface"), 0.6);
    return { ...classic, background: color("colorSurface"), other, selectedLabelSize: 12 };
  }
  return {
    height: 80,
    background: color("colorSurfaceContainer"),
    elevation: 3,
    selected: color("colorOnSurface"),
    other: color("colorOnSurfaceVariant"),
    selectedIcon: color("colorOnSecondaryContainer"),
    pill: color("colorSecondaryContainer"),
    iconTop: 16,
    labelSize: 12,
    selectedLabelSize: 12,
  };
}

/** The bar at the bottom of a screen, with the entries of its menu. */
export const bottomNavigation: Widget = {
  measure(input, width, height) {
    const { top, bottom } = paddingOf(input);
    return { width: fill(width, 360), height: fit(barLook(input).height + top + bottom, height) };
  },
  draw(input, width, height) {
    const look = barLook(input);
    const entries = entriesOf(input);
    const own = chosenBackground(input);
    const background =
      own ?? (look.background && ({ kind: "color", color: look.background } as const));
    const area = areaInside(width, height, paddingOf(input));
    const entryWidth = Math.min(area.width / entries.length, LARGEST_ENTRY);
    const start = area.x + (area.width - entryWidth * entries.length) / 2;
    return [
      ...drawBackground(background || null, width, height, elevationOf(input, look.elevation)),
      ...entries.flatMap((entry, index) => {
        const place = { ...area, x: start + index * entryWidth, width: entryWidth };
        return drawEntry(input, look, entry, place, index === 0, entries.length);
      }),
    ];
  },
};

/** Reads the author's menu file. Most apps add the entries with their code. */
function entriesOf(input: WidgetInput): readonly MenuEntry[] {
  const { files } = input.context.project;
  const menu = parseReference(attribute(input, "app:menu") ?? "");
  const root = menu && readXmlFile(files, `data/files/resource/menu/${menu.name}.xml`);
  const items = root ? childElements(root).filter(({ name }) => name === "item") : [];
  const entries = items.slice(0, MOST_ENTRIES).map(({ attributes }, index): MenuEntry => {
    const picture = drawableName(attributes.get("android:icon") ?? "");
    return {
      title: input.context.text(attributes.get("android:title") ?? ""),
      picture: picture ? input.context.image(picture) : null,
      icon: SAMPLE_ICONS[index % SAMPLE_ICONS.length]!,
    };
  });
  return entries.length > 0 ? entries : SAMPLE_ENTRIES;
}

/** With more than three entries, only the selected one has a text, unless the author says so. */
function hasLabel(input: WidgetInput, isSelected: boolean, count: number): boolean {
  switch (attribute(input, "app:labelVisibilityMode")) {
    case "labeled":
      return true;
    case "unlabeled":
      return false;
    case "selected":
      return isSelected;
    default:
      return isSelected || count <= 3;
  }
}

function drawEntry(
  input: WidgetInput,
  look: BarLook,
  entry: MenuEntry,
  place: Area,
  isSelected: boolean,
  count: number,
): Shape[] {
  const isLabeled = hasLabel(input, isSelected, count) && entry.title !== "";
  const iconColor =
    colorAttribute(input, "app:itemIconTint") ?? (isSelected ? look.selectedIcon : look.other);
  const textColor =
    colorAttribute(input, "app:itemTextColor") ?? (isSelected ? look.selected : look.other);
  const x = place.x + (place.width - ICON_SIZE) / 2;
  const y = isLabeled ? place.y + look.iconTop : place.y + (place.height - ICON_SIZE) / 2;
  const shapes: Shape[] = [];
  if (isSelected && look.pill) {
    const pill = { x: place.x + (place.width - 64) / 2, y: y - 4, width: 64, height: 32 };
    shapes.push(rectangle(pill, { fill: look.pill, radius: 16 }));
  }
  const size = { width: ICON_SIZE, height: ICON_SIZE };
  shapes.push(
    entry.picture
      ? { kind: "image", name: entry.picture.name, x, y, ...size, tint: iconColor }
      : drawIcon(entry.icon, x, y, ICON_SIZE, iconColor),
  );
  if (isLabeled) {
    const top = y + ICON_SIZE + (look.pill ? 6 : 0);
    const area = { x: place.x + 4, y: top, width: place.width - 8, height: 18 };
    const labelSize = isSelected ? look.selectedLabelSize : look.labelSize;
    const weight = look.pill === null ? 400 : 500;
    shapes.push(
      ...drawLabel(input.context, entry.title, area, { size: labelSize, color: textColor, weight }),
    );
  }
  return shapes;
}
