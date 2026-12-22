import { createRoot } from "react-dom/client";

import { SwbViewer, type SwbViewerProps } from "./SwbViewer";

/** A viewer that was put on a page without React. */
export interface MountedSwbViewer {
  /** Changes some of the settings and keeps the others. */
  update(props: Partial<SwbViewerProps>): void;
  /** Takes the viewer off the page and frees its memory. */
  unmount(): void;
}

/** Puts the viewer into an element of a page that does not use React. */
export function mountSwbViewer(element: Element, props: SwbViewerProps): MountedSwbViewer {
  const root = createRoot(element);
  let current = props;
  root.render(<SwbViewer {...current} />);
  return {
    update(next) {
      current = { ...current, ...next };
      root.render(<SwbViewer {...current} />);
    },
    unmount() {
      root.unmount();
    },
  };
}
