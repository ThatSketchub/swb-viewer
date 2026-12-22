/**
 * Limits for projects that are damaged or made to do harm. Nothing real gets near them. Without
 * them, a small file could keep the reader waiting for minutes or fill the memory.
 */

/** How many activities an app can have, and how many custom views. */
export const MAX_SCREENS = 1000;

/** How many entries count in a list of things that the author added to the generated XML. */
export const MAX_ADDITIONS = 1000;

/** How many letters a generated text can have. */
export const MAX_LENGTH = 10_000_000;

/** How many bytes a file can have with which the author changes the generated XML. */
export const MAX_AUTHOR_FILE = 256 * 1024;

/** How many bytes a file can have that the author wrote for the app itself. */
export const MAX_SOURCE_FILE = 1024 * 1024;

/** Android itself allows no longer names, because the package becomes the name of a folder. */
export const MAX_PACKAGE_NAME = 255;
