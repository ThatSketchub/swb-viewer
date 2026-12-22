import { openSwb } from "../../src/core/index";
import type { SwbProject } from "../../src/core/types";
import { buildSwb, type SwbDescription } from "./build-swb";

/** Opens the project that the description makes. */
export function buildProject(description: SwbDescription): SwbProject {
  return openSwb(buildSwb(description));
}
