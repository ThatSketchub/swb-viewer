import { useMemo } from "react";

import { cssColor } from "../../core/color";
import { markDirectionLetters } from "../../core/text/direction";
import type { ProjectColors, SwbProject } from "../../core/types";
import { useViewer } from "../state/context";
import { ScrollBox } from "./ScrollBox";

/** What the project says about the app: names, versions, colors, libraries and permissions. */
export function DetailsPage() {
  const { project } = useViewer();
  const { info, settings } = project;
  const counts = useMemo(() => countContents(project), [project]);

  return (
    <ScrollBox className="swb-page swb-details" label="App details">
      <Facts
        title="App"
        facts={[
          ["App name", info.appName],
          ["Project name", info.projectName],
          ["Package name", info.packageName],
          ["Version", versionText(info.versionName, info.versionCode)],
          ["Created", info.createdAt && dateText(info.createdAt)],
          ["Lowest Android API level", settings.min_sdk],
          ["Target Android API level", settings.target_sdk],
        ]}
      />
      <Facts
        title="Contents"
        facts={[
          ["Screens", project.activities.length.toLocaleString("en")],
          ["Custom views", project.customViews.length.toLocaleString("en")],
          ["Views", counts.views.toLocaleString("en")],
          ["Scripts with blocks", counts.scripts.toLocaleString("en")],
          ["Blocks", counts.blocks.toLocaleString("en")],
        ]}
      />
      <section>
        <h3>Colors</h3>
        <ul className="swb-colors">
          {COLOR_NAMES.map(([key, name]) => (
            <li key={key}>
              <span
                className="swb-swatch"
                style={{ ["--swb-color" as string]: cssColor(info.colors[key]) }}
              />
              <span>{name}</span>
              <code>{hexText(info.colors[key])}</code>
            </li>
          ))}
        </ul>
      </section>
      <Facts title="Libraries" facts={libraryFacts(project)} />
      {project.localLibraries.length > 0 && (
        <Names
          title="Libraries added by the author"
          names={project.localLibraries.map((library) => library.name)}
        />
      )}
      {project.permissions.length > 0 && (
        <Names title="Permissions added by the author" names={project.permissions} />
      )}
      {project.warnings.length > 0 && (
        <Names title="Notes about the project file" names={project.warnings} />
      )}
    </ScrollBox>
  );
}

const COLOR_NAMES: readonly (readonly [keyof ProjectColors, string])[] = [
  ["primary", "Primary"],
  ["primaryDark", "Primary dark"],
  ["accent", "Accent"],
  ["controlNormal", "Controls"],
  ["controlHighlight", "Touched controls"],
];

function Facts(props: { title: string; facts: [string, string | null | undefined][] }) {
  const facts = props.facts.filter(([, value]) => value);
  if (facts.length === 0) return null;
  return (
    <section>
      <h3>{props.title}</h3>
      <dl>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{markDirectionLetters(value ?? "")}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Names({ title, names }: { title: string; names: readonly string[] }) {
  return (
    <section>
      <h3>{title}</h3>
      <ul className="swb-names">
        {names.map((name, index) => (
          <li key={index}>{markDirectionLetters(name)}</li>
        ))}
      </ul>
    </section>
  );
}

function libraryFacts({ libraries }: SwbProject): [string, string][] {
  const state = (enabled: boolean) => (enabled ? "On" : "Off");
  return [
    ["AppCompat and Design", state(libraries.compat.enabled)],
    ["Firebase", state(libraries.firebase.enabled)],
    ["AdMob", state(libraries.admob.enabled)],
    ["Google Maps", state(libraries.googleMap.enabled)],
  ];
}

function countContents(project: SwbProject) {
  const layouts = Object.values(project.layouts);
  const scripts = Object.values(project.logic).flatMap((logic) => Object.values(logic.scripts));
  return {
    views: layouts.reduce((sum, layout) => sum + layout.all.length, 0),
    scripts: scripts.filter((blocks) => blocks.length > 0).length,
    blocks: scripts.reduce((sum, blocks) => sum + blocks.length, 0),
  };
}

function versionText(name: string, code: string): string {
  return name && code ? `${name} (version code ${code})` : name || code;
}

function dateText(date: string): string {
  const time = new Date(date);
  return Number.isNaN(time.getTime())
    ? date
    : time.toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" });
}

function hexText(color: number): string {
  return `#${(color & 0xffffff).toString(16).padStart(6, "0")}`;
}
