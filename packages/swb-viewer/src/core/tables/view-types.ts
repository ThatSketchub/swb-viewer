/** The kinds of views that Sketchware has, with the number that a project saves for each one. */
export const ViewType = {
  LinearLayout: 0,
  RelativeLayout: 1,
  HorizontalScrollView: 2,
  Button: 3,
  TextView: 4,
  EditText: 5,
  ImageView: 6,
  WebView: 7,
  ProgressBar: 8,
  ListView: 9,
  Spinner: 10,
  CheckBox: 11,
  ScrollView: 12,
  Switch: 13,
  SeekBar: 14,
  CalendarView: 15,
  FloatingActionButton: 16,
  AdView: 17,
  MapView: 18,
  RadioButton: 19,
  RatingBar: 20,
  VideoView: 21,
  SearchView: 22,
  AutoCompleteTextView: 23,
  MultiAutoCompleteTextView: 24,
  GridView: 25,
  AnalogClock: 26,
  DatePicker: 27,
  TimePicker: 28,
  DigitalClock: 29,
  TabLayout: 30,
  ViewPager: 31,
  BottomNavigationView: 32,
  BadgeView: 33,
  PatternLockView: 34,
  WaveSideBar: 35,
  CardView: 36,
  CollapsingToolbarLayout: 37,
  TextInputLayout: 38,
  SwipeRefreshLayout: 39,
  RadioGroup: 40,
  MaterialButton: 41,
  SignInButton: 42,
  CircleImageView: 43,
  LottieAnimationView: 44,
  YoutubePlayerView: 45,
  OTPView: 46,
  CodeView: 47,
  RecyclerView: 48,
} as const;

const NAME_BY_TYPE = new Map<number, string>(
  Object.entries(ViewType).map(([name, type]) => [type, name]),
);

/** The class name for a type, or an empty string for a type that Sketchware does not know. */
export function viewClassName(type: number): string {
  return NAME_BY_TYPE.get(type) ?? "";
}

const CONTAINER_TYPES: ReadonlySet<number> = new Set([
  ViewType.LinearLayout,
  ViewType.RelativeLayout,
  ViewType.HorizontalScrollView,
  ViewType.ScrollView,
  ViewType.CardView,
  ViewType.CollapsingToolbarLayout,
  ViewType.TextInputLayout,
  ViewType.SwipeRefreshLayout,
  ViewType.RadioGroup,
]);

/** Whether views of this type can have other views inside. */
export function isContainerType(type: number): boolean {
  return CONTAINER_TYPES.has(type);
}
