/**
 * Finishes the types of the package after TypeScript has written them into `dist`:
 *
 *     node scripts/finish-types.ts
 *
 * The source imports files without an extension, and TypeScript copies that into the types. Projects
 * with the setting `node16` or `nodenext` need the whole path, so this writes it. It also gives the
 * style sheet a type, because TypeScript only allows importing files that it knows.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../packages/swb-viewer/dist/", import.meta.url));
const STYLE_IMPORT = /^import "[^"]+\.css";\n/gm;
const RELATIVE_IMPORT = /(?<=\bfrom |\bimport\()"(\.{1,2}(?:\/[^"]*)?)"/g;

for (const name of readdirSync(dist, { recursive: true, encoding: "utf8" })) {
  if (!name.endsWith(".d.ts")) continue;
  const file = join(dist, name);
  const types = readFileSync(file, "utf8")
    .replaceAll("\r\n", "\n")
    .replace(STYLE_IMPORT, "")
    .replace(RELATIVE_IMPORT, (_, path: string) => `"${withExtension(path, dirname(file))}"`);
  writeFileSync(file, types);
}
writeFileSync(join(dist, "style.css.d.ts"), "export {};\n");

function withExtension(path: string, folder: string): string {
  if (path.endsWith(".js")) return path;
  if (existsSync(join(folder, `${path}.d.ts`))) return `${path}.js`;
  if (existsSync(join(folder, path, "index.d.ts"))) return `${path}/index.js`;
  throw new Error(`The types in ${folder} import ${path}, which is not there.`);
}
