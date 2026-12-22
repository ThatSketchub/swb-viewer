import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import type { SwbDescription } from "../../../../test/support/build-swb";
import { fade, isInvisible, isLight, mix, parseHexColor, readFixedColor } from "./colors";
import { parseDimension, parseNumber } from "./numbers";
import { parseReference } from "./references";
import { readResources } from "./resources";
import { readStringValue, unescapeText } from "./texts";

const VALUES = "data/files/resource/values/";

const resourcesOf = (description: SwbDescription = {}) => readResources(buildProject(description));
const withValues = (content: string, description: SwbDescription = {}) =>
  resourcesOf({
    ...description,
    files: { [`${VALUES}values.xml`]: `<resources>${content}</resources>`, ...description.files },
  });

describe("numbers and sizes", () => {
  it.each([
    ["12dp", 12],
    ["12.5dip", 12.5],
    ["-4sp", -4],
    [".5dp", 0.5],
    ["30px", 10],
    ["1in", 160],
    ["7", 7],
  ])("reads the size %s", (text, size) => {
    expect(parseDimension(text)).toBeCloseTo(size);
  });

  it.each(["", "dp", "12 dp", "12em", "1e5dp", "0x10", "9".repeat(100), "NaN", undefined])(
    "refuses the size %s",
    (text) => expect(parseDimension(text)).toBeNull(),
  );

  it("reads numbers as Java writes them", () => {
    expect(["1.5f", "-2", "+3", "Infinity", "1..2"].map(parseNumber)).toEqual([
      1.5,
      -2,
      3,
      null,
      null,
    ]);
  });
});

describe("references", () => {
  it.each([
    ["@color/accent", { type: "color", name: "accent", isAndroid: false }],
    ["@android:color/white", { type: "color", name: "white", isAndroid: true }],
    ["@+id/title", { type: "id", name: "title", isAndroid: false }],
    ["?attr/colorPrimary", { type: "attr", name: "colorPrimary", isAndroid: false }],
    ["?colorPrimary", { type: "attr", name: "colorPrimary", isAndroid: false }],
    ["?android:attr/colorAccent", { type: "attr", name: "colorAccent", isAndroid: true }],
    ["@null", null],
    ["me@example.com", null],
    ["Really?", null],
  ])("reads %s", (text, reference) => {
    expect(parseReference(text)).toEqual(reference);
  });
});

describe("texts", () => {
  it("knows the escapes of Android", () => {
    expect(unescapeText("one\\ntwo\\tthree\\'s \\u0041\\@ \\")).toBe("one\ntwo\tthree's A@ \\");
  });

  it("treats spaces and line breaks as one space, unless they are quoted", () => {
    expect(readStringValue("  one\n    two\\nthree  ")).toBe("one two\nthree");
    expect(readStringValue('"  one   two  "')).toBe("  one   two  ");
  });

  it("finds the texts of the author and the name of the app", () => {
    const { text } = withValues(`<string name="hello">Hello, <b>you</b> &amp; me</string>`, {
      info: { appName: "Garden" },
    });

    expect(text("@string/hello")).toBe("Hello, you & me");
    expect(text("@string/app_name")).toBe("Garden");
    expect(text("@string/missing")).toBe("@string/missing");
    expect(text("Two\\nlines")).toBe("Two\nlines");
    expect(text("@string/__proto__")).toBe("@string/__proto__");
  });
});

describe("colors", () => {
  it.each([
    ["#f00", "#ff0000"],
    ["#8f00", "#ff000088"],
    ["#FF336699", "#336699"],
    ["#80336699", "#33669980"],
    ["#336699", "#336699"],
    ["#12345", null],
    ["#gggggg", null],
    ["red", null],
  ])("reads %s", (text, color) => {
    expect(parseHexColor(text)).toBe(color);
  });

  it("mixes and fades colors", () => {
    expect(mix("#000000", "#ffffff")).toBe("#808080");
    expect(fade("#336699", 0.5)).toBe("#33669980");
    expect(fade("#33669980", 0.5)).toBe("#33669940");
    expect([isInvisible("#33669900"), isInvisible("#336699")]).toEqual([true, false]);
    expect([isLight("#ffeb3b"), isLight("#3f51b5")]).toEqual([true, false]);
  });

  it("finds the colors of the project, of the author and of Android", () => {
    const { color } = withValues(
      `<color name="accent">@color/base</color>
       <color name="base">#80ff0000</color>
       <item name="other" type="color">#0f0</item>`,
      { info: { colors: { accent: 0x112233 } } },
    );

    expect(color("@color/accent")).toBe("#ff000080");
    expect(color("base")).toBe("#ff000080");
    expect(color("@color/other")).toBe("#00ff00");
    expect(color("@color/colorAccent")).toBe("#112233");
    expect(color("?attr/colorAccent")).toBe("#112233");
    expect(color("@android:color/holo_blue_light")).toBe("#33b5e5");
    expect(color("@color/missing")).toBeNull();
    expect(readFixedColor("@android:color/white")).toBe("#ffffff");
    expect(readFixedColor("@color/white")).toBeNull();
  });

  it("does not follow colors that name each other for ever", () => {
    const { color } = withValues(
      `<color name="one">@color/two</color><color name="two">@color/one</color>`,
    );

    expect(color("@color/one")).toBeNull();
  });

  it("takes the color of a view that nobody touches from a list", () => {
    const { color } = resourcesOf({
      files: {
        "data/files/resource/color/tint.xml": `
          <selector xmlns:android="http://schemas.android.com/apk/res/android">
            <item android:state_pressed="true" android:color="#ff0000"/>
            <item android:state_enabled="false" android:color="#00ff00"/>
            <item android:state_checked="false" android:color="#0000ff" android:alpha="0.5"/>
            <item android:color="#000000"/>
          </selector>`,
      },
    });

    expect(color("@color/tint")).toBe("#0000ff80");
  });
});

describe("the theme", () => {
  it("uses the project's colors, or the ones of Material 3", () => {
    const colors = { primary: 0x336699, accent: 0xff5722 };
    const plain = resourcesOf({ info: { colors } });
    const material = resourcesOf({
      info: { colors },
      libraries: { compat: { enabled: true, configurations: { material3: true } } },
    });

    expect(plain.color("?attr/colorPrimary")).toBe("#336699");
    expect(plain.dimension("?attr/actionBarSize")).toBe(56);
    expect(material.theme.isMaterial3).toBe(true);
    expect(material.color("?attr/colorPrimary")).toBe("#6750a4");
    expect(material.dimension("?attr/actionBarSize")).toBe(64);
  });

  it("follows the author's own style, also through its parents", () => {
    const { theme, color } = withValues(`
      <style name="AppTheme.Base" parent="Theme.MaterialComponents.NoActionBar">
        <item name="colorPrimary">#111111</item>
        <item name="android:textColorPrimary">#222222</item>
      </style>
      <style name="AppTheme" parent="@style/AppTheme.Base">
        <item name="colorPrimary">#333333</item>
      </style>`);

    expect(theme.isDark).toBe(true);
    expect(color("?attr/colorPrimary")).toBe("#333333");
    expect(color("?android:attr/textColorPrimary")).toBe("#222222");
  });

  it("is the one that the manifest names for a screen, or for the whole app", () => {
    const attributes = [
      { name: "_application_attrs", value: 'android:theme="@style/Night"' },
      { name: "MainActivity", value: 'android:theme="@style/Leaf"' },
    ];
    const project = buildProject({
      screens: [{ name: "main" }, { name: "second" }],
      files: {
        "data/Injection/androidmanifest/attributes.json": JSON.stringify(attributes),
        [`${VALUES}styles.xml`]: `<resources>
          <style name="Night" parent="Theme.AppCompat"/>
          <style name="Leaf" parent="Theme.AppCompat.Light">
            <item name="colorPrimary">#2e7d32</item></style></resources>`,
      },
    });
    const [main, second] = ["main", "second"].map(
      (name) =>
        readResources(
          project,
          project.activities.find((screen) => screen.name === name),
        ).theme,
    );

    expect(main).toMatchObject({ isDark: false });
    expect(main!.attributes.get("colorPrimary")).toBe("#2e7d32");
    expect(second).toMatchObject({ isDark: true });
    expect(readResources(project).theme).toBe(second);
  });

  it("follows the commands that change the finished files", () => {
    const command = {
      command: "find-replace",
      reference: "#336699",
      distance: 0,
      before: 0,
      after: 0,
      input: "colors.xml\n#aa0000",
    };
    const { color } = resourcesOf({
      info: { colors: { primary: 0x336699 } },
      settings: { xml_command: "true" },
      files: { "data/command": JSON.stringify([command]) },
    });

    expect(color("?attr/colorPrimary")).toBe("#aa0000");
  });

  it("keeps what the generated style says when the author adds to it", () => {
    const { color } = withValues(
      `<style name="AppTheme"><item name="colorAccent">#123456</item></style>`,
      { info: { colors: { primary: 0x336699 } } },
    );

    expect(color("?attr/colorAccent")).toBe("#123456");
    expect(color("?attr/colorPrimary")).toBe("#336699");
  });

  it("stops at styles that build on each other", () => {
    const { color } = withValues(`
      <style name="AppTheme" parent="Other"><item name="colorAccent">#123456</item></style>
      <style name="Other" parent="AppTheme"/>`);

    expect(color("?attr/colorAccent")).toBe("#123456");
  });
});

describe("sizes from the project", () => {
  it("finds sizes by name", () => {
    const { dimension } = withValues(
      `<dimen name="small">4dp</dimen><dimen name="again">@dimen/small</dimen>
       <dimen name="circle">@dimen/circle</dimen>`,
    );

    expect(dimension("@dimen/again")).toBe(4);
    expect(dimension("@dimen/circle")).toBeNull();
    expect(dimension("@dimen/missing")).toBeNull();
  });

  it("reads no values from files that are damaged or have another root", () => {
    const { color } = resourcesOf({
      files: {
        [`${VALUES}a.xml`]: `<resources><color name="a">#ff0000</color>`,
        [`${VALUES}b.xml`]: `<other><color name="b">#ff0000</color></other>`,
        [`${VALUES}c.xml`]: `<resources><color>#ff0000</color><color name="c">#0f0</color></resources>`,
      },
    });

    expect(["a", "b", "c"].map((name) => color(`@color/${name}`))).toEqual([null, null, "#00ff00"]);
  });
});
