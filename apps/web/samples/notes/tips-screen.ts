/** Tips from the internet, or the ones in the app when the phone is offline. */
import {
  argument,
  block,
  callMoreBlock,
  component,
  componentEvent,
  customBlock,
  Gravity,
  MATCH_PARENT,
  moreBlock,
  onCreate,
  otherBlock,
  view,
  viewEvent,
  within,
} from "../../../../packages/swb-viewer/test/support/build-swb.ts";
import type { SampleScreen } from "../tools/screen.ts";
import { on, textIn } from "./colors.ts";
import { ifOnline } from "./custom-blocks.ts";

const tips = [
  view("TextView", "tips_text", {
    width: MATCH_PARENT,
    text: "@string/tips_intro",
    textSize: 16,
    padding: 16,
    ...textIn("ink"),
    ...on("leaf_light"),
  }),
  view("ProgressBar", "loading", {
    width: 40,
    height: 40,
    margin: 16,
    layoutGravity: Gravity.centerHorizontal,
  }),
  view("RecyclerView", "tips_list", {
    width: MATCH_PARENT,
    height: MATCH_PARENT,
    customView: "tip_row",
  }),
];

const tipRow = [
  view("RelativeLayout", "tip_box", { width: MATCH_PARENT, padding: 16, ...on("card") }, [
    view("ImageView", "tip_picture", {
      width: 40,
      height: 40,
      padding: 6,
      marginRight: 12,
      resName: "ic_leaf",
      scaleType: "FIT_CENTER",
      ...on("leaf_light"),
      parentAttributes: {
        "android:layout_alignParentLeft": "true",
        "android:layout_alignParentTop": "true",
      },
    }),
    view("TextView", "tip_title", {
      width: MATCH_PARENT,
      text: "Check the soil first",
      textSize: 16,
      textType: 1,
      ...textIn("ink"),
      parentAttributes: {
        "android:layout_toRightOf": "tip_picture",
        "android:layout_alignTop": "tip_picture",
      },
    }),
    view("TextView", "tip_text", {
      width: MATCH_PARENT,
      text: "Push a finger into the soil. Water the plant when the soil is dry.",
      textSize: 14,
      marginTop: 4,
      ...textIn("ink_light"),
      parentAttributes: {
        "android:layout_below": "tip_title",
        "android:layout_alignLeft": "tip_title",
      },
    }),
    view("TextView", "tip_more", {
      text: "Read more",
      textSize: 14,
      textType: 1,
      paddingTop: 8,
      ...textIn("leaf"),
      parentAttributes: {
        "android:layout_below": "tip_text",
        "android:layout_alignParentRight": "true",
      },
    }),
  ]),
  view("LinearLayout", "tip_line", { width: MATCH_PARENT, height: 1, ...on("line") }),
];

// ---------------------------------------------------------------------------------------------
// The blocks

const OWN_TIPS = [
  ["Check the soil first", "Push a finger into the soil. Water the plant when the soil is dry."],
  ["Turn the pot", "Turn the pot a little every week, so that all sides get light."],
  ["Clean the leaves", "Wipe the dust off large leaves with a damp cloth."],
] as const;

const showTips = moreBlock("showTips", [
  block("setVisible", "loading", "GONE"),
  block("recyclerSetCustomViewData", "tips_list", "tips"),
]);

const addTip = moreBlock("addTip %s.title %s.text", [
  block("addListMap", "title", argument("title", "text"), "tips"),
  block(
    "setListMap",
    "text",
    argument("text", "text"),
    block("-", block("lengthList", "tips"), 1),
    "tips",
  ),
]);

const showOwnTips = moreBlock("showOwnTips", [
  block("clearList", "tips"),
  ...OWN_TIPS.map(([title, text]) => callMoreBlock(addTip, title, text)),
  callMoreBlock(showTips),
]);

const loadTips = moreBlock("loadTips", [
  block("setVisible", "loading", "VISIBLE"),
  block("mapCreateNew", "headers"),
  block("mapPut", "headers", "Accept", "application/json"),
  block("requestnetworkSetHeaders", "tips_request", "headers"),
  block(
    "requestnetworkStartRequestNetwork",
    "tips_request",
    "GET",
    "https://example.com/plant-tips.json",
    "tips",
  ),
]);

const tipData = otherBlock({ opCode: "getArg", spec: "data", type: "l", typeName: "List Map" });
const tipValue = (key: string) =>
  block("getAtListMap", argument("position", "number"), key, tipData);

export const tipsScreen: SampleScreen = {
  screen: { name: "tips", toolbar: true, orientation: "portrait" },
  layouts: { "tips.xml": tips, "tip_row.xml": tipRow },
  logic: {
    variables: { headers: "map" },
    lists: { tips: "map" },
    components: [component("RequestNetwork", "tips_request"), component("Intent", "browser")],
    moreBlocks: [loadTips, showTips, addTip, showOwnTips],
    scripts: [
      onCreate([
        block("setTitle", "Tips"),
        block("recyclerSetLayoutManager", "tips_list"),
        within(
          customBlock(ifOnline),
          [callMoreBlock(loadTips)],
          [
            block("doToast", "You are offline. These tips are part of the app."),
            callMoreBlock(showOwnTips),
          ],
        ),
      ]),
      componentEvent("RequestNetwork", "tips_request", "onResponse", [
        within(block("if", block("stringEquals", argument("tag", "text"), "tips")), [
          within(
            block("tryCatch"),
            [block("strToListMap", argument("response", "text"), "tips"), callMoreBlock(showTips)],
            [callMoreBlock(showOwnTips)],
          ),
        ]),
      ]),
      componentEvent("RequestNetwork", "tips_request", "onErrorResponse", [
        callMoreBlock(showOwnTips),
        within(
          block("showSnackbar", "tips_list", "The new tips could not be loaded", "Try again"),
          [callMoreBlock(loadTips)],
        ),
      ]),
      viewEvent("RecyclerView", "tips_list", "onBindCustomView", [
        block("setText", "tip_title", tipValue("title")),
        block("setText", "tip_text", tipValue("text")),
        within(block("viewOnClick", "tip_more"), [
          block("intentSetAction", "browser", "ACTION_VIEW"),
          block("intentSetData", "browser", "https://example.com/plants"),
          block("startActivity", "browser"),
        ]),
      ]),
    ],
  },
};
