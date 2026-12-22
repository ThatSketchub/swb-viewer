import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

export interface Rendered {
  element: HTMLElement;
  update(content: ReactNode): Promise<void>;
  remove(): Promise<void>;
}

/** Puts a part of the viewer on the page of a test. */
export async function render(content: ReactNode): Promise<Rendered> {
  const element = document.createElement("div");
  document.body.append(element);
  const root = createRoot(element);
  const update = (next: ReactNode) => act(async () => root.render(next));
  await update(content);
  return {
    element,
    update,
    async remove() {
      await act(async () => root.unmount());
      element.remove();
    },
  };
}

/** Presses a key on the element that has the focus. Says whether the browser may still use it. */
export async function press(key: string): Promise<boolean> {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  return act(async () => (document.activeElement ?? document.body).dispatchEvent(event));
}
