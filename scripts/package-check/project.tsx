/** Uses every entry point of the package as another project would. It is compiled and never run. */
import { mountSwbViewer, openSwb, SwbViewer, type SwbProject, type ViewerView } from "swb-viewer";
import { mountSwbViewer as mountWithReact } from "swb-viewer/standalone";
import {
  createAppearance,
  createCanvasMeasurer,
  generateCode,
  layoutScript,
  menuLabel,
  previewScreen,
  SwbError,
  type PreviewBox,
  type ScriptLayout,
} from "swb-viewer/core";
import "swb-viewer/style.css";

export function Page({ bytes, view }: { bytes: Uint8Array; view: ViewerView }) {
  return (
    <SwbViewer
      source={bytes}
      view={view}
      onViewChange={(next) => next.page.toUpperCase()}
      onLoad={(project) => project.info.appName.toUpperCase()}
      onError={(error) => error.code.toUpperCase()}
      actions={<button type="button">Close</button>}
    />
  );
}

// @ts-expect-error A setting that does not exist. Without this error, the types were not found.
export const wrong = <SwbViewer source="https://example.com/app.swb" unknown />;

export function open(bytes: Uint8Array): SwbProject | null {
  try {
    return openSwb(bytes);
  } catch (error) {
    if (error instanceof SwbError) return null;
    throw error;
  }
}

export function draw(project: SwbProject): { boxes: PreviewBox[]; script: ScriptLayout } {
  const measurer = createCanvasMeasurer();
  const appearanceOf = createAppearance(project, "light");
  const blocks = project.logic["MainActivity.java"]?.scripts["onCreate_initializeLogic"] ?? [];
  return {
    boxes: previewScreen(project, "main.xml", { measurer }).root.children,
    script: layoutScript(blocks, null, { measurer, appearanceOf, menuLabel }),
  };
}

export const paths = (project: SwbProject): string[] =>
  generateCode(project).map((file) => file.path);

for (const mount of [mountSwbViewer, mountWithReact]) {
  mount(document.body, { source: "https://example.com/app.swb" }).update({ theme: "dark" });
}
