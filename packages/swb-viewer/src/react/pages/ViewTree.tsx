import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { markDirectionLetters } from "../../core/text/direction";
import type { LayoutFile, ViewNode } from "../../core/types";
import { reveal } from "../ui/hooks";
import { Icon, type IconName } from "../ui/icons";

interface ViewTreeProps {
  layout: LayoutFile;
  /** Whether the screen shows the floating action button. */
  hasFab: boolean;
  selected: ViewNode | null;
  onSelect(view: ViewNode): void;
  /** Follows on `onSelect` after a click. The arrow keys only select. */
  onPick(): void;
}

interface TreeRow {
  view: ViewNode;
  level: number;
  hasChildren: boolean;
  isOpen: boolean;
}

/** The views of a layout as a tree. The arrow keys move through it. */
export function ViewTree({ layout, hasFab, selected, onSelect, onPick }: ViewTreeProps) {
  const [closed, setClosed] = useState<ReadonlySet<ViewNode>>(new Set());
  const rows = useMemo(() => {
    const roots = hasFab && layout.fab ? [...layout.views, layout.fab] : layout.views;
    return listRows(roots, closed);
  }, [layout, hasFab, closed]);

  // A view that was selected in the preview can be inside a closed one.
  const [lastSelected, setLastSelected] = useState(selected);
  if (selected !== lastSelected) {
    setLastSelected(selected);
    const around = selected ? viewsAround(layout, selected) : [];
    if (around.some((view) => closed.has(view))) {
      setClosed(new Set([...closed].filter((view) => !around.includes(view))));
    }
  }

  const tree = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected) reveal(tree.current?.querySelector("[aria-selected=true]"));
  }, [selected]);

  const toggle = (view: ViewNode, isOpen: boolean) => {
    const next = new Set(closed);
    if (isOpen) next.delete(view);
    else next.add(view);
    setClosed(next);
  };

  const move = (event: KeyboardEvent<HTMLElement>) => {
    const index = rows.findIndex((row) => row.view === selected);
    const row = rows[index];
    let next: TreeRow | undefined;
    switch (event.key) {
      case "ArrowDown":
        next = rows[index + 1];
        break;
      case "ArrowUp":
        next = rows[Math.max(0, index - 1)];
        break;
      case "Home":
        next = rows[0];
        break;
      case "End":
        next = rows[rows.length - 1];
        break;
      case "ArrowRight":
        if (row?.hasChildren && !row.isOpen) toggle(row.view, true);
        else next = rows[index + 1];
        break;
      case "ArrowLeft":
        if (row?.hasChildren && row.isOpen) toggle(row.view, false);
        else next = rows.slice(0, Math.max(0, index)).findLast((other) => other.level < row!.level);
        break;
      default:
        return;
    }
    event.preventDefault();
    if (!next) return;
    onSelect(next.view);
    const items = event.currentTarget.querySelectorAll<HTMLElement>("[role=treeitem]");
    items[rows.indexOf(next)]?.focus();
  };

  if (rows.length === 0) return <p className="swb-note">This layout has no views.</p>;
  const focusable = rows.some((row) => row.view === selected) ? selected : rows[0]!.view;
  return (
    <div className="swb-tree" ref={tree} role="tree" aria-label="Views" onKeyDown={move}>
      {rows.map(({ view, level, hasChildren, isOpen }) => (
        <div
          key={`${view.id} ${view.index} ${view.parent}`}
          role="treeitem"
          className="swb-row"
          aria-label={`${nameOfView(view)} ${shortClassName(view)}`}
          aria-level={level}
          aria-selected={view === selected}
          aria-expanded={hasChildren ? isOpen : undefined}
          tabIndex={view === focusable ? 0 : -1}
          style={{ ["--swb-level" as string]: level - 1 }}
          onClick={() => {
            onSelect(view);
            onPick();
          }}
        >
          {hasChildren ? (
            <button
              type="button"
              className="swb-tree-toggle"
              tabIndex={-1}
              aria-label={isOpen ? "Hide what is inside" : "Show what is inside"}
              onClick={(event) => {
                event.stopPropagation();
                toggle(view, !isOpen);
              }}
            >
              <Icon name={isOpen ? "chevronDown" : "chevronRight"} size={14} />
            </button>
          ) : (
            <span className="swb-tree-toggle" />
          )}
          <Icon name={iconOf(view)} size={18} />
          <span className="swb-row-label">{nameOfView(view)}</span>{" "}
          <span className="swb-row-detail" title={shortClassName(view)}>
            {shortClassName(view)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** The views that a view is inside, from the nearest one to the outermost one. */
function viewsAround(layout: LayoutFile, view: ViewNode): ViewNode[] {
  const parents = new Map<ViewNode, ViewNode>();
  for (const parent of layout.all) {
    for (const child of parent.children) parents.set(child, parent);
  }
  const around: ViewNode[] = [];
  let parent = parents.get(view);
  while (parent) {
    around.push(parent);
    parent = parents.get(parent);
  }
  return around;
}

function listRows(views: readonly ViewNode[], closed: ReadonlySet<ViewNode>): TreeRow[] {
  const rows: TreeRow[] = [];
  // Not a function that calls itself, because the author decides how deep the views are nested.
  const waiting = views.map((view) => ({ view, level: 1 })).toReversed();
  for (let next = waiting.pop(); next; next = waiting.pop()) {
    const { view, level } = next;
    const isOpen = !closed.has(view);
    rows.push({ view, level, hasChildren: view.children.length > 0, isOpen });
    if (!isOpen) continue;
    for (const child of view.children.toReversed()) waiting.push({ view: child, level: level + 1 });
  }
  return rows;
}

/** The class that the app uses, without its package. */
export function shortClassName(view: ViewNode): string {
  const name = view.convert || view.className;
  return markDirectionLetters(name.slice(name.lastIndexOf(".") + 1)) || "View";
}

/** The name that the author gave to a view, as it shows in lists. */
export function nameOfView(view: ViewNode): string {
  return markDirectionLetters(view.id);
}

function iconOf(view: ViewNode): IconName {
  const name = shortClassName(view);
  if (name === "LinearLayout" || name === "RadioGroup") {
    return view.layout.orientation === 0 ? "layoutHorizontal" : "layoutVertical";
  }
  if (/Scroll|SwipeRefresh/.test(name)) return "scroll";
  if (/Layout|CardView/.test(name)) return "layoutFree";
  if (/Edit|AutoComplete|Search|OTP/.test(name)) return "input";
  if (name.endsWith("Button") && !/Radio|Toggle/.test(name)) return "button";
  if (/Switch|Toggle/.test(name)) return "toggle";
  if (/CheckBox|RadioButton/.test(name)) return "checkbox";
  if (/SeekBar|Slider|RatingBar/.test(name)) return "slider";
  if (/Progress/.test(name)) return "progress";
  if (/Image|Lottie|Video|Youtube/i.test(name)) return "image";
  if (/ListView|GridView|RecyclerView|Spinner|Pager/.test(name)) return "list";
  if (/WebView|MapView|AdView/.test(name)) return "web";
  if (/Text|Clock|Badge|Code/.test(name)) return "text";
  return "box";
}
