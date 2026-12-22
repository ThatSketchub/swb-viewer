/** The parts of a browser that jsdom does not have. They do as little as the viewer can live with. */
export function addMissingBrowserParts({ width = 1200, height = 800 } = {}): void {
  class Observer {
    readonly #callback: (entries: object[]) => void;

    constructor(callback: (entries: object[]) => void) {
      this.#callback = callback;
    }

    observe(target: Element): void {
      const contentRect = { width, height };
      queueMicrotask(() => this.#callback([{ target, contentRect, isIntersecting: true }]));
    }

    unobserve(): void {}
    disconnect(): void {}
  }

  const add = (target: object, name: string, value: unknown) =>
    Object.defineProperty(target, name, { value, configurable: true, writable: true });

  add(globalThis, "ResizeObserver", Observer);
  add(globalThis, "IntersectionObserver", Observer);
  add(HTMLElement.prototype, "clientWidth", width);
  add(HTMLElement.prototype, "clientHeight", height);
  add(Element.prototype, "scrollTo", () => {});
  add(URL, "createObjectURL", () => "blob:test");
  add(URL, "revokeObjectURL", () => {});
  add(document, "fonts", {
    load: () => Promise.resolve([]),
    add: () => {},
    delete: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  add(window, "matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  add(HTMLCanvasElement.prototype, "getContext", () => ({
    font: "",
    measureText: (text: string) => ({
      width: text.length * 6,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxRight: text.length * 6,
    }),
  }));
}
