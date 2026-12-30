import { useRef, useState, type FormEvent } from "react";

import { BlockFrame } from "./BlockFrame";
import type { Failure } from "./use-opened-project";

/** The colors of Sketchware's blocks. Some are a little darker, so that white text is easy to read. */
const COLORS = {
  event: "#a26a27",
  file: "#4a6cd4",
  link: "#2b7ea7",
  condition: "#9d6e00",
  sample: "#3f7f16",
  ghost: "#1c2a36",
};

interface StartPageProps {
  failure: Failure | null;
  /**
   * The address names a part of a chosen file, but the file is not there: the page was loaded again,
   * or somebody else sent the address.
   */
  isFileGone: boolean;
  isDragging: boolean;
  onFile(file: File): void;
  onLink(link: string): void;
  onSample(): void;
}

/** The first page is a script. Its blocks are the three ways to open a project. */
export function StartPage(props: StartPageProps) {
  const { failure, isFileGone, isDragging, onFile, onLink, onSample } = props;
  return (
    <main className="start">
      <h1 tabIndex={-1}>Open a Sketchware project in your browser</h1>
      <p className="start-text">
        See its screens, its blocks and the code they make. Your file stays on your device.
      </p>
      {failure && <FailureMessage failure={failure} />}
      {isFileGone && !failure && (
        <div className="start-message" role="status">
          <h2>Choose the project file</h2>
          <p>
            This address leads to a part of a project, but it does not contain the file. Choose the
            file to open that part.
          </p>
        </div>
      )}
      <div className="start-script">
        <BlockFrame shape="header" color={COLORS.event}>
          When you have a .swb or .sh file, open it here.
        </BlockFrame>
        {isDragging && (
          <BlockFrame shape="statement" color={COLORS.ghost} isGhost>
            Drop the file to open it
          </BlockFrame>
        )}
        <BlockFrame shape="statement" color={COLORS.file}>
          <FileField onFile={onFile} />
        </BlockFrame>
        <BlockFrame shape="statement" color={COLORS.link}>
          <LinkField start={failure?.link ?? ""} onLink={onLink} />
        </BlockFrame>
        <BlockFrame
          shape="loop"
          color={COLORS.condition}
          inside={
            <BlockFrame shape="statement" color={COLORS.sample}>
              <button type="button" className="slot" onClick={onSample}>
                Open the sample project
              </button>
            </BlockFrame>
          }
        >
          If you have no project, look at the sample.
        </BlockFrame>
      </div>
      <p className="start-drop">You can also drop a file anywhere on this page.</p>
      <section className="start-help">
        <h2>Where to find the file of a project</h2>
        <p>
          In Sketchware Pro, open the menu of a project, tap Backup project and then Back up. The
          app saves the .swb file in .sketchware/backups on your phone, in a folder with the name of
          the project.
        </p>
        <p>
          In the Sketchub app, open Sketchware Projects in the menu, tap a project and then Export.
          The app saves the file in Documents/Sketchware Projects/Exports, and its name ends in .sh
          or .zip.
        </p>
      </section>
    </main>
  );
}

function FileField({ onFile }: { onFile(file: File): void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="slot" onClick={() => input.current?.click()}>
        Open a file from this device
      </button>
      {/* Phones do not know the ending .swb and would gray such files out, so every file can be chosen. */}
      <input
        ref={input}
        type="file"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}

function LinkField({ start, onLink }: { start: string; onLink(link: string): void }) {
  const [link, setLink] = useState(start);
  const field = useRef<HTMLInputElement>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (link.trim() === "") field.current?.focus();
    else onLink(link);
  };
  return (
    <form className="start-link" onSubmit={submit}>
      <label htmlFor="link">Enter a link</label>
      <input
        ref={field}
        id="link"
        className="slot"
        type="text"
        inputMode="url"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="Link to a .swb or .sh file"
        value={link}
        onChange={(event) => setLink(event.target.value)}
      />
      <button type="submit" className="slot">
        Open the link
      </button>
    </form>
  );
}

function FailureMessage({ failure }: { failure: Failure }) {
  return (
    <div className="start-message" data-kind="failure" role="alert">
      <h2>The project could not be opened</h2>
      <p>{failure.message}</p>
      {failure.isBlocked && (
        <p>
          <a href={failure.link} target="_blank" rel="noreferrer">
            Download the file
          </a>
          , then choose it here.
        </p>
      )}
    </div>
  );
}
