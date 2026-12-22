/** Views: what they show, how they look, and what they do when they are clicked. */
import { withoutMarks } from "../../marks";
import {
  lines,
  pictureName,
  unlessEmpty,
  type BlockCode,
  type BlockCodeTable,
  type BlockContext,
} from "./block-code";

/** The number that Android has for a style of the letters. */
const TEXT_STYLES: ReadonlyMap<string, string> = new Map([
  ["normal", "0"],
  ["bold", "1"],
  ["italic", "2"],
  ["bold|italic", "3"],
]);

export const VIEW_BLOCKS: BlockCodeTable = {
  viewOnClick: ([view], { inside }) =>
    lines(
      `${view}.setOnClickListener(new View.OnClickListener() {`,
      "@Override",
      "public void onClick(View _view) {",
      inside,
      "}",
      "});",
    ),

  setEnable: ([view, isOn]) => `${view}.setEnabled(${isOn});`,
  getEnable: ([view]) => `${view}.isEnabled()`,
  setClickable: ([view, isOn]) => `${view}.setClickable(${isOn});`,
  setVisible: ([view, visibility]) => `${view}.setVisibility(View.${visibility});`,
  requestFocus: ([view]) => `${view}.requestFocus();`,
  setBgColor: ([view, color]) => `${view}.setBackgroundColor(${color});`,
  setBgResource: ([view, picture]) => `${view}.setBackgroundResource(${backgroundOf(picture)});`,

  setRotate: ([view, degrees]) => `${view}.setRotation((float)(${degrees}));`,
  getRotate: ([view]) => `${view}.getRotation()`,
  setAlpha: setFraction("setAlpha"),
  getAlpha: ([view]) => `${view}.getAlpha()`,
  setTranslationX: setFraction("setTranslationX"),
  getTranslationX: ([view]) => `${view}.getTranslationX()`,
  setTranslationY: setFraction("setTranslationY"),
  getTranslationY: ([view]) => `${view}.getTranslationY()`,
  setScaleX: setFraction("setScaleX"),
  getScaleX: ([view]) => `${view}.getScaleX()`,
  setScaleY: setFraction("setScaleY"),
  getScaleY: ([view]) => `${view}.getScaleY()`,
  getLocationX: ([view]) => `SketchwareUtil.getLocationX(${view})`,
  getLocationY: ([view]) => `SketchwareUtil.getLocationY(${view})`,

  setText: ([view, text]) => `${view}.setText(${text});`,
  getText: ([view]) => `${view}.getText().toString()`,
  setTextColor: ([view, color]) => `${view}.setTextColor(${color});`,
  setTypeface: ([view, font, style]) => {
    const typeface =
      withoutMarks(font) === "default_font"
        ? "Typeface.DEFAULT"
        : `Typeface.createFromAsset(getAssets(),"fonts/${font}.ttf")`;
    return `${view}.setTypeface(${typeface}, ${TEXT_STYLES.get(withoutMarks(style)) ?? ""});`;
  },
  setHint: ([view, text]) => `${view}.setHint(${text});`,
  setHintTextColor: ([view, color]) => `${view}.setHintTextColor(${color});`,

  setImage: ([view, picture]) =>
    `${view}.setImageResource(R.drawable.${pictureName(picture).toLowerCase()});`,
  setColorFilter: ([view, color]) => `${view}.setColorFilter(${color}, PorterDuff.Mode.MULTIPLY);`,
  setImageFilePath: ([view, path]) =>
    unlessEmpty(
      [path],
      `${view}.setImageBitmap(FileUtil.decodeSampleBitmapFromPath(${path}, 1024, 1024));`,
    ),
  setImageUrl: ([view, address]) =>
    unlessEmpty(
      [address],
      `Glide.with(getApplicationContext()).load(Uri.parse(${address})).into(${view});`,
    ),

  setChecked: ([view, isOn]) => `${view}.setChecked(${isOn});`,
  getChecked: ([view]) => `${view}.isChecked()`,
  // The generated code of these two has no semicolon in Sketchware Pro either.
  setThumbResource: ([view, picture]) =>
    `${view}.setThumbResource(R.drawable.${pictureName(picture).toLowerCase()})`,
  setTrackResource: ([view, picture]) =>
    `${view}.setTrackResource(R.drawable.${pictureName(picture).toLowerCase()})`,
  seekBarSetProgress: ([view, value]) => `${view}.setProgress((int)${value});`,
  seekBarGetProgress: ([view]) => `${view}.getProgress()`,
  seekBarSetMax: ([view, value]) => `${view}.setMax((int)${value});`,
  seekBarGetMax: ([view]) => `${view}.getMax()`,
  progressBarSetIndeterminate: ([view, isOn]) => `${view}.setIndeterminate(${isOn});`,

  calendarViewGetDate: ([view]) => `${view}.getDate()`,
  calendarViewSetDate: ([view, time]) => `${view}.setDate((long)(${time}), true, true);`,
  calendarViewSetMinDate: ([view, time]) => `${view}.setMinDate((long)(${time}));`,
  // The name of this block really is spelled like this.
  calnedarViewSetMaxDate: ([view, time]) => `${view}.setMaxDate((long)(${time}));`,

  fabIcon: ([picture], context) =>
    `${ownView("Fab", context)}.setImageResource(R.drawable.${pictureName(picture)});`,
  fabSize: ([size], context) =>
    `${ownView("Fab", context)}.setSize(FloatingActionButton.SIZE_${size});`,
  fabVisibility: ([action], context) => `${ownView("Fab", context)}.${action}();`,
  isDrawerOpen: drawer("isDrawerOpen(GravityCompat.START)"),
  openDrawer: drawer("openDrawer(GravityCompat.START);"),
  closeDrawer: drawer("closeDrawer(GravityCompat.START);"),
};

function setFraction(method: string): BlockCode {
  return ([view, value]) => `${view}.${method}((float)(${value}));`;
}

function backgroundOf(picture: string): string {
  return withoutMarks(picture) === "NONE" ? "0" : `R.drawable.${pictureName(picture)}`;
}

/** The floating button and the drawer, which Sketchware Pro adds to a screen by itself. */
function ownView(name: "Fab" | "Drawer", { scope }: BlockContext): string {
  return scope.facts.usesViewBinding ? `binding.${name}` : `_${name.toLowerCase()}`;
}

/** There is no code when the activity has no drawer. */
function drawer(call: string): BlockCode {
  return (_, context) => {
    const { facts, className } = context.scope;
    return facts.activities.get(className)?.hasDrawer
      ? `${ownView("Drawer", context)}.${call}`
      : "";
  };
}
