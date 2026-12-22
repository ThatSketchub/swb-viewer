/**
 * What the address of the page says.
 *
 *   ?url=https://example.com/app.swb   opens the project behind a link
 *   #screen/main/blocks                opens a part of the project
 *   #url=<link>&view=<part>            does both. A server never gets to see what is after the #.
 *   &embed=1                           hides what only belongs to this website
 *   &theme=dark                        `light` or `dark`, whatever the device prefers
 */
import { formatView, parseView, type ViewerView } from "swb-viewer";

/** A link to a project, and in which part of the address it stands. */
export interface ProjectLink {
  link: string;
  isAfterHash: boolean;
}

export interface Address {
  project: ProjectLink | null;
  view: ViewerView | null;
  isEmbedded: boolean;
  theme: "light" | "dark" | null;
}

const LINK_AFTER_HASH = /^#url=(.+)$/;
/**
 * A link after the ? that nobody encoded. When it has a query of its own, every "&" up to the next
 * entry of this website belongs to it. Otherwise it ends at the first "&".
 */
const PLAIN_LINK = /[?&]url=([a-z][a-z\d+.-]*:\/\/[^?&]*(?:\?.*?(?=&(?:embed|theme)\b|$))?)/i;

export function readAddress({ search, hash }: { search: string; hash: string }): Address {
  const params = new URLSearchParams(search);
  const theme = params.get("theme");
  const link = PLAIN_LINK.exec(search)?.[1] ?? params.get("url");
  const afterHash = LINK_AFTER_HASH.exec(hash)?.[1];
  return {
    ...(afterHash === undefined
      ? {
          project: link ? { link, isAfterHash: false } : null,
          view: parseView(hash.slice(1)),
        }
      : readLinkAndView(afterHash)),
    isEmbedded: params.has("embed") && params.get("embed") !== "0",
    theme: theme === "light" || theme === "dark" ? theme : null,
  };
}

function readLinkAndView(text: string): Pick<Address, "project" | "view"> {
  const start = text.lastIndexOf("&view=");
  // A link may have a "view" of its own, which does not name a part of a project.
  const view = start > 0 ? parseView(text.slice(start + "&view=".length)) : null;
  const link = decodeLink(view ? text.slice(0, start) : text);
  return { project: { link, isAfterHash: true }, view };
}

/** An encoded link has a "%" before the first ":" and "/". Any other link is used as it is. */
function decodeLink(text: string): string {
  try {
    return /^[^:/]*%/.test(text) ? decodeURIComponent(text) : text;
  } catch {
    return text;
  }
}

/** The address for a project and what is open in it. Everything else in the address stays. */
export function writeAddress(
  { pathname, search }: { pathname: string; search: string },
  project: ProjectLink | null,
  view: ViewerView | null,
): string {
  const params = new URLSearchParams(search.replace(PLAIN_LINK, ""));
  const path = view ? formatView(view) : "";
  let hash = path && `#${path}`;
  if (project?.isAfterHash) {
    params.delete("url");
    hash = `#url=${encodeURIComponent(project.link)}${path && `&view=${path}`}`;
  } else if (project) {
    params.set("url", project.link);
  } else {
    params.delete("url");
  }
  const query = params.toString();
  return `${pathname}${query && `?${query}`}${hash}`;
}

const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const WEB_HOST = /^[\p{L}\p{N}][^\s@]*\.[^\s@.]+$/u;
/** `localhost:8080` has a port after the colon, so `localhost` is not a scheme there. */
const SCHEME = /^[a-z][a-z\d+.-]*:(?!\d)/i;

/**
 * Turns what somebody typed into a link. A web address without its beginning gets one. `null` when
 * the text is not a link.
 */
export function completeLink(typed: string): string | null {
  const text = typed.trim();
  if (SCHEME.test(text)) return text;
  const address = text.replace(/^\/\//, "");
  const end = address.indexOf("/");
  const host = end === -1 ? "" : address.slice(0, end);
  if (LOCAL_HOST.test(host)) return `http://${address}`;
  return WEB_HOST.test(host) ? `https://${address}` : null;
}

/** The whole link for one in the address of the page, which can also be relative to the website. */
export function fullLink(link: string): string {
  const complete = completeLink(link);
  if (complete !== null) return complete;
  try {
    return new URL(link, document.baseURI).href;
  } catch {
    return link;
  }
}
