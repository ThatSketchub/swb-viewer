/** The list of plants, with the drawer and the button that adds a plant. */
import {
  activityEvent,
  argument,
  block,
  callMoreBlock,
  component,
  customBlock,
  drawerViewEvent,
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
  type BlockDescription,
} from "../../../../packages/swb-viewer/test/support/build-swb.ts";
import type { SampleScreen } from "../tools/screen.ts";
import { colorCode, on, textIn } from "./colors.ts";
import { showPictureNamed } from "./custom-blocks.ts";

const FILTERS = [
  { id: "filter_all", text: "All", place: "" },
  { id: "filter_living_room", text: "Living room", place: "Living room" },
  { id: "filter_kitchen", text: "Kitchen", place: "Kitchen" },
  { id: "filter_balcony", text: "Balcony", place: "Balcony" },
];

const EXAMPLES = [
  { name: "Fern", place: "Living room", picture: "fern", days: 4 },
  { name: "Basil", place: "Kitchen", picture: "basil", days: 2 },
  { name: "Cactus", place: "Balcony", picture: "cactus", days: 21 },
  { name: "Snake plant", place: "Bedroom", picture: "snake_plant", days: 14 },
];

const main = [
  view(
    "LinearLayout",
    "summary",
    {
      width: MATCH_PARENT,
      orientation: HORIZONTAL,
      gravity: Gravity.centerVertical,
      padding: 16,
      ...on("leaf_light"),
    },
    [
      view("LinearLayout", "summary_texts", { orientation: VERTICAL, weight: 1 }, [
        view("TextView", "summary_title", {
          text: "Good morning",
          textSize: 24,
          inject: 'android:fontFamily="@font/rounded"',
          ...textIn("leaf"),
        }),
        view("TextView", "summary_text", {
          text: "2 plants need water today",
          textSize: 14,
          marginTop: 2,
          ...textIn("ink"),
        }),
      ]),
      view("ImageView", "summary_picture", {
        width: 44,
        height: 44,
        resName: "ic_drop",
        scaleType: "FIT_CENTER",
      }),
    ],
  ),
  view("HorizontalScrollView", "filters", { width: MATCH_PARENT }, [
    view(
      "LinearLayout",
      "filter_row",
      { orientation: HORIZONTAL, paddingLeft: 12, paddingTop: 12, paddingBottom: 4 },
      FILTERS.map(({ id, text }) =>
        view("TextView", id, {
          text,
          textSize: 14,
          paddingLeft: 14,
          paddingRight: 14,
          paddingTop: 6,
          paddingBottom: 6,
          marginRight: 8,
          ...(id === "filter_all"
            ? { ...textIn("card"), ...on("leaf") }
            : { ...textIn("leaf"), ...on("card") }),
        }),
      ),
    ),
  ]),
  view("ListView", "plants_list", {
    width: MATCH_PARENT,
    height: MATCH_PARENT,
    dividerHeight: 0,
    customView: "plant_row",
  }),
];

const plantRow = [
  view(
    "CardView",
    "row_card",
    {
      width: MATCH_PARENT,
      marginLeft: 12,
      marginRight: 12,
      marginTop: 6,
      marginBottom: 6,
      padding: 12,
      inject: 'app:cardCornerRadius="12dp"\napp:cardElevation="2dp"',
      ...on("card"),
    },
    [
      view(
        "LinearLayout",
        "row_box",
        { width: MATCH_PARENT, orientation: HORIZONTAL, gravity: Gravity.centerVertical },
        [
          view("CircleImageView", "row_picture", {
            width: 52,
            height: 52,
            resName: "fern",
            scaleType: "CENTER_CROP",
          }),
          view(
            "LinearLayout",
            "row_texts",
            { orientation: VERTICAL, weight: 1, marginLeft: 12, marginRight: 12 },
            [
              view("TextView", "row_name", {
                text: "Fern",
                textSize: 16,
                textType: 1,
                singleLine: true,
                ...textIn("ink"),
              }),
              view("TextView", "row_place", {
                text: "Living room",
                textSize: 13,
                ...textIn("ink_light"),
              }),
              view("ProgressBar", "row_level", {
                width: MATCH_PARENT,
                progress: 60,
                progressStyle: "?android:progressBarStyleHorizontal",
              }),
            ],
          ),
          view("TextView", "row_days", {
            text: "in 3 days",
            textSize: 13,
            textType: 1,
            marginRight: 4,
            ...textIn("water"),
          }),
          view("ImageView", "row_water", {
            width: 40,
            height: 40,
            padding: 6,
            resName: "ic_drop",
            scaleType: "FIT_CENTER",
          }),
        ],
      ),
    ],
  ),
];

const drawerRow = (id: string, text: string, resName: string) =>
  view(
    "LinearLayout",
    `menu_${id}`,
    {
      width: MATCH_PARENT,
      orientation: HORIZONTAL,
      gravity: Gravity.centerVertical,
      paddingLeft: 16,
      paddingRight: 16,
      paddingTop: 12,
      paddingBottom: 12,
    },
    [
      view("ImageView", `${id}_picture`, {
        width: 24,
        height: 24,
        marginRight: 24,
        resName,
        scaleType: "FIT_CENTER",
      }),
      view("TextView", `${id}_text`, { text, textSize: 16, ...textIn("ink") }),
    ],
  );

const drawer = [
  view(
    "LinearLayout",
    "menu_head",
    {
      width: MATCH_PARENT,
      height: 176,
      orientation: VERTICAL,
      gravity: Gravity.left | Gravity.bottom,
      padding: 16,
      backgroundResource: "meadow",
    },
    [
      view("TextView", "menu_title", {
        text: "Plant Notes",
        textSize: 24,
        textType: 1,
        ...textIn("card"),
      }),
      view("TextView", "menu_text", { text: "4 plants", textSize: 14, ...textIn("leaf_light") }),
    ],
  ),
  drawerRow("plants", "My plants", "ic_leaf"),
  drawerRow("tips", "Tips", "ic_bulb"),
  drawerRow("settings", "Settings", "ic_sliders"),
];

// ---------------------------------------------------------------------------------------------
// The blocks

/** The list that the event for the rows hands over. */
const rowData = otherBlock({ opCode: "getArg", spec: "data", type: "l", typeName: "List Map" });
const position = argument("position", "number");
const rowValue = (key: string) => block("getAtListMap", position, key, rowData);
const wholeNumber = (value: BlockDescription) => block("toString", value);

const savePlants = moreBlock("savePlants", [
  block("fileSetData", "storage", "plants", block("listMapToStr", "plants")),
]);

const addExample = moreBlock("addExample %s.name %s.place %s.picture %d.days", [
  block("mapCreateNew", "plant"),
  block("mapPut", "plant", "id", block("toLowerCase", argument("name", "text"))),
  block("mapPut", "plant", "name", argument("name", "text")),
  block("mapPut", "plant", "place", argument("place", "text")),
  block("mapPut", "plant", "picture", argument("picture", "text")),
  block("mapPut", "plant", "days", wholeNumber(argument("days", "number"))),
  block("calendarGetNow", "now"),
  block("calendarAdd", "now", "DAY_OF_MONTH", block("random", -3, 0)),
  block("mapPut", "plant", "watered", wholeNumber(block("calendarGetTime", "now"))),
  block("addMapToList", "plant", "plants"),
]);

const loadPlants = moreBlock("loadPlants", [
  within(
    block("ifElse", block("stringEquals", block("fileGetData", "storage", "plants"), "")),
    [
      block("clearList", "plants"),
      ...EXAMPLES.map(({ name, place, picture, days }) =>
        callMoreBlock(addExample, name, place, picture, days),
      ),
      callMoreBlock(savePlants),
    ],
    [block("strToListMap", block("fileGetData", "storage", "plants"), "plants")],
  ),
]);

const needsWater = moreBlock(
  "needsWater %m.varMap.plant",
  [block("returnBoolean", block("<", block("asdNumber", "plan.daysLeft(_plant)"), 1))],
  "boolean",
);

const showPlants = moreBlock("showPlants %s.place", [
  block("setVarString", "chosen_place", argument("place", "text")),
  block("clearList", "shown_plants"),
  block("setVarInt", "thirsty", 0),
  block("setVarInt", "index", 0),
  within(block("repeat", block("lengthList", "plants")), [
    block("getMapInList", variable("index", "number"), "plants", "plant"),
    within(block("if", callMoreBlock(needsWater, variable("plant", "map"))), [
      block("increaseInt", "thirsty"),
    ]),
    within(
      block(
        "if",
        block(
          "||",
          block("stringEquals", argument("place", "text"), ""),
          block("stringEquals", block("mapGet", "plant", "place"), argument("place", "text")),
        ),
      ),
      [block("addMapToList", "plant", "shown_plants")],
    ),
    block("increaseInt", "index"),
  ]),
  block("listSetCustomViewData", "plants_list", "shown_plants"),
  within(
    block("ifElse", block(">", variable("thirsty", "number"), 0)),
    [
      within(
        block("ifElse", block("=", variable("thirsty", "number"), 1)),
        [block("setText", "summary_text", "1 plant needs water today")],
        [
          block(
            "setText",
            "summary_text",
            block(
              "stringJoin",
              wholeNumber(variable("thirsty", "number")),
              " plants need water today",
            ),
          ),
        ],
      ),
    ],
    [block("setText", "summary_text", "All plants have enough water")],
  ),
  block(
    "setText",
    "_drawer_menu_text",
    block("stringJoin", wholeNumber(block("lengthList", "plants")), " plants"),
  ),
]);

const openScreen = (activity: string) => [
  block("intentSetScreen", "page", activity),
  block("startActivity", "page"),
];

const start = onCreate([
  block("setTypeface", "_drawer_menu_title", "rounded", "bold"),
  ...FILTERS.map(({ id }) =>
    block("setCornerRadiusView", id, 40, colorCode(id === "filter_all" ? "leaf" : "card")),
  ),
  block(
    "addSourceDirectly",
    [
      "// Leave room for the round button below the last plant.",
      "plants_list.setClipToPadding(false);",
      "plants_list.setPadding(0, 0, 0, (int) SketchwareUtil.getDip(getApplicationContext(), 88));",
    ].join("\n"),
  ),
  block("calendarGetNow", "now"),
  block("setVarInt", "hour", block("toNumber", block("calendarFormat", "now", "H"))),
  within(
    block("ifElse", block("<", variable("hour", "number"), 12)),
    [block("setText", "summary_title", "Good morning")],
    [
      within(
        block("ifElse", block("<", variable("hour", "number"), 18)),
        [block("setText", "summary_title", "Good afternoon")],
        [block("setText", "summary_title", "Good evening")],
      ),
    ],
  ),
]);

const goBack = activityEvent("onBackPressed", [
  within(
    block("ifElse", block("isDrawerOpen")),
    [block("closeDrawer")],
    [
      within(
        block("ifElse", variable("is_leaving", "boolean")),
        [block("finishActivity")],
        [
          block("setVarBoolean", "is_leaving", block("true")),
          block("doToast", "Press back again to leave the app"),
          within(block("timerAfter", "leave_timer", 2000), [
            block("setVarBoolean", "is_leaving", block("false")),
          ]),
        ],
      ),
    ],
  ),
]);

const drawRow = viewEvent("ListView", "plants_list", "onBindCustomView", [
  customBlock(showPictureNamed, rowValue("picture"), "row_picture"),
  block("setText", "row_name", rowValue("name")),
  block("setText", "row_place", rowValue("place")),
  block("addSourceDirectly", "row_level.setProgress(plan.level(_data.get(_position)));"),
  block("setVarInt", "days_left", block("asdNumber", "plan.daysLeft(_data.get(_position))")),
  within(
    block("ifElse", block("<", variable("days_left", "number"), 1)),
    [
      block("setText", "row_days", "today"),
      block("setTextColor", "row_days", colorCode("warning")),
    ],
    [
      within(
        block("ifElse", block("=", variable("days_left", "number"), 1)),
        [block("setText", "row_days", "tomorrow")],
        [
          block(
            "setText",
            "row_days",
            block(
              "stringJoin",
              block("stringJoin", "in ", wholeNumber(variable("days_left", "number"))),
              " days",
            ),
          ),
        ],
      ),
      block("setTextColor", "row_days", colorCode("water")),
    ],
  ),
  within(block("viewOnClick", "row_water"), [
    block("calendarGetNow", "now"),
    block("setListMap", "watered", wholeNumber(block("calendarGetTime", "now")), position, rowData),
    callMoreBlock(savePlants),
    callMoreBlock(showPlants, variable("chosen_place", "text")),
    block("vibratorAction", "vibration", 30),
  ]),
]);

const removePlant = viewEvent("ListView", "plants_list", "onItemLongClicked", [
  block("getMapInList", position, "shown_plants", "plant"),
  block(
    "dialogSetTitle",
    "question",
    block("stringJoin", block("stringJoin", "Remove ", block("mapGet", "plant", "name")), "?"),
  ),
  block("dialogSetMessage", "question", "Its notes and its watering plan are removed too."),
  within(block("dialogOkButton", "question", "Remove"), [
    block("addSourceDirectly", "plants.remove(plant);"),
    callMoreBlock(savePlants),
    callMoreBlock(showPlants, variable("chosen_place", "text")),
    block("doToast", "The plant was removed"),
  ]),
  within(block("dialogCancelButton", "question", "Keep"), []),
  block("dialogShow", "question"),
]);

export const mainScreen: SampleScreen = {
  screen: {
    name: "main",
    toolbar: true,
    drawer: true,
    fab: { resName: "ic_add", margin: 16 },
    orientation: "portrait",
  },
  layouts: { "main.xml": main, "plant_row.xml": plantRow, "_drawer_main.xml": drawer },
  logic: {
    variables: {
      plant: "map",
      chosen_place: "text",
      index: "number",
      thirsty: "number",
      days_left: "number",
      hour: "number",
      is_leaving: "boolean",
      "private WateringPlan plan = new WateringPlan()": "own",
    },
    lists: { plants: "map", shown_plants: "map" },
    components: [
      component("Intent", "page"),
      component("SharedPreferences", "storage", "plants"),
      component("Calendar", "now"),
      component("Timer", "leave_timer"),
      component("Dialog", "question"),
      component("Vibrator", "vibration"),
    ],
    moreBlocks: [loadPlants, addExample, savePlants, needsWater, showPlants],
    scripts: [
      start,
      activityEvent("onResume", [callMoreBlock(loadPlants), callMoreBlock(showPlants, "")]),
      goBack,
      viewEvent("FloatingActionButton", "_fab", "onClick", openScreen("EditActivity")),
      viewEvent("ListView", "plants_list", "onItemClicked", [
        block(
          "intentPutExtra",
          "page",
          "plant",
          block("getAtListMap", position, "id", "shown_plants"),
        ),
        ...openScreen("PlantActivity"),
      ]),
      removePlant,
      drawRow,
      ...FILTERS.map(({ id, place }) =>
        viewEvent("TextView", id, "onClick", [callMoreBlock(showPlants, place)]),
      ),
      drawerViewEvent("LinearLayout", "menu_plants", "onClick", [
        block("closeDrawer"),
        callMoreBlock(showPlants, ""),
      ]),
      drawerViewEvent("LinearLayout", "menu_tips", "onClick", [
        block("closeDrawer"),
        ...openScreen("TipsActivity"),
      ]),
      drawerViewEvent("LinearLayout", "menu_settings", "onClick", [
        block("closeDrawer"),
        ...openScreen("SettingsActivity"),
      ]),
    ],
  },
};
