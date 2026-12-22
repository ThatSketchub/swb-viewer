/** The events that a script can start with. */
import { EVENT_SPECS } from "./data/events";

const SPEC_BY_EVENT = new Map(Object.entries(EVENT_SPECS));

/** The view id of the floating action button. Sketchware Pro shows it without the underscore. */
const FLOATING_ACTION_BUTTON = "_fab";

/**
 * The text of the block at the top of a script, for example `When button1 clicked`. It can hold
 * values, for example `%d.position`. An event from the author's own collection gets a simple text,
 * because a project does not say what its text was. A more block has a text of its own, so the text
 * for the event `moreBlock` is empty.
 */
export function eventSpec(targetId: string, eventName: string): string {
  const target = targetId === FLOATING_ACTION_BUTTON ? "fab" : targetId;
  const spec = SPEC_BY_EVENT.get(eventName);
  if (spec === undefined) return `When ${target} ${eventName}`;
  return spec.replace("{target}", () => target);
}
