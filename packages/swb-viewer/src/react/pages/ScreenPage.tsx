import { useId, type ReactNode } from "react";

import { markDirectionLetters } from "../../core/text/direction";
import { useViewer } from "../state/context";
import { formatView, type ScreenTab } from "../state/view";
import { Tabs, type TabItem } from "../ui/controls";
import { ErrorBoundary } from "../ui/ErrorBoundary";
import { BlocksTab } from "./BlocksTab";
import { CodeTab } from "./CodeTab";
import { DesignTab } from "./DesignTab";

const DESIGN: TabItem<ScreenTab> = { id: "design", label: "Design", icon: "phone" };
const BLOCKS: TabItem<ScreenTab> = { id: "blocks", label: "Blocks", icon: "blocks" };
const CODE: TabItem<ScreenTab> = { id: "code", label: "Code", icon: "code" };

/** One screen or custom view. `title` is the start of the bar with the tabs. */
export function ScreenPage({ title }: { title: ReactNode }) {
  const { project, view, setView } = useViewer();
  const panelId = useId();
  const screen = [...project.activities, ...project.customViews].find(
    (candidate) => candidate.name === view.screen,
  );
  if (!screen) return null;
  const logic = screen.javaName ? project.logic[screen.javaName] : undefined;
  const tabs = screen.kind === "activity" ? [DESIGN, BLOCKS, CODE] : [DESIGN, CODE];
  const tab = tabs.find(({ id }) => id === view.tab) ?? DESIGN;

  return (
    <>
      <div className="swb-bar">
        {title}
        <Tabs
          label={`Parts of ${markDirectionLetters(screen.name)}`}
          items={tabs}
          selected={tab.id}
          panelId={panelId}
          onSelect={(next) => setView({ page: "screen", screen: screen.name, tab: next })}
        />
      </div>
      <div
        className="swb-panel"
        id={panelId}
        role="tabpanel"
        aria-label={tab.label}
        key={screen.name}
      >
        <ErrorBoundary resetKey={formatView(view)}>
          {tab.id === "design" && <DesignTab screen={screen} />}
          {tab.id === "blocks" &&
            (logic ? (
              <BlocksTab screen={screen} logic={logic} />
            ) : (
              <p className="swb-empty">This screen has no blocks.</p>
            ))}
          {tab.id === "code" && <CodeTab screen={screen} />}
        </ErrorBoundary>
      </div>
    </>
  );
}
