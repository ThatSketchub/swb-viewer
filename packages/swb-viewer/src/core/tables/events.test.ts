import { describe, expect, it } from "vitest";

import { EVENT_SPECS } from "./data/events";
import { eventSpec } from "./events";

describe("eventSpec", () => {
  it("names the view or component of an event", () => {
    expect(eventSpec("button1", "onClick")).toBe("When button1 clicked");
    expect(eventSpec("list1", "onItemClicked")).toBe("When list1 itemClicked %d.position");
    expect(eventSpec("tabs", "onTabSelected")).toBe("tabs: onTabSelected %d.position");
  });

  it("has a text without a name for the events of an activity", () => {
    expect(eventSpec("onCreate", "initializeLogic")).toBe("On activity create");
    expect(eventSpec("onBackPressed", "onBackPressed")).toBe("On back button press");
  });

  it("shows the floating action button without its underscore", () => {
    expect(eventSpec("_fab", "onClick")).toBe("When fab clicked");
    expect(eventSpec("_fab", "onShake")).toBe("When fab onShake");
  });

  it("knows the event whose name begins with a space", () => {
    expect(eventSpec("button1", " onLongClick")).toBe("when button1 long clicked");
  });

  it("has a simple text for an event from the author's own collection", () => {
    expect(eventSpec("button1", "onShake")).toBe("When button1 onShake");
    expect(eventSpec("button1", "constructor")).toBe("When button1 constructor");
    expect(eventSpec("button1", "__proto__")).toBe("When button1 __proto__");
  });

  it("leaves the text to a more block", () => {
    expect(eventSpec("total", "moreBlock")).toBe("");
  });

  it("takes a name as it is", () => {
    expect(eventSpec("$&", "onClick")).toBe("When $& clicked");
    expect(eventSpec("{target}", "onClick")).toBe("When {target} clicked");
    expect(eventSpec("button1", "{target}")).toBe("When button1 {target}");
  });
});

describe("the event data", () => {
  it("has the name of the view or component at most once in a text", () => {
    const twice = Object.entries(EVENT_SPECS).filter(
      ([, spec]) => spec.split("{target}").length > 2,
    );

    expect(twice).toEqual([]);
  });
});
