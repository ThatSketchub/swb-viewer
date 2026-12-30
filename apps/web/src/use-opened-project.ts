import { useCallback, useEffect, useRef, useState } from "react";
import { fitView, type SwbError, type SwbProject, type ViewerView } from "swb-viewer";

import { completeLink, fullLink, readAddress, writeAddress, type ProjectLink } from "./address";

/** A file that was chosen. An address cannot hold it, so the history of the browser has its number. */
interface ChosenFile {
  file: File;
  id: number;
  /** Set when the file was already read to see whether it is a project. */
  project?: SwbProject;
}

export type OpenedProject =
  (ProjectLink & { file?: undefined }) | (ChosenFile & { link?: undefined });

/** Why a project could not be opened. */
export interface Failure {
  message: string;
  link?: string;
  /** The page may not read the file behind the link, but a person can still download it. */
  isBlocked?: boolean;
}

interface Place {
  opened: OpenedProject | null;
  /** What the address names. Without a project, this is a part of a file that is gone. */
  view: ViewerView | null;
  failure: Failure | null;
}

/** What the history of the browser keeps for every place. */
interface HistoryState {
  /** The files are gone after a reload, so a number only counts in the visit that it is from. */
  visit: number;
  file: number | null;
}

const INCOMPLETE_LINK =
  "This link is not complete. A link starts with https:// and points to a .swb or .sh file.";

const VISIT = performance.timeOrigin;

/** Files that were chosen in this visit, so that Back and Forward find them again. */
const files: File[] = [];

function readOpened(): OpenedProject | null {
  const { project } = readAddress(window.location);
  if (project) return project;
  const state = window.history.state as HistoryState | null;
  if (state?.visit !== VISIT || state.file === null) return null;
  const file = files[state.file];
  return file ? { file, id: state.file } : null;
}

function historyState(opened: OpenedProject | null): HistoryState {
  return { visit: VISIT, file: opened?.file ? opened.id : null };
}

function readPlace(): Place {
  return { opened: readOpened(), view: readAddress(window.location).view, failure: null };
}

/** The open project and the open part of it, kept in the address and the history of the browser. */
export function useOpenedProject({ isEmbedded }: { isEmbedded: boolean }) {
  const [place, setPlace] = useState(readPlace);
  const latest = useRef(place);
  useEffect(() => {
    latest.current = place;
  });

  const goTo = useCallback(
    (opened: OpenedProject | null, view: ViewerView | null, isNewStep: boolean) => {
      const address = writeAddress(window.location, opened?.file ? null : opened, view);
      // The history of an embedded page belongs to the page around it.
      if (isNewStep && !isEmbedded) {
        window.history.pushState(historyState(opened), "", address);
      } else {
        window.history.replaceState(historyState(opened), "", address);
      }
      setPlace({ opened, view, failure: null });
    },
    [isEmbedded],
  );

  useEffect(() => {
    if (!window.history.state) window.history.replaceState(historyState(null), "");

    const follow = () => {
      const { opened } = latest.current;
      const next = readPlace();
      // Every place gets a state, so one without it is an address that somebody changed by hand.
      const isTyped = !window.history.state;
      if (isTyped && opened && !next.opened && next.view) return goTo(opened, next.view, false);
      if (isTyped) window.history.replaceState(historyState(next.opened), "");
      const isSame = opened?.link === next.opened?.link && opened?.file === next.opened?.file;
      setPlace(isSame ? { ...next, opened } : next);
    };
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, [goTo]);

  const openFile = useCallback(
    (file: File, project?: SwbProject) => {
      const { opened, view } = latest.current;
      // The address can name a part of a file that has to be chosen again.
      goTo({ file, id: files.push(file) - 1, project }, opened ? null : view, true);
    },
    [goTo],
  );

  const openLink = (typed: string) => {
    const link = completeLink(typed);
    if (link === null) {
      return setPlace((last) => ({ ...last, failure: { message: INCOMPLETE_LINK } }));
    }
    const { project, view } = readAddress(window.location);
    if (project && fullLink(project.link) === fullLink(link)) goTo(project, view, false);
    else goTo({ link, isAfterHash: false }, null, true);
  };

  /** The viewer shows the first screen when no part is named. The address names it from then on. */
  const finishOpening = (project: SwbProject) => {
    goTo(place.opened, fitView(project, place.view), false);
  };

  const changeView = (view: ViewerView) => {
    const last = latest.current.view;
    // Back goes from page to page, not through every script that was looked at.
    goTo(place.opened, view, last?.page !== view.page || last.screen !== view.screen);
  };

  const fail = ({ message, code }: SwbError) => {
    const link = place.opened?.link;
    if (link === undefined) {
      goTo(null, null, false);
      setPlace({ opened: null, view: null, failure: { message } });
      return;
    }
    // The address keeps a link that failed, so that a reload tries it again.
    const isBlocked = code === "blocked-by-server" || code === "blocked-by-browser";
    const failure = { message, link: fullLink(link), isBlocked };
    setPlace({ opened: null, view: null, failure });
  };

  const close = () => goTo(null, null, true);

  return {
    ...place,
    openFile,
    openLink,
    finishOpening,
    changeView,
    fail,
    close,
  };
}
