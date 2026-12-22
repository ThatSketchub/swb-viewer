/** Finds the scripts that run before anybody can do something in the app. */
import type { ActivityLogic } from "../../types";

const FIRST_SCRIPTS = ["onCreate_initializeLogic", "onStart_onStart", "onResume_onResume"];

/** The keys of the first scripts of a screen, each with the More Blocks that it runs behind it. */
export function openingScripts(logic: ActivityLogic | undefined): string[] {
  const scripts = logic?.scripts ?? {};
  const found = new Set<string>();
  const waiting = FIRST_SCRIPTS.toReversed();
  for (let key = waiting.pop(); key !== undefined; key = waiting.pop()) {
    if (found.has(key) || !Object.hasOwn(scripts, key)) continue;
    found.add(key);
    const moreBlocks = scripts[key]!.flatMap(({ opCode, spec }) =>
      opCode === "definedFunc" ? [`${spec.split(" ", 1)[0]}_moreBlock`] : [],
    );
    waiting.push(...moreBlocks.toReversed());
  }
  return [...found];
}
