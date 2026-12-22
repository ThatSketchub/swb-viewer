/** Helpers for the files of a project: what they are, how large, and how to save them. */
import type { CodeLanguage } from "../../core/codegen/types";

/** How the viewer can show a file. */
export type FileKind = "text" | "image" | "sound" | "font" | "other";

const IMAGE = /\.(png|jpe?g|gif|webp|bmp)$/i;
const SOUND = /\.(mp3|ogg|wav|m4a)$/i;
const FONT = /\.(ttf|otf)$/i;

/** Whether a file holds a GIF picture. Authors rename them to `.mp3`, because the app takes no GIF. */
export function isGif(bytes: Uint8Array): boolean {
  return String.fromCharCode(...bytes.subarray(0, 4)) === "GIF8";
}

/** Tells by its ending what a file is. The content is only read when the ending is not enough. */
export function fileKind(path: string, bytes: () => Uint8Array): FileKind {
  if (IMAGE.test(path)) return "image";
  if (SOUND.test(path)) return isGif(bytes()) ? "image" : "sound";
  if (FONT.test(path)) return "font";
  return bytes().subarray(0, 4_096).includes(0) ? "other" : "text";
}

/** The language that a file is colored as. */
export function languageOf(path: string, text: string): CodeLanguage {
  const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  if (extension === "java") return "java";
  if (extension === "kt") return "kotlin";
  if (extension === "xml" || extension === "svg" || extension === "html") return "xml";
  if (extension === "json") return "json";
  if (extension === "gradle") return "gradle";
  return /^\s*[[{]/.test(text) && !text.startsWith("[Ljava") ? "json" : "text";
}

/** A size as people read it, for example `2.5 kB`. */
export function formatSize(bytes: number): string {
  if (bytes < 1_000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(bytes < 10_000 ? 1 : 0)} kB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** Gives the browser a file to save. */
export function saveFile(name: string, content: string | Uint8Array, type: string): void {
  const part = typeof content === "string" ? content : toArrayBuffer(content);
  const url = URL.createObjectURL(new Blob([part], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A file name without the characters that some systems do not allow. */
export function safeFileName(name: string): string {
  const safe = name.replace(/[\\/:*?"<>|\p{Cc}\s]+/gu, " ").trim();
  return safe === "" ? "project" : safe.slice(0, 80);
}

/** A copy that a `Blob` or a `FontFace` accepts, whatever memory the bytes come from. */
export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}
