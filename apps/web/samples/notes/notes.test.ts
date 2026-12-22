import { readFileSync } from "node:fs";
import { openSwb, type ActivityLogic, type Block, type ViewNode } from "swb-viewer/core";
import { describe, expect, it } from "vitest";
import { splitSpec } from "../../../../packages/swb-viewer/src/core/blocks/spec.ts";
import { buildSwb } from "../../../../packages/swb-viewer/test/support/build-swb.ts";
import { notes } from "./index.ts";

const file = readFileSync(new URL("../../public/samples/notes.swb", import.meta.url));
const project = openSwb(file);
const { images, sounds, fonts } = project.resources;

const views = Object.values(project.layouts).flatMap(({ all }) => all);
const scripts = Object.values(project.logic).flatMap((logic) =>
  Object.entries(logic.scripts).map(([key, blocks]) => ({ logic, key, blocks })),
);

describe("the finished file", () => {
  it("is the one that the source describes", () => {
    const isCurrent = Buffer.compare(file, buildSwb(notes)) === 0;
    expect(isCurrent, "Run `node scripts/build-samples.ts` after a change of the sample.").toBe(
      true,
    );
  });

  it("opens without a warning", () => {
    expect(project.warnings).toEqual([]);
  });

  it("has every screen", () => {
    expect(project.info).toMatchObject({
      appName: "Plant Notes",
      packageName: "com.example.plantnotes",
      iconPath: "resources/icons/icon.png",
    });
    expect(project.activities.map(({ name }) => name)).toEqual([
      "main",
      "plant",
      "edit",
      "tips",
      "settings",
    ]);
    expect(project.customViews.map(({ name }) => name)).toEqual([
      "plant_row",
      "day_cell",
      "tip_row",
      "_drawer_main",
    ]);
    expect(Object.keys(project.logic)).toEqual(project.activities.map(({ javaName }) => javaName));
  });

  it("has every shape of block", () => {
    const shapes = new Set(scripts.flatMap(({ blocks }) => blocks.map(({ type }) => type)));
    expect([...shapes].sort()).toEqual([" ", "a", "b", "c", "d", "e", "f", "l", "s", "v"]);
  });
});

describe("the parts of the sample", () => {
  it("has every file that it lists", () => {
    const listed = [...images, ...sounds, ...fonts];
    expect(listed.map(({ name }) => name)).toHaveLength(12);
    expect(listed.filter(({ path }) => path === null || !project.files.has(path))).toEqual([]);
  });

  it("only names pictures, fonts, layouts, colors and texts that are there", () => {
    const withoutEntry = (names: string[], entries: { name: string }[]) =>
      names.filter((name) => !entries.some((entry) => entry.name === name));
    const pictures = views.flatMap(({ image, layout }) => [
      // This is what Sketchware Pro saves when no picture was chosen.
      ...(image.resName !== "default_image" ? [image.resName] : []),
      ...(layout.backgroundResource ? [layout.backgroundResource] : []),
    ]);
    expect(pictures).toContain("meadow");
    expect(withoutEntry(pictures, images)).toEqual([]);

    const items = views.map(({ customView }) => customView).filter((name) => name !== "");
    expect(items).toEqual(["plant_row", "day_cell", "tip_row"]);
    expect(withoutEntry(items, project.customViews)).toEqual([]);

    const names = views.flatMap(authorNames);
    expect(names).toEqual(
      expect.arrayContaining(["@color/leaf", "@string/water_now", "@font/rounded"]),
    );
    expect(names.filter((name) => !isInAuthorFiles(name))).toEqual([]);
  });

  it("only uses views, variables, lists, components and files that are there", () => {
    expect(scripts.flatMap(({ logic, key, blocks }) => missingNames(logic, key, blocks))).toEqual(
      [],
    );
  });

  it("joins the blocks of every script into one piece", () => {
    for (const { logic, key, blocks } of scripts) {
      expect(connectedBlocks(blocks), `${logic.javaName}, ${key}`).toBe(blocks.length);
    }
  });

  it("only has example addresses", () => {
    const text = project.files
      .list()
      .filter(({ path }) => !/\.(png|wav|ttf)$/.test(path))
      .map(({ path }) => project.files.text(path))
      .join("\n");
    const servers = [...text.matchAll(/https?:\\?\/\\?\/([\w.-]+)/g)].map((match) => match[1]);
    // The last two are the names of file formats. Nothing is loaded from there.
    expect([...new Set(servers)].sort()).toEqual([
      "example.com",
      "schemas.android.com",
      "www.w3.org",
    ]);
    expect(text).not.toMatch(/[\w.]+@[\w-]+\.\w/);
  });
});

/** The names such as `@color/leaf` that a view uses. */
function authorNames({ text, layout, inject }: ViewNode): string[] {
  return [
    text.text,
    text.hint,
    text.resTextColor ?? "",
    text.resHintColor ?? "",
    layout.backgroundResColor ?? "",
    ...[...inject.matchAll(/"(@[^"]+)"/g)].map((match) => match[1]!),
  ].filter((value) => value.startsWith("@"));
}

function isInAuthorFiles(name: string): boolean {
  const [kind, key] = name.slice(1).split("/");
  if (kind === "font") return project.files.has(`data/files/resource/font/${key}.ttf`);
  const path = `data/files/resource/values/${kind}s.xml`;
  return project.files.has(path) && project.files.text(path).includes(`name="${key}"`);
}

const VIEW_MENUS = new Set([
  "view",
  "textview",
  "edittext",
  "imageview",
  "checkbox",
  "seekbar",
  "listview",
  "gridview",
  "recyclerview",
  "spinner",
  "ratingbar",
]);
const COMPONENT_MENUS = new Set([
  "intent",
  "file",
  "calendar",
  "timer",
  "dialog",
  "vibrator",
  "mediaplayer",
  "objectanimator",
  "requestnetwork",
]);
/** These offer words that every project has. */
const FIXED_MENUS = new Set([
  "typeface",
  "color",
  "visible",
  "intentAction",
  "intentFlags",
  "calendarField",
  "animatorproperty",
  "requestType",
  "method",
]);
const VARIABLE_TYPES: Record<string, number> = { varBool: 0, varInt: 1, varStr: 2, varMap: 3 };
const LIST_TYPES: Record<string, number> = { listInt: 1, listStr: 2, listMap: 3 };

/** Describes every value of a menu that names something which the project does not have. */
function missingNames(logic: ActivityLogic, key: string, blocks: Block[]): string[] {
  const viewIds = visibleViews(logic, key);
  const isThere = (menu: string, name: string): boolean => {
    if (FIXED_MENUS.has(menu)) return true;
    if (VIEW_MENUS.has(menu)) return viewIds.has(name);
    if (COMPONENT_MENUS.has(menu)) return logic.components.some(({ id }) => id === name);
    if (menu in VARIABLE_TYPES) return hasEntry(logic.variables, name, VARIABLE_TYPES[menu]);
    if (menu in LIST_TYPES) return hasEntry(logic.lists, name, LIST_TYPES[menu]);
    if (menu === "list") return logic.lists.some((entry) => entry.name === name);
    if (menu === "activity") return project.activities.some(({ className }) => className === name);
    if (menu === "resource") return images.some((image) => image.name === name);
    if (menu === "sound") return sounds.some((sound) => sound.name === name);
    if (menu === "font") return fonts.some((font) => font.name === name);
    return false;
  };
  return blocks.flatMap(({ spec, parameters }) =>
    splitSpec(spec)
      .filter((token) => token.kind === "field")
      .flatMap(({ type, name }, index) => {
        // In the header of a more block, the name of the argument comes after the menu.
        const menu = name.split(".")[0]!;
        const value = parameters[index];
        if (value === undefined) return [`${logic.javaName}, ${key}: "${spec}" needs a value`];
        if (type !== "m" || value.startsWith("@") || isThere(menu, value)) return [];
        return [`${logic.javaName}, ${key}: "${value}" in "${spec}"`];
      }),
  );
}

function hasEntry(entries: ActivityLogic["variables"], name: string, type: number | undefined) {
  return entries.some((entry) => entry.name === name && entry.type === type);
}

/** The views of the screen and its drawer, and those of a list item while a list fills it. */
function visibleViews(logic: ActivityLogic, key: string): Set<string> {
  const screen = project.activities.find(({ javaName }) => javaName === logic.javaName)!;
  const idsIn = (layout: string) =>
    (project.layouts[`${layout}.xml`]?.all ?? []).map(({ id }) => id);
  const list = project.layouts[screen.layoutName]!.all.find(
    ({ id }) => key === `${id}_onBindCustomView`,
  );
  return new Set([
    ...idsIn(screen.name),
    ...idsIn(`_drawer_${screen.name}`).map((id) => `_drawer_${id}`),
    ...(list ? idsIn(list.customView) : []),
  ]);
}

/** How many blocks somebody sees who follows the script from its first block. */
function connectedBlocks(blocks: Block[]): number {
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const waiting = blocks.slice(0, 1).map(({ id }) => id);
  const seen = new Set<string>();
  for (const id of waiting) {
    const block = byId.get(id);
    if (!block) throw new Error(`There is no block ${id}.`);
    if (seen.has(id)) throw new Error(`Block ${id} is in two places.`);
    seen.add(id);
    const values = block.parameters.filter((value) => value.startsWith("@"));
    const links = [block.subStack1, block.subStack2, block.nextBlock].filter((link) => link >= 0);
    waiting.push(...values.map((value) => value.slice(1)), ...links.map(String));
  }
  return seen.size;
}
