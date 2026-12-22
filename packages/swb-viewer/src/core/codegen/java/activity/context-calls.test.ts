import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../../test/support/build-project";
import { collectAppFacts } from "../../facts";
import { fitCallsToClass } from "./context-calls";

const facts = collectAppFacts(buildProject({}));
const ACTIVITY = { className: "MainActivity", isFragment: false, facts };
const FRAGMENT = { className: "HelpFragmentActivity", isFragment: true, facts };
const LONGEST = 1000;

function fit(text: string, target: typeof ACTIVITY): string {
  return fitCallsToClass({ text, spans: [] }, target, LONGEST)!.text;
}

describe("fitCallsToClass", () => {
  it("fills in the class and the context, which authors can use in their own code", () => {
    const code = "$className.open($context);";

    expect(fit(code, ACTIVITY)).toBe("MainActivity.open(MainActivity.this);");
    expect(fit(code, FRAGMENT)).toBe("HelpFragmentActivity.open(getContext());");
  });

  it.each([
    ["getApplicationContext();", "getContext().getApplicationContext();"],
    ["getLayoutInflater();", "getActivity().getLayoutInflater();"],
    ["new AlertDialog.Builder(this);", "new AlertDialog.Builder(getActivity());"],
    ["new Dialog(HelpFragmentActivity.this);", "new Dialog(getContext());"],
    ["getSharedPreferences(name, 0);", "getContext().getSharedPreferences(name, 0);"],
    ["context.getSharedPreferences(name, 0);", "context.getSharedPreferences(name, 0);"],
    ["getFragmentManager();", "getFragmentManager();"],
  ])("lets a fragment ask its activity: %s", (code, expected) => {
    expect(fit(code, FRAGMENT)).toBe(expected);
  });

  it("takes the name of a class literally", () => {
    const className = "Help[a-z*(\\Activity";
    const fitted = fit(`show(${className}.this, HelpActivity.this);`, { ...FRAGMENT, className });

    expect(fitted).toBe("show(getContext(), HelpActivity.this);");
  });

  it("leaves the calls of an activity as they are, except for the ones of AppCompat", () => {
    expect(fit("getApplicationContext();", ACTIVITY)).toBe("getApplicationContext();");
    expect(fit("getFragmentManager();", ACTIVITY)).toBe("getSupportFragmentManager();");

    const withoutAppCompat = { ...ACTIVITY, facts: { ...facts, usesAppCompat: false } };
    expect(fit("getFragmentManager();", withoutAppCompat)).toBe("getFragmentManager();");
  });

  it("moves the spans along with their code", () => {
    const text = "open(getBaseContext());\nclose();";
    const span = { kind: "block", script: "back_onClick", id: "11" } as const;
    const spans = [{ ...span, start: text.indexOf("close"), end: text.length }];

    const fitted = fitCallsToClass({ text, spans }, FRAGMENT, LONGEST)!;
    expect(fitted.text).toBe("open(getActivity().getBaseContext());\nclose();");
    expect(fitted.spans.map(({ start, end }) => fitted.text.slice(start, end))).toEqual([
      "close();",
    ]);
  });

  it("gives up when the names make the code too long", () => {
    const fitted = (count: number, target: typeof ACTIVITY) =>
      fitCallsToClass({ text: "$context;\n".repeat(count), spans: [] }, target, LONGEST);

    expect(fitted(50, ACTIVITY)?.text).toHaveLength(950);
    expect(fitted(60, ACTIVITY)).toBeNull();
    expect(fitted(100, FRAGMENT)).toBeNull();
  });
});
