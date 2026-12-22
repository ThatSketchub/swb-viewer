import { describe, expect, it } from "vitest";

import { buildProject } from "../../../test/support/build-project";
import {
  activityEvent,
  block,
  component,
  onCreate,
  otherBlock,
  view,
  type BlockDescription,
  type SwbDescription,
} from "../../../test/support/build-swb";
import { ViewType } from "../tables/view-types";
import type { SwbProject } from "../types";
import { collectAppFacts, type AppFacts } from "./facts";

const MAIN = "MainActivity.java";
const INTERNET = "android.permission.INTERNET";
const NETWORK_STATE = "android.permission.ACCESS_NETWORK_STATE";
const READ_STORAGE = "android.permission.READ_EXTERNAL_STORAGE";
const WRITE_STORAGE = "android.permission.WRITE_EXTERNAL_STORAGE";

function factsOf(description: SwbDescription): AppFacts {
  return collectAppFacts(buildProject(description));
}

/** The facts about an app that only has one component. */
function factsWithComponent(type: number): AppFacts {
  const project = buildProject({ logic: { [MAIN]: { components: [component("Intent", "it")] } } });
  project.logic[MAIN]!.components[0]!.type = type;
  return collectAppFacts(project);
}

function factsWithBlock(description: BlockDescription): AppFacts {
  return factsOf({ logic: { [MAIN]: { scripts: [onCreate([description])] } } });
}

/** A block of Sketchware that the test helpers do not have. */
function plainBlock(opCode: string): BlockDescription {
  return otherBlock({ opCode, type: " ", spec: opCode });
}

/** The names of everything that is switched on. */
function switchedOn(facts: AppFacts): string[] {
  return Object.entries(facts).flatMap(([name, value]) => (value === true ? [name] : []));
}

describe("collectAppFacts", () => {
  it("knows what an app has without any settings", () => {
    const facts = factsOf({});

    expect(switchedOn(facts)).toEqual(["usesAppCompat"]);
    expect([...facts.permissions]).toEqual([]);
    expect(facts).toMatchObject({ targetSdk: 37, adMobAppId: "" });
  });

  it("works out the facts of a project once", () => {
    const project = buildProject({});

    expect(collectAppFacts(project)).toBe(collectAppFacts(project));
  });

  it("reads the settings of the project", () => {
    const facts = factsOf({
      settings: { target_sdk: "34", enable_viewbinding: "true" },
      libraries: { compat: { enabled: true, configurations: { material3: true } } },
    });

    expect(facts).toMatchObject({ targetSdk: 34 });
    expect(switchedOn(facts)).toEqual(["usesAppCompat", "usesMaterial3", "usesViewBinding"]);
  });

  it("does not take a version that is not a number", () => {
    for (const target_sdk of ["Android 7", ""]) {
      expect(factsOf({ settings: { target_sdk } }).targetSdk).toBe(37);
    }
  });

  it("only has Material 3 together with AppCompat", () => {
    const compat = { enabled: false, configurations: { material3: true } };

    expect(switchedOn(factsOf({ libraries: { compat } }))).toEqual([]);
  });
});

describe("the libraries of an app", () => {
  it("need the internet", () => {
    for (const library of ["firebase", "admob", "googleMap"] as const) {
      const { permissions } = factsOf({ libraries: { [library]: { enabled: true } } });
      expect([...permissions], library).toEqual([INTERNET, NETWORK_STATE]);
    }
  });

  it("have ids that the author typed", () => {
    const facts = factsOf({
      libraries: {
        admob: {
          enabled: true,
          appId: "ca-app-pub-1~1",
          reserved1: "Banner below the list : ca-app-pub-1/2",
          reserved2: "Full page : after a game : ca-app-pub-1/3",
          testDevices: ["ABCDEF"],
        },
      },
    });

    expect(facts).toMatchObject({
      adMobAppId: "ca-app-pub-1~1",
      bannerAdUnitId: "ca-app-pub-1/2",
      interstitialAdUnitId: "ca-app-pub-1/3",
      // The unit that Google has for tests
      rewardedAdUnitId: "ca-app-pub-3940256099942544/5224354917",
      adTestDevices: ["ABCDEF"],
    });
  });

  it("do not count while they are switched off", () => {
    const facts = factsOf({
      libraries: {
        admob: { appId: "ca-app-pub-1~1", reserved1: "Banner : ca-app-pub-1/2" },
      },
    });

    expect(facts).toMatchObject({
      adMobAppId: "",
      bannerAdUnitId: "ca-app-pub-3940256099942544/6300978111",
    });
    expect([...facts.permissions]).toEqual([]);
  });
});

describe("the components of an app", () => {
  const ALWAYS_ON = "usesAppCompat";

  it.each([
    ["Intent", 1, [], []],
    ["Vibrator", 4, ["android.permission.VIBRATE"], []],
    ["Firebase Database", 6, [INTERNET, NETWORK_STATE], ["usesFirebaseDatabase"]],
    ["Firebase Auth", 12, [], ["usesFirebaseAuth"]],
    ["Firebase Storage", 14, [READ_STORAGE, WRITE_STORAGE], ["usesFirebaseStorage"]],
    ["Camera", 15, ["android.permission.CAMERA", READ_STORAGE, WRITE_STORAGE], ["usesCamera"]],
    ["File picker", 16, [READ_STORAGE], []],
    ["Request network", 17, [INTERNET, NETWORK_STATE], ["usesOkHttp"]],
    ["Text to speech", 18, [], ["usesTextToSpeech"]],
    ["Speech to text", 19, ["android.permission.RECORD_AUDIO"], ["usesSpeechRecognition"]],
    ["Location manager", 21, ["android.permission.ACCESS_FINE_LOCATION"], []],
    ["Firebase Cloud Messaging", 30, [INTERNET], ["usesFirebaseMessaging"]],
    ["Google sign-in", 31, [], ["usesGoogleSignIn"]],
    ["one that is not known", 1000, [], []],
  ])("decide about permissions and libraries: %s", (_name, type, permissions, switches) => {
    const facts = factsWithComponent(type);

    expect([...facts.permissions]).toEqual(permissions);
    expect(switchedOn(facts).filter((name) => name !== ALWAYS_ON)).toEqual(switches);
    expect([...facts.activities.get("MainActivity")!.permissions]).toEqual(permissions);
  });

  it("can need AppCompat", () => {
    const project = buildProject({
      libraries: { compat: { enabled: false } },
      logic: { [MAIN]: { components: [component("Intent", "picture")] } },
    });
    project.logic[MAIN]!.components[0]!.type = 15;

    expect(collectAppFacts(project).usesAppCompat).toBe(true);
  });
});

describe("the blocks of an app", () => {
  it.each([
    ["fileutilread", [READ_STORAGE]],
    ["fileutilwrite", [READ_STORAGE, WRITE_STORAGE]],
    ["constructor", []],
  ])("decide about permissions: %s", (opCode, permissions) => {
    const facts = factsWithBlock(plainBlock(opCode));

    expect([...facts.permissions]).toEqual(permissions);
    expect([...facts.activities.get("MainActivity")!.permissions]).toEqual(permissions);
  });

  it("only need the permission to call for an intent that calls", () => {
    const actionOf = (action: string) => block("intentSetAction", "phone", action);

    expect([...factsWithBlock(actionOf("ACTION_VIEW")).permissions]).toEqual([]);
    expect([...factsWithBlock(actionOf("ACTION_CALL")).permissions]).toEqual([
      "android.permission.CALL_PHONE",
    ]);
  });

  it("can need something for the app that the activity does not ask for", () => {
    const facts = factsWithBlock(plainBlock("setImageUrl"));

    expect(facts.usesGlide).toBe(true);
    expect([...facts.permissions]).toEqual([INTERNET]);
    expect([...facts.activities.get("MainActivity")!.permissions]).toEqual([]);
  });

  it("count in every script of every activity", () => {
    const facts = factsOf({
      screens: [{ name: "main" }, { name: "plant_list" }],
      logic: {
        "PlantListActivity.java": {
          scripts: [activityEvent("onPause", [plainBlock("fileutildelete")])],
        },
      },
    });

    expect([...facts.activities.keys()]).toEqual(["MainActivity", "PlantListActivity"]);
    expect([...facts.activities.get("MainActivity")!.permissions]).toEqual([]);
    expect(facts.activities.get("PlantListActivity")!.permissions.has(WRITE_STORAGE)).toBe(true);
  });
});

describe("the views of an app", () => {
  const description: SwbDescription = {
    layouts: { "_drawer_main.xml": [view("LinearLayout", "box", {}, [view("Button", "page")])] },
  };
  const withWebPage = (project: SwbProject) => {
    for (const view of project.layouts["_drawer_main.xml"]!.all) {
      if (view.id === "page") view.convert = "org.example.WebView";
    }
    return collectAppFacts(project).hasOnlineViews;
  };

  it("show something from the internet when one of them has such a class", () => {
    const project = buildProject({
      ...description,
      layouts: { "main.xml": [view("LinearLayout", "box", {}, [view("Button", "page")])] },
    });
    const page = project.layouts["main.xml"]!.all.find(({ id }) => id === "page")!;
    page.type = ViewType.WebView;
    page.convert = "WebView";

    expect(collectAppFacts(project).hasOnlineViews).toBe(true);
  });

  it("can be very many", () => {
    const project = buildProject({ layouts: { "main.xml": [view("LinearLayout", "box")] } });
    const box = project.layouts["main.xml"]!.views[0]!;
    box.children = Array.from({ length: 200_000 }, () => ({ ...box, children: [] }));

    expect(collectAppFacts(project).hasOnlineViews).toBe(false);
  });

  it("count in a drawer only while it is switched on", () => {
    const screens = (drawer: boolean) => [{ name: "main", drawer }];

    expect(withWebPage(buildProject({ ...description, screens: screens(true) }))).toBe(true);
    expect(withWebPage(buildProject({ ...description, screens: screens(false) }))).toBe(false);
  });
});

it("knows what every activity has", () => {
  const project = buildProject({
    screens: [{ name: "main", drawer: true }, { name: "log_in" }],
    logic: { "LogInActivity.java": { components: [component("Intent", "account")] } },
  });
  project.logic["LogInActivity.java"]!.components[0]!.type = 12;

  const { activities } = collectAppFacts(project);
  expect(activities.get("MainActivity")).toMatchObject({
    hasDrawer: true,
    usesFirebaseAuth: false,
  });
  expect(activities.get("LogInActivity")).toMatchObject({
    hasDrawer: false,
    usesFirebaseAuth: true,
  });
});
