/** A listener is the object in the Java code that holds the methods of some events. */

/** The code around the methods of some events. */
export interface Listener {
  /** The events whose methods are in the listener, in this order. */
  events: readonly string[];
  /** The code in front of the methods. `id` is the name of the view or component in the code. */
  open: (id: string) => string;
  /** The code behind the methods. */
  close: (id: string) => string;
  imports: readonly string[];
}

/** A listener that a view or component gets in a call: `id.method(new type() { … });` */
export function passedTo(
  method: string,
  type: string,
  events: readonly string[],
  imports: readonly string[] = [],
): Listener {
  return {
    events,
    open: (id) => `${id}.${method}(new ${type}() {`,
    close: () => "});",
    imports,
  };
}

/** A listener that stays in a field, because blocks use it later: `field = new type() { … };` */
export function keptIn(
  field: (id: string) => string,
  type: string,
  events: readonly string[],
  imports: readonly string[] = [],
): Listener {
  return {
    events,
    open: (id) => `${field(id)} = new ${type}() {`,
    close: () => "};",
    imports,
  };
}
