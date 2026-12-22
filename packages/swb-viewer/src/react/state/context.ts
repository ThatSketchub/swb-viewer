import { createContext, useContext } from "react";

import type { ColorTheme } from "../../core/tables/blocks";
import type { TextMeasurer } from "../../core/text/measure";
import type { SwbProject } from "../../core/types";
import type { ProjectAssets } from "./assets";
import type { ViewerView } from "./view";

/** `compact` has room for one thing at a time, `medium` for a list next to it, `wide` for three columns. */
export type ViewerSize = "compact" | "medium" | "wide";

/** What every part of an open project needs. */
export interface ViewerContextValue {
  project: SwbProject;
  theme: ColorTheme;
  size: ViewerSize;
  view: ViewerView;
  setView(view: ViewerView): void;
  assets: ProjectAssets;
  /** `null` for a moment at the start, until the font has arrived. */
  measurer: TextMeasurer | null;
  /** Shows a short message for a moment, for example when a file could not be saved. */
  showNotice(text: string): void;
}

/** Hands the open project to everything that shows a part of it. */
export const ViewerContext = createContext<ViewerContextValue | null>(null);

/** The open project, with everything that is needed to show it. */
export function useViewer(): ViewerContextValue {
  const value = useContext(ViewerContext);
  if (!value) throw new Error("This part of the viewer needs an open project around it.");
  return value;
}
