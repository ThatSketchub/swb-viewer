import { useEffect, useState } from "react";

import { damagedArchive, SwbError } from "../../core/errors";
import { openSwb, readSource, type SwbSource } from "../../core/open";
import type { SwbProject } from "../../core/types";

/** What the viewer can show: something to open, or a project that is already open. */
export type ViewerSource = SwbSource | SwbProject;

/** How far a project is on its way to the viewer. */
export type LoadState =
  | { status: "downloading"; loaded: number; total: number | null }
  | { status: "opening" }
  | { status: "ready"; project: SwbProject }
  | { status: "failed"; error: SwbError };

/** Opens a project whenever the source changes. An older one that is still loading is given up. */
export function useProject(source: ViewerSource): LoadState {
  const [news, setNews] = useState<{ source: unknown; load: LoadState } | null>(null);

  useEffect(() => {
    if (isProject(source)) return;
    const controller = new AbortController();
    const { signal } = controller;
    const report = (load: LoadState) => {
      if (!signal.aborted) setNews({ source, load });
    };
    openProject(source, signal, report).then(
      (project) => report({ status: "ready", project }),
      (error: unknown) => report({ status: "failed", error: toSwbError(error) }),
    );
    return () => controller.abort();
  }, [source]);

  // Until there is news about this source, the last news is about the one before it.
  return news && news.source === source ? news.load : startOf(source);
}

/** The name of the file, or `null` when the source does not tell one. */
export function nameOfSource(source: ViewerSource): string | null {
  if (source instanceof File) return source.name || null;
  if (typeof source !== "string" && !(source instanceof URL)) return null;
  try {
    // Only the path counts, so any website will do for a link that starts at the current page.
    const { pathname } = new URL(source, "https://localhost/");
    const last = decodeURIComponent(pathname.slice(pathname.lastIndexOf("/") + 1));
    // Without an ending it is more likely a word or a number than the name of a file.
    return /.\.\w+$/.test(last) ? last : null;
  } catch {
    return null;
  }
}

function startOf(source: ViewerSource): LoadState {
  if (isProject(source)) return { status: "ready", project: source };
  if (typeof source === "string" || source instanceof URL) {
    return { status: "downloading", loaded: 0, total: null };
  }
  return { status: "opening" };
}

function isProject(source: ViewerSource): source is SwbProject {
  return typeof source === "object" && source !== null && "info" in source && "files" in source;
}

async function openProject(
  source: SwbSource,
  signal: AbortSignal,
  report: (load: LoadState) => void,
): Promise<SwbProject> {
  const data = await readSource(source, {
    signal,
    onProgress: (loaded, total) => report({ status: "downloading", loaded, total }),
  });
  report({ status: "opening" });
  // Opening keeps the browser busy for a moment, so let it show the message first.
  await new Promise((resolve) => setTimeout(resolve, 30));
  signal.throwIfAborted();
  return openSwb(data);
}

function toSwbError(error: unknown): SwbError {
  return error instanceof SwbError ? error : damagedArchive(error);
}
