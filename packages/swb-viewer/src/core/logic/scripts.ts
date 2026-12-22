/** Lists the scripts of an activity, with the block that stands at the top of each one. */
import type { ScriptHeader } from "../blocks/layout";
import { splitSpec, type SpecToken } from "../blocks/spec";
import {
  classicColor,
  menuBlockType,
  menuLabel,
  UNKNOWN_BLOCK_COLOR,
  type ColorTheme,
} from "../tables/blocks";
import { eventSpec } from "../tables/events";
import type { ActivityLogic, Block, EventEntry } from "../types";

/**
 * The part of an activity that a script belongs to. `unused` holds blocks that the project still has
 * although their event was removed.
 */
export type ScriptGroup = "activity" | "view" | "component" | "drawer" | "moreBlock" | "unused";

/** A script of an activity, as a list shows it. */
export interface ScriptInfo {
  /** The key in `ActivityLogic.scripts`. */
  key: string;
  group: ScriptGroup;
  /** The view, component or more block, or the name of the activity event. */
  target: string;
  eventName: string;
  /** The text of the header block. It can hold values, for example `%d.position`. */
  spec: string;
  /** The same text in plain words, for example `When list1 item clicked`. */
  title: string;
  blockCount: number;
}

const ON_CREATE = { key: "onCreate_initializeLogic", target: "onCreate" } as const;
const MORE_BLOCK = "moreBlock";

/** Every script in the order of the app: activity, views, components, drawer and more blocks. */
export function listScripts(logic: ActivityLogic): ScriptInfo[] {
  const scripts = new Map<string, ScriptInfo>();
  const add = (
    key: string,
    group: ScriptGroup,
    target: string,
    eventName: string,
    spec: string,
  ) => {
    if (scripts.has(key)) return;
    const blockCount = logic.scripts[key]?.length ?? 0;
    scripts.set(key, { key, group, target, eventName, spec, title: plainTitle(spec), blockCount });
  };

  add(
    ON_CREATE.key,
    "activity",
    ON_CREATE.target,
    "initializeLogic",
    eventSpec(ON_CREATE.target, "initializeLogic"),
  );
  for (const event of logic.events) {
    const spec = eventSpec(event.targetId, event.eventName);
    add(event.key, groupOf(event), event.targetId, event.eventName, spec);
  }
  for (const { key, name, spec } of logic.moreBlocks) {
    add(key, "moreBlock", moreBlockName(name), MORE_BLOCK, moreBlockSpec(spec || name));
  }
  for (const key of Object.keys(logic.scripts)) {
    const split = key.lastIndexOf("_");
    const target = split > 0 ? key.slice(0, split) : key;
    const eventName = split > 0 ? key.slice(split + 1) : "";
    const isMoreBlock = eventName === MORE_BLOCK;
    add(
      key,
      "unused",
      target,
      eventName,
      isMoreBlock ? moreBlockSpec(target) : eventSpec(target, eventName),
    );
  }

  const order: ScriptGroup[] = ["activity", "view", "component", "drawer", "moreBlock", "unused"];
  return [...scripts.values()].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

/** The block at the top of a script, with a value block for everything that the event hands over. */
export function scriptHeader(spec: string, theme: ColorTheme): ScriptHeader {
  return {
    spec,
    color: classicColor("", "h", theme) ?? UNKNOWN_BLOCK_COLOR,
    arguments: splitSpec(spec)
      .filter((token) => token.kind === "field")
      .map(argumentBlock),
  };
}

function argumentBlock(token: SpecToken & { kind: "field" }, index: number): Block | null {
  const block: Block = {
    id: String(index),
    opCode: "getArg",
    spec: token.name,
    type: token.type,
    typeName: "",
    color: 0,
    parameters: [],
    subStack1: -1,
    subStack2: -1,
    nextBlock: -1,
  };
  if (token.type !== "m") return block;

  // `%m.view.button` is a value called `button` from the menu `view`.
  const dot = token.name.lastIndexOf(".");
  if (dot < 0) return null;
  const menu = token.name.slice(0, dot);
  return {
    ...block,
    spec: token.name.slice(dot + 1),
    type: menuBlockType(menu),
    typeName: menuLabel(menu),
  };
}

function groupOf(event: EventEntry): ScriptGroup {
  switch (event.eventType) {
    case 1:
      return "view";
    case 2:
      return "component";
    case 4:
      return "drawer";
    default:
      return "activity";
  }
}

/** The name without the type that it returns: `total[double]` becomes `total`. */
export function moreBlockName(name: string): string {
  const { before, after } = splitReturnType(name);
  return before + after;
}

/** `Define total %d.price (returns double)`. */
function moreBlockSpec(spec: string): string {
  const { before, type, after } = splitReturnType(spec);
  if (type === null) return `Define ${before}`;
  // A letter for the shape of the block can come first, as in `l|List Map`.
  return `Define ${before} (returns ${type.split("|")[1] ?? type})${after}`;
}

/**
 * Takes the return type out of the name or the text of a more block. It is written between square
 * brackets, for example `total[double]` or `rows[l|List Map]`.
 */
export function splitReturnType(spec: string): {
  before: string;
  type: string | null;
  after: string;
} {
  const open = spec.indexOf("[");
  const close = spec.lastIndexOf("]");
  if (open < 0 || close < open) return { before: spec, type: null, after: "" };
  return {
    before: spec.slice(0, open),
    type: spec.slice(open + 1, close),
    after: spec.slice(close + 1),
  };
}

function plainTitle(spec: string): string {
  return splitSpec(spec)
    .filter((token) => token.kind === "label")
    .map((token) => token.text)
    .join(" ");
}
