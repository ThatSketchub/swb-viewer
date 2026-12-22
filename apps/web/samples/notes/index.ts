/** Plant Notes, a small diary that says when a plant needs water. */
import type { SwbDescription } from "../../../../packages/swb-viewer/test/support/build-swb.ts";
import { soundFile } from "../tools/sound-file.ts";
import { svgFile, vectorDrawable } from "../tools/vector-picture.ts";
import { authorFiles } from "./author-files.ts";
import { colorNumber } from "./colors.ts";
import { forEachPlant, ifOnline, leaveScript, showPictureNamed } from "./custom-blocks.ts";
import { editScreen } from "./edit-screen.ts";
import { roundedFont } from "./font.ts";
import { icons } from "./icons.ts";
import { mainScreen } from "./main-screen.ts";
import { appIcon, plantPictures } from "./pictures.ts";
import { plantScreen } from "./plant-screen.ts";
import { settingsScreen } from "./settings-screen.ts";
import { tipsScreen } from "./tips-screen.ts";

const screens = [mainScreen, plantScreen, editScreen, tipsScreen, settingsScreen];

const activityFile = (name: string) => `${name[0]!.toUpperCase()}${name.slice(1)}Activity.java`;

/** A falling drop: a tone that gets higher and fades away, two times. */
const drip = soundFile(0.45, (time) => {
  const inDrop = time < 0.2 ? time : time - 0.2;
  const loudness = Math.min(1, inDrop * 200) * Math.exp(-inDrop * 24) * (time < 0.2 ? 0.8 : 0.5);
  return loudness * Math.sin(2 * Math.PI * (620 * inDrop + 1900 * inDrop * inDrop));
});

export const notes: SwbDescription = {
  info: {
    appName: "Plant Notes",
    projectName: "PlantNotes",
    packageName: "com.example.plantnotes",
    versionName: "1.2",
    versionCode: "3",
    createdAt: "2026-03-20T09:30:00",
    colors: {
      primary: colorNumber("colorPrimary"),
      primaryDark: colorNumber("colorPrimaryDark"),
      accent: colorNumber("colorAccent"),
      controlHighlight: colorNumber("colorControlHighlight"),
      controlNormal: colorNumber("colorControlNormal"),
    },
  },
  screens: screens.map(({ screen }) => screen),
  customViews: ["plant_row", "day_cell", "tip_row"],
  layouts: Object.assign({}, ...screens.map(({ layouts }) => layouts)),
  rootLayouts: Object.fromEntries(
    screens.map(({ screen }) => [
      `${screen.name}.xml`,
      {
        className: "LinearLayout",
        attributes: {
          "android:layout_width": "match_parent",
          "android:layout_height": "match_parent",
          "android:orientation": "vertical",
          "android:background": "@color/paper",
        },
      },
    ]),
  ),
  logic: Object.fromEntries(screens.map(({ screen, logic }) => [activityFile(screen.name), logic])),
  resources: {
    images: {
      ...plantPictures,
      ...Object.fromEntries(
        Object.entries(icons).map(([name, icon]) => [`${name}.xml`, vectorDrawable(icon)]),
      ),
    },
    sounds: { "drip.wav": drip },
    fonts: { "rounded.ttf": roundedFont },
    icon: appIcon,
  },
  customBlocks: [showPictureNamed, leaveScript, forEachPlant, ifOnline],
  permissions: ["android.permission.ACCESS_NETWORK_STATE"],
  localLibraries: [],
  settings: {
    min_sdk: "21",
    enable_bridgeless_themes: "false",
    app_class: ".SketchApplication",
    target_sdk: "34",
    disable_old_methods: "true",
    enable_viewbinding: "false",
    xml_command: "true",
  },
  buildSettings: {
    dexer: "D8",
    classpath: "",
    enable_logcat: "true",
    no_http_legacy: "false",
    android_jar: "",
    no_warn: "true",
    java_ver: "1.8",
  },
  files: {
    ...authorFiles,
    // Blocks use the font in the resources, and views use this one.
    "data/files/resource/font/rounded.ttf": roundedFont,
    ...Object.fromEntries(
      Object.entries(icons).map(([name, icon]) => [
        `data/converted-vectors/${name}.svg`,
        svgFile(icon),
      ]),
    ),
  },
};
