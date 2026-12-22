import { useEffect, useRef, useState } from "react";
import { SwbViewer } from "swb-viewer";

import { fullLink, readAddress } from "./address";
import { EmbeddedMessage } from "./EmbeddedMessage";
import { focusTitle } from "./focus";
import { StartPage } from "./StartPage";
import { useTheme } from "./theme";
import { ThemeButton } from "./ThemeButton";
import { useDroppedFile } from "./use-dropped-file";
import { useFileDrop } from "./use-file-drop";
import { useOpenedProject, type OpenedProject } from "./use-opened-project";

const TITLE = document.title;
const SAMPLE = "samples/notes.swb";
/** Set when the page is built. The link in the footer is left out without it. */
const REPOSITORY: string | undefined = import.meta.env.VITE_REPOSITORY_URL;

export function App() {
  const [{ isEmbedded, theme: themeInAddress }] = useState(() => readAddress(window.location));
  const [theme, setTheme] = useTheme(themeInAddress);
  const { opened, view, failure, openFile, openLink, finishOpening, changeView, fail, close } =
    useOpenedProject({ isEmbedded });
  const { readFile, refusal, dismissRefusal } = useDroppedFile(opened, openFile);
  const isDragging = useFileDrop(opened ? readFile : openFile, !isEmbedded);

  const [named, setNamed] = useState<{ opened: OpenedProject; name: string } | null>(null);
  const name = named && named.opened === opened ? named.name : null;
  useEffect(() => {
    document.title = name === null ? TITLE : `${name} | swb-viewer`;
  }, [name]);

  const wasOpened = useRef(false);
  useEffect(() => {
    // An embedded page never takes the focus away from the page around it.
    if (!opened && wasOpened.current && !isEmbedded) focusTitle();
    wasOpened.current = opened !== null;
  }, [opened, isEmbedded]);

  if (opened) {
    return (
      <main className="viewer-page">
        <SwbViewer
          source={opened.file ? (opened.project ?? opened.file) : fullLink(opened.link)}
          theme={theme}
          view={view}
          onViewChange={changeView}
          onLoad={(project) => {
            const { appName, projectName } = project.info;
            setNamed({ opened, name: appName || projectName || "Project" });
            finishOpening(project);
            if (!isEmbedded) focusTitle();
          }}
          onError={fail}
          actions={
            !isEmbedded && (
              <>
                <ThemeButton theme={theme} onChange={setTheme} />
                <button
                  type="button"
                  className="swb-button close-button"
                  aria-label="Close the project"
                  onClick={close}
                >
                  Close
                </button>
              </>
            )
          }
        />
        {isDragging && <div className="drop-hint">Drop the file to open it</div>}
        {refusal !== null && (
          <div className="refusal" role="alert">
            <p>The dropped file was not opened. {refusal}</p>
            <button type="button" onClick={dismissRefusal}>
              Close this message
            </button>
          </div>
        )}
      </main>
    );
  }
  if (isEmbedded) return <EmbeddedMessage failure={failure} />;
  return (
    <div className="start-page">
      <header className="start-head">
        <a href="./">swb-viewer</a>
        <ThemeButton theme={theme} onChange={setTheme} />
      </header>
      <StartPage
        failure={failure}
        isFileGone={view !== null}
        isDragging={isDragging}
        onFile={openFile}
        onLink={openLink}
        onSample={() => openLink(new URL(SAMPLE, document.baseURI).href)}
      />
      <footer className="start-foot">
        <p>This is an independent project. It is not part of Sketchware or Sketchware Pro.</p>
        <p className="start-links">
          {REPOSITORY && <a href={REPOSITORY}>Source code</a>}
          {import.meta.env.PROD && <a href="./licenses.txt">Licenses</a>}
        </p>
      </footer>
    </div>
  );
}
