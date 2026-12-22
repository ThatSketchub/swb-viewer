import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/**
 * Projects come from strangers. The viewer never runs anything that is in them, and with these
 * rules the browser would refuse to do so as well. It may still download a project from any link.
 */
const RULES = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' blob:",
  "media-src blob:",
  "font-src 'self'",
  "connect-src 'self' https: http:",
  "base-uri 'none'",
  "form-action 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join("; ");

function contentSecurityPolicy(): Plugin {
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: RULES },
        injectTo: "head-prepend",
      },
    ],
  };
}

/** The licenses of everything that the built page brings along. */
function licenses(): Plugin {
  return {
    name: "licenses",
    apply: "build",
    generateBundle() {
      const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
      const source = `${read("../../LICENSE")}\n${read("../../packages/swb-viewer/THIRD_PARTY_NOTICES.md")}`;
      this.emitFile({ type: "asset", fileName: "licenses.txt", source });
    },
  };
}

const source = (path: string) =>
  fileURLToPath(new URL(`../../packages/swb-viewer/src/${path}`, import.meta.url));

export default defineConfig(({ command }) => ({
  // Relative addresses, so that the built page works in any folder of any server.
  base: "./",
  plugins: [react(), contentSecurityPolicy(), licenses()],
  resolve: {
    // `npm run dev` uses the source of the package, so that a change shows at once. The built page
    // uses the package as anybody else would get it.
    alias:
      command === "serve"
        ? [
            { find: /^swb-viewer\/style\.css$/, replacement: source("react/styles/index.css") },
            { find: /^swb-viewer\/core$/, replacement: source("core/index.ts") },
            { find: /^swb-viewer$/, replacement: source("index.ts") },
          ]
        : [],
    dedupe: ["react", "react-dom"],
  },
  build: { target: "es2022" },
  // The tests open whole projects, which takes a while on a slow computer.
  test: { testTimeout: 30_000 },
}));
