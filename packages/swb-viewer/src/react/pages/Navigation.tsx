import type { ReactNode } from "react";

import { markDirectionLetters } from "../../core/text/direction";
import { useViewer } from "../state/context";
import type { ViewerPage, ViewerView } from "../state/view";
import { Icon, type IconName } from "../ui/icons";
import { useCurrentRow } from "./use-current-row";

/** The list of everything that a project has. */
export function Navigation({ onDone }: { onDone?: () => void }) {
  const { project, view, setView } = useViewer();
  const { resources } = project;
  const open = (next: ViewerView) => {
    setView(next);
    onDone?.();
  };
  const openScreen = (name: string) => {
    // Going from screen to screen keeps the tab, so that designs can be compared quickly.
    const isActivity = project.activities.some((activity) => activity.name === name);
    const tab =
      view.page === "screen" && (isActivity || view.tab !== "blocks") ? view.tab : undefined;
    open({ page: "screen", screen: name, tab });
  };

  const pages: { page: ViewerPage; label: string; icon: IconName; count?: number }[] = [
    { page: "images", label: "Images", icon: "image", count: resources.images.length },
    { page: "sounds", label: "Sounds", icon: "sound", count: resources.sounds.length },
    { page: "fonts", label: "Fonts", icon: "font", count: resources.fonts.length },
    {
      page: "customBlocks",
      label: "Custom blocks",
      icon: "blocks",
      count: project.customBlocks.length,
    },
    { page: "details", label: "App details", icon: "details" },
    { page: "source", label: "Source code", icon: "code" },
    { page: "files", label: "Project files", icon: "folder" },
  ];

  const list = useCurrentRow(`${view.page} ${view.screen ?? ""}`);
  return (
    <nav className="swb-nav" aria-label="Pages" ref={list}>
      <Section title="Screens">
        {project.activities.map((screen) => (
          <Entry
            key={screen.name}
            icon="phone"
            label={screen.name}
            isCurrent={view.page === "screen" && view.screen === screen.name}
            onOpen={() => openScreen(screen.name)}
          />
        ))}
      </Section>
      {project.customViews.length > 0 && (
        <Section title="Custom views">
          {project.customViews.map((screen) => (
            <Entry
              key={screen.name}
              icon={screen.kind === "drawer" ? "drawer" : "customView"}
              label={screenTitle(screen.name)}
              isCurrent={view.page === "screen" && view.screen === screen.name}
              onOpen={() => openScreen(screen.name)}
            />
          ))}
        </Section>
      )}
      <Section title="Project">
        {pages
          .filter(({ count }) => count !== 0)
          .map(({ page, label, icon, count }) => (
            <Entry
              key={page}
              icon={icon}
              label={label}
              detail={count?.toLocaleString("en")}
              isCurrent={view.page === page}
              onOpen={() => open({ page })}
            />
          ))}
      </Section>
    </nav>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="swb-nav-section">
      <h3>{title}</h3>
      <ul>{children}</ul>
    </section>
  );
}

interface EntryProps {
  icon: IconName;
  label: string;
  detail?: string;
  isCurrent: boolean;
  onOpen(): void;
}

function Entry({ icon, label, detail, isCurrent, onOpen }: EntryProps) {
  const text = markDirectionLetters(label);
  return (
    <li>
      <button
        type="button"
        className="swb-row"
        title={text}
        aria-current={isCurrent ? "page" : undefined}
        onClick={onOpen}
      >
        <Icon name={icon} size={18} />
        <span className="swb-row-label">{text}</span>
        {detail && <span className="swb-row-detail">{detail}</span>}
      </button>
    </li>
  );
}

const PAGE_TITLES: Record<Exclude<ViewerPage, "screen">, string> = {
  images: "Images",
  sounds: "Sounds",
  fonts: "Fonts",
  customBlocks: "Custom blocks",
  details: "App details",
  source: "Source code",
  files: "Project files",
};

/** The name of the open page. */
export function pageTitle(view: ViewerView): string {
  return view.page === "screen"
    ? markDirectionLetters(screenTitle(view.screen ?? ""))
    : PAGE_TITLES[view.page];
}

/** A drawer is saved as `_drawer_main`, and the app shows it as `drawer_main`. */
function screenTitle(name: string): string {
  return name.startsWith("_drawer_") ? name.slice(1) : name;
}
