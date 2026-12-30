import type { Failure } from "./use-opened-project";

/** What an embedded page shows without a project. There is no button to choose a file here. */
export function EmbeddedMessage({ failure }: { failure: Failure | null }) {
  return (
    <main className="embedded-message">
      {failure ? (
        <div role="alert">
          <p>{failure.message}</p>
          {failure.isBlocked && (
            <a href={failure.link} target="_blank" rel="noreferrer">
              Download the file
            </a>
          )}
        </div>
      ) : (
        <p>
          This page has no link to a project. Add ?url= and the link of a .swb or .sh file to its
          address.
        </p>
      )}
    </main>
  );
}
