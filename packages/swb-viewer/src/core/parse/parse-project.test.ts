import { describe, expect, it } from "vitest";
import {
  activityEvent,
  argument,
  block,
  component,
  componentEvent,
  drawerViewEvent,
  moreBlock,
  onCreate,
  packArchive,
  packSwb,
  swbFiles,
  variable,
  view,
  viewEvent,
  within,
  type SwbDescription,
} from "../../../test/support/build-swb";
import { buildProject } from "../../../test/support/build-project";
import { buildZip } from "../../../test/support/build-zip";
import { openSwb } from "../index";
import type { SwbProject, ViewNode } from "../types";
import { activityClassName } from "./parse-project";

const EMPTY_FILES = {
  "data/file": "",
  "data/view": "",
  "data/logic": "",
  "data/resource": "",
  "data/library": "",
};

/** A project with these files instead of the ones that Sketchware would write. */
function openFiles(files: Record<string, string>): SwbProject {
  const encoder = new TextEncoder();
  return openSwb(
    packSwb(
      Object.fromEntries(
        Object.entries({ ...EMPTY_FILES, ...files }).map(([path, text]) => [
          path,
          encoder.encode(text),
        ]),
      ),
    ),
  );
}

/** The ids of the views with the views inside them, for example `a(b c(d))`. */
function outline(views: ViewNode[]): string {
  return views
    .map(({ id, children }) => (children.length > 0 ? `${id}(${outline(children)})` : id))
    .join(" ");
}

describe("the project details", () => {
  it("are read", () => {
    const { info, warnings } = buildProject({
      info: {
        id: "612",
        appName: "Diary & more",
        projectName: "PlantDiary",
        packageName: "com.example.diary",
        versionName: "1.2",
        versionCode: "7",
        createdAt: "2026-02-28T09:05:01",
        sketchwareVersion: 150,
        colors: { accent: 0xff112233 | 0, controlHighlight: 0x20112233 },
      },
    });
    expect(info).toEqual({
      id: "612",
      appName: "Diary & more",
      projectName: "PlantDiary",
      packageName: "com.example.diary",
      versionName: "1.2",
      versionCode: "7",
      createdAt: "2026-02-28T09:05:01",
      sketchwareVersion: 150,
      iconPath: null,
      isIconAdaptive: false,
      colors: {
        accent: 0xff112233 | 0,
        primary: 0xff2196f3 | 0,
        primaryDark: 0xff1976d2 | 0,
        controlHighlight: 0x20112233,
        controlNormal: 0xff2196f3 | 0,
      },
    });
    expect(warnings).toEqual([]);
  });

  it("have the colors of a new project when there are none", () => {
    expect(openFiles({ project: "{}" }).info.colors).toEqual({
      accent: 0xff2196f3 | 0,
      primary: 0xff2196f3 | 0,
      primaryDark: 0xff1976d2 | 0,
      controlHighlight: 0x202196f3,
      controlNormal: 0xff2196f3 | 0,
    });
  });

  it("are empty when the file is missing, and the project still opens", () => {
    const { info, warnings } = openFiles({});
    expect(info).toMatchObject({ id: "", appName: "", createdAt: null, sketchwareVersion: null });
    expect(warnings).toEqual([
      "The project details are missing, so the name and the colors are not known.",
    ]);
  });

  it("are empty when the file does not hold an object", () => {
    for (const project of ["[]", "null", '{"sc_id":', "7"]) {
      expect(openFiles({ project }).info).toMatchObject({ id: "", packageName: "" });
    }
  });

  it("have a date only when it can be read", () => {
    const dateOf = (saved: string) =>
      openFiles({ project: `{"my_sc_reg_dt":"${saved}"}` }).info.createdAt;
    expect(dateOf("20260228090501")).toBe("2026-02-28T09:05:01");
    expect(dateOf("")).toBeNull();
    expect(dateOf("2026-02-28")).toBeNull();
    expect(dateOf("202602280905011")).toBeNull();
  });

  it("have no date when there is no such day", () => {
    expect(openFiles({ project: '{"my_sc_reg_dt":"20261399256199"}' }).info.createdAt).toBeNull();
  });

  it("tell where the app icon is", () => {
    const iconOf = (paths: string[], hasIcon = true) =>
      openFiles({
        project: `{"custom_icon":${hasIcon}}`,
        ...Object.fromEntries(paths.map((path) => [`resources/icons/${path}`, "picture"])),
      }).info.iconPath;
    expect(iconOf(["icon.png"])).toBe("resources/icons/icon.png");
    expect(iconOf(["mipmap/ic_launcher.webp", "notes.txt"])).toBe(
      "resources/icons/mipmap/ic_launcher.webp",
    );
    expect(iconOf(["notes.txt"])).toBeNull();
    expect(iconOf(["icon.png"], false)).toBeNull();
  });
});

describe("the list of screens", () => {
  it("has the activities, custom views and drawers with their settings", () => {
    const { activities, customViews } = buildProject({
      screens: [
        { name: "main", toolbar: true, drawer: true, fab: true },
        { name: "photo_view", fullscreen: true, orientation: "landscape", keyboard: "hidden" },
      ],
      customViews: ["row"],
    });
    expect(activities).toEqual([
      {
        name: "main",
        kind: "activity",
        layoutName: "main.xml",
        javaName: "MainActivity.java",
        className: "MainActivity",
        hasToolbar: true,
        isFullscreen: false,
        hasDrawer: true,
        hasFab: true,
        orientation: "both",
        keyboard: "unspecified",
      },
      {
        name: "photo_view",
        kind: "activity",
        layoutName: "photo_view.xml",
        javaName: "PhotoViewActivity.java",
        className: "PhotoViewActivity",
        hasToolbar: false,
        isFullscreen: true,
        hasDrawer: false,
        hasFab: false,
        orientation: "landscape",
        keyboard: "hidden",
      },
    ]);
    expect(customViews.map(({ name, kind, javaName }) => [name, kind, javaName])).toEqual([
      ["row", "customView", null],
      ["_drawer_main", "drawer", null],
    ]);
  });

  it("starts with main, and has every screen once", () => {
    const { activities } = buildProject({
      screens: [{ name: "about" }, { name: "main" }, { name: "about", toolbar: true }],
    });
    expect(activities.map((screen) => screen.name)).toEqual(["main", "about"]);
    expect(activities[1]!.hasToolbar).toBe(true);
  });

  it("understands the theme numbers of old projects", () => {
    const optionsOf = (theme: number) => {
      const line = `{"fileName":"main","fileType":0,"options":15,"theme":${theme}}`;
      const [screen] = openFiles({ "data/file": `@activity\n${line}` }).activities;
      return [screen!.hasToolbar, screen!.isFullscreen, screen!.hasDrawer, screen!.hasFab];
    };
    expect(optionsOf(-1)).toEqual([true, true, true, true]);
    expect(optionsOf(0)).toEqual([true, false, false, false]);
    expect(optionsOf(1)).toEqual([false, false, false, false]);
    expect(optionsOf(2)).toEqual([false, true, false, false]);
  });

  it("leaves out what is damaged and keeps the rest", () => {
    const { activities, customViews } = openFiles({
      "data/file": [
        "@activity",
        '{"fileName":"main","orientation":9,"keyboardSetting":"x"}',
        '{"fileName":"broken"',
        '{"fileName":""}',
        "[]",
        "text",
        '{"fileName":"about"}',
        "@something",
        '{"fileName":"other"}',
        "@customview",
      ].join("\r\n"),
    });
    expect(activities.map((screen) => screen.name)).toEqual(["main", "about"]);
    expect(activities[0]).toMatchObject({ orientation: "both", keyboard: "unspecified" });
    expect(customViews).toEqual([]);
  });

  it("does not share anything with the next project", () => {
    const open = () => openFiles({ "data/view": "@main.xml\n@row.xml" });
    const first = open();
    first.activities[0]!.hasDrawer = true;
    first.layouts["main.xml"]!.root.attributes["android:orientation"] = "horizontal";
    for (const { activities, layouts } of [first, open()]) {
      expect(layouts["row.xml"]!.root.attributes["android:orientation"]).toBe("vertical");
      expect(activities[0]!.hasDrawer).toBe(activities === first.activities);
    }
  });

  it("gives every screen a layout and every activity its logic", () => {
    const { layouts, logic } = buildProject({
      screens: [{ name: "main", drawer: true }],
      customViews: ["row"],
    });
    expect(Object.keys(layouts).sort()).toEqual(["_drawer_main.xml", "main.xml", "row.xml"]);
    expect(layouts["row.xml"]).toMatchObject({ name: "row.xml", views: [], all: [], fab: null });
    expect({ ...logic["MainActivity.java"]!.scripts }).toEqual({});
    expect(logic["MainActivity.java"]).toMatchObject({ variables: [], events: [], moreBlocks: [] });
  });
});

describe("activityClassName", () => {
  it("makes the name that the app makes", () => {
    expect(activityClassName("main")).toBe("MainActivity");
    expect(activityClassName("profile_edit")).toBe("ProfileEditActivity");
    expect(activityClassName("Profile__EDIT_")).toBe("ProfileEditActivity");
    expect(activityClassName("page2_b")).toBe("Page2BActivity");
  });

  it("is quick for a name with very many underscores", () => {
    expect(activityClassName(`${"_".repeat(200_000)}a`)).toBe("AActivity");
  }, 1000);
});

describe("a layout", () => {
  const layoutOf = (description: SwbDescription) => buildProject(description).layouts["main.xml"]!;

  it("has the views inside each other", () => {
    const layout = layoutOf({
      layouts: {
        "main.xml": [
          view("LinearLayout", "header", {}, [
            view("ImageView", "logo"),
            view("TextView", "title"),
          ]),
          view("ScrollView", "page", {}, [
            view("LinearLayout", "content", {}, [view("Button", "save")]),
          ]),
        ],
      },
    });
    expect(outline(layout.views)).toBe("header(logo title) page(content(save))");
    expect(layout.all.map((node) => node.id)).toEqual([
      "header",
      "page",
      "logo",
      "title",
      "content",
      "save",
    ]);
    expect(layout.views[1]).toMatchObject({ type: 12, className: "ScrollView", parent: "root" });
    expect(layout.views[1]!.children[0]).toMatchObject({ parent: "page", parentType: 12 });
  });

  it("keeps the properties of a view", () => {
    const layout = layoutOf({
      layouts: {
        "main.xml": [
          view("TextView", "title", {
            width: -1,
            height: 40,
            margin: 8,
            marginTop: 2,
            paddingLeft: 4,
            weight: 1,
            gravity: 17,
            text: 'Tom\'s "best" <day> = a & b\n\u2028 🌱',
            textSize: 18,
            textColor: 0xff336699 | 0,
            resTextColor: "@color/leaf",
            textType: 1,
            singleLine: true,
            alpha: 0.5,
            translationY: -2.5,
            enabled: false,
            inject: 'android:letterSpacing="0.1"\nandroid:maxLines="2"',
            parentAttributes: { "android:layout_below": "logo" },
          }),
        ],
      },
    });
    const [title] = layout.views;
    expect(title!.layout).toMatchObject({ width: -1, height: 40, weight: 1, gravity: 17 });
    expect(title!.layout).toMatchObject({
      marginLeft: 8,
      marginTop: 2,
      marginRight: 8,
      marginBottom: 8,
    });
    expect(title!.layout).toMatchObject({ paddingLeft: 4, paddingTop: 0 });
    expect(title!.text).toMatchObject({
      text: 'Tom\'s "best" <day> = a & b\n\u2028 🌱',
      textSize: 18,
      textColor: 0xff336699 | 0,
      resTextColor: "@color/leaf",
      textType: 1,
      singleLine: true,
    });
    expect(title).toMatchObject({
      alpha: 0.5,
      translationY: -2.5,
      enabled: false,
      clickable: true,
    });
    expect(title!.inject).toBe('android:letterSpacing="0.1"\nandroid:maxLines="2"');
    expect({ ...title!.parentAttributes }).toEqual({ "android:layout_below": "logo" });
  });

  it("shows the views in the order of their index and not of the file", () => {
    const line = (id: string, index: unknown) =>
      JSON.stringify({ id, index, parent: "root", type: 4 });
    const text = ["@main.xml", line("c", 2), line("a", 0), line("b", "1"), line("d", 2)].join("\n");
    const layout = openFiles({ "data/view": text }).layouts["main.xml"]!;
    expect(outline(layout.views)).toBe("a b c d");
  });

  it("leaves out views that have no place", () => {
    const line = (id: string, parent: string, type = 0) => JSON.stringify({ id, parent, type });
    const text = [
      "@main.xml",
      line("box", "root"),
      line("inside", "box", 4),
      line("lost", "nowhere"),
      line("below lost", "lost", 4),
      line("in a text", "inside"),
      line("itself", "itself"),
      line("circle a", "circle b"),
      line("circle b", "circle a"),
    ].join("\n");
    const layout = openFiles({ "data/view": text }).layouts["main.xml"]!;
    expect(outline(layout.views)).toBe("box(inside)");
    expect(layout.all).toHaveLength(8);
  });

  it("shows every view once when two of them have the same id", () => {
    const line = (id: string, parent: string) => JSON.stringify({ id, parent, type: 0 });
    const text = ["@main.xml", line("a", "root"), line("a", "root"), line("b", "a")].join("\n");
    const layout = openFiles({ "data/view": text }).layouts["main.xml"]!;
    expect(outline(layout.views)).toBe("a(b) a");
  });

  it("can be nested very deeply", () => {
    const lines = Array.from({ length: 20_000 }, (_, index) =>
      JSON.stringify({ id: `v${index}`, parent: index === 0 ? "root" : `v${index - 1}`, type: 0 }),
    );
    const layout = openFiles({ "data/view": ["@main.xml", ...lines].join("\n") }).layouts[
      "main.xml"
    ]!;
    expect(layout.all.at(-1)!.parent).toBe("v19998");
    expect(layout.all.at(-2)!.children).toEqual([layout.all.at(-1)]);
  });

  it("can have very many views next to each other", () => {
    const count = 80_000;
    const lines = Array.from({ length: count }, () => '{"parent":"a","type":0}');
    const text = ["@main.xml", '{"id":"a","parent":"root","type":0}', ...lines].join("\n");
    const layout = openFiles({ "data/view": text }).layouts["main.xml"]!;
    expect(layout.views[0]!.children).toHaveLength(count);
  }, 5000);

  it("is only the section with exactly its name", () => {
    const line = '{"id":"a","parent":"root","type":0}';
    const text = `@main.xml\n${line}\n@main.xml \n@main.xml_old\n${line}\n@main.xmlb.xml\n${line}`;
    const { layouts } = openFiles({ "data/view": text });
    expect(Object.keys(layouts)).toEqual(["main.xml"]);
    expect(layouts["main.xml"]!.all).toHaveLength(1);
  });

  it("gives everything that is missing its usual value", () => {
    const [node] = openFiles({ "data/view": '@main.xml\n{"id":"a","type":4}' }).layouts["main.xml"]!
      .views;
    expect(node).toMatchObject({
      parent: "root",
      convert: "",
      inject: "",
      customView: "",
      alpha: 1,
      scaleX: 1,
      enabled: true,
      clickable: true,
      checked: false,
      max: 100,
      dividerHeight: 1,
    });
    expect(node!.layout).toMatchObject({ width: -2, height: -2, orientation: -1, marginLeft: 0 });
    expect(node!.layout).toMatchObject({ backgroundColor: 0xffffff, backgroundResource: null });
    expect(node!.text).toMatchObject({ text: "", textSize: 12, textFont: "default_font", line: 0 });
    expect(node!.image).toEqual({ resName: "", scaleType: "CENTER", rotate: 0 });
  });

  it("shows a view of an unknown kind as a layout", () => {
    const [node] = openFiles({ "data/view": '@main.xml\n{"id":"a","type":9999}' }).layouts[
      "main.xml"
    ]!.views;
    expect(node).toMatchObject({ type: 9999, className: "LinearLayout" });
  });

  it("has a floating action button of its own", () => {
    const layout = layoutOf({ screens: [{ name: "main", fab: { resName: "add" } }] });
    expect(layout.fab).toMatchObject({ id: "_fab", type: 16, className: "FloatingActionButton" });
    expect(layout.fab!.layout).toMatchObject({ layoutGravity: 85, marginRight: 16 });
    expect(layout.fab!.image.resName).toBe("add");
    expect(layout.views).toEqual([]);
  });

  it("is in a vertical LinearLayout, unless the author chose another root", () => {
    const { layouts } = buildProject({
      layouts: { "main.xml": [], "row.xml": [] },
      rootLayouts: {
        "row.xml": {
          className: "RelativeLayout",
          attributes: { "android:layout_width": "match_parent" },
        },
      },
    });
    expect(layouts["main.xml"]!.root).toEqual({
      className: "LinearLayout",
      attributes: {
        "android:layout_width": "match_parent",
        "android:layout_height": "match_parent",
        "android:orientation": "vertical",
      },
    });
    expect(layouts["row.xml"]!.root.className).toBe("RelativeLayout");
    expect({ ...layouts["row.xml"]!.root.attributes }).toEqual({
      "android:layout_width": "match_parent",
    });
  });
});

describe("the logic of an activity", () => {
  const description: SwbDescription = {
    logic: {
      "MainActivity.java": {
        variables: { isOpen: "boolean", count: "number", name: "text", plant: "map" },
        lists: { days: "number", names: "text", plants: "map" },
        components: [
          component("SharedPreferences", "store", "plants"),
          component("Timer", "timer"),
        ],
        moreBlocks: [
          moreBlock("show %d.position", [block("doToast", "Hello")]),
          moreBlock("total %d.price", [], "number"),
        ],
        scripts: [
          onCreate([
            within(
              block("ifElse", block(">", variable("count", "number"), 1)),
              [block("doToast", "many")],
              [block("doToast", "few"), block("increaseInt", "count")],
            ),
            block("setText", "title", variable("name", "text")),
          ]),
          activityEvent("onBackPressed", []),
          viewEvent("ListView", "list", "onItemClicked", [
            block("setVarInt", "count", argument("position", "number")),
          ]),
          drawerViewEvent("TextView", "about", "onClick", []),
          componentEvent("RequestNetwork", "net", "onResponse", []),
        ],
      },
    },
  };
  const logic = buildProject(description).logic["MainActivity.java"]!;

  it("has the variables and lists", () => {
    expect(logic.variables).toEqual([
      { type: 0, name: "isOpen" },
      { type: 1, name: "count" },
      { type: 2, name: "name" },
      { type: 3, name: "plant" },
    ]);
    expect(logic.lists).toEqual([
      { type: 1, name: "days" },
      { type: 2, name: "names" },
      { type: 3, name: "plants" },
    ]);
  });

  it("has the components and events", () => {
    expect(logic.components).toEqual([
      { type: 2, id: "store", param1: "plants", param2: "", param3: "" },
      { type: 5, id: "timer", param1: "", param2: "", param3: "" },
    ]);
    expect(
      logic.events.map(({ key, eventType, targetType }) => [key, eventType, targetType]),
    ).toEqual([
      ["onBackPressed_onBackPressed", 3, 0],
      ["list_onItemClicked", 1, 9],
      ["_drawer_about_onClick", 4, 4],
      ["net_onResponse", 2, 17],
    ]);
  });

  it("has the more blocks with their scripts", () => {
    expect(logic.moreBlocks).toEqual([
      { key: "show_moreBlock", name: "show", spec: "show %d.position" },
      { key: "total[double]_moreBlock", name: "total[double]", spec: "total[double] %d.price" },
    ]);
    expect(logic.scripts["show_moreBlock"]!.map((entry) => entry.opCode)).toEqual(["doToast"]);
  });

  it("has the blocks as they are saved", () => {
    const script = logic.scripts["onCreate_initializeLogic"]!;
    expect(script.map(({ id, opCode, parameters }) => [id, opCode, ...parameters])).toEqual([
      ["10", "ifElse", "@11"],
      ["11", ">", "@12", "1"],
      ["12", "getVar"],
      ["13", "doToast", "many"],
      ["14", "doToast", "few"],
      ["15", "increaseInt", "count"],
      ["16", "setText", "title", "@17"],
      ["17", "getVar"],
    ]);
    expect(script[0]).toEqual({
      id: "10",
      opCode: "ifElse",
      spec: "if %b then",
      type: "e",
      typeName: "",
      color: 0xffe1a92a | 0,
      parameters: ["@11"],
      subStack1: 13,
      subStack2: 14,
      nextBlock: 16,
    });
    expect(script[4]!.nextBlock).toBe(15);
    expect(script[7]).toMatchObject({ spec: "name", type: "s" });
  });

  it("does not need the activity to be in the list of screens", () => {
    const project = buildProject({ logic: { "OldActivity.java": { variables: { a: "text" } } } });
    expect(Object.keys(project.logic).sort()).toEqual(["MainActivity.java", "OldActivity.java"]);
  });

  it("leaves out what is damaged and keeps the rest", () => {
    const project = openFiles({
      "data/logic": [
        "@MainActivity.java_var",
        "1:count",
        "no colon",
        "x:letter",
        ":empty",
        "2:with:colon",
        " 3 :spaces",
        "@MainActivity.java_func",
        "no colon",
        "show:show %s.text: %d.count",
        "@MainActivity.java_events",
        '{"eventName":"onClick","eventType":1,"targetId":"a","targetType":3',
        '{"eventName":"onClick","eventType":"1","targetId":"b","targetType":3}',
        "@MainActivity.java_a_onClick",
        '{"id":7,"opCode":"doToast","parameters":["a",1,null,{}],"nextBlock":"8"}',
        '{"id":"8","opCode":"doToast","parameters":"a","color":4289864407}',
        '{"id":"9"',
        "null",
        "@NotJava_var",
        "1:lost",
      ].join("\n"),
    });
    const main = project.logic["MainActivity.java"]!;
    expect(main.variables).toEqual([
      { type: 1, name: "count" },
      { type: 2, name: "with:colon" },
      { type: 3, name: "spaces" },
    ]);
    expect(main.moreBlocks).toEqual([
      { key: "show_moreBlock", name: "show", spec: "show %s.text: %d.count" },
    ]);
    expect(main.events).toEqual([
      { key: "b_onClick", eventName: "onClick", eventType: 1, targetId: "b", targetType: 3 },
    ]);
    expect(main.scripts["a_onClick"]).toEqual([
      {
        id: "7",
        opCode: "doToast",
        spec: "",
        type: " ",
        typeName: "",
        color: 0,
        parameters: ["a", "1", "", ""],
        subStack1: -1,
        subStack2: -1,
        nextBlock: 8,
      },
      {
        id: "8",
        opCode: "doToast",
        spec: "",
        type: " ",
        typeName: "",
        color: 4289864407 | 0,
        parameters: [],
        subStack1: -1,
        subStack2: -1,
        nextBlock: -1,
      },
    ]);
    expect(Object.keys(project.logic)).toEqual(["MainActivity.java"]);
  });

  it("can use names that every object has", () => {
    const { logic: all } = openFiles({
      "data/logic": [
        "@MainActivity.java___proto__",
        '{"id":"1","opCode":"doToast"}',
        "@MainActivity.java_constructor",
        '{"id":"2","opCode":"doToast"}',
      ].join("\n"),
    });
    const { scripts } = all["MainActivity.java"]!;
    expect(Object.keys(scripts)).toEqual(["__proto__", "constructor"]);
    expect(scripts["__proto__"]![0]!.id).toBe("1");
    expect(scripts["toString"]).toBeUndefined();
    expect(({} as Record<string, unknown>)["1"]).toBeUndefined();
  });
});

describe("everything else in a project", () => {
  it("has the images, sounds and fonts", () => {
    const { resources } = buildProject({
      resources: {
        images: { "leaf.png": Uint8Array.of(1), "bubble.9.png": Uint8Array.of(2) },
        fonts: { "round.ttf": Uint8Array.of(3) },
      },
    });
    expect(resources).toEqual({
      images: [
        { name: "leaf", fileName: "leaf.png", path: "resources/images/leaf.png", isBuiltIn: false },
        {
          name: "bubble.9",
          fileName: "bubble.9.png",
          path: "resources/images/bubble.9.png",
          isBuiltIn: false,
        },
      ],
      sounds: [],
      fonts: [
        {
          name: "round",
          fileName: "round.ttf",
          path: "resources/fonts/round.ttf",
          isBuiltIn: false,
        },
      ],
    });
  });

  it("knows an image whose file is missing", () => {
    const line = '{"resFullName":"leaf.png","resName":"leaf","resType":0}';
    expect(openFiles({ "data/resource": `@images\n${line}` }).resources.images).toEqual([
      { name: "leaf", fileName: "leaf.png", path: null, isBuiltIn: true },
    ]);
  });

  it("has the library settings", () => {
    const { libraries } = buildProject({
      libraries: {
        admob: {
          enabled: true,
          adUnits: [{ id: "unit/1", name: "Banner" }],
          testDevices: ["device"],
        },
        googleMap: { data: "key" },
      },
    });
    expect(libraries.compat.enabled).toBe(true);
    expect(libraries.firebase.enabled).toBe(false);
    expect(libraries.admob).toMatchObject({
      enabled: true,
      adUnits: [{ id: "unit/1", name: "Banner" }],
      testDevices: ["device"],
    });
    expect(libraries.googleMap).toMatchObject({ enabled: false, data: "key" });
  });

  it("has the custom blocks, permissions, libraries and settings", () => {
    const project = buildProject({
      customBlocks: [
        { name: "wave", type: " ", spec: "wave %s", code: "wave(%s);", color: 0xff112233 | 0 },
      ],
      permissions: ["android.permission.VIBRATE"],
      localLibraries: [{ name: "charts_1.0", packageName: "com.example.charts" }],
      settings: { min_sdk: "21" },
      buildSettings: { java_ver: "1.8" },
    });
    expect(project.customBlocks).toEqual([
      {
        name: "wave",
        spec: "wave %s",
        spec2: "",
        code: "wave(%s);",
        color: 0xff112233 | 0,
        paletteColor: 0,
      },
    ]);
    expect(project.permissions).toEqual(["android.permission.VIBRATE"]);
    expect(project.localLibraries).toEqual([
      { name: "charts_1.0", packageName: "com.example.charts" },
    ]);
    expect({ ...project.settings }).toEqual({ min_sdk: "21" });
    expect({ ...project.buildSettings }).toEqual({ java_ver: "1.8" });
  });

  it("is empty when it is missing or has another form", () => {
    for (const content of [undefined, "", "null", "7", '{"a":[]}', '["a",7,{"b":1}]']) {
      const paths = ["custom_blocks", "permission", "local_library", "project_config", "library"];
      const project = openFiles(
        content === undefined
          ? {}
          : Object.fromEntries(paths.map((path) => [`data/${path}`, content])),
      );
      expect(project.localLibraries).toEqual([]);
      expect(project.permissions).toEqual(content?.startsWith("[") ? ["a"] : []);
      expect(project.customBlocks).toHaveLength(content?.startsWith("[") ? 1 : 0);
      expect(project.libraries.compat).toMatchObject({ enabled: false, adUnits: [] });
      expect(project.resources).toEqual({ images: [], sounds: [], fonts: [] });
    }
  });
});

describe("a project with a damaged file", () => {
  const files = swbFiles({
    info: { appName: "Diary" },
    layouts: { "main.xml": [view("Button", "save")] },
    logic: { "MainActivity.java": { variables: { count: "number" } } },
    resources: { images: { "leaf.png": Uint8Array.of(1) } },
  });
  const openWithDamaged = (path: string) =>
    openSwb(packArchive({ ...files, [path]: new Uint8Array(20) }));

  it("opens without that file, and a warning tells which part is missing", () => {
    expect(openSwb(packArchive(files)).warnings).toEqual([]);
    for (const [path, part] of [
      ["project", "project details"],
      ["data/file", "list of screens"],
      ["data/view", "screens"],
      ["data/logic", "blocks"],
      ["data/resource", "list of images, sounds and fonts"],
      ["data/library", "library settings"],
    ] as const) {
      expect(openWithDamaged(path).warnings).toEqual([
        `The ${part} could not be read. The file ${path} is damaged and cannot be read.`,
      ]);
    }
  });

  it("still has everything else", () => {
    const project = openWithDamaged("data/logic");
    expect(project.info.appName).toBe("Diary");
    expect(project.logic["MainActivity.java"]!.variables).toEqual([]);
    expect(outline(project.layouts["main.xml"]!.views)).toBe("save");
    expect(project.resources.images).toHaveLength(1);
  });

  it("opens when a file that is not encrypted is damaged", () => {
    const swb = buildZip([
      ...Object.keys(EMPTY_FILES).map((name) => ({ name })),
      { name: "project", content: '{"sc_id":"601"}' },
      { name: "data/custom_blocks", content: "[]", method: "deflated", listedSize: 7 },
      { name: "data/permission", content: '["android' },
    ]);
    const project = openSwb(swb);
    expect(project.info.id).toBe("601");
    expect(project.customBlocks).toEqual([]);
    expect(project.warnings).toEqual([
      "The custom blocks could not be read. The file data/custom_blocks is damaged and cannot be read.",
      "The permissions could not be read. The file data/permission is damaged and cannot be read.",
    ]);
  });

  it("still has its main screen when the list of screens is damaged or missing", () => {
    expect(openWithDamaged("data/file").activities).toMatchObject([{ name: "main" }]);
    expect(openFiles({ project: "{}" }).activities).toMatchObject([{ name: "main" }]);
  });

  it("does not open when nothing of its screens and blocks can be read", () => {
    const damaged = new Uint8Array(20);
    const open = (changes: Record<string, Uint8Array>) => () =>
      openSwb(packArchive({ project: files["project"]!, ...changes }));
    const error = (path: string) =>
      expect.objectContaining({
        code: "damaged",
        message:
          `This project cannot be opened. The file ${path} is damaged and cannot be read. ` +
          "Make a new backup in Sketchware Pro.",
      });
    expect(open({ "data/view": damaged })).toThrow(error("data/view"));
    expect(open({ "data/file": damaged, "data/view": damaged, "data/logic": damaged })).toThrow(
      error("data/file"),
    );
    expect(open({ project: damaged })).toThrow(error("project"));
  });

  it("says that a password is in the way", () => {
    const names = ["project", "data/file", "data/view", "data/logic"];
    const swb = buildZip(names.map((name) => ({ name, content: "x", hasPassword: true })));
    expect(() => openSwb(swb)).toThrow(
      "This project cannot be opened. The file data/file is protected with a password. " +
        "Make a new backup in Sketchware Pro.",
    );
  });

  it("warns when a file has another checksum than the archive says", () => {
    const content = "@MainActivity.java_var\n1:count\n";
    const swb = buildZip([
      ...Object.keys(EMPTY_FILES)
        .filter((name) => name !== "data/logic")
        .map((name) => ({ name })),
      { name: "project", content: "{}" },
      { name: "data/logic", content },
    ]);
    const at = new TextDecoder("latin1").decode(swb).indexOf(":count");
    swb[at + 1]! ^= 2;
    const project = openSwb(swb);
    expect(project.logic["MainActivity.java"]!.variables).toEqual([{ type: 1, name: "aount" }]);
    expect(project.warnings).toEqual([
      "The file data/logic is damaged, so the blocks may be wrong here.",
    ]);
    swb[at]! ^= 2;
    expect(openSwb(swb).warnings).toEqual([
      "The file data/logic is damaged. " +
        "1 line of data/logic could not be read, so blocks, events or variables may be missing here.",
    ]);
  });
});

describe("a project with lines that cannot be read", () => {
  it("opens, and one warning for each file counts them", () => {
    const { warnings } = openFiles({
      project: "{}",
      "data/file": '@activity\n{"fileName":"main"}\n{"fileName":"ab',
      "data/view": "@main.xml\n{'id':'a'}\n \n@main.xml_fab\n{'id':'b'}",
      "data/logic": "@MainActivity.java_var\n1:a\n1b\n@MainActivity.java_a_onClick\n{/**/}\nx",
    });
    expect(warnings).toEqual([
      "1 line of data/file could not be read, so screens may be missing here.",
      "2 lines of data/view could not be read, so views may be missing here.",
      "3 lines of data/logic could not be read, so blocks, events or variables may be missing here.",
    ]);
  });

  it("says so when a file has no sections at all", () => {
    expect(openFiles({ project: "{}", "data/resource": "x\ny" }).warnings).toEqual([
      "The list of images, sounds and fonts could not be read. " +
        "The file data/resource is damaged and cannot be read.",
    ]);
  });
});

describe("a project without some of its files", () => {
  const open = (paths: string[]) =>
    openSwb(packSwb(Object.fromEntries(paths.map((path) => [path, new Uint8Array()]))));

  it("opens, and warnings tell what is missing", () => {
    expect(open(["data/view"]).warnings).toEqual([
      "The project details are missing, so the name and the colors are not known.",
      "The list of screens is missing, so only the main screen is listed.",
      "The file with the blocks is missing, so no screen has any.",
      "The list of images, sounds and fonts is missing.",
      "The library settings are missing.",
    ]);
  });

  it("opens before it has any screen or block", () => {
    const project = openSwb(
      packSwb({ project: new TextEncoder().encode('{"my_app_name":"Diary"}') }),
    );
    expect(project.info.appName).toBe("Diary");
    expect(project.activities).toMatchObject([{ name: "main" }]);
    expect(project.warnings).toEqual(["This project has no screens and no blocks yet."]);
  });
});

describe("the sections of a data file", () => {
  const variablesOf = (text: string) =>
    openFiles({ "data/logic": text }).logic["MainActivity.java"]!.variables.map(({ name }) => name);

  it("are read like Sketchware reads them", () => {
    expect(variablesOf("@MainActivity.java_var\n1:a\n@MainActivity.java_var\n")).toEqual(["a"]);
    expect(variablesOf("@MainActivity.java_var\n1:a\n@MainActivity.java_var \n")).toEqual(["a"]);
    expect(variablesOf("@MainActivity.java_var\n1:a\n@MainActivity.java_var\n1:b")).toEqual(["b"]);
    expect(variablesOf("1:a\n@\n1:b\n@MainActivity.java_var\n1:c")).toEqual(["a", "b", "c"]);
  });

  it("are read quickly when a name has very many endings", () => {
    const { logic } = openFiles({ "data/logic": `@${".java_".repeat(100_000)}\u2028` });
    expect(Object.keys(logic)).toEqual([".java", "MainActivity.java"]);
  }, 1000);

  it("can have only so many lines", () => {
    const text = (count: number) => `@main.xml\r\n\r\n${"a\n".repeat(count - 1)}`;
    expect(openFiles({ "data/view": text(100_000) }).layouts["main.xml"]!.all).toEqual([]);
    expect(() => openFiles({ "data/view": text(100_001) })).toThrow(
      expect.objectContaining({
        code: "too-large",
        message:
          "This project cannot be opened, because data/view is too large. " +
          "The limit for this file is 100,000 lines.",
      }),
    );
  });
});
