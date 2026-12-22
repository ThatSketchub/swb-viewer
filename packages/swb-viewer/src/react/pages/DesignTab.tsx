import { useMemo, useRef, useState } from "react";

import { previewScreen, type PreviewBox } from "../../core/preview";
import { markDirectionLetters } from "../../core/text/direction";
import type { LayoutFile, ScreenFile, ViewNode } from "../../core/types";
import { ScreenDrawing } from "../drawing/ScreenDrawing";
import { MIN_SCALE, ZoomArea, ZoomButtons } from "../drawing/ZoomArea";
import { useViewer } from "../state/context";
import { Button, IconButton, Sheet } from "../ui/controls";
import { useElementSize } from "../ui/hooks";
import { ScrollBox } from "./ScrollBox";
import { nameOfView, shortClassName, ViewTree } from "./ViewTree";
import { ViewProperties } from "./ViewProperties";

/** The space around the phone. The style sheet uses the same numbers. */
const MARGIN = 24;
const MARGIN_COMPACT = 12;

/**
 * The smallest start size in a place that is wider than high, such as a phone held sideways. A screen
 * that fits into it cannot be read, so it is cut off there and can be scrolled.
 */
const MIN_SCALE_SIDEWAYS = 0.6;

/** A screen as it looks on a phone, with its views and what is set for each of them. */
export function DesignTab({ screen }: { screen: ScreenFile }) {
  const { project, size, measurer, assets } = useViewer();
  const [area, areaSize] = useElementSize<HTMLDivElement>();
  const [showDrawer, setShowDrawer] = useState(false);
  const [showOutlines, setShowOutlines] = useState(false);
  const [selected, setSelected] = useState<ViewNode | null>(null);
  const [sheet, setSheet] = useState<"tree" | "properties" | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const drawerName = `_drawer_${screen.name}.xml`;
  const layoutName = screen.hasDrawer && showDrawer ? drawerName : screen.layoutName;
  const layout = project.layouts[layoutName];
  // With another font every text has another width, so the fonts of the project count as well.
  const { fontFamily } = assets;
  const preview = useMemo(
    () =>
      measurer && layout ? previewScreen(project, layoutName, { measurer, fontFamily }) : null,
    [project, layout, layoutName, measurer, fontFamily],
  );
  const keys = useMemo(() => (preview ? keysByView(preview.root) : new Map()), [preview]);

  if (!layout) return <p className="swb-empty">This screen has no layout.</p>;

  const isCompact = size === "compact";
  const margin = (isCompact ? MARGIN_COMPACT : MARGIN) * 2;
  const fit =
    preview && areaSize
      ? Math.max(
          areaSize.width > areaSize.height ? MIN_SCALE_SIDEWAYS : MIN_SCALE,
          Math.min(
            1.5,
            (areaSize.width - margin) / preview.width,
            (areaSize.height - margin) / preview.height,
          ),
        )
      : 1;
  const scale = zoom ?? fit;

  const selectBox = (key: string | null) => {
    setSelected(key && preview ? viewOfBox(preview.root, key, layout) : null);
  };
  const switchPart = (isDrawer: boolean) => {
    setShowDrawer(isDrawer);
    setSelected(null);
  };
  const hasParts = screen.hasDrawer && project.layouts[drawerName] !== undefined;
  const tree = (
    <ViewTree
      key={layoutName}
      layout={layout}
      hasFab={screen.hasFab && !showDrawer}
      selected={selected}
      onSelect={(view) => {
        setSelected(view);
        // The drawing marks the view first.
        requestAnimationFrame(() => showInPreview(root.current));
      }}
      onPick={() => setSheet(null)}
    />
  );
  const properties = selected && <ViewProperties layoutName={layoutName} view={selected} />;
  const notes = preview && preview.notes.length > 0 && (
    <ul className="swb-notes" aria-label="Notes about the preview">
      {preview.notes.map((note) => (
        <li key={note}>{note}</li>
      ))}
    </ul>
  );
  const tools = (
    <>
      <IconButton
        icon="outline"
        label={showOutlines ? "Hide the outlines" : "Show the outlines of all views"}
        aria-pressed={showOutlines}
        onClick={() => setShowOutlines((show) => !show)}
      />
      <ZoomButtons scale={scale} startScale={fit} onScale={setZoom} isRow={isCompact} />
    </>
  );

  return (
    <div className="swb-design" ref={root}>
      {!isCompact && (
        <div className="swb-views">
          {hasParts && (
            <div className="swb-switch" role="group" aria-label="Part of the screen">
              {[false, true].map((isDrawer) => (
                <button
                  key={String(isDrawer)}
                  type="button"
                  aria-pressed={showDrawer === isDrawer}
                  onClick={() => switchPart(isDrawer)}
                >
                  {isDrawer ? "Drawer" : "Screen"}
                </button>
              ))}
            </div>
          )}
          <div className="swb-side">{tree}</div>
        </div>
      )}
      <div className="swb-stage" ref={area}>
        {preview && areaSize && (
          <ZoomArea
            label="Preview of the screen"
            scale={scale}
            onScale={setZoom}
            tools={isCompact ? null : tools}
          >
            <ScreenDrawing
              screen={preview}
              assets={assets}
              scale={scale}
              label={`Preview of ${markDirectionLetters(screen.name)}`}
              selectedKey={selected && (keys.get(selected) ?? null)}
              showOutlines={showOutlines}
              onSelect={selectBox}
            />
          </ZoomArea>
        )}
      </div>
      {!isCompact && (
        <ScrollBox className="swb-side swb-settings" label="Settings of the view">
          {properties ?? (
            <p className="swb-note">
              Select a view in the preview or in the list to see its settings.
            </p>
          )}
          {notes}
        </ScrollBox>
      )}
      {isCompact && (
        <div className="swb-bottom">
          <Button
            icon="layers"
            look="quiet"
            aria-label="Show the views"
            onClick={() => setSheet("tree")}
          >
            Views
          </Button>
          {selected ? (
            <button
              type="button"
              className="swb-bottom-name"
              onClick={() => setSheet("properties")}
            >
              <strong>{nameOfView(selected)}</strong>
              <span>{shortClassName(selected)}</span>
            </button>
          ) : (
            <span className="swb-note">Tap a view to see its settings.</span>
          )}
          <div className="swb-bottom-tools">
            {hasParts && (
              <IconButton
                icon="drawer"
                label={showDrawer ? "Close the drawer" : "Open the drawer"}
                aria-pressed={showDrawer}
                onClick={() => switchPart(!showDrawer)}
              />
            )}
            {tools}
          </div>
        </div>
      )}
      {isCompact && sheet === "tree" && (
        <Sheet title="Views" onClose={() => setSheet(null)}>
          {tree}
          {notes}
        </Sheet>
      )}
      {isCompact && sheet === "properties" && properties && (
        <Sheet title="Settings of the view" onClose={() => setSheet(null)}>
          {properties}
        </Sheet>
      )}
    </div>
  );
}

/** How much of a selected view has to show, and how far it stays away from the edge, in pixels. */
const VISIBLE_PART = 24;

/** Scrolls to the selected view: first the long screens and lists that it is in, then the preview. */
function showInPreview(root: HTMLElement | null): void {
  const area = root?.querySelector<HTMLElement>(".swb-zoom-area");
  const view = area?.querySelector("[data-selected]");
  if (!area || !view) return;
  for (let box = view.parentElement; box && area.contains(box); box = box.parentElement) {
    if (box !== area && !box.classList.contains("swb-box-content")) continue;
    const outside = box.getBoundingClientRect();
    const inside = view.getBoundingClientRect();
    // The drawing is larger or smaller than what it shows, and scrolling counts in its own pixels.
    const scale = outside.width / box.offsetWidth || 1;
    const isAbove = inside.bottom < outside.top + VISIBLE_PART;
    const isBelow = inside.top > outside.bottom - VISIBLE_PART;
    if (isAbove || isBelow) box.scrollTop += (inside.top - outside.top - VISIBLE_PART) / scale;
    const isLeft = inside.right < outside.left + VISIBLE_PART;
    const isRight = inside.left > outside.right - VISIBLE_PART;
    if (isLeft || isRight) box.scrollLeft += (inside.left - outside.left - VISIBLE_PART) / scale;
  }
}

function keysByView(root: PreviewBox): Map<ViewNode, string> {
  const keys = new Map<ViewNode, string>();
  const visit = (box: PreviewBox) => {
    if (box.view && !keys.has(box.view)) keys.set(box.view, box.key);
    for (const child of box.children) visit(child);
  };
  visit(root);
  return keys;
}

/**
 * The view that a box shows. The rows of a list come from another layout, so a click on one of them
 * selects the list.
 */
function viewOfBox(root: PreviewBox, key: string, layout: LayoutFile): ViewNode | null {
  const isOwn = (view: ViewNode) => view === layout.fab || layout.all.includes(view);
  const find = (box: PreviewBox, around: ViewNode | null): ViewNode | null | undefined => {
    const nearest = box.view && isOwn(box.view) ? box.view : around;
    if (box.key === key) return nearest;
    for (const child of box.children) {
      const found = find(child, nearest);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return find(root, null) ?? null;
}
