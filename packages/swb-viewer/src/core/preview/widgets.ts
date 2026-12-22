/** Finds the widget for a view, by the name of its class. */
import { isContainerType, viewClassName } from "../tables/view-types";
import type { ViewNode } from "../types";
import type { Widget, WidgetInput } from "./widget";
import { bottomNavigation } from "./widgets/bottom-navigation";
import { button, toggleButton } from "./widgets/button";
import { calendarView, datePicker } from "./widgets/calendar";
import { checkBox, radioButton } from "./widgets/check-box";
import { chip } from "./widgets/chip";
import { circleImageView } from "./widgets/circle-image";
import { simpleClassName } from "./widgets/class-name";
import { analogClock, timePicker } from "./widgets/clocks";
import { extendedFloatingButton, floatingButton } from "./widgets/floating-button";
import { imageButton, imageView } from "./widgets/image";
import { signInButton, themedButton } from "./widgets/library-buttons";
import { gridView, listView, recyclerView, type ListItems, type ListWidget } from "./widgets/lists";
import { lottieView } from "./widgets/lottie";
import { materialButton } from "./widgets/material-button";
import { adSize, placeholder, smallBox, wideScreen } from "./widgets/placeholder";
import { emptyView, plainView } from "./widgets/plain-view";
import {
  circularIndicator,
  linearIndicator,
  loadingIndicator,
  progressBar,
  ratingBar,
} from "./widgets/progress";
import { searchView } from "./widgets/search";
import { rangeSlider, seekBar, slider } from "./widgets/slider";
import { badge, codeFields, codeView, patternLock, sideBar } from "./widgets/small-libraries";
import { spinner } from "./widgets/spinner";
import { materialSwitch, plainSwitch, switchMaterial } from "./widgets/switch";
import { tabLayout } from "./widgets/tabs";
import { chronometer, editText, textClock, textView } from "./widgets/text-view";

export type { ListItems };

const webView = placeholder("globe");
const mapView = placeholder("pin");
const adView = placeholder("megaphone", adSize);
const videoView = placeholder("play");
const youTubeView = placeholder("play", wideScreen);
const pager = placeholder("pages");
const cameraView = placeholder("camera");
const unknownView = placeholder("puzzle", smallBox);

const WIDGETS: ReadonlyMap<string, Widget> = new Map([
  ["TextView", textView],
  ["DigitalClock", textClock],
  ["TextClock", textClock],
  ["Chronometer", chronometer],
  ["EditText", editText],
  ["AutoCompleteTextView", editText],
  ["AppCompatAutoCompleteTextView", editText],
  ["MaterialAutoCompleteTextView", editText],
  ["MultiAutoCompleteTextView", editText],
  ["AppCompatMultiAutoCompleteTextView", editText],

  ["Button", button],
  ["ToggleButton", toggleButton],
  ["MaterialButton", materialButton],
  ["FloatingActionButton", floatingButton],
  ["ExtendedFloatingActionButton", extendedFloatingButton],
  ["SignInButton", signInButton],
  ["ThemedButton", themedButton],
  ["Chip", chip],
  ["CheckBox", checkBox],
  ["RadioButton", radioButton],
  ["Switch", plainSwitch],
  ["SwitchCompat", plainSwitch],
  ["SwitchMaterial", switchMaterial],
  ["MaterialSwitch", materialSwitch],

  ["ImageView", imageView],
  ["ImageButton", imageButton],
  ["CircleImageView", circleImageView],
  ["LottieAnimationView", lottieView],

  ["ProgressBar", progressBar],
  ["SpinKitView", progressBar],
  ["CircularProgressIndicator", circularIndicator],
  ["LinearProgressIndicator", linearIndicator],
  ["LoadingIndicator", loadingIndicator],
  ["SeekBar", seekBar],
  ["Slider", slider],
  ["RangeSlider", rangeSlider],
  ["RatingBar", ratingBar],

  ["ListView", listView],
  ["GridView", gridView],
  ["RecyclerView", recyclerView],
  ["Spinner", spinner],
  ["ViewPager", pager],
  ["ViewPager2", pager],

  ["TabLayout", tabLayout],
  ["TabItem", emptyView],
  ["BottomNavigationView", bottomNavigation],
  ["SearchView", searchView],

  ["CalendarView", calendarView],
  ["DatePicker", datePicker],
  ["TimePicker", timePicker],
  ["AnalogClock", analogClock],

  ["WebView", webView],
  ["MapView", mapView],
  ["AdView", adView],
  ["VideoView", videoView],
  ["PlayerView", videoView],
  ["YoutubePlayerView", youTubeView],
  ["YouTubePlayerView", youTubeView],
  ["PreviewView", cameraView],

  ["PatternLockView", patternLock],
  ["WaveSideBar", sideBar],
  ["OTPView", codeFields],
  ["BadgeView", badge],
  ["CodeView", codeView],
  ["CodeEditor", codeView],

  ["View", plainView],
  ["Space", emptyView],
]);

/** A class from another library often says in its name what it is. The first match counts. */
const WIDGETS_BY_ENDING: readonly (readonly [ending: string, widget: Widget])[] = [
  ["TextView", textView],
  ["EditText", editText],
  ["ImageView", imageView],
  ["ImageButton", imageButton],
  ["FloatingActionButton", floatingButton],
  ["RadioButton", radioButton],
  ["ToggleButton", toggleButton],
  ["Button", button],
  ["CheckBox", checkBox],
  ["Switch", plainSwitch],
  ["ProgressBar", progressBar],
  ["SeekBar", seekBar],
  ["RatingBar", ratingBar],
  ["Spinner", spinner],
  ["RecyclerView", recyclerView],
  ["ListView", listView],
  ["GridView", gridView],
  ["ViewPager", pager],
  ["WebView", webView],
  ["MapView", mapView],
  ["AdView", adView],
  ["VideoView", videoView],
  ["PlayerView", videoView],
  ["ScannerView", cameraView],
  ["BarcodeView", cameraView],
  ["CameraView", cameraView],
];

const CONTAINER_NAME =
  /(?:Layout|Group|ScrollView|CardView|Toolbar|NavigationView|BlurView|^include)$/i;

/** The widget that draws a view, or `null` for a view that holds other views. */
export function widgetFor(view: ViewNode): Widget | null {
  const name = simpleClassName(view);
  const known = WIDGETS.get(name);
  if (known) return known;
  if (CONTAINER_NAME.test(name)) return null;

  const similar = WIDGETS_BY_ENDING.find(([ending]) => name.endsWith(ending));
  if (similar) return similar[1];
  if (!isContainerType(view.type)) return WIDGETS.get(viewClassName(view.type)) ?? unknownView;
  return view.children.length > 0 ? null : unknownView;
}

/** The items that a list shows, or `null` for a view that is no list. */
export function listItemsOf(input: WidgetInput): ListItems | null {
  const widget = widgetFor(input.view);
  return widget && isList(widget) ? widget.items(input) : null;
}

function isList(widget: Widget): widget is ListWidget {
  return "items" in widget;
}
