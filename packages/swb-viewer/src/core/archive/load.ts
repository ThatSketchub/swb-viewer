import { SwbError, tooLargeArchive } from "../errors";
import { DEFAULT_LIMITS } from "./open-archive";

/** How a project is downloaded. */
export interface DownloadOptions {
  /** Stops the download. */
  signal?: AbortSignal;
  /** Called while the file loads. `total` is `null` when the server does not tell the size. */
  onProgress?: (loaded: number, total: number | null) => void;
  /** The most bytes to download. */
  maxSize?: number;
}

const GITHUB_HOSTS = new Set(["github.com", "www.github.com"]);

/**
 * Turns what somebody typed or pasted into a link that can be loaded. A GitHub page about a file
 * becomes the file itself, because the page cannot be opened as a project.
 */
export function resolveLink(link: string, base?: string): URL {
  let url: URL;
  try {
    url = new URL(link.trim(), base);
  } catch (cause) {
    throw new SwbError(
      "bad-link",
      "This link is not complete. A link starts with https:// and points to a .swb or .sh file.",
      { cause },
    );
  }
  if (url.protocol !== "https:" && url.protocol !== "http:" && url.protocol !== "blob:") {
    throw new SwbError("bad-link", "Only links that start with https:// or http:// can be opened.");
  }
  if (url.username !== "" || url.password !== "") {
    throw new SwbError(
      "bad-link",
      "A link with a user name or a password in it cannot be opened. Use a link without them.",
    );
  }

  const github = /^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/.exec(url.pathname);
  if (GITHUB_HOSTS.has(url.hostname) && github) {
    return new URL(`https://raw.githubusercontent.com/${github[1]}/${github[2]}/${github[3]}`);
  }
  return url;
}

/** Downloads a project from a link. The browser does this itself, so the server has to allow it. */
export async function downloadSwb(
  link: string | URL,
  { signal, onProgress, maxSize = DEFAULT_LIMITS.maxArchiveSize }: DownloadOptions = {},
): Promise<Uint8Array> {
  const page = typeof location === "undefined" ? undefined : location;
  const url = resolveLink(String(link), page?.href);

  if (page?.protocol === "https:" && url.protocol === "http:" && !isLocal(url)) {
    throw new SwbError(
      "blocked-by-browser",
      "Browsers do not load an http:// link from a secure page.",
    );
  }

  let response: Response;
  try {
    response = await fetch(url, {
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  } catch (cause) {
    if (signal?.aborted) throw cause;
    throw await explainFailedRequest(url, signal, cause);
  }
  if (!response.ok) throw new SwbError("http-status", explainStatus(response.status));
  try {
    return await readBody(response, maxSize, onProgress);
  } catch (cause) {
    if (signal?.aborted || cause instanceof SwbError) throw cause;
    throw connectionFailed(cause);
  }
}

function explainStatus(status: number): string {
  if (status === 404 || status === 410) {
    return `There is no file at this link (error ${status}). Check the link.`;
  }
  return `The server did not send the file (error ${status}). ${nextStepAfter(status)}`;
}

function nextStepAfter(status: number): string {
  if (status === 401 || status === 403) return "Check that the link works without signing in.";
  if (status === 429 || status >= 500) return "Try again later.";
  return "Check the link.";
}

function connectionFailed(cause: unknown): SwbError {
  return new SwbError(
    "network",
    "The file could not be loaded. Check the link and your internet connection.",
    { cause },
  );
}

function isLocal(url: URL): boolean {
  return url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
}

/**
 * A browser reports a server that refuses other websites and a server that is not there in the same
 * way. Asking again without wanting to read the answer tells the two apart.
 */
async function explainFailedRequest(
  url: URL,
  signal: AbortSignal | undefined,
  cause: unknown,
): Promise<SwbError> {
  try {
    await fetch(url, {
      method: "HEAD",
      mode: "no-cors",
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  } catch {
    if (signal?.aborted) throw cause;
    return connectionFailed(cause);
  }
  return new SwbError(
    "blocked-by-server",
    `${url.hostname} does not let other websites read this file.`,
    { cause },
  );
}

async function readBody(
  response: Response,
  maxSize: number,
  onProgress: DownloadOptions["onProgress"],
): Promise<Uint8Array> {
  // With compression the header counts the compressed bytes, so it is no use for the progress.
  const header = response.headers.has("content-encoding")
    ? null
    : Number(response.headers.get("content-length"));
  const total = header !== null && Number.isFinite(header) && header > 0 ? header : null;
  if (total !== null && total > maxSize) {
    await response.body?.cancel();
    throw tooLargeArchive(maxSize);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    const data = new Uint8Array(await response.arrayBuffer());
    if (data.length > maxSize) throw tooLargeArchive(maxSize);
    return data;
  }

  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    if (loaded > maxSize) {
      await reader.cancel();
      throw tooLargeArchive(maxSize);
    }
    onProgress?.(loaded, total);
  }

  const data = new Uint8Array(loaded);
  let at = 0;
  for (const chunk of chunks) {
    data.set(chunk, at);
    at += chunk.length;
  }
  return data;
}
