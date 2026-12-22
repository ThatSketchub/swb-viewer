import type { SwbErrorCode } from "../../core/errors";
import { resolveLink } from "../../core/archive/load";
import { markDirectionLetters } from "../../core/text/direction";
import { nameOfSource, type LoadState, type ViewerSource } from "../state/load";
import { Icon } from "../ui/icons";

interface LoadingPageProps {
  source: ViewerSource;
  load: LoadState;
}

/** What the viewer shows while a project loads, and when it cannot be opened. */
export function LoadingPage({ source, load }: LoadingPageProps) {
  if (load.status === "failed") {
    const link = BLOCKED.has(load.error.code) ? linkOf(source) : null;
    return (
      <div className="swb-status">
        <Icon name="warning" size={28} />
        <p role="alert">{load.error.message}</p>
        {link !== null && (
          <a className="swb-button" href={link} target="_blank" rel="noreferrer">
            Download the file
          </a>
        )}
      </div>
    );
  }
  const name = markDirectionLetters(nameOfSource(source) ?? "The project");
  const isDownloading = load.status === "downloading";
  return (
    <div className="swb-status">
      <p role="status">{`${name} is being ${isDownloading ? "downloaded" : "opened"}.`}</p>
      <progress
        aria-label="Progress"
        max={isDownloading ? (load.total ?? undefined) : undefined}
        value={isDownloading && load.total !== null ? load.loaded : undefined}
      />
    </div>
  );
}

/** Errors about a file that is there. The visitor can still download it with a normal link. */
const BLOCKED: ReadonlySet<SwbErrorCode> = new Set<SwbErrorCode>([
  "blocked-by-server",
  "blocked-by-browser",
]);

function linkOf(source: ViewerSource): string | null {
  if (typeof source !== "string" && !(source instanceof URL)) return null;
  try {
    return resolveLink(String(source), window.location.href).href;
  } catch {
    return null;
  }
}
