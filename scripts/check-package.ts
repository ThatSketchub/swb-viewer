/**
 * Checks that other projects can use the built package. Run `npm run build` before it:
 *
 *     node scripts/check-package.ts
 *
 * It compiles `scripts/package-check/project.tsx` against the types in `dist`, once for each way in
 * which TypeScript can look for a package.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SETTINGS = [
  { module: "esnext", moduleResolution: "bundler" },
  { module: "node16", moduleResolution: "node16" },
  { module: "nodenext", moduleResolution: "nodenext" },
];

const pathOf = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
if (!existsSync(pathOf("packages/swb-viewer/dist/index.d.ts"))) {
  throw new Error("The package is not built yet. Run npm run build first.");
}

for (const { module, moduleResolution } of SETTINGS) {
  const { status } = spawnSync(
    process.execPath,
    [
      pathOf("node_modules/typescript/bin/tsc"),
      "--project",
      pathOf("scripts/package-check"),
      "--module",
      module,
      "--moduleResolution",
      moduleResolution,
    ],
    { stdio: "inherit" },
  );
  console.log(`${moduleResolution}: ${status === 0 ? "the types work" : "the types do not work"}`);
  if (status !== 0) process.exitCode = 1;
}
