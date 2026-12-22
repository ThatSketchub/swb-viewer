import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { createAppearance } from "../../core/blocks/appearance";
import { layoutScript, type LayoutContext } from "../../core/blocks/layout";
import type { CodeSpan } from "../../core/codegen/types";
import {
  listScripts,
  scriptHeader,
  type ScriptGroup,
  type ScriptInfo,
} from "../../core/logic/scripts";
import { menuLabel } from "../../core/tables/blocks";
import { markDirectionLetters } from "../../core/text/direction";
import type { ActivityLogic, Block, ScreenFile } from "../../core/types";
import { CodeView } from "../code/CodeView";
import { BlockScript, scrollToBlock } from "../drawing/BlockScript";
import { ZoomArea, ZoomButtons } from "../drawing/ZoomArea";
import { useViewer } from "../state/context";
import { javaOfScript } from "../state/generated";
import { CopyButton, IconButton, Sheet } from "../ui/controls";
import { useOpenOn } from "../ui/hooks";
import { Icon } from "../ui/icons";
import { DataBlocks } from "./DataBlocks";
import { useCurrentRow } from "./use-current-row";

const GROUP_TITLES: Record<ScriptGroup, string> = {
  activity: "Activity",
  view: "Views",
  component: "Components",
  drawer: "Drawer",
  moreBlock: "More blocks",
  unused: "Not used by the app",
};

const NO_BLOCKS: Block[] = [];

const START_SCALE = 1.25;
const START_SCALE_COMPACT = 1;

/** The scripts of an activity: a list, the blocks of one script, and the Java code they make. */
export function BlocksTab({ screen, logic }: { screen: ScreenFile; logic: ActivityLogic }) {
  const { view, setView, size } = useViewer();
  const scripts = useMemo(() => listScripts(logic), [logic]);
  const [showCode, setShowCode] = useState(size !== "compact");
  const isCompact = size === "compact";

  const current = scripts.find((script) => script.key === view.script) ?? firstScript(scripts);
  const [isListOpen, setIsListOpen] = useOpenOn(current?.key ?? "");
  if (!current) return <p className="swb-empty">This screen has no blocks.</p>;
  const index = scripts.indexOf(current);
  const open = (script: ScriptInfo) => {
    setView({ page: "screen", screen: screen.name, tab: "blocks", script: script.key });
    setIsListOpen(false);
  };
  const list = <ScriptList scripts={scripts} logic={logic} current={current} onOpen={open} />;

  return (
    <div className="swb-blocks" data-code={showCode || undefined}>
      {!isCompact && (
        <div className="swb-side" data-place="left">
          {list}
        </div>
      )}
      <Script key={current.key} screen={screen} logic={logic} script={current} showCode={showCode}>
        <IconButton
          icon="code"
          label={showCode ? "Hide the Java code" : "Show the Java code"}
          aria-pressed={showCode}
          onClick={() => setShowCode((show) => !show)}
        />
      </Script>
      {isCompact && (
        <div className="swb-bottom">
          <IconButton
            icon="back"
            label="Open the previous script"
            disabled={index === 0}
            onClick={() => open(scripts[index - 1]!)}
          />
          <button type="button" className="swb-bottom-name" onClick={() => setIsListOpen(true)}>
            <strong>{markDirectionLetters(current.title)}</strong>
            <Icon name="chevronDown" size={16} />
          </button>
          <IconButton
            icon="chevronRight"
            label="Open the next script"
            disabled={index === scripts.length - 1}
            onClick={() => open(scripts[index + 1]!)}
          />
        </div>
      )}
      {isCompact && isListOpen && (
        <Sheet
          title={`Scripts of ${markDirectionLetters(screen.name)}`}
          isTall={scripts.length >= SEARCH_FROM}
          onClose={() => setIsListOpen(false)}
        >
          {list}
        </Sheet>
      )}
    </div>
  );
}

/** Opens onCreate when it does something, else the first script with blocks. */
function firstScript(scripts: readonly ScriptInfo[]): ScriptInfo | undefined {
  return scripts.find((script) => script.blockCount > 0) ?? scripts[0];
}

interface ScriptListProps {
  scripts: readonly ScriptInfo[];
  logic: ActivityLogic;
  current: ScriptInfo;
  onOpen(script: ScriptInfo): void;
}

/** With more scripts than this a field to search them is worth its space. */
const SEARCH_FROM = 12;

function ScriptList({ scripts, logic, current, onOpen }: ScriptListProps) {
  const [search, setSearch] = useState("");
  const wanted = search.trim().toLowerCase();
  const shown = scripts.filter((script) => script.title.toLowerCase().includes(wanted));
  const groups = Object.keys(GROUP_TITLES) as ScriptGroup[];
  const list = useCurrentRow<HTMLDivElement>(current.key);
  return (
    <div className="swb-scripts" ref={list}>
      {scripts.length >= SEARCH_FROM && (
        <label className="swb-search">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Search scripts"
            aria-label="Search scripts"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      )}
      {shown.length === 0 && <p className="swb-note">No script has this text in its title.</p>}
      {groups.map((group) => {
        const entries = shown.filter((script) => script.group === group);
        if (entries.length === 0) return null;
        return (
          <section key={group} className="swb-nav-section">
            <h3>{GROUP_TITLES[group]}</h3>
            <ul>
              {entries.map((script) => (
                <ScriptEntry
                  key={script.key}
                  script={script}
                  isCurrent={script === current}
                  onOpen={onOpen}
                />
              ))}
            </ul>
          </section>
        );
      })}
      {wanted === "" && <DataBlocks logic={logic} />}
    </div>
  );
}

interface ScriptEntryProps {
  script: ScriptInfo;
  isCurrent: boolean;
  onOpen(script: ScriptInfo): void;
}

function ScriptEntry({ script, isCurrent, onOpen }: ScriptEntryProps) {
  return (
    <li>
      <button
        type="button"
        className="swb-row"
        title={markDirectionLetters(script.title)}
        aria-current={isCurrent ? "true" : undefined}
        data-empty={script.blockCount === 0 || undefined}
        onClick={() => onOpen(script)}
      >
        <span className="swb-row-label">{titleInGroup(script)}</span>
        <span className="swb-row-detail" title={blockCountText(script.blockCount)}>
          {script.blockCount}
        </span>
      </button>
    </li>
  );
}

/** The titles above say what kind of script it is, so the first word is not needed again. */
function titleInGroup({ title }: ScriptInfo): string {
  return markDirectionLetters(title.replace(/^(?:When|Define) (?=\S)/, ""));
}

function blockCountText(count: number): string {
  return count === 1 ? "1 block" : `${count.toLocaleString("en")} blocks`;
}

interface ScriptProps {
  screen: ScreenFile;
  logic: ActivityLogic;
  script: ScriptInfo;
  showCode: boolean;
  children: ReactNode;
}

function Script({ screen, logic, script, showCode, children }: ScriptProps) {
  const { project, theme, measurer, size } = useViewer();
  const startScale = size === "compact" ? START_SCALE_COMPACT : START_SCALE;
  const [scale, setScale] = useState(startScale);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const blocks = logic.scripts[script.key] ?? NO_BLOCKS;
  const title = markDirectionLetters(script.title);

  const layout = useMemo(() => {
    if (!measurer) return null;
    const context: LayoutContext = {
      measurer,
      menuLabel,
      appearanceOf: createAppearance(project, theme),
    };
    return layoutScript(blocks, scriptHeader(script.spec, theme), context);
  }, [project, theme, measurer, blocks, script]);

  const java = useMemo(
    () => (showCode ? javaOfScript(project, logic.javaName, script.key) : null),
    [showCode, project, logic, script],
  );
  const selection = useMemo(
    () => java?.spans.find((span) => span.kind === "block" && span.id === selectedId) ?? null,
    [java, selectedId],
  );

  const selectFromCode = (position: number) => {
    const span = java && innermostBlock(java.spans, position);
    setSelectedId(span?.id ?? null);
    if (span) showBlock(stage.current, span.id);
  };

  const latestSelected = useRef(selectedId);
  useEffect(() => {
    latestSelected.current = selectedId;
  });
  useEffect(() => {
    // The code takes a part of the place that the blocks had.
    if (showCode && latestSelected.current) showBlock(stage.current, latestSelected.current);
  }, [showCode]);

  return (
    <>
      <div className="swb-stage" ref={stage}>
        {layout && (
          <ZoomArea
            label={`Blocks of the script "${title}"`}
            scale={scale}
            onScale={setScale}
            tools={
              <>
                {children}
                <ZoomButtons scale={scale} startScale={startScale} onScale={setScale} />
              </>
            }
          >
            <BlockScript
              layout={layout}
              scale={scale}
              label={`${title}. ${blockCountText(blocks.length)}.`}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
            {blocks.length === 0 && <p className="swb-note">This script has no blocks.</p>}
          </ZoomArea>
        )}
      </div>
      {java && (
        <div className="swb-code-panel">
          <div className="swb-panel-head">
            <h3>Java</h3>
            <CopyButton text={java.text} what="the code" />
          </div>
          {java.text === "" ? (
            <p className="swb-note">This script makes no code.</p>
          ) : (
            <CodeView
              code={java.text}
              language="java"
              label={`Java code of "${title}" in ${screen.className}`}
              selection={selection}
              onPick={selectFromCode}
            />
          )}
        </div>
      )}
    </>
  );
}

/** The smallest block around a position. */
function innermostBlock(
  spans: readonly CodeSpan[],
  position: number,
): (CodeSpan & { kind: "block" }) | null {
  let best: (CodeSpan & { kind: "block" }) | null = null;
  for (const span of spans) {
    if (span.kind !== "block" || span.start > position || span.end <= position) continue;
    if (!best || span.end - span.start <= best.end - best.start) best = span;
  }
  return best;
}

function showBlock(stage: HTMLElement | null, id: string): void {
  const surface = stage?.querySelector<HTMLElement>(".swb-zoom-area");
  const block = surface?.querySelector(`[data-block="${CSS.escape(id)}"]`);
  if (surface && block) scrollToBlock(surface, block);
}
