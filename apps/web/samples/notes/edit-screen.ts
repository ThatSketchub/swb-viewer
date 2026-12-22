/** The form for a new plant. */
import {
  activityEvent,
  argument,
  block,
  component,
  customBlock,
  Gravity,
  MATCH_PARENT,
  onCreate,
  stringResource,
  variable,
  VERTICAL,
  view,
  viewEvent,
  within,
  type BlockDescription,
} from "../../../../packages/swb-viewer/test/support/build-swb.ts";
import type { SampleScreen } from "../tools/screen.ts";
import { on, textIn } from "./colors.ts";
import { leaveScript } from "./custom-blocks.ts";

const PLACES = ["Living room", "Kitchen", "Bedroom", "Balcony"];
const PICTURES = ["fern", "basil", "cactus", "snake_plant"];
const LIGHT = [
  { id: "shade", text: "Shade" },
  { id: "half_shade", text: "Half shade" },
  { id: "sun", text: "Full sun" },
];

const label = (id: string, text: string) =>
  view("TextView", id, { text, textSize: 14, textType: 1, marginTop: 20, ...textIn("leaf") });

const edit = [
  view("ScrollView", "form_scroll", { width: MATCH_PARENT, height: MATCH_PARENT }, [
    view("LinearLayout", "form", { width: MATCH_PARENT, orientation: VERTICAL, padding: 16 }, [
      view("TextInputLayout", "name_layout", { width: MATCH_PARENT }, [
        view("EditText", "name_field", {
          width: MATCH_PARENT,
          padding: 8,
          hint: "Name of the plant",
          textSize: 16,
          singleLine: true,
          imeOption: 5,
          ...textIn("ink"),
        }),
      ]),
      view("TextInputLayout", "notes_layout", { width: MATCH_PARENT, marginTop: 8 }, [
        view("EditText", "notes_field", {
          width: MATCH_PARENT,
          padding: 8,
          hint: "Notes",
          textSize: 16,
          line: 2,
          gravity: Gravity.top,
          ...textIn("ink"),
        }),
      ]),
      label("place_label", "Where is it?"),
      view("Spinner", "place_choice", { width: MATCH_PARENT, padding: 8 }),
      label("light_label", "How much light does it get?"),
      view(
        "RadioGroup",
        "light_group",
        { width: MATCH_PARENT, orientation: VERTICAL },
        LIGHT.map(({ id, text }) =>
          view("RadioButton", id, {
            text,
            textSize: 16,
            padding: 8,
            checked: id === "half_shade",
            ...textIn("ink"),
          }),
        ),
      ),
      label("care_label", "What does it need?"),
      view("CheckBox", "often", {
        text: "Water it often",
        textSize: 16,
        padding: 8,
        checked: true,
        ...textIn("ink"),
      }),
      view("CheckBox", "spray", {
        text: "Spray its leaves",
        textSize: 16,
        padding: 8,
        ...textIn("ink"),
      }),
      label("watered_label", "When did you water it last?"),
      view("CalendarView", "watered_day", { width: MATCH_PARENT, padding: 8, firstDayOfWeek: 2 }),
      view("MaterialButton", "save", {
        width: MATCH_PARENT,
        text: "Save the plant",
        textSize: 16,
        padding: 8,
        marginTop: 16,
        ...textIn("card"),
        ...on("leaf"),
      }),
    ]),
  ]),
];

// ---------------------------------------------------------------------------------------------
// The blocks

const wholeNumber = (value: BlockDescription) => block("toString", value);
const enteredName = block("trim", block("getText", "name_field"));

const save = viewEvent("MaterialButton", "save", "onClick", [
  within(block("if", block("stringEquals", enteredName, "")), [
    block("EditTextShowError", "name_field", stringResource("error_name")),
    customBlock(leaveScript),
  ]),
  within(
    block("if", block("not", block("stringEquals", block("fileGetData", "storage", "plants"), ""))),
    [block("strToListMap", block("fileGetData", "storage", "plants"), "plants")],
  ),
  block("calendarGetNow", "now"),
  block("mapCreateNew", "plant"),
  block("mapPut", "plant", "id", wholeNumber(block("calendarGetTime", "now"))),
  block("mapPut", "plant", "name", enteredName),
  block(
    "mapPut",
    "plant",
    "place",
    block("getAtListStr", block("spnGetSelection", "place_choice"), "places"),
  ),
  block("mapPut", "plant", "light", variable("light", "text")),
  block("mapPut", "plant", "watered", wholeNumber(variable("watered_at", "number"))),
  block(
    "mapPut",
    "plant",
    "picture",
    block(
      "getAtListStr",
      block("random", 0, block("-", block("lengthList", "pictures"), 1)),
      "pictures",
    ),
  ),
  within(block("if", block(">", block("stringLength", block("getText", "notes_field")), 0)), [
    block("mapPut", "plant", "notes", block("getText", "notes_field")),
  ]),
  within(
    block(
      "ifElse",
      block(
        "&&",
        block("stringEquals", variable("light", "text"), "Shade"),
        block("not", block("getChecked", "often")),
      ),
    ),
    [block("setVarInt", "days", 14)],
    [
      within(
        block("ifElse", block("||", block("getChecked", "often"), block("getChecked", "spray"))),
        [block("setVarInt", "days", 3)],
        [block("setVarInt", "days", 7)],
      ),
    ],
  ),
  block("mapPut", "plant", "days", wholeNumber(variable("days", "number"))),
  block("insertMapToList", "plant", 0, "plants"),
  block("fileSetData", "storage", "plants", block("listMapToStr", "plants")),
  block("doToast", block("stringJoin", enteredName, " was saved")),
  block("finishActivity"),
]);

const chooseDay = viewEvent("CalendarView", "watered_day", "onDateChange", [
  block("calendarGetNow", "now"),
  block("calendarGetNow", "chosen_day"),
  block("calendarSet", "chosen_day", "YEAR", argument("year", "number")),
  block("calendarSet", "chosen_day", "MONTH", argument("month", "number")),
  block("calendarSet", "chosen_day", "DAY_OF_MONTH", argument("day", "number")),
  within(
    block("ifElse", block(">", block("calendarDiff", "chosen_day", "now"), 0)),
    [block("doToast", "Choose today or a day before today")],
    [block("setVarInt", "watered_at", block("calendarGetTime", "chosen_day"))],
  ),
]);

const goBack = activityEvent("onBackPressed", [
  within(
    block("ifElse", block(">", block("stringLength", enteredName), 0)),
    [
      block("dialogSetTitle", "question", "Leave without saving?"),
      block("dialogSetMessage", "question", "The new plant is not in your list yet."),
      within(block("dialogOkButton", "question", "Leave"), [block("finishActivity")]),
      within(block("dialogCancelButton", "question", "Keep writing"), []),
      block("dialogShow", "question"),
    ],
    [block("finishActivity")],
  ),
]);

export const editScreen: SampleScreen = {
  screen: { name: "edit", toolbar: true, orientation: "portrait", keyboard: "hidden" },
  layouts: { "edit.xml": edit },
  logic: {
    variables: { plant: "map", light: "text", watered_at: "number", days: "number" },
    lists: { plants: "map", places: "text", pictures: "text" },
    components: [
      component("SharedPreferences", "storage", "plants"),
      component("Calendar", "now"),
      component("Calendar", "chosen_day"),
      component("Dialog", "question"),
    ],
    scripts: [
      onCreate([
        block("setTitle", "New plant"),
        ...PLACES.map((place) => block("addListStr", place, "places")),
        ...PICTURES.map((picture) => block("addListStr", picture, "pictures")),
        block("spnSetData", "place_choice", "places"),
        block("setVarString", "light", "Half shade"),
        block("calendarGetNow", "now"),
        block("setVarInt", "watered_at", block("calendarGetTime", "now")),
        block("setEnable", "save", block("false")),
      ]),
      viewEvent("EditText", "name_field", "onTextChanged", [
        block(
          "setEnable",
          "save",
          block("not", block("stringEquals", block("trim", argument("charSeq", "text")), "")),
        ),
      ]),
      ...LIGHT.map(({ id, text }) =>
        viewEvent("RadioButton", id, "onCheckedChange", [
          within(block("if", argument("isChecked", "boolean")), [
            block("setVarString", "light", text),
          ]),
        ]),
      ),
      chooseDay,
      save,
      goBack,
    ],
  },
};
