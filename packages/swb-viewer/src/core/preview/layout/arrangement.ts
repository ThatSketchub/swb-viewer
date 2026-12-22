/** Reads from the code of a screen how it arranges the items of its lists. */
import type { ActivityLogic, Block } from "../../types";
import { openingScripts } from "../screen/opening-scripts";
import { MATCH_PARENT, WRAP_CONTENT } from "./settings";

/** What the code of a screen says about one list. */
export interface Arrangement {
  /** Whether the items stand in one row that people move to the side. */
  isHorizontal?: boolean;
  columns?: number;
  /** The size of one item, when the code sets it. */
  itemSize?: { width: number; height: number };
}

/** By the id of the list. */
export type Arrangements = ReadonlyMap<string, Arrangement>;

/** Longer source code is not searched. */
const MAX_SOURCE = 200_000;
const MAX_COLUMNS = 12;

/** What the code says about the lists of a screen when it opens. */
export function readArrangements(logic: ActivityLogic | undefined): Arrangements {
  const scripts = logic?.scripts ?? {};
  const result = new Map<string, Arrangement>();
  // A script that runs later counts only for the lists that the ones before it say nothing about.
  for (const script of new Set([...openingScripts(logic), ...Object.keys(scripts)])) {
    for (const [id, arrangement] of readScript(script, scripts[script]!)) {
      result.set(id, merge(arrangement, result.get(id)));
    }
  }
  return result;
}

/** Inside one script, the last call counts. */
function readScript(script: string, blocks: readonly Block[]): Arrangements {
  const result = new Map<string, Arrangement>();
  for (const block of withVariableNames(blocks)) {
    readBlock(block, script, (id, arrangement) =>
      result.set(id, merge(result.get(id), arrangement)),
    );
  }
  return result;
}

/** What `winner` says goes first. A layout manager always brings its own number of columns. */
function merge(other: Arrangement = {}, winner: Arrangement = {}): Arrangement {
  const { itemSize } = other;
  if (winner.isHorizontal === undefined) return { ...other, ...winner };
  return { ...(itemSize && { itemSize }), ...winner };
}

/** The view of a block can stand in a block of its own, which then has the name of the view. */
function withVariableNames(blocks: readonly Block[]): Block[] {
  const names = new Map(
    blocks
      .filter(({ opCode }) => opCode === "getVar")
      .map(({ id, spec }) => [`@${id}`, /[\w.]{1,100}$/.exec(spec)?.[0] ?? ""]),
  );
  return blocks.map((block) => ({
    ...block,
    parameters: block.parameters.map((parameter) => names.get(parameter) ?? parameter),
  }));
}

function readBlock(
  { opCode, parameters }: Block,
  script: string,
  add: (id: string, arrangement: Arrangement) => void,
): void {
  const [first = "", second = ""] = parameters;
  switch (opCode) {
    case "recyclerSetLayoutManager":
      add(first, { isHorizontal: false });
      break;
    case "recyclerSetLayoutManagerHorizontal":
      add(first, { isHorizontal: true });
      break;
    case "gridSetNumColumns":
      add(first, readColumns(second));
      break;
    case "setRecyclerViewLayoutParams":
      add(script.replace(/_onBindCustomView$/, ""), {
        itemSize: { width: readSize(first), height: readSize(second) },
      });
      break;
    case "addSourceDirectly":
      readSource(first.slice(0, MAX_SOURCE), add);
      break;
  }
}

function readColumns(text: string): Arrangement {
  const columns = /^\d{1,2}$/.test(text) ? Number(text) : 0;
  return columns > 0 && columns <= MAX_COLUMNS ? { columns } : {};
}

function readSize(name: string): number {
  return name === "WRAP_CONTENT" ? WRAP_CONTENT : MATCH_PARENT;
}

/** Finds calls such as `list1.setLayoutManager(new GridLayoutManager(this, 2))`. */
function readSource(source: string, add: (id: string, arrangement: Arrangement) => void): void {
  for (const [, id = "", call, rest = ""] of source.matchAll(
    /\b(\w{1,100})\.(setLayoutManager|setNumColumns)\(([^;]{0,300})/g,
  )) {
    if (call === "setNumColumns") {
      add(id, readColumns(/^(\d{1,2})\)/.exec(rest)?.[1] ?? ""));
      continue;
    }
    const isHorizontal = /\bHORIZONTAL\b/.test(rest);
    const isGrid = /\b(?:Staggered)?GridLayoutManager\(/.test(rest);
    const columns = isGrid ? /[(,]\s{0,9}(\d{1,2})\s{0,9}[,)]/.exec(rest)?.[1] : undefined;
    add(id, { isHorizontal, ...readColumns(columns ?? "") });
  }
}
