import { downloadSwb, type DownloadOptions } from "./archive/load";
import { DEFAULT_LIMITS, openArchive, type OpenLimits } from "./archive/open-archive";
import { damagedArchive, SwbError, tooLargeArchive } from "./errors";
import { parseProject } from "./parse/parse-project";
import type { SwbProject } from "./types";

/** Limits for the size of a project. Every one that is left out has its usual value. */
export type OpenOptions = Partial<OpenLimits>;

/**
 * Opens a project from the bytes of a `.swb` or `.sh` file. Throws a `SwbError` when that is not
 * possible.
 */
export function openSwb(data: ArrayBuffer | Uint8Array, options: OpenOptions = {}): SwbProject {
  try {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    return parseProject(openArchive(bytes, limitsOf(options)));
  } catch (cause) {
    throw cause instanceof SwbError ? cause : damagedArchive(cause);
  }
}

/** A limit that is `undefined` counts as left out. */
function limitsOf(options: OpenOptions): OpenLimits {
  return {
    maxArchiveSize: options.maxArchiveSize ?? DEFAULT_LIMITS.maxArchiveSize,
    maxEntries: options.maxEntries ?? DEFAULT_LIMITS.maxEntries,
    maxFileSize: options.maxFileSize ?? DEFAULT_LIMITS.maxFileSize,
  };
}

/** Where a project can come from. Text is a link. */
export type SwbSource = string | URL | Blob | ArrayBuffer | Uint8Array;

/** Gets the bytes of a project from a link or from a chosen file, without opening the project. */
export async function readSource(
  source: SwbSource,
  { maxSize = DEFAULT_LIMITS.maxArchiveSize, ...options }: DownloadOptions = {},
): Promise<ArrayBuffer | Uint8Array> {
  if (typeof source === "string" || source instanceof URL) {
    return downloadSwb(source, { ...options, maxSize });
  }
  if (!(source instanceof Blob)) return source;
  if (source.size > maxSize) throw tooLargeArchive(maxSize);
  try {
    return await source.arrayBuffer();
  } catch (cause) {
    throw new SwbError(
      "unreadable-file",
      "The browser could not read this file. It may be a folder, or a file that was changed, " +
        "moved or deleted. Open the file again.",
      { cause },
    );
  }
}

/** Opens a project from a chosen file, from bytes or from a link. */
export async function loadSwb(
  source: SwbSource,
  options: OpenOptions & Omit<DownloadOptions, "maxSize"> = {},
): Promise<SwbProject> {
  const { signal, onProgress, ...limits } = options;
  const data = await readSource(source, { signal, onProgress, maxSize: limits.maxArchiveSize });
  signal?.throwIfAborted();
  return openSwb(data, limits);
}
