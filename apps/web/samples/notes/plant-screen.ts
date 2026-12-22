/** One plant with its picture, its watering plan and the last seven days. */
import {
  activityEvent,
  argument,
  block,
  callMoreBlock,
  component,
  customBlock,
  Gravity,
  MATCH_PARENT,
  moreBlock,
  onCreate,
  otherBlock,
  variable,
  VERTICAL,
  view,
  viewEvent,
  within,
  type BlockDescription,
} from "../../../../packages/swb-viewer/test/support/build-swb.ts";
import type { SampleScreen } from "../tools/screen.ts";
import { on, textIn } from "./colors.ts";
import { showPictureNamed } from "./custom-blocks.ts";

const card = {
  width: MATCH_PARENT,
  marginLeft: 16,
  marginRight: 16,
  marginTop: 16,
  padding: 16,
  inject: 'app:cardCornerRadius="12dp"\napp:cardElevation="2dp"',
  ...on("card"),
};

const heading = (id: string, text: string) =>
  view("TextView", id, { text, textSize: 16, textType: 1, ...textIn("leaf") });

const plant = [
  view("ScrollView", "page_scroll", { width: MATCH_PARENT, height: MATCH_PARENT }, [
    view("LinearLayout", "page_box", { width: MATCH_PARENT, orientation: VERTICAL }, [
      view("RelativeLayout", "photo_box", { width: MATCH_PARENT, height: 220 }, [
        view("ImageView", "photo", {
          width: MATCH_PARENT,
          height: MATCH_PARENT,
          resName: "fern",
          scaleType: "CENTER_CROP",
        }),
        view("TextView", "plant_name", {
          text: "Fern",
          textSize: 30,
          inject: 'android:fontFamily="@font/rounded"',
          margin: 12,
          paddingLeft: 12,
          paddingRight: 12,
          paddingTop: 2,
          paddingBottom: 2,
          ...textIn("leaf"),
          ...on("card"),
          parentAttributes: {
            "android:layout_alignParentLeft": "true",
            "android:layout_alignParentBottom": "true",
          },
        }),
        view("TextView", "plant_place", {
          text: "Living room",
          textSize: 14,
          textType: 1,
          padding: 12,
          ...textIn("leaf"),
          parentAttributes: {
            "android:layout_alignParentRight": "true",
            "android:layout_alignParentTop": "true",
          },
        }),
      ]),
      view("CardView", "water_card", card, [
        view("LinearLayout", "water_box", { width: MATCH_PARENT, orientation: VERTICAL }, [
          heading("water_title", "Water"),
          view("ProgressBar", "level", {
            width: MATCH_PARENT,
            marginTop: 8,
            progress: 65,
            progressStyle: "?android:progressBarStyleHorizontal",
          }),
          view("TextView", "level_text", {
            text: "Water again on Friday, 27 March",
            textSize: 14,
            marginTop: 4,
            ...textIn("ink"),
          }),
          view("MaterialButton", "water_button", {
            text: "@string/water_now",
            textSize: 14,
            padding: 8,
            marginTop: 12,
            layoutGravity: Gravity.right,
            ...textIn("card"),
            ...on("water"),
          }),
        ]),
      ]),
      view("CardView", "plan_card", card, [
        view("LinearLayout", "plan_box", { width: MATCH_PARENT, orientation: VERTICAL }, [
          view("Switch", "reminder", {
            width: MATCH_PARENT,
            text: "Remind me to water",
            textSize: 16,
            checked: true,
            ...textIn("ink"),
          }),
          view("TextView", "interval_text", {
            text: "Every 7 days",
            textSize: 14,
            marginTop: 12,
            ...textIn("ink_light"),
          }),
          view("SeekBar", "interval", { width: MATCH_PARENT, padding: 8, max: 30, progress: 7 }),
        ]),
      ]),
      view(
        "LinearLayout",
        "week_box",
        { width: MATCH_PARENT, orientation: VERTICAL, padding: 16 },
        [
          heading("week_title", "The last 7 days"),
          view("GridView", "week", {
            width: MATCH_PARENT,
            height: 72,
            marginTop: 8,
            customView: "day_cell",
            inject: 'android:numColumns="7"',
          }),
          view("TextView", "health_title", {
            text: "How is it doing?",
            textSize: 16,
            textType: 1,
            marginTop: 16,
            ...textIn("leaf"),
          }),
          view("RatingBar", "health", { marginTop: 4, inject: 'android:rating="4"' }),
          view("TextView", "notes", {
            text: "Likes a bright window without direct sun.",
            textSize: 14,
            textType: 2,
            marginTop: 8,
            ...textIn("ink_light"),
          }),
        ],
      ),
    ]),
  ]),
];

const dayCell = [
  view(
    "LinearLayout",
    "day_box",
    { width: MATCH_PARENT, orientation: VERTICAL, gravity: Gravity.center, padding: 4 },
    [
      view("TextView", "day_name", { text: "Mon", textSize: 12, ...textIn("ink_light") }),
      view("ImageView", "day_drop", {
        width: 24,
        height: 24,
        marginTop: 4,
        resName: "ic_drop",
        scaleType: "FIT_CENTER",
      }),
    ],
  ),
];

// ---------------------------------------------------------------------------------------------
// The blocks

const wholeNumber = (value: BlockDescription) => block("toString", value);
const plantValue = (key: string) => block("mapGet", "plant", key);
const plantNumber = (key: string) => block("toNumber", plantValue(key));
const dayData = otherBlock({ opCode: "getArg", spec: "data", type: "l", typeName: "List Map" });

const savePlants = moreBlock("savePlants", [
  block("fileSetData", "storage", "plants", block("listMapToStr", "plants")),
]);

const findPlant = moreBlock(
  "findPlant %s.id",
  [
    block("setVarInt", "index", 0),
    within(block("repeat", block("lengthList", "plants")), [
      within(
        block(
          "if",
          block(
            "stringEquals",
            block("getAtListMap", variable("index", "number"), "id", "plants"),
            argument("id", "text"),
          ),
        ),
        [block("returnNumber", variable("index", "number"))],
      ),
      block("increaseInt", "index"),
    ]),
    block("returnNumber", 0),
  ],
  "number",
);

const showWater = moreBlock("showWater", [
  block("calendarGetNow", "now"),
  block("calendarSetTime", "next_time", plantNumber("watered")),
  block("calendarAdd", "next_time", "DAY_OF_MONTH", plantNumber("days")),
  block("addSourceDirectly", "level.setProgress(plan.level(plant));"),
  within(
    block("ifElse", block(">", block("calendarDiff", "next_time", "now"), 0)),
    [
      block(
        "setText",
        "level_text",
        block(
          "stringJoin",
          "Water again on ",
          block("calendarFormat", "next_time", "EEEE, d MMMM"),
        ),
      ),
    ],
    [block("setText", "level_text", "This plant needs water today")],
  ),
]);

const showWeek = moreBlock("showWeek", [
  block("clearList", "week_days"),
  block("calendarSetTime", "watered_time", plantNumber("watered")),
  block("calendarGetNow", "day"),
  block("calendarAdd", "day", "DAY_OF_MONTH", -6),
  within(block("repeat", 7), [
    block("addListMap", "name", block("calendarFormat", "day", "EEE"), "week_days"),
    within(
      block(
        "if",
        block(
          "stringEquals",
          block("calendarFormat", "day", "yyyy-MM-dd"),
          block("calendarFormat", "watered_time", "yyyy-MM-dd"),
        ),
      ),
      [
        block(
          "setListMap",
          "watered",
          "yes",
          block("-", block("lengthList", "week_days"), 1),
          "week_days",
        ),
      ],
    ),
    block("calendarAdd", "day", "DAY_OF_MONTH", 1),
  ]),
  block("gridSetCustomViewData", "week", "week_days"),
]);

const start = onCreate([
  block("strToListMap", block("fileGetData", "storage", "plants"), "plants"),
  block(
    "getMapInList",
    callMoreBlock(findPlant, block("intentGetString", "plant")),
    "plants",
    "plant",
  ),
  block("setTitle", plantValue("name")),
  block("setText", "plant_name", plantValue("name")),
  block("setText", "plant_place", plantValue("place")),
  customBlock(showPictureNamed, plantValue("picture"), "photo"),
  within(
    block("ifElse", block("mapContainKey", "plant", "notes")),
    [block("setText", "notes", plantValue("notes"))],
    [block("setVisible", "notes", "GONE")],
  ),
  within(block("if", block("mapContainKey", "plant", "health")), [
    block("setRating", "health", plantNumber("health")),
  ]),
  block("setChecked", "reminder", block("mapContainKey", "plant", "reminder")),
  block("seekBarSetProgress", "interval", plantNumber("days")),
  block("mediaplayerCreate", "drip_sound", "drip"),
  callMoreBlock(showWater),
  callMoreBlock(showWeek),
]);

const water = viewEvent("MaterialButton", "water_button", "onClick", [
  block("calendarGetNow", "now"),
  block("setVarString", "watered_before", plantValue("watered")),
  block("mapPut", "plant", "watered", wholeNumber(block("calendarGetTime", "now"))),
  callMoreBlock(savePlants),
  callMoreBlock(showWater),
  callMoreBlock(showWeek),
  within(
    block(
      "if",
      block("stringContains", block("fileGetData", "option_storage", "options"), "sound"),
    ),
    [block("mediaplayerStart", "drip_sound")],
  ),
  block("objectanimatorSetTarget", "nod", "photo"),
  block("objectanimatorSetProperty", "nod", "rotation"),
  block("objectanimatorSetFromTo", "nod", -3, 0),
  block("objectanimatorSetDuration", "nod", 400),
  block("objectanimatorStart", "nod"),
  within(block("showSnackbar", "page_box", "The plant has fresh water", "Undo"), [
    block("mapPut", "plant", "watered", variable("watered_before", "text")),
    callMoreBlock(savePlants),
    callMoreBlock(showWater),
    callMoreBlock(showWeek),
  ]),
]);

export const plantScreen: SampleScreen = {
  screen: { name: "plant", toolbar: true, orientation: "portrait" },
  layouts: { "plant.xml": plant, "day_cell.xml": dayCell },
  logic: {
    variables: {
      plant: "map",
      index: "number",
      watered_before: "text",
      "private WateringPlan plan = new WateringPlan()": "own",
    },
    lists: { plants: "map", week_days: "map" },
    components: [
      component("SharedPreferences", "storage", "plants"),
      component("SharedPreferences", "option_storage", "options"),
      component("Calendar", "now"),
      component("Calendar", "next_time"),
      component("Calendar", "watered_time"),
      component("Calendar", "day"),
      component("MediaPlayer", "drip_sound"),
      component("ObjectAnimator", "nod"),
    ],
    moreBlocks: [findPlant, savePlants, showWater, showWeek],
    scripts: [
      start,
      water,
      viewEvent("Switch", "reminder", "onCheckedChange", [
        within(
          block("ifElse", argument("isChecked", "boolean")),
          [block("mapPut", "plant", "reminder", "yes")],
          [block("mapRemoveKey", "plant", "reminder")],
        ),
        callMoreBlock(savePlants),
      ]),
      viewEvent("SeekBar", "interval", "onProgressChanged", [
        within(
          block("ifElse", block(">", argument("progressValue", "number"), 1)),
          [
            block(
              "setText",
              "interval_text",
              block(
                "stringJoin",
                block("stringJoin", "Every ", wholeNumber(argument("progressValue", "number"))),
                " days",
              ),
            ),
          ],
          [block("setText", "interval_text", "Every day")],
        ),
      ]),
      viewEvent("SeekBar", "interval", "onStopTrackingTouch", [
        block(
          "mapPut",
          "plant",
          "days",
          wholeNumber(block("mathMax", block("seekBarGetProgress", "interval"), 1)),
        ),
        callMoreBlock(savePlants),
        callMoreBlock(showWater),
      ]),
      viewEvent("GridView", "week", "onBindCustomView", [
        block(
          "setText",
          "day_name",
          block("getAtListMap", argument("position", "number"), "name", dayData),
        ),
        within(
          block(
            "ifElse",
            block("containListMap", dayData, argument("position", "number"), "watered"),
          ),
          [block("setAlpha", "day_drop", 1)],
          [block("setAlpha", "day_drop", 0.2)],
        ),
      ]),
      activityEvent("onPause", [
        block("mapPut", "plant", "health", wholeNumber(block("getRating", "health"))),
        callMoreBlock(savePlants),
      ]),
      activityEvent("onDestroy", [block("mediaplayerRelease", "drip_sound")]),
    ],
  },
};
