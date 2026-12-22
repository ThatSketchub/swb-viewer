import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { copyText } from "./copy";
import { useCloseRequest } from "./hooks";
import { Icon, type IconName } from "./icons";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  look?: "plain" | "quiet";
}

export function Button({ icon, look = "plain", children, className, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={`swb-button${className ? ` ${className}` : ""}`}
      data-look={look}
      {...rest}
    >
      {icon && <Icon name={icon} size={18} />}
      {children !== undefined && <span>{children}</span>}
    </button>
  );
}

/** A button without a visible text. `label` says what it does. */
export function IconButton({
  icon,
  label,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return (
    <button
      type="button"
      className={`swb-icon-button${className ? ` ${className}` : ""}`}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}

/** How long the button says what happened, in milliseconds. A failure needs more time to read. */
const COPIED_TIME = 2_000;
const FAILED_TIME = 6_000;

/** Copies a text and says so for a moment. `what` names the text, for example "the code". */
export function CopyButton({ text, what }: { text: string; what: string }) {
  const [state, setState] = useState<"ready" | "copied" | "failed">("ready");
  useEffect(() => {
    if (state === "ready") return;
    const time = state === "copied" ? COPIED_TIME : FAILED_TIME;
    const timer = setTimeout(() => setState("ready"), time);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => setState((await copyText(text)) ? "copied" : "failed");
  const subject = what.charAt(0).toUpperCase() + what.slice(1);
  const result =
    state === "copied"
      ? `${subject} was copied.`
      : `${subject} could not be copied. Select the text and copy it.`;
  return (
    <>
      <Button
        icon={state === "copied" ? "check" : "copy"}
        look="quiet"
        aria-label={`Copy ${what}`}
        title={state === "failed" ? result : undefined}
        onClick={copy}
      >
        {{ ready: "Copy", copied: "Copied", failed: "Not copied" }[state]}
      </Button>
      <span className="swb-unseen" role="status">
        {state !== "ready" && result}
      </span>
    </>
  );
}

/** The entry that a key leads to in a row of entries, or `null` for every other key. */
function entryForKey(
  key: string,
  index: number,
  count: number,
  [back, forward]: readonly [string, string],
): number | null {
  switch (key) {
    case back:
      return (index - 1 + count) % count;
    case forward:
      return (index + 1) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

export interface TabItem<Id extends string> {
  id: Id;
  label: string;
  icon?: IconName;
}

interface TabsProps<Id extends string> {
  label: string;
  items: readonly TabItem<Id>[];
  selected: Id;
  onSelect(id: Id): void;
  /** The id of the element that the tabs switch. */
  panelId: string;
}

/** A row of tabs. The arrow keys, Home and End move between them. */
export function Tabs<Id extends string>(props: TabsProps<Id>) {
  const { label, items, selected, onSelect, panelId } = props;
  const list = useRef<HTMLDivElement>(null);

  const move = (event: KeyboardEvent) => {
    const index = items.findIndex((item) => item.id === selected);
    const next = entryForKey(event.key, index, items.length, ["ArrowLeft", "ArrowRight"]);
    if (next === null) return;
    event.preventDefault();
    onSelect(items[next]!.id);
    list.current?.querySelectorAll<HTMLElement>("[role=tab]")[next]?.focus();
  };

  return (
    <div className="swb-tabs" role="tablist" aria-label={label} ref={list} onKeyDown={move}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          className="swb-tab"
          aria-selected={item.id === selected}
          aria-controls={panelId}
          tabIndex={item.id === selected ? 0 : -1}
          onClick={() => onSelect(item.id)}
        >
          {item.icon && <Icon name={item.icon} size={18} />}
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
}

interface SheetProps {
  title: string;
  onClose(): void;
  /**
   * For a list with a search field. The sheet is as high as it can be from the start, so that the
   * field stays in its place while the list gets shorter.
   */
  isTall?: boolean;
  children: ReactNode;
}

/** A panel that slides over the viewer from below, for lists on small screens. */
export function Sheet({ title, onClose, isTall, children }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useCloseRequest(true, onClose);
  useEffect(() => {
    const before = document.activeElement;
    const viewer = panel.current?.closest(".swb-viewer");
    // The panel is still below the edge, and a browser would scroll the viewer to show it.
    panel.current?.focus({ preventScroll: true });
    return () => {
      // The button that opened the sheet can be gone when another page is open now.
      const isThere = before instanceof HTMLElement && before.isConnected;
      const next = isThere ? before : viewer?.querySelector<HTMLElement>("button.swb-page-title");
      next?.focus({ preventScroll: true });
    };
  }, []);

  /** Keeps the Tab key inside the sheet while it is open. */
  const keepFocus = (event: KeyboardEvent) => {
    if (event.key !== "Tab" || !panel.current) return;
    const stops = panel.current.querySelectorAll<HTMLElement>(
      "button:not([tabindex='-1']), a[href], input, select, [tabindex='0']",
    );
    const first = stops[0];
    const last = stops[stops.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  return (
    <div className="swb-sheet">
      <div className="swb-sheet-scrim" onClick={onClose} />
      <div
        ref={panel}
        className="swb-sheet-panel"
        data-tall={isTall || undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={keepFocus}
      >
        <div className="swb-sheet-head">
          <h2 id={titleId}>{title}</h2>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </div>
        <div className="swb-sheet-body">{children}</div>
      </div>
    </div>
  );
}

interface MenuItem {
  label: string;
  /** One short sentence about what happens. */
  hint?: string;
  icon: IconName;
  onSelect(): void;
}

/** A button that opens a short list of actions. */
export function MenuButton(props: { label: string; icon: IconName; items: readonly MenuItem[] }) {
  const { label, icon, items } = props;
  const [isOpen, setIsOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const close = () => {
    setIsOpen(false);
    root.current?.querySelector("button")?.focus();
  };
  useCloseRequest(isOpen, close);
  useEffect(() => {
    if (!isOpen) return;
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (root.current && !event.composedPath().includes(root.current)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen]);

  const move = (event: KeyboardEvent) => {
    const entries = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]")];
    const index = entries.findIndex((entry) => entry === event.target);
    const next = entryForKey(event.key, index, entries.length, ["ArrowUp", "ArrowDown"]);
    if (next === null) return;
    event.preventDefault();
    entries[next]?.focus();
  };

  return (
    <div
      className="swb-menu"
      ref={root}
      onBlur={({ currentTarget, relatedTarget }) => {
        // Safari gives no focus to a button that is clicked. The click itself then closes the list.
        if (relatedTarget && !currentTarget.contains(relatedTarget)) setIsOpen(false);
      }}
    >
      <button
        type="button"
        className="swb-button"
        data-look="plain"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label={label}
        onClick={() => setIsOpen((open) => !open)}
      >
        <Icon name={icon} size={18} />
        <span className="swb-hide-compact">{label}</span>
      </button>
      {isOpen && (
        <div className="swb-menu-list" id={menuId} role="menu" aria-label={label} onKeyDown={move}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="swb-menu-item"
              onClick={() => {
                close();
                item.onSelect();
              }}
            >
              <Icon name={item.icon} />
              <span>
                <span className="swb-menu-label">{item.label}</span>
                {item.hint && <span className="swb-menu-hint">{item.hint}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
