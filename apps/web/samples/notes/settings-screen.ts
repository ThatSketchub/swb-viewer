/** The settings, all in one long page. */
import {
  argument,
  block,
  callMoreBlock,
  component,
  customBlock,
  Gravity,
  HORIZONTAL,
  MATCH_PARENT,
  moreBlock,
  onCreate,
  otherBlock,
  variable,
  VERTICAL,
  view,
  viewEvent,
  within,
} from "../../../../packages/swb-viewer/test/support/build-swb.ts";
import type { SampleScreen } from "../tools/screen.ts";
import { colorCode, on, textIn } from "./colors.ts";
import { forEachPlant } from "./custom-blocks.ts";

const TIMES = [
  { id: "morning", text: "Morning" },
  { id: "noon", text: "Noon" },
  { id: "evening", text: "Evening" },
];

const heading = (id: string, text: string) =>
  view("TextView", id, { text, textSize: 16, textType: 1, ...textIn("leaf") });

const line = (id: string) =>
  view("LinearLayout", id, {
    width: MATCH_PARENT,
    height: 1,
    marginTop: 16,
    marginBottom: 16,
    ...on("line"),
  });

const settings = [
  view("ScrollView", "settings_scroll", { width: MATCH_PARENT, height: MATCH_PARENT }, [
    view(
      "LinearLayout",
      "settings_box",
      { width: MATCH_PARENT, orientation: VERTICAL, padding: 16 },
      [
        heading("look_title", "Look"),
        view("Switch", "dark_mode", {
          width: MATCH_PARENT,
          padding: 8,
          text: "Dark colors",
          textSize: 16,
          ...textIn("ink"),
        }),
        view("TextView", "size_label", {
          text: "Size of the notes",
          textSize: 16,
          paddingLeft: 8,
          marginTop: 8,
          ...textIn("ink"),
        }),
        view("SeekBar", "text_size", { width: MATCH_PARENT, padding: 8, max: 12, progress: 4 }),
        view("TextView", "sample_note", {
          width: MATCH_PARENT,
          text: "This is how your notes look.",
          textSize: 16,
          textType: 2,
          padding: 12,
          ...textIn("ink"),
          ...on("card"),
        }),
        line("line_reminder"),
        heading("reminder_title", "Reminder"),
        view(
          "LinearLayout",
          "time_row",
          { width: MATCH_PARENT, orientation: HORIZONTAL, marginTop: 8, weightSum: 3 },
          TIMES.map(({ id, text }, index) =>
            view("Button", id, {
              text,
              textSize: 14,
              padding: 8,
              weight: 1,
              marginLeft: index === 0 ? 0 : 8,
              ...(id === "morning"
                ? { ...textIn("card"), ...on("leaf") }
                : { ...textIn("ink"), ...on("card") }),
            }),
          ),
        ),
        view("CheckBox", "sound", {
          text: "Play a sound",
          textSize: 16,
          padding: 8,
          marginTop: 8,
          checked: true,
          ...textIn("ink"),
        }),
        line("line_plants"),
        heading("plants_title", "Your plants"),
        view("MaterialButton", "copy_button", {
          width: MATCH_PARENT,
          text: "Copy the list",
          textSize: 14,
          padding: 8,
          marginTop: 8,
          ...textIn("card"),
          ...on("leaf"),
        }),
        view("Button", "remove_button", {
          width: MATCH_PARENT,
          text: "Remove all plants",
          textSize: 14,
          padding: 8,
          marginTop: 8,
          ...textIn("warning"),
          ...on("card"),
        }),
        view("TextView", "version", {
          width: MATCH_PARENT,
          text: "Plant Notes 1.2",
          textSize: 12,
          marginTop: 24,
          gravity: Gravity.center,
          ...textIn("ink_light"),
        }),
      ],
    ),
  ]),
];

// ---------------------------------------------------------------------------------------------
// The blocks

const saveOptions = moreBlock("saveOptions", [
  block("fileSetData", "option_storage", "options", block("mapToStr", "options")),
]);

const remember = moreBlock("remember %s.option %b.is_on", [
  within(
    block("ifElse", argument("is_on", "boolean")),
    [block("mapPut", "options", argument("option", "text"), "yes")],
    [block("mapRemoveKey", "options", argument("option", "text"))],
  ),
  callMoreBlock(saveOptions),
]);

const useColors = moreBlock("useColors %b.is_dark", [
  within(
    block("ifElse", argument("is_dark", "boolean")),
    [
      block("setBgColor", "settings_scroll", colorCode("ink")),
      block("setBgColor", "sample_note", colorCode("ink_light")),
      block("setTextColor", "sample_note", colorCode("card")),
    ],
    [
      block("setBgColor", "settings_scroll", colorCode("paper")),
      block("setBgColor", "sample_note", colorCode("card")),
      block("setTextColor", "sample_note", colorCode("ink")),
    ],
  ),
]);

const chosenButton = otherBlock({
  opCode: "getArg",
  spec: "chosen",
  type: "v",
  typeName: "TextView",
});

const chooseTime = moreBlock("chooseTime %s.time %m.textview.chosen", [
  ...TIMES.flatMap(({ id }) => [
    block("setCornerRadiusView", id, 24, colorCode("card")),
    block("setTextColor", id, colorCode("ink")),
  ]),
  block("setCornerRadiusView", chosenButton, 24, colorCode("leaf")),
  block("setTextColor", chosenButton, colorCode("card")),
  block("mapPut", "options", "time", argument("time", "text")),
  callMoreBlock(saveOptions),
]);

const isOn = (option: string) => block("mapContainKey", "options", option);
const savedPlants = block("fileGetData", "plant_storage", "plants");
const isChecked = argument("isChecked", "boolean");

const start = onCreate([
  block("setTitle", "Settings"),
  within(
    block("ifElse", block("stringEquals", block("fileGetData", "option_storage", "options"), "")),
    [
      block("mapCreateNew", "options"),
      block("mapPut", "options", "text_size", "4"),
      block("mapPut", "options", "sound", "yes"),
    ],
    [block("strToMap", block("fileGetData", "option_storage", "options"), "options")],
  ),
  block(
    "seekBarSetProgress",
    "text_size",
    block("toNumber", block("mapGet", "options", "text_size")),
  ),
  block("setChecked", "dark_mode", isOn("dark")),
  block("setChecked", "sound", isOn("sound")),
  callMoreBlock(useColors, isOn("dark")),
]);

const copyList = viewEvent("MaterialButton", "copy_button", "onClick", [
  within(
    block("ifElse", block("stringEquals", savedPlants, "")),
    [block("doToast", "You have no plants yet")],
    [
      block("strToListMap", savedPlants, "plants"),
      block("setVarString", "names", ""),
      block("setVarInt", "count", 0),
      within(customBlock(forEachPlant, "plants"), [
        within(block("if", block(">", variable("count", "number"), 99)), [block("break")]),
        within(block("if", block(">", variable("count", "number"), 0)), [
          block("setVarString", "names", block("stringJoin", variable("names", "text"), ", ")),
        ]),
        block(
          "setVarString",
          "names",
          block(
            "stringJoin",
            variable("names", "text"),
            block("asdString", '_plant.get("name").toString()'),
          ),
        ),
        block("increaseInt", "count"),
      ]),
      block("copyToClipboard", variable("names", "text")),
      block(
        "doToast",
        block("stringJoin", block("toString", variable("count", "number")), " names were copied"),
      ),
    ],
  ),
]);

const removeAll = viewEvent("Button", "remove_button", "onClick", [
  block("dialogSetTitle", "question", "Remove all plants?"),
  block("dialogSetMessage", "question", "You cannot get them back."),
  within(block("dialogOkButton", "question", "Remove them"), [
    block("fileRemoveData", "plant_storage", "plants"),
    block("intentSetScreen", "page", "MainActivity"),
    block("intentSetFlags", "page", "CLEAR_TOP"),
    block("startActivity", "page"),
    block("finishActivity"),
  ]),
  within(block("dialogCancelButton", "question", "Keep them"), []),
  block("dialogShow", "question"),
]);

export const settingsScreen: SampleScreen = {
  screen: { name: "settings", toolbar: true, orientation: "portrait" },
  layouts: { "settings.xml": settings },
  logic: {
    variables: { options: "map", names: "text", count: "number" },
    lists: { plants: "map" },
    components: [
      component("SharedPreferences", "option_storage", "options"),
      component("SharedPreferences", "plant_storage", "plants"),
      component("Dialog", "question"),
      component("Intent", "page"),
    ],
    moreBlocks: [saveOptions, remember, useColors, chooseTime],
    scripts: [
      start,
      viewEvent("Switch", "dark_mode", "onCheckedChange", [
        callMoreBlock(remember, "dark", isChecked),
        callMoreBlock(useColors, isChecked),
      ]),
      viewEvent("SeekBar", "text_size", "onProgressChanged", [
        block("setTextSize", "sample_note", block("+", 12, argument("progressValue", "number"))),
      ]),
      viewEvent("SeekBar", "text_size", "onStopTrackingTouch", [
        block(
          "mapPut",
          "options",
          "text_size",
          block("toString", block("seekBarGetProgress", "text_size")),
        ),
        callMoreBlock(saveOptions),
      ]),
      ...TIMES.map(({ id, text }) =>
        viewEvent("Button", id, "onClick", [callMoreBlock(chooseTime, text, id)]),
      ),
      viewEvent("CheckBox", "sound", "onCheckedChange", [
        callMoreBlock(remember, "sound", isChecked),
      ]),
      copyList,
      removeAll,
    ],
  },
};
