import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename } from "node:path";

import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const FONT_RULES = "src/react/styles/fonts.css";
const FONT_IMPORT = '@import "./fonts.css";';

/**
 * Vite puts every font of a library into its style sheet, which would make each visitor download
 * all of them. This keeps them as files next to it, so that a browser only loads what it needs.
 */
export function fontFiles(): Plugin {
  const { resolve } = createRequire(import.meta.url);
  return {
    name: "font-files",
    apply: "build",
    enforce: "pre",
    transform(code) {
      return code.includes(FONT_IMPORT) ? code.replace(FONT_IMPORT, "") : null;
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const style = bundle["style.css"];
        if (style?.type !== "asset") this.error("The style sheet was not built.");
        const rules = readFileSync(new URL(FONT_RULES, import.meta.url), "utf8").replace(
          /url\("([^"]+)"\)/g,
          (_, path: string) => {
            const fileName = `fonts/${basename(path)}`;
            this.emitFile({ type: "asset", fileName, source: readFileSync(resolve(path)) });
            return `url("./${fileName}")`;
          },
        );
        style.source = `${rules}\n${String(style.source)}`;
      },
    },
  };
}

const STANDALONE_NOTICE = `/*!
 * swb-viewer, Copyright (c) 2026 The swb-viewer authors, MIT License
 * React, Copyright (c) Meta Platforms, Inc. and affiliates, MIT License
 * fflate, Copyright (c) 2026 Arjun Barrett, MIT License
 *
 * The text of the MIT License is in THIRD_PARTY_NOTICES.md, which comes with swb-viewer.
 */`;

/**
 * `vite build` makes the package for projects that have React already, with one file for each file of
 * the source, so that a project only gets the parts that it uses. `vite build --mode standalone`
 * adds one file that contains React, for pages without any build step.
 */
export default defineConfig(({ mode }) => {
  const isStandalone = mode === "standalone";
  const entry: Record<string, string> = isStandalone
    ? { standalone: "src/index.ts" }
    : { index: "src/index.ts", "core/index": "src/core/index.ts" };
  return {
    plugins: [react(), fontFiles()],
    define: isStandalone ? { "process.env.NODE_ENV": '"production"' } : {},
    build: {
      target: "es2022",
      sourcemap: !isStandalone,
      emptyOutDir: !isStandalone,
      lib: {
        entry,
        formats: ["es"],
        cssFileName: "style",
      },
      rollupOptions: {
        external: isStandalone
          ? []
          : ["react", "react-dom", "react-dom/client", "react/jsx-runtime", "fflate"],
        output: isStandalone
          ? { minify: true, postBanner: STANDALONE_NOTICE }
          : {
              minify: false,
              preserveModules: true,
              preserveModulesRoot: "src",
              // Next.js and others need to know that this part runs in the browser.
              banner: (chunk) => (chunk.name === "index" ? '"use client";' : ""),
            },
      },
    },
    test: {
      include: ["src/**/*.test.{ts,tsx}", "test/**/*.test.{ts,tsx}"],
      // Some tests build very large projects, which takes a while on a slow computer.
      testTimeout: 30_000,
    },
  };
});
