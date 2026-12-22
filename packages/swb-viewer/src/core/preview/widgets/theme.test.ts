import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import type { SwbDescription } from "../../../../test/support/build-swb";
import type { TextMeasurer } from "../../text/measure";
import { createPreviewContext } from "../resources/resources";
import { themeOf } from "./theme";

const measurer: TextMeasurer = { advance: () => 0, ink: () => 0 };

const themeWith = (description: SwbDescription) =>
  themeOf(createPreviewContext(buildProject(description), measurer));

const withOwnTheme = (parent: string, items = ""): SwbDescription => ({
  files: {
    "data/files/resource/values/styles.xml": `
      <resources><style name="AppTheme" parent="${parent}">${items}</style></resources>`,
  },
});

describe("themeOf", () => {
  it("is the classic look for most apps", () => {
    expect(themeWith({}).design).toBe("classic");
    expect(themeWith({ libraries: { compat: { enabled: false } } }).design).toBe("classic");
  });

  it("follows the settings of the project", () => {
    const compat = { enabled: true, configurations: { material3: true } };

    expect(themeWith({ settings: { enable_bridgeless_themes: "true" } }).design).toBe("material2");
    expect(themeWith({ libraries: { compat } }).design).toBe("material3");
  });

  it("goes by the theme that the author wrote before all settings", () => {
    const designOf = (parent: string) => themeWith(withOwnTheme(parent)).design;

    expect(designOf("Theme.AppCompat.Light.NoActionBar")).toBe("classic");
    expect(designOf("Theme.MaterialComponents.Light.NoActionBar.Bridge")).toBe("classic");
    expect(designOf("Theme.MaterialComponents.DayNight.NoActionBar")).toBe("material2");
    expect(designOf("Theme.Material3.Light.NoActionBar")).toBe("material3");
  });

  it("has the colors of the project", () => {
    const { color, isDark } = themeWith({ info: { colors: { accent: 0xffff4081 | 0 } } });

    expect(isDark).toBe(false);
    expect(color("colorAccent")).toBe("#ff4081");
    expect(color("colorControlActivated")).toBe("#ff4081");
    expect(color("colorButtonNormal")).toBe("#d6d7d7");
  });

  it("has the colors that the author gave the theme", () => {
    const item = '<item name="colorButtonNormal">#00ff00</item>';

    expect(themeWith(withOwnTheme("Theme.AppCompat", item)).color("colorButtonNormal")).toBe(
      "#00ff00",
    );
  });

  it("makes what is switched off a little less faint in a dark theme", () => {
    const light = themeWith(withOwnTheme("Theme.AppCompat.Light"));
    const dark = themeWith(withOwnTheme("Theme.AppCompat"));

    expect(dark.isDark).toBe(true);
    expect(light.disabledOpacity).toBe(0.26);
    expect(dark.disabledOpacity).toBe(0.3);
  });
});
