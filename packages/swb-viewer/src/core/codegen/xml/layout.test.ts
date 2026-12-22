import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import {
  Gravity,
  HORIZONTAL,
  MATCH_PARENT,
  VERTICAL,
  view,
  type SwbDescription,
  type ViewClass,
  type ViewDescription,
  type ViewProperties,
} from "../../../../test/support/build-swb";
import { SwbError } from "../../errors";
import { ViewType } from "../../tables/view-types";
import { generateCode } from "../files";
import { layoutToXml } from "./layout";

/** Leaves out AppCompat, so that Sketchware Pro puts nothing around the root of a layout. */
const PLAIN = { compat: { enabled: false } } as const;

/** Joins lines without the indentation that they have in this file. */
function lines(text: string): string {
  const all = text.replace(/^\n/, "").split("\n");
  const indentation = /^ */.exec(all[0]!)![0].length;
  return all.map((line) => line.slice(indentation).replaceAll("  ", "\t")).join("\n");
}

function mainLayout(views: ViewDescription[], description: SwbDescription = {}): string {
  const project = buildProject({
    libraries: PLAIN,
    ...description,
    layouts: { "main.xml": views, ...description.layouts },
  });
  return layoutToXml(project, "main.xml").text;
}

/** The attributes that a view has besides its id and its size, in their order. */
function attributesOf(
  className: ViewClass,
  properties: ViewProperties,
  description: SwbDescription = {},
): string[] {
  return ownAttributes(mainLayout([view(className, "it", properties)], description));
}

/** The same for a view of any type, also of one that the test projects do not know. */
function attributesOfType(type: number, properties: ViewProperties): string[] {
  const layouts = { "main.xml": [view("LinearLayout", "it", properties)] };
  const project = buildProject({ libraries: PLAIN, layouts });
  project.layouts["main.xml"]!.views[0]!.type = type;
  return ownAttributes(layoutToXml(project, "main.xml").text);
}

function ownAttributes(xml: string): string[] {
  return xml
    .split("\n")
    .filter((line) => line.startsWith("\t\t"))
    .map((line) => line.trim().replace(/ ?\/?>$/, ""))
    .filter((line) => !/^android:(?:id|layout_width|layout_height)=/.test(line));
}

describe("a layout without AppCompat", () => {
  it("is its root with the views inside", () => {
    const text = mainLayout([
      view(
        "LinearLayout",
        "row",
        { width: MATCH_PARENT, orientation: HORIZONTAL, weightSum: 4, padding: 8 },
        [
          view("TextView", "title", { text: "Fern", weight: 3 }),
          view("ImageView", "photo", { width: 48, height: 48, resName: "Fern", weight: 1 }),
        ],
      ),
      view("Button", "save", { text: "Save", margin: 4, layoutGravity: Gravity.right }),
    ]);
    expect(text).toBe(
      lines(`
        <LinearLayout
          xmlns:android="http://schemas.android.com/apk/res/android"
          xmlns:app="http://schemas.android.com/apk/res-auto"
          xmlns:tools="http://schemas.android.com/tools"
          android:layout_width="match_parent"
          android:layout_height="match_parent"
          android:orientation="vertical">
          <LinearLayout
            android:id="@+id/row"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:padding="8dp"
            android:orientation="horizontal"
            android:weightSum="4">
            <TextView
              android:id="@+id/title"
              android:layout_width="wrap_content"
              android:layout_height="wrap_content"
              android:text="Fern"
              android:textSize="12sp"
              android:textColor="#000000"
              android:layout_weight="3" />
            <ImageView
              android:id="@+id/photo"
              android:layout_width="48dp"
              android:layout_height="48dp"
              android:src="@drawable/fern"
              android:scaleType="center"
              android:layout_weight="1" />
          </LinearLayout>
          <Button
            android:id="@+id/save"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_margin="4dp"
            android:text="Save"
            android:textSize="12sp"
            android:textColor="#000000"
            android:layout_gravity="right" />
        </LinearLayout>
      `).trimEnd() + "\n",
    );
  });

  it("closes the root in its tag when there are no views", () => {
    expect(mainLayout([])).toMatch(/android:orientation="vertical" \/>\n$/);
  });

  it("has the root that the author chose", () => {
    const text = mainLayout([view("TextView", "title")], {
      rootLayouts: {
        "main.xml": {
          className: "RelativeLayout",
          attributes: { "android:background": "#FAFAFA", "android:layout_height": "80dp" },
        },
      },
    });
    expect(text.split("\n").slice(0, 8)).toEqual([
      "<RelativeLayout",
      '\txmlns:android="http://schemas.android.com/apk/res/android"',
      '\txmlns:app="http://schemas.android.com/apk/res-auto"',
      '\txmlns:tools="http://schemas.android.com/tools"',
      '\tandroid:layout_width="match_parent"',
      '\tandroid:background="#FAFAFA"',
      '\tandroid:layout_height="80dp">',
      "\t<TextView",
    ]);
    expect(text).toMatch(/\n<\/RelativeLayout>\n$/);
  });

  it("does not exist for a name that the project does not have", () => {
    const project = buildProject({ layouts: { "main.xml": [] } });
    for (const name of ["other.xml", "main", "constructor"]) {
      expect(() => layoutToXml(project, name)).toThrow(
        new SwbError("missing-file", `The project has no layout with the name ${name}.`),
      );
    }
  });
});

describe("the attributes of a view", () => {
  it("have one value for all sides, or one for each side", () => {
    expect(attributesOf("LinearLayout", { margin: 8, padding: 4 })).toEqual([
      'android:layout_margin="8dp"',
      'android:padding="4dp"',
    ]);
    expect(attributesOf("LinearLayout", { margin: 8, marginTop: 0, paddingRight: 4 })).toEqual([
      'android:layout_marginLeft="8dp"',
      'android:layout_marginRight="8dp"',
      'android:layout_marginBottom="8dp"',
      'android:paddingRight="4dp"',
    ]);
    expect(attributesOf("CardView", { padding: 4 })).toEqual(['app:contentPadding="4dp"']);
  });

  it("have colors with their opacity only when they are not solid", () => {
    const background = (properties: ViewProperties) => attributesOf("LinearLayout", properties);
    expect(background({ backgroundColor: 0xff4caf50 | 0 })).toEqual([
      'android:background="#4CAF50"',
    ]);
    expect(background({ backgroundColor: 0x804caf50 | 0 })).toEqual([
      'android:background="#804CAF50"',
    ]);
    expect(background({ backgroundColor: 0 })).toEqual([
      'android:background="@android:color/transparent"',
    ]);
    expect(background({ backgroundColor: 0xffffff })).toEqual([]);
    expect(background({ backgroundColor: -1, backgroundResColor: "leaf" })).toEqual([
      'android:background="@color/leaf"',
    ]);
    expect(background({ backgroundColor: -1, backgroundResColor: "?attr/colorAccent" })).toEqual([
      'android:background="?attr/colorAccent"',
    ]);
    expect(background({ backgroundColor: -1, backgroundResource: "frame.9" })).toEqual([
      'android:background="@drawable/frame"',
    ]);
    expect(attributesOf("CardView", { backgroundColor: 0xff4caf50 | 0 })).toEqual([
      'app:cardBackgroundColor="#4CAF50"',
    ]);
  });

  it("have the color where the new class of a view expects it", () => {
    const background = (convert: string, backgroundColor: number) =>
      attributesOf("LinearLayout", {
        convert: `com.google.android.material.${convert}`,
        backgroundColor,
      });
    const green = 0xff4caf50 | 0;
    expect(background("bottomappbar.BottomAppBar", green)).toEqual([
      'app:backgroundTint="#4CAF50"',
    ]);
    expect(background("bottomappbar.BottomAppBar", 0)).toEqual([
      'android:backgroundTint="@android:color/transparent"',
    ]);
    expect(background("button.MaterialButton", green)).toEqual(['app:backgroundTint="#4CAF50"']);
    expect(background("appbar.CollapsingToolbarLayout", green)).toEqual([
      'app:contentScrim="#4CAF50"',
    ]);
    expect(background("appbar.CollapsingToolbarLayout", 0)).toEqual([
      'app:contentScrim="?attr/colorPrimary"',
    ]);
  });

  it("have the names of a gravity", () => {
    const gravityOf = (gravity: number) => attributesOf("LinearLayout", { gravity });
    expect(gravityOf(Gravity.center)).toEqual([
      'android:gravity="center_horizontal|center_vertical"',
    ]);
    expect(gravityOf(Gravity.right | Gravity.bottom)).toEqual(['android:gravity="right|bottom"']);
    expect(gravityOf(Gravity.left | Gravity.right)).toEqual(['android:gravity="left|right"']);
  });

  it("have everything that a text field needs", () => {
    const field: ViewProperties = {
      text: "",
      textSize: 14,
      textColor: 0xff212121 | 0,
      textType: 1,
      hint: "Your name",
      hintColor: 0xff9e9e9e | 0,
      singleLine: true,
      line: 2,
      inputType: 8194,
      imeOption: 3,
      gravity: Gravity.centerVertical,
    };
    expect(attributesOf("EditText", field)).toEqual([
      'android:gravity="center_vertical"',
      'android:textSize="14sp"',
      'android:textStyle="bold"',
      'android:textColor="#212121"',
      'android:hint="Your name"',
      'android:textColorHint="#9E9E9E"',
      'android:singleLine="true"',
      'android:lines="2"',
      'android:inputType="numberDecimal"',
      'android:imeOptions="actionSearch"',
    ]);
    // A text that nobody can change has no hint and no keyboard.
    expect(attributesOf("TextView", field)).toEqual([
      'android:gravity="center_vertical"',
      'android:textSize="14sp"',
      'android:textStyle="bold"',
      'android:textColor="#212121"',
      'android:singleLine="true"',
      'android:lines="2"',
    ]);
  });

  it("escape the characters that have a meaning in XML and in Android", () => {
    const textOf = (text: string) =>
      attributesOf("TextView", { text }).find((attribute) => attribute.startsWith("android:text="));
    expect(textOf('Is 1 < 2 & "3" > 2?')).toBe(
      'android:text="Is 1 &lt; 2 &amp; &quot;3&quot; &gt; 2\\?"',
    );
    expect(textOf("me@example.com\nMoss")).toBe('android:text="me\\@example.com\\nMoss"');
    expect(textOf("@string/app_name")).toBe('android:text="@string/app_name"');
    expect(textOf("Größe 'M' 🌿")).toBe("android:text=\"Größe 'M' 🌿\"");
  });

  it("say how a view is turned, moved and scaled", () => {
    const changed: ViewProperties = {
      enabled: false,
      clickable: false,
      rotate: 45,
      alpha: 0.5,
      translationX: 10,
      translationY: -2.5,
      scaleX: 2,
      scaleY: 0.1,
    };
    expect(attributesOf("LinearLayout", changed)).toEqual([
      'android:enabled="false"',
      'android:clickable="false"',
      'android:rotation="45"',
      'android:alpha="0.5"',
      'android:translationX="10.0dp"',
      'android:translationY="-2.5dp"',
      'android:scaleX="2.0"',
      'android:scaleY="0.1"',
    ]);
  });

  it("depend on the kind of the view", () => {
    expect(attributesOf("CheckBox", { checked: true, textSize: 0, textColor: 0xffffff })).toEqual([
      'android:checked="true"',
    ]);
    expect(attributesOf("SeekBar", { progress: 30, max: 60 })).toEqual([
      'android:progress="30"',
      'android:max="60"',
    ]);
    expect(attributesOf("ProgressBar", { progress: 30, indeterminate: "true" })).toEqual([
      'android:progress="30"',
      'android:indeterminate="true"',
      'style="?android:progressBarStyle"',
    ]);
    expect(attributesOf("CalendarView", { firstDayOfWeek: 2 })).toEqual([
      'android:firstDayOfWeek="2"',
    ]);
    expect(attributesOf("Spinner", { spinnerMode: 0 })).toEqual(['android:spinnerMode="dialog"']);
    expect(attributesOf("ListView", { dividerHeight: 0, choiceMode: 1 })).toEqual([
      'android:dividerHeight="0dp"',
      'android:divider="@null"',
      'android:choiceMode="singleChoice"',
    ]);
  });

  it("say what an ad and a side bar look like", () => {
    expect(attributesOfType(ViewType.AdView, { adSize: "BANNER" })).toEqual([
      'app:adSize="BANNER"',
      'app:adUnitId="ca-app-pub-3940256099942544/6300978111"',
    ]);
    expect(
      attributesOfType(ViewType.WaveSideBar, { textSize: 14, textColor: 0xff212121 | 0 }),
    ).toEqual(['app:sidebar_text_size="14sp"', 'app:sidebar_text_color="#212121"']);
  });

  it("show the custom view of a list to the layout editor", () => {
    const description = { customViews: ["row"], layouts: { "row.xml": [] } };
    expect(attributesOf("ListView", { customView: "row" }, description)).toEqual([
      'android:choiceMode="none"',
      'tools:listitem="@layout/row"',
    ]);
    expect(attributesOf("RecyclerView", { customView: "none" }, description)).toEqual([]);
  });

  it("place a view in a RelativeLayout", () => {
    const text = mainLayout([
      view("RelativeLayout", "box", {}, [
        view("Button", "ok", {
          textSize: 0,
          textColor: 0xffffff,
          layoutGravity: Gravity.right,
          weight: 1,
          parentAttributes: {
            "android:layout_centerHorizontal": "true",
            "android:layout_below": "title",
          },
        }),
      ]),
    ]);
    const attributes = text.split("\n").filter((line) => line.startsWith("\t\t\t"));
    expect(attributes.slice(3).toSorted()).toEqual([
      '\t\t\tandroid:layout_below="@id/title"',
      '\t\t\tandroid:layout_centerHorizontal="true" />',
    ]);
  });
});

describe("a view next to another one", () => {
  it("names it by its id", () => {
    const sides = ["above", "below", "toStartOf", "toEndOf", "toLeftOf", "toRightOf"];
    const edges = ["Start", "End", "Left", "Right", "Top", "Bottom", "Baseline"];
    for (const place of [...sides, ...edges.map((edge) => `align${edge}`)]) {
      const parentAttributes = { [`android:layout_${place}`]: "title" };
      expect(attributesOf("CalendarView", { parentAttributes })).toEqual([
        `android:layout_${place}="@id/title"`,
      ]);
    }
  });
});

describe("a view that the author turned into another one", () => {
  it("has the new class and keeps its attributes", () => {
    const text = mainLayout([
      view("LinearLayout", "chips", { convert: "com.google.android.material.chip.ChipGroup" }, [
        view("TextView", "chip", {
          convert: "com.google.android.material.chip.Chip",
          text: "Moss",
        }),
      ]),
    ]);
    expect(text).toContain("\t<com.google.android.material.chip.ChipGroup\n");
    expect(text).toContain("\t\t<com.google.android.material.chip.Chip\n");
    expect(text).toContain('android:text="Moss"');
    expect(text).toContain("\t</com.google.android.material.chip.ChipGroup>\n");
  });

  it("only names the layout when it includes one", () => {
    const text = mainLayout([
      view("LinearLayout", "header", { convert: "include", width: MATCH_PARENT, padding: 8 }),
    ]);
    expect(text).toContain('\t<include layout="@layout/header" />\n');
  });

  it("does not get an orientation as a navigation view", () => {
    const attributes = attributesOf("LinearLayout", {
      convert: "com.google.android.material.navigation.NavigationView",
      orientation: VERTICAL,
      weightSum: 2,
    });
    expect(attributes).toEqual([]);
  });
});

describe("a kind of view that this version of Sketchware Pro does not have", () => {
  it("only gets the attributes that all views have", () => {
    const attributes = attributesOfType(49, {
      convert: "com.google.android.material.slider.Slider",
      gravity: Gravity.center,
      orientation: VERTICAL,
      padding: 8,
      inject: 'android:value="10"',
    });
    expect(attributes).toEqual(['android:padding="8dp"', 'android:value="10"']);
  });
});

describe("attributes that the author typed", () => {
  it("take the place of the generated ones", () => {
    const attributes = attributesOf("TextView", {
      text: "Fern",
      textColor: 0xff212121 | 0,
      inject: 'android:textSize="20sp"\nandroid:maxLines="2"',
    });
    expect(attributes).toEqual([
      'android:text="Fern"',
      'android:textColor="#212121"',
      'android:textSize="20sp"',
      'android:maxLines="2"',
    ]);
  });

  it("can remove generated ones without a new value", () => {
    const attributes = attributesOf("TextView", {
      text: "Fern",
      inject: 'tools:replace="android:text, android:textColor"',
    });
    expect(attributes).toEqual([
      'android:textSize="12sp"',
      'tools:replace="android:text,android:textColor"',
    ]);
  });

  it("are written as they are when they are not valid XML", () => {
    expect(attributesOf("TextView", { text: "Fern", inject: 'android:text="Moss' })).toEqual([
      'android:text="Fern"',
      'android:textSize="12sp"',
      'android:textColor="#000000"',
      'android:text="Moss',
    ]);
  });
});

describe("a screen that uses AppCompat", () => {
  const appCompat: SwbDescription = { libraries: { compat: { enabled: true } } };

  /** The tags of a layout with their depth, for example `>TextView` for a view in the root. */
  function tagsOf(text: string): string[] {
    return text
      .split("\n")
      .filter((line) => /^\t*<\w/.test(line))
      .map((line) => {
        const depth = line.length - line.trimStart().length;
        return ">".repeat(depth) + /<([\w.]+)/.exec(line)![1]!.split(".").at(-1)!;
      });
  }

  it("is only its root without a toolbar, a button and a drawer", () => {
    expect(tagsOf(mainLayout([view("TextView", "title")], appCompat))).toEqual([
      "LinearLayout",
      ">TextView",
    ]);
  });

  it("gets a toolbar above its root", () => {
    const text = mainLayout([view("TextView", "title", { text: "Fern", textSize: 0 })], {
      ...appCompat,
      screens: [{ name: "main", toolbar: true }],
    });
    expect(text).toBe(
      lines(`
        <androidx.coordinatorlayout.widget.CoordinatorLayout
          xmlns:android="http://schemas.android.com/apk/res/android"
          xmlns:app="http://schemas.android.com/apk/res-auto"
          xmlns:tools="http://schemas.android.com/tools"
          android:id="@+id/_coordinator"
          android:layout_width="match_parent"
          android:layout_height="match_parent">
          <com.google.android.material.appbar.AppBarLayout
            android:id="@+id/_app_bar"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:theme="@style/AppTheme.AppBarOverlay">
            <androidx.appcompat.widget.Toolbar
              android:id="@+id/_toolbar"
              android:layout_width="match_parent"
              android:layout_height="?attr/actionBarSize"
              android:background="?attr/colorPrimary"
              app:popupTheme="@style/AppTheme.PopupOverlay" />
          </com.google.android.material.appbar.AppBarLayout>
          <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:orientation="vertical"
            app:layout_behavior="@string/appbar_scrolling_view_behavior">
            <TextView
              android:id="@+id/title"
              android:layout_width="wrap_content"
              android:layout_height="wrap_content"
              android:text="Fern"
              android:textColor="#000000" />
          </LinearLayout>
        </androidx.coordinatorlayout.widget.CoordinatorLayout>
      `).trimEnd() + "\n",
    );
  });

  it("gets a floating action button and a drawer around everything", () => {
    const text = mainLayout([], {
      ...appCompat,
      screens: [{ name: "main", fab: { resName: "Add_white" }, drawer: true }],
      layouts: { "_drawer_main.xml": [view("Button", "exit")] },
    });
    expect(tagsOf(text)).toEqual([
      "DrawerLayout",
      ">CoordinatorLayout",
      ">>LinearLayout",
      ">>FloatingActionButton",
      ">LinearLayout",
      ">>include",
    ]);
    expect(text).toContain(
      lines(`
        <com.google.android.material.floatingactionbutton.FloatingActionButton
          android:id="@+id/_fab"
          android:layout_width="wrap_content"
          android:layout_height="wrap_content"
          android:layout_margin="16dp"
          android:layout_gravity="right|bottom"
          app:srcCompat="@drawable/add_white" />
      `)
        .trimEnd()
        .replaceAll("\n", "\n\t\t"),
    );
    expect(text).toContain(
      '\t\t<include layout="@layout/_drawer_main" android:id="@+id/drawer" />\n',
    );
  });

  it("has no toolbar and no drawer in the layout of the drawer or of a custom view", () => {
    const project = buildProject({
      ...appCompat,
      screens: [{ name: "main", toolbar: true, drawer: true }],
      customViews: ["row"],
      layouts: {
        "main.xml": [],
        "_drawer_main.xml": [view("Button", "exit")],
        "row.xml": [view("TextView", "name", { text: "Fern" })],
      },
    });
    expect(tagsOf(layoutToXml(project, "_drawer_main.xml").text)).toEqual([
      "LinearLayout",
      ">Button",
    ]);
    const row = layoutToXml(project, "row.xml").text;
    expect(tagsOf(row)).toEqual(["LinearLayout", ">TextView"]);
    // Otherwise, a tap on the text would not count as a tap on the item of the list.
    expect(row).toContain('android:id="@+id/name"\n\t\tandroid:focusable="false"\n');
  });

  it("puts the toolbar into a collapsing toolbar of the layout", () => {
    const text = mainLayout(
      [
        view("TextView", "title"),
        view("LinearLayout", "cover", {
          convert: "com.google.android.material.appbar.CollapsingToolbarLayout",
          backgroundColor: 0,
        }),
      ],
      { ...appCompat, screens: [{ name: "main", toolbar: true }] },
    );
    expect(tagsOf(text)).toEqual([
      "CoordinatorLayout",
      ">AppBarLayout",
      ">>CollapsingToolbarLayout",
      ">>>Toolbar",
      ">LinearLayout",
      ">>TextView",
    ]);
    expect(text).toContain('app:contentScrim="?attr/colorPrimary"');
  });

  it("has the attributes that the author chose for the toolbar", () => {
    const text = mainLayout([], {
      ...appCompat,
      screens: [{ name: "main", toolbar: true }],
      files: {
        "data/injection/appcompat/main": JSON.stringify([
          { type: "toolbar", value: 'android:layout_width="match_parent"' },
          { type: "toolbar", value: 'app:titleTextColor="@color/leaf"' },
          { type: "coordinatorlayout", value: 'android:fitsSystemWindows="true"' },
          { type: "constructor", value: "android:text" },
          { type: "toolbar", value: 7 },
        ]),
      },
    });
    expect(text).toContain(
      '\t\t<androidx.appcompat.widget.Toolbar\n\t\t\tandroid:id="@+id/_toolbar"\n' +
        '\t\t\tandroid:layout_width="match_parent"\n\t\t\tapp:titleTextColor="@color/leaf" />\n',
    );
    expect(text).toContain(
      '\tandroid:id="@+id/_coordinator"\n\tandroid:fitsSystemWindows="true">\n',
    );
    expect(text).toContain("<com.google.android.material.appbar.AppBarLayout android:id=");
  });

  it("has the toolbar of Material 3", () => {
    const text = mainLayout([], {
      libraries: { compat: { enabled: true, configurations: { material3: true } } },
      screens: [{ name: "main", toolbar: true }],
    });
    expect(text).toContain("<com.google.android.material.appbar.MaterialToolbar\n");
  });
});

describe("the spans", () => {
  it("cover every view with everything inside it", () => {
    const project = buildProject({
      libraries: { compat: { enabled: true } },
      screens: [{ name: "main", toolbar: true, fab: true }],
      layouts: {
        "main.xml": [
          view("LinearLayout", "box", {}, [view("TextView", "title", { text: "Fern" })]),
          view("Button", "save"),
        ],
      },
    });
    const { text, spans } = layoutToXml(project, "main.xml");
    const covered = spans.map((span) => [span.id, text.slice(span.start, span.end)] as const);

    expect(spans.every((span) => span.kind === "view")).toBe(true);
    expect(covered.map(([id]) => id)).toEqual(["box", "title", "save", "_fab"]);
    for (const [id, xml] of covered) {
      expect(xml).toMatch(new RegExp(`^<[\\w.]+\\s+android:id="@\\+id/${id}"`));
      expect(xml.endsWith(">")).toBe(true);
    }
    expect(new Map(covered).get("box")).toContain(new Map(covered).get("title"));
  });
});

describe("a layout that the author wrote", () => {
  const PATH = "data/files/resource/layout/main.xml";
  const withFile = (text: string | Uint8Array, path = PATH) =>
    buildProject({ layouts: { "main.xml": [view("Button", "save")] }, files: { [path]: text } });
  /** The id of each view in the file, with its text. */
  const viewsIn = (text: string) => {
    const file = layoutToXml(withFile(text), "main.xml");
    return file.spans.map(({ id, start, end }) => [id, file.text.slice(start, end)]);
  };

  it("takes the place of the design, with the same text as in the source files", () => {
    const project = withFile("<FrameLayout>\r\n</FrameLayout>\r\n");
    const file = layoutToXml(project, "main.xml");

    expect(file).toEqual({
      path: "app/src/main/res/layout/main.xml",
      language: "xml",
      text: "<FrameLayout>\n</FrameLayout>\n",
      spans: [],
    });
    expect(generateCode(project).find(({ path }) => path === file.path)?.text).toBe(file.text);
  });

  it("is there without a design, too", () => {
    const project = withFile("<TextView />", "data/files/resource/layout/note.xml");

    expect(layoutToXml(project, "note.xml").text).toBe("<TextView />");
    expect(layoutToXml(project, "main.xml").text).toContain("@+id/save");
  });

  it("does not count when it cannot be read as a text", () => {
    const project = withFile(new Uint8Array([60, 0, 62]));

    expect(layoutToXml(project, "main.xml").text).toContain("@+id/save");
  });

  it("says where the elements with an id are", () => {
    const title = `<TextView android:text="a > b" android:id = '@+id/title' />`;
    const box = `<LinearLayout\n  android:id="@android:id/box">\n${title}<View />\n</LinearLayout>`;

    expect(viewsIn(`<?xml version="1.0"?>\n<FrameLayout>${box}</FrameLayout>`)).toEqual([
      ["box", box],
      ["title", title],
    ]);
  });

  it("finds no views in comments, texts and values", () => {
    const xml = `<!DOCTYPE x><a tools:text='android:id="@+id/b"'><!-- <c android:id="@+id/c"/> --><![CDATA[<d android:id="@+id/d"/>]]></a>`;

    expect(viewsIn(xml)).toEqual([]);
  });

  it("has no places when the file is damaged", () => {
    const save = '<Button android:id="@+id/save" />';

    for (const xml of [
      `<a>${save}`,
      `<a>${save}</b>`,
      `${save}</a>`,
      `${save}<!-- `,
      `${save}<b c="`,
    ])
      expect(viewsIn(xml)).toEqual([]);
  });

  it("is read quickly, whatever is in it", () => {
    const start = performance.now();
    for (const part of ["<a>", "</a>", "<!--", '<a b="" ', '<a "=', "<", " ", 'a=""', "<a>x</a>"])
      layoutToXml(withFile(`<a ${part.repeat(1_000_000 / part.length)}`), "main.xml");
    expect(performance.now() - start).toBeLessThan(4000);
  });
});

describe("a harmful layout", () => {
  it("does not go deeper than Android can show", () => {
    let views = [view("TextView", "deepest")];
    for (let depth = 0; depth < 300; depth++)
      views = [view("LinearLayout", `box${depth}`, {}, views)];
    const text = mainLayout(views);
    expect(text).toContain("box299");
    expect(text).not.toContain("deepest");
  });

  it("does not fill the memory", () => {
    const start = performance.now();
    let views = Array.from({ length: 40 }, (_, at) =>
      view("TextView", `text${at}`, { inject: "\n".repeat(100_000) }),
    );
    for (let depth = 0; depth < 90; depth++)
      views = [view("LinearLayout", `box${depth}`, {}, views)];
    const text = mainLayout(views);
    expect(text.length).toBeLessThan(11_000_000);
    expect(text).toMatch(/\n<!-- This file is too long to show all of it\. -->\n$/);
    expect(performance.now() - start).toBeLessThan(4000);
  });

  it("does not take long because of the text in it", () => {
    const start = performance.now();
    const spaces = " ".repeat(200_000);
    for (const inject of [`android${spaces}`, `a${"a.".repeat(100_000)}`, `android:x="${spaces}`]) {
      mainLayout([view("TextView", "title", { inject, convert: `a${".b".repeat(100_000)}` })]);
    }
    expect(performance.now() - start).toBeLessThan(4000);
  });
});
