import { useMemo, useSyncExternalStore } from "react";

import { findImage, resolveColor, vectorDrawableToSvg } from "../../core/preview";
import { findFont } from "../../core/preview/resources/fonts";
import { SYSTEM_FONT_STACK } from "../../core/text/measure";
import type { SwbProject } from "../../core/types";
import type { DrawingAssets } from "../drawing/ScreenDrawing";
import { isGif, toArrayBuffer } from "./files";

/** Whether a font of the project can be used already, or at all. */
export type FontState = "loading" | "ready" | "failed";

/** What the browser needs to show the pictures, sounds and fonts of a project. */
export interface ProjectAssets extends DrawingAssets {
  /** The address of any file in the project, for pictures and sounds. */
  fileUrl(path: string): string | null;
  /** Starts to load the font when nothing has asked for it before. */
  fontState(name: string): FontState;
}

interface ProjectFont {
  family: string;
  state: FontState;
  /** `null` until the browser has read the file. */
  face: FontFace | null;
}

let fontCount = 0;

/**
 * Gives the browser addresses for the pictures, sounds and fonts of a project. Everything is made
 * when it is first needed, and given back when the project is closed.
 */
class AssetStore {
  readonly #project: SwbProject;
  readonly #urls = new Map<string, string | null>();
  readonly #fonts = new Map<string, ProjectFont>();
  readonly #listeners = new Set<() => void>();
  #assets: ProjectAssets;

  constructor(project: SwbProject) {
    this.#project = project;
    this.#assets = this.#createAssets();
  }

  /** Another object after every change, so that everything that uses it is drawn again. */
  readonly current = (): ProjectAssets => this.#assets;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
      // React can take a component off the page and put it straight back.
      setTimeout(() => {
        if (this.#listeners.size === 0) this.#giveBack();
      });
    };
  };

  #createAssets(): ProjectAssets {
    const fileUrl = (path: string) => this.#fileUrl(path);
    return {
      fileUrl,
      imageUrl: (name) => {
        const image = findImage(this.#project, name);
        return image && fileUrl(image.path);
      },
      fontFamily: (name) => {
        const { family, state } = this.#font(name);
        return state === "ready" ? `"${family}", ${SYSTEM_FONT_STACK}` : null;
      },
      fontState: (name) => this.#font(name).state,
    };
  }

  #fileUrl(path: string): string | null {
    const known = this.#urls.get(path);
    if (known !== undefined) return known;
    const url = createUrl(this.#project, path);
    this.#urls.set(path, url);
    return url;
  }

  #font(name: string): ProjectFont {
    const known = this.#fonts.get(name);
    if (known) return known;
    const path = findFont(this.#project, name);
    const font: ProjectFont = {
      family: `swb-project-font-${++fontCount}`,
      state: path === null ? "failed" : "loading",
      face: null,
    };
    this.#fonts.set(name, font);
    if (path !== null) void this.#loadFont(name, path, font);
    return font;
  }

  async #loadFont(name: string, path: string, font: ProjectFont): Promise<void> {
    try {
      const face = new FontFace(font.family, toArrayBuffer(this.#project.files.bytes(path)));
      await face.load();
      // The project may have been closed in the meantime.
      if (this.#fonts.get(name) !== font) return;
      document.fonts.add(face);
      font.face = face;
      font.state = "ready";
    } catch {
      // Texts of the screens stay in the standard font. The page with the fonts names the problem.
      font.state = "failed";
    }
    this.#assets = this.#createAssets();
    for (const listener of this.#listeners) listener();
  }

  #giveBack(): void {
    for (const url of this.#urls.values()) if (url) URL.revokeObjectURL(url);
    for (const { face } of this.#fonts.values()) if (face) document.fonts.delete(face);
    this.#urls.clear();
    this.#fonts.clear();
    this.#assets = this.#createAssets();
  }
}

/**
 * The addresses for a project. The result is another object when one of its fonts has arrived, and
 * `null` as long as there is no project.
 */
export function useProjectAssets(project: SwbProject | null): ProjectAssets | null {
  const store = useMemo(() => project && new AssetStore(project), [project]);
  const current = store ? store.current : noAssets;
  return useSyncExternalStore(store ? store.subscribe : subscribeToNothing, current, current);
}

const noAssets = () => null;
const subscribeToNothing = () => () => {};

function createUrl(project: SwbProject, path: string): string | null {
  try {
    const bytes = project.files.bytes(path);
    // Some projects have a vector picture in a file that is called `.png`.
    if (/\.xml$/i.test(path) || bytes[0] === "<".charCodeAt(0)) {
      const xml = new TextDecoder().decode(bytes);
      const svg = vectorDrawableToSvg(xml, (value) => resolveColor(project, value));
      return svg && URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    }
    return URL.createObjectURL(new Blob([toArrayBuffer(bytes)], { type: mediaType(path, bytes) }));
  } catch {
    return null;
  }
}

/** Only the types that a browser shows or plays. It never gets a type that could run code. */
function mediaType(path: string, bytes: Uint8Array): string {
  if (isGif(bytes)) return "image/gif";
  const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  switch (extension) {
    case "png":
    case "gif":
    case "webp":
    case "bmp":
      return `image/${extension}`;
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "mp3":
      return "audio/mpeg";
    case "ogg":
      return "audio/ogg";
    case "wav":
      return "audio/wav";
    case "m4a":
      return "audio/mp4";
    default:
      return "application/octet-stream";
  }
}
