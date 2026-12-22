import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import type { SwbDescription } from "../../../../test/support/build-swb";
import { collectAppFacts } from "../facts";
import { colorsToXml, stringsToXml, stylesToXml } from "./values";

describe("strings.xml", () => {
  const appNameOf = (appName: string) => stringsToXml(buildProject({ info: { appName } }));

  it("has the name of the app", () => {
    expect(appNameOf("Diary")).toBe(
      '<resources>\n\t<string name="app_name" translatable="false">Diary</string>\n</resources>\n',
    );
  });

  it("has the name without quotes around it", () => {
    expect(appNameOf(' "Diary" ')).toContain(">Diary</string>");
    expect(appNameOf('"')).toContain('<string name="app_name" translatable="false" />');
  });
});

describe("colors.xml", () => {
  it("has the theme colors without their opacity", () => {
    const { info } = buildProject({
      info: {
        colors: {
          primary: 0xff0a1b2c | 0,
          primaryDark: 0xff000000 | 0,
          accent: -1,
          controlHighlight: 0x200a1b2c,
          controlNormal: 0xffabcdef | 0,
        },
      },
    });
    const project = { ...buildProject({}), info };
    expect(colorsToXml(project).split("\n")).toEqual([
      "<resources>",
      '\t<color name="colorPrimary">#0A1B2C</color>',
      '\t<color name="colorPrimaryDark">#000000</color>',
      '\t<color name="colorAccent">#FFFFFF</color>',
      '\t<color name="colorControlHighlight">#0A1B2C</color>',
      '\t<color name="colorControlNormal">#ABCDEF</color>',
      "</resources>",
      "",
    ]);
  });
});

describe("styles.xml", () => {
  function stylesOf(description: SwbDescription): string {
    const project = buildProject(description);
    return stylesToXml(project, collectAppFacts(project));
  }
  const names = (text: string) =>
    Array.from(text.matchAll(/<style name="([^"]*)" parent="([^"]*)"/g), ([, name, parent]) => [
      name,
      parent,
    ]);

  it("has the themes of Android without AppCompat", () => {
    const text = stylesOf({ libraries: { compat: { enabled: false } } });
    expect(names(text)).toEqual([
      ["AppTheme", "@android:style/Theme.Material.Light.DarkActionBar"],
      ["FullScreen", "@android:style/Theme.Material.Light.NoActionBar.Fullscreen"],
      ["NoActionBar", "@android:style/Theme.Material.Light.NoActionBar"],
      ["NoStatusBar", "AppTheme"],
      ["AppTheme.DebugActivity", "AppTheme"],
    ]);
    expect(text).toContain('\t\t<item name="android:colorAccent">@color/colorAccent</item>\n');
    expect(text).toContain('\t<style name="AppTheme.DebugActivity" parent="AppTheme" />\n');
  });

  it("has the Material themes with AppCompat", () => {
    const text = stylesOf({});
    expect(names(text)[0]).toEqual([
      "AppTheme",
      "Theme.MaterialComponents.Light.NoActionBar.Bridge",
    ]);
    expect(text).toContain('\t\t<item name="colorPrimary">@color/colorPrimary</item>\n');

    const withoutBridge = stylesOf({ settings: { enable_bridgeless_themes: "true" } });
    expect(names(withoutBridge)[0]).toEqual([
      "AppTheme",
      "Theme.MaterialComponents.Light.NoActionBar",
    ]);
  });

  it("has the Material 3 theme that the author chose", () => {
    const text = stylesOf({
      libraries: { compat: { enabled: true, configurations: { material3: true, theme: "Dark" } } },
    });
    expect(names(text)[0]).toEqual(["AppTheme", "Theme.Material3.Dark.NoActionBar"]);
    expect(names(text)).toHaveLength(5);
  });
});
