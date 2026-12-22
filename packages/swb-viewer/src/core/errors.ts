/** Why a project could not be opened. */
export type SwbErrorCode =
  /** The data is not a zip archive at all. */
  | "not-an-archive"
  /** It is an archive, but there is no Sketchware project inside. */
  | "not-a-project"
  /** The archive or one of its files cannot be read. */
  | "damaged"
  /** The file is larger than the limits allow. */
  | "too-large"
  /** A file, an activity, a script or a layout that is not in the project. */
  | "missing-file"
  /** The link is not a web address that can be loaded. */
  | "bad-link"
  /** The server could not be reached, or there is no connection. */
  | "network"
  /** The server answered with an error. */
  | "http-status"
  /** The server is there, but it does not let other websites read the file. */
  | "blocked-by-server"
  /** The browser does not load an `http://` link from a page that was loaded with `https://`. */
  | "blocked-by-browser"
  /** The browser cannot read a chosen file: it is a folder, or it was changed or deleted. */
  | "unreadable-file";

/** An error with a message that can be shown to the person who opened the file. */
export class SwbError extends Error {
  /** The reason, for a program that wants to react to it. */
  readonly code: SwbErrorCode;

  constructor(code: SwbErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "SwbError";
    this.code = code;
  }
}

/** The error for an archive that is broken or cut off. */
export function damagedArchive(cause?: unknown): SwbError {
  return new SwbError(
    "damaged",
    "This file is damaged and cannot be opened. " +
      "Download it again, or make a new backup in Sketchware Pro.",
    { cause },
  );
}

/** The error for one file inside an archive. */
export function damagedFile(name: string, cause?: unknown): SwbError {
  return new SwbError("damaged", `The file ${name} is damaged and cannot be read.`, { cause });
}

/** The error for a project file with more bytes than the limit. */
export function tooLargeArchive(maxSize: number): SwbError {
  return new SwbError(
    "too-large",
    `This file is too large to be opened. The limit is ${megabytes(maxSize)}.`,
  );
}

/** Writes a number of bytes as megabytes, for example `64 MB`. */
export function megabytes(bytes: number): string {
  const amount = bytes / (1024 * 1024);
  return `${amount.toLocaleString("en", { maximumSignificantDigits: 3 })} MB`;
}
