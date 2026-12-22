/**
 * Writes the sample projects of the website into `apps/web/public/samples`:
 *
 *     node scripts/build-samples.ts
 *
 * Every run gives the same bytes, so a file only changes when its source in `apps/web/samples`
 * or the builder changes.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { notes } from "../apps/web/samples/notes/index.ts";
import { buildSwb } from "../packages/swb-viewer/test/support/build-swb.ts";

const SAMPLES = { notes };
/** A sample has to open at once, on a phone as well. */
const LARGEST_SIZE = 300_000;

const folder = new URL("../apps/web/public/samples/", import.meta.url);
mkdirSync(folder, { recursive: true });

for (const [name, description] of Object.entries(SAMPLES)) {
  const file = buildSwb(description);
  if (file.length > LARGEST_SIZE) {
    throw new Error(`${name}.swb has ${file.length} bytes. It may have ${LARGEST_SIZE} at most.`);
  }
  writeFileSync(new URL(`${name}.swb`, folder), file);
  console.log(`${name}.swb: ${file.length} bytes`);
}
