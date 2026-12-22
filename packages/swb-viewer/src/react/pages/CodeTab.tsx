import type { GeneratedFile } from "../../core/codegen";
import { markDirectionLetters } from "../../core/text/direction";
import type { ScreenFile } from "../../core/types";
import { CodeView } from "../code/CodeView";
import { useViewer } from "../state/context";
import { javaOfActivity, xmlOfLayout } from "../state/generated";
import { CopyButton } from "../ui/controls";

/** The Java and XML files that the app gets for a screen. */
export function CodeTab({ screen }: { screen: ScreenFile }) {
  const { project, view, setView } = useViewer();
  const drawerName = `_drawer_${screen.name}.xml`;
  const names = [
    ...(screen.javaName ? [screen.javaName] : []),
    ...(project.layouts[screen.layoutName] ? [screen.layoutName] : []),
    ...(screen.hasDrawer && project.layouts[drawerName] ? [drawerName] : []),
  ];
  const name = names.find((candidate) => candidate === view.file) ?? names[0];
  if (!name) return <p className="swb-empty">This screen has no code.</p>;

  const file: GeneratedFile =
    name === screen.javaName ? javaOfActivity(project, name) : xmlOfLayout(project, name);
  return (
    <div className="swb-code-page">
      <div className="swb-panel-head">
        <div className="swb-file-tabs" role="group" aria-label="Files of this screen">
          {names.map((candidate) => (
            <button
              key={candidate}
              type="button"
              aria-pressed={candidate === name}
              onClick={() =>
                setView({ page: "screen", screen: screen.name, tab: "code", file: candidate })
              }
            >
              {markDirectionLetters(candidate)}
            </button>
          ))}
        </div>
        <CopyButton text={file.text} what="the code" />
      </div>
      <CodeView
        key={name}
        code={file.text}
        language={file.language}
        label={markDirectionLetters(name)}
      />
    </div>
  );
}
