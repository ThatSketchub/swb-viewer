/** The listeners of the views, by the class of the view. */
import { passedTo, type Listener } from "./listener";

const ADAPTER_VIEW = ["android.widget.AdapterView"];

/** The field that holds the controller of a map. */
const mapController = (id: string) => `_${id.replace("binding.", "")}_controller`;

const CLICK = passedTo(
  "setOnClickListener",
  "View.OnClickListener",
  ["onClick"],
  ["android.view.View"],
);
const LONG_CLICK = passedTo("setOnLongClickListener", "View.OnLongClickListener", [" onLongClick"]);
const TEXT = passedTo(
  "addTextChangedListener",
  "TextWatcher",
  ["onTextChanged", "beforeTextChanged", "afterTextChanged"],
  ["android.text.Editable", "android.text.TextWatcher"],
);
const CHECK = passedTo(
  "setOnCheckedChangeListener",
  "CompoundButton.OnCheckedChangeListener",
  ["onCheckedChange"],
  ["android.widget.CompoundButton"],
);
const RATING = passedTo("setOnRatingBarChangeListener", "RatingBar.OnRatingBarChangeListener", [
  "onRatingChanged",
]);
const TIME = passedTo("setOnTimeChangedListener", "TimePicker.OnTimeChangedListener", [
  "onTimeChanged",
]);
const DATE: Listener = {
  events: ["onDateChanged"],
  open: (id) =>
    [
      "Calendar _calendar = Calendar.getInstance();",
      `${id}.init(_calendar.get(Calendar.YEAR), _calendar.get(Calendar.MONTH), _calendar.get(Calendar.DAY_OF_MONTH), new DatePicker.OnDateChangedListener() {`,
    ].join("\n"),
  close: () => "});",
  imports: [],
};
const SEEK = passedTo("setOnSeekBarChangeListener", "SeekBar.OnSeekBarChangeListener", [
  "onProgressChanged",
  "onStartTrackingTouch",
  "onStopTrackingTouch",
]);
const CALENDAR = passedTo("setOnDateChangeListener", "CalendarView.OnDateChangeListener", [
  "onDateChange",
]);
const SEARCH = passedTo("setOnQueryTextListener", "SearchView.OnQueryTextListener", [
  "onQueryTextSubmit",
  "onQueryTextChanged",
]);
const REFRESH = passedTo("setOnRefreshListener", "SwipeRefreshLayout.OnRefreshListener", [
  "onSwipeRefreshLayout",
]);
const ITEM_SELECTED = passedTo(
  "setOnItemSelectedListener",
  "AdapterView.OnItemSelectedListener",
  ["onItemSelected", "onNothingSelected"],
  ADAPTER_VIEW,
);
const ITEM_CLICK = passedTo(
  "setOnItemClickListener",
  "AdapterView.OnItemClickListener",
  ["onItemClicked"],
  ADAPTER_VIEW,
);
const ITEM_LONG_CLICK = passedTo(
  "setOnItemLongClickListener",
  "AdapterView.OnItemLongClickListener",
  ["onItemLongClicked"],
  ADAPTER_VIEW,
);
const SCROLL = passedTo("setOnScrollListener", "AbsListView.OnScrollListener", [
  "onScrollChanged",
  "onScrolled",
]);
const RECYCLER_SCROLL = passedTo("addOnScrollListener", "RecyclerView.OnScrollListener", [
  "onRecyclerScrollChanged",
  "onRecyclerScrolled",
]);
const PAGE = passedTo("addOnPageChangeListener", "ViewPager.OnPageChangeListener", [
  "onPageScrolled",
  "onPageSelected",
  "onPageChanged",
]);
const TAB = passedTo("addOnTabSelectedListener", "TabLayout.OnTabSelectedListener", [
  "onTabSelected",
  "onTabUnselected",
  "onTabReselected",
]);
const NAVIGATION = passedTo(
  "setOnNavigationItemSelectedListener",
  "BottomNavigationView.OnNavigationItemSelectedListener",
  ["onNavigationItemSelected"],
);
const WEB_PAGE = passedTo(
  "setWebViewClient",
  "WebViewClient",
  ["onPageStarted", "onPageFinished"],
  ["android.webkit.WebViewClient"],
);
const VIDEO = [
  passedTo("setOnPreparedListener", "MediaPlayer.OnPreparedListener", ["onPrepared"]),
  passedTo("setOnErrorListener", "MediaPlayer.OnErrorListener", ["onError"]),
  passedTo("setOnCompletionListener", "MediaPlayer.OnCompletionListener", ["onCompletion"]),
];
const PATTERN_LOCK = passedTo("addPatternLockListener", "PatternLockViewListener", [
  "onPatternLockStarted",
  "onPatternLockProgress",
  "onPatternLockComplete",
  "onPatternLockCleared",
]);
const LETTER = passedTo("setOnLetterSelectedListener", "WaveSideBar.OnLetterSelectedListener", [
  "onLetterSelected",
]);
const BANNER_AD = passedTo(
  "setAdListener",
  "AdListener",
  [
    "onBannerAdLoaded",
    "onBannerAdFailedToLoad",
    "onBannerAdOpened",
    "onBannerAdClicked",
    "onBannerAdClosed",
  ],
  ["com.google.android.gms.ads.AdListener", "com.google.android.gms.ads.LoadAdError"],
);
const MAP: readonly Listener[] = [
  {
    events: ["onMapReady"],
    open: (id) =>
      [
        `${mapController(id)} = new GoogleMapController(${id}, new OnMapReadyCallback() {`,
        "@Override",
        "public void onMapReady(GoogleMap _googleMap) {",
        `${mapController(id)}.setGoogleMap(_googleMap);`,
      ].join("\n"),
    close: () => "}\n});",
    imports: ["com.google.android.gms.maps.OnMapReadyCallback"],
  },
  {
    events: ["onMarkerClicked"],
    open: (id) =>
      `${mapController(id)}.setOnMarkerClickListener(new GoogleMap.OnMarkerClickListener() {`,
    close: () => "});",
    imports: ["com.google.android.gms.maps.GoogleMap"],
  },
];

const CLICKABLE = [LONG_CLICK, CLICK];
const TEXT_FIELD = [...CLICKABLE, TEXT];
const CHECKABLE = [...CLICKABLE, CHECK];

/** By the class of the view. Other views have no events. */
const VIEW_LISTENERS: Record<string, readonly Listener[]> = {
  LinearLayout: CLICKABLE,
  RelativeLayout: CLICKABLE,
  CardView: CLICKABLE,
  TextView: CLICKABLE,
  Button: CLICKABLE,
  MaterialButton: CLICKABLE,
  SignInButton: CLICKABLE,
  FloatingActionButton: CLICKABLE,
  ImageView: CLICKABLE,
  CircleImageView: CLICKABLE,
  LottieAnimationView: CLICKABLE,
  YoutubePlayerView: CLICKABLE,
  BadgeView: CLICKABLE,
  AnalogClock: CLICKABLE,
  DigitalClock: CLICKABLE,
  OTPView: CLICKABLE,
  EditText: TEXT_FIELD,
  AutoCompleteTextView: TEXT_FIELD,
  MultiAutoCompleteTextView: TEXT_FIELD,
  CheckBox: CHECKABLE,
  RadioButton: CHECKABLE,
  Switch: CHECKABLE,
  RatingBar: [RATING, ...CLICKABLE],
  TimePicker: [TIME, ...CLICKABLE],
  DatePicker: [DATE, ...CLICKABLE],
  SeekBar: [SEEK],
  CalendarView: [CALENDAR],
  SearchView: [SEARCH],
  SwipeRefreshLayout: [REFRESH],
  Spinner: [ITEM_SELECTED],
  ListView: [SCROLL, ITEM_CLICK, ITEM_LONG_CLICK],
  GridView: [
    // Sketchware Pro does not add the import that it adds for a list.
    { ...ITEM_CLICK, imports: [] },
    { ...ITEM_LONG_CLICK, imports: [] },
  ],
  RecyclerView: [RECYCLER_SCROLL],
  ViewPager: [PAGE],
  TabLayout: [TAB],
  BottomNavigationView: [NAVIGATION],
  WebView: [WEB_PAGE],
  VideoView: VIDEO,
  MapView: MAP,
  AdView: [BANNER_AD],
  PatternLockView: [PATTERN_LOCK],
  WaveSideBar: [LETTER],
};

const LISTENERS_BY_VIEW_CLASS = new Map(Object.entries(VIEW_LISTENERS));

/** Views whose listeners are always there, also when no event uses them. */
const VIEWS_THAT_ALWAYS_LISTEN: ReadonlySet<string> = new Set(["WebView", "MapView"]);

/** The listeners that a view of this class can have. */
export function listenersOfView(className: string): readonly Listener[] {
  return LISTENERS_BY_VIEW_CLASS.get(className) ?? [];
}

/** Whether the listeners are there even when no event uses them. */
export function viewAlwaysListens(className: string): boolean {
  return VIEWS_THAT_ALWAYS_LISTEN.has(className);
}
