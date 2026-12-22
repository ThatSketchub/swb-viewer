import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import type { SwbError } from "../core/errors";
import { markDirectionLetters } from "../core/text/direction";
import type { SwbProject } from "../core/types";
import { CodeMenu } from "./pages/CodeMenu";
import { CustomBlocksPage } from "./pages/CustomBlocksPage";
import { DetailsPage } from "./pages/DetailsPage";
import { FilesPage, SourcePage } from "./pages/FilePages";
import { LoadingPage } from "./pages/LoadingPage";
import { Navigation, pageTitle } from "./pages/Navigation";
import { FontsPage, ImagesPage, SoundsPage } from "./pages/ResourcePages";
import { ScreenPage } from "./pages/ScreenPage";
import { useProjectAssets, type ProjectAssets } from "./state/assets";
import { ViewerContext, type ViewerContextValue, type ViewerSize } from "./state/context";
import { nameOfSource, useProject, type ViewerSource } from "./state/load";
import { useTextMeasurer } from "./state/measurer";
import { useNotice } from "./state/notice";
import { fitView, formatView, type ViewerView } from "./state/view";
import { Button, Sheet } from "./ui/controls";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { useElementSize, useOpenOn, useSystemDark, type ElementSize } from "./ui/hooks";
import { Icon } from "./ui/icons";

/** The settings of the viewer. Only `source` is needed. */
export interface SwbViewerProps {
  /** The project: a link, a chosen file, bytes, or a project that is already open. */
  source: ViewerSource;
  /** `system` follows the settings of the visitor's device. It is used when this is left out. */
  theme?: "light" | "dark" | "system";
  /** What is open. Set it together with `onViewChange` to keep it yourself. */
  view?: ViewerView | null;
  /** What is open at the start, when the viewer keeps it itself. */
  defaultView?: ViewerView | null;
  onViewChange?(view: ViewerView): void;
  onLoad?(project: SwbProject): void;
  onError?(error: SwbError): void;
  /** Your own buttons for the end of the header. They also show while a project loads. */
  actions?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Shows a Sketchware project. The viewer fills the element around it, so that element needs a
 * height. It adapts to its own width, not to the width of the window.
 */
export function SwbViewer(props: SwbViewerProps) {
  const { source, theme = "system", onLoad, onError, actions, className, style } = props;
  const isSystemDark = useSystemDark();
  const [root, size] = useElementSize<HTMLDivElement>();
  // Two addresses that are written the same are the same source, even as different objects.
  const load = useProject(source instanceof URL ? source.href : source);
  const colors = theme === "system" ? (isSystemDark ? "dark" : "light") : theme;
  // The style sheet follows the device itself until this code knows more.
  const isUnknown = theme === "system" && isSystemDark === null;

  const handlers = useRef({ onLoad, onError });
  useEffect(() => {
    handlers.current = { onLoad, onError };
  });
  const project = load.status === "ready" ? load.project : null;
  const error = load.status === "failed" ? load.error : null;
  useEffect(() => {
    if (project) handlers.current.onLoad?.(project);
  }, [project]);
  useEffect(() => {
    if (error) handlers.current.onError?.(error);
  }, [error]);

  const assets = useProjectAssets(project);
  const [notice, showNotice] = useNotice();
  const iconPath = project?.info.iconPath ?? null;
  return (
    <div
      className={`swb-viewer${className ? ` ${className}` : ""}`}
      style={style}
      ref={root}
      data-theme={isUnknown ? "system" : colors}
      data-size={sizeOf(size)}
    >
      <header className="swb-head">
        <span className="swb-app-icon">
          <AppIcon url={iconPath === null ? null : (assets?.fileUrl(iconPath) ?? null)} />
        </span>
        <div className="swb-app-name">
          {/* The page around the viewer can move the focus here when the project is there. */}
          <h1 tabIndex={-1}>
            {markDirectionLetters((project ? nameOf(project) : nameOfSource(source)) ?? "Project")}
          </h1>
          {project && <p>{markDirectionLetters(project.info.packageName)}</p>}
        </div>
        <div className="swb-head-actions">
          {project && <CodeMenu project={project} showNotice={showNotice} />}
          <div className="swb-own-actions">{actions}</div>
        </div>
      </header>
      {project && assets && size ? (
        <Project
          key={numberOf(project)}
          project={project}
          assets={assets}
          theme={colors}
          size={sizeOf(size)}
          view={props.view}
          defaultView={props.defaultView}
          onViewChange={props.onViewChange}
          showNotice={showNotice}
        />
      ) : (
        <LoadingPage source={source} load={load} />
      )}
      <p className="swb-notice" role="status">
        {notice}
      </p>
    </div>
  );
}

function AppIcon({ url }: { url: string | null }) {
  return url === null ? <Icon name="box" /> : <img src={url} alt="" />;
}

function nameOf({ info }: SwbProject): string | null {
  return info.appName || info.projectName || null;
}

const numbers = new WeakMap<SwbProject, number>();
let projectCount = 0;

/** A number for every project, so that another project starts with fresh pages. */
function numberOf(project: SwbProject): number {
  let number = numbers.get(project);
  if (number === undefined) numbers.set(project, (number = ++projectCount));
  return number;
}

function sizeOf(size: ElementSize | null): ViewerSize {
  if (!size || size.width >= 1100) return "wide";
  // A phone held sideways is wide enough for the lists, but too low for them.
  return size.width >= 720 && size.height >= 480 ? "medium" : "compact";
}

interface ProjectProps {
  project: SwbProject;
  assets: ProjectAssets;
  theme: "light" | "dark";
  size: ViewerSize;
  view: SwbViewerProps["view"];
  defaultView: SwbViewerProps["defaultView"];
  onViewChange: SwbViewerProps["onViewChange"];
  showNotice(text: string): void;
}

/** Shown in place of the warnings when there are several. The page App details lists all of them. */
const MANY_WARNINGS =
  "Some parts of this project are missing or damaged. What you see here may not be complete.";

/** Everything below the header: the list of pages and the open page. */
function Project(props: ProjectProps) {
  const { project, assets, theme, size, onViewChange, showNotice } = props;
  const [ownView, setOwnView] = useState(props.defaultView);
  const wantedView = props.view === undefined ? ownView : props.view;
  const view = useMemo(() => fitView(project, wantedView), [project, wantedView]);
  const setView = useCallback(
    (next: ViewerView) => {
      setOwnView(next);
      onViewChange?.(next);
    },
    [onViewChange],
  );

  const measurer = useTextMeasurer();
  const [isNavOpen, setIsNavOpen] = useOpenOn(formatView(view));
  const context = useMemo<ViewerContextValue>(
    () => ({ project, theme, size, view, setView, assets, measurer, showNotice }),
    [project, theme, size, view, setView, assets, measurer, showNotice],
  );
  const main = useRef<HTMLDivElement>(null);
  const openDetails = () => {
    setView({ page: "details" });
    // The button that was pressed is not on that page.
    main.current?.focus({ preventScroll: true });
  };
  const isCompact = size === "compact";
  const title = isCompact ? (
    <h2 className="swb-title">
      <button
        type="button"
        className="swb-page-title"
        aria-haspopup="dialog"
        onClick={() => setIsNavOpen(true)}
      >
        <span>{pageTitle(view)}</span>
        <Icon name="chevronDown" size={18} />
      </button>
    </h2>
  ) : (
    <h2 className="swb-title swb-page-title">{pageTitle(view)}</h2>
  );

  return (
    <ViewerContext.Provider value={context}>
      <div className="swb-body">
        {project.warnings.length > 0 && (
          <div className="swb-warning">
            <Icon name="warning" size={18} />
            <p>
              {project.warnings.length === 1
                ? markDirectionLetters(project.warnings[0]!)
                : MANY_WARNINGS}
              {view.page !== "details" && (
                <Button look="quiet" onClick={openDetails}>
                  Open App details
                </Button>
              )}
            </p>
          </div>
        )}
        {!isCompact && (
          <div className="swb-sidebar">
            <h2 className="swb-unseen">Pages</h2>
            <Navigation />
          </div>
        )}
        <div className="swb-main" ref={main} tabIndex={-1}>
          {view.page === "screen" ? (
            <ScreenPage title={title} />
          ) : (
            <>
              <div className="swb-bar">{title}</div>
              <div className="swb-panel">
                <ErrorBoundary resetKey={formatView(view)}>
                  <Page view={view} />
                </ErrorBoundary>
              </div>
            </>
          )}
        </div>
      </div>
      {isCompact && isNavOpen && (
        <Sheet title="Pages" onClose={() => setIsNavOpen(false)}>
          <Navigation onDone={() => setIsNavOpen(false)} />
        </Sheet>
      )}
    </ViewerContext.Provider>
  );
}

function Page({ view }: { view: ViewerView }) {
  switch (view.page) {
    case "images":
      return <ImagesPage />;
    case "sounds":
      return <SoundsPage />;
    case "fonts":
      return <FontsPage />;
    case "customBlocks":
      return <CustomBlocksPage />;
    case "details":
      return <DetailsPage />;
    case "source":
      return <SourcePage />;
    case "files":
      return <FilesPage />;
    case "screen":
      return null;
  }
}
