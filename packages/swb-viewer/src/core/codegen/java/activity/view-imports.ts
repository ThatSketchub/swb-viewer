/** The imports for the class of a view. */
import { inPackage } from "./java-package";

const MATERIAL = "com.google.android.material";
const RECYCLER = "androidx.recyclerview.widget";
const PAGER = "androidx.viewpager.widget";
const YOUTUBE = "com.pierfrancescosoffritti.androidyoutubeplayer.core.player";

/** Classes that come from Android's own package for views. */
const ANDROID_WIDGETS = [
  "LinearLayout",
  "ScrollView",
  "HorizontalScrollView",
  "TextView",
  "Button",
  "ImageView",
  "EditText",
  "CompoundButton",
  "CheckBox",
  "Switch",
  "SeekBar",
  "CalendarView",
  "ProgressBar",
];

const IMPORTS_BY_CLASS: Record<string, readonly string[]> = {
  ...Object.fromEntries(
    ANDROID_WIDGETS.map((className) => [className, inPackage("android.widget", className)]),
  ),
  Spinner: inPackage("android.widget", "Spinner", "ArrayAdapter"),
  ListView: inPackage("android.widget", "ListView", "ArrayAdapter", "BaseAdapter"),
  RecyclerView: inPackage(
    RECYCLER,
    "*",
    "RecyclerView",
    "RecyclerView.Adapter",
    "RecyclerView.ViewHolder",
  ),
  ViewPager: inPackage(
    PAGER,
    "ViewPager",
    "PagerAdapter",
    "ViewPager.OnPageChangeListener",
    "ViewPager.OnAdapterChangeListener",
  ),
  CardView: ["androidx.cardview.widget.CardView"],
  SwipeRefreshLayout: inPackage(
    "androidx.swiperefreshlayout.widget",
    "SwipeRefreshLayout",
    "SwipeRefreshLayout.OnRefreshListener",
  ),
  DrawerLayout: [
    "androidx.core.view.GravityCompat",
    "androidx.drawerlayout.widget.DrawerLayout",
    "androidx.appcompat.app.ActionBarDrawerToggle",
  ],

  // Material Components
  FloatingActionButton: [`${MATERIAL}.floatingactionbutton.FloatingActionButton`],
  CollapsingToolbarLayout: [`${MATERIAL}.appbar.CollapsingToolbarLayout`],
  BottomSheetDialog: [`${MATERIAL}.bottomsheet.BottomSheetDialog`],
  MaterialButton: [`${MATERIAL}.button.*`],
  MaterialCardView: [`${MATERIAL}.card.*`],
  Chip: [`${MATERIAL}.chip.*`],
  TextInputLayout: [`${MATERIAL}.textfield.*`],
  TextInputEditText: [`${MATERIAL}.textfield.*`],
  TabLayout: inPackage(`${MATERIAL}.tabs`, "TabLayout", "TabLayout.OnTabSelectedListener"),
  NavigationView: inPackage(
    `${MATERIAL}.navigation`,
    "NavigationView",
    "NavigationView.OnNavigationItemSelectedListener",
  ),
  BottomNavigationView: inPackage(
    `${MATERIAL}.bottomnavigation`,
    "BottomNavigationView",
    "BottomNavigationView.OnNavigationItemSelectedListener",
  ),

  // Web pages and Google services
  WebView: inPackage("android.webkit", "WebView", "WebSettings"),
  AdView: inPackage("com.google.android.gms.ads", "AdView", "AdRequest"),
  SignInButton: ["com.google.android.gms.common.SignInButton"],
  MapView: [
    ...inPackage("com.google.android.gms.maps", "MapView", "GoogleMap", "OnMapReadyCallback"),
    ...inPackage("com.google.android.gms.maps.model", "Marker", "BitmapDescriptorFactory"),
  ],

  // Libraries that Sketchware Pro brings along
  LottieAnimationView: ["com.airbnb.lottie.*"],
  CircleImageView: ["de.hdodenhof.circleimageview.*"],
  OTPView: ["affan.ahmad.otp.*"],
  WaveSideBar: inPackage("com.sayuti.lib", "WaveSideBar", "WaveSideBar.OnLetterSelectedListener"),
  PatternLockView: inPackage(
    "com.andrognito.patternlockview",
    "PatternLockView",
    "utils.*",
    "listener.*",
  ),
  CodeView: inPackage(
    "br.tiagohm.codeview",
    "CodeView",
    "Theme",
    "Language",
    "CodeView.OnHighlightListener",
  ),
  YouTubePlayerView: inPackage(
    YOUTUBE,
    "views.*",
    "listeners.AbstractYouTubePlayerListener",
    "utils.YouTubePlayerUtils",
    "views.YouTubePlayerView",
    "YouTubePlayer",
    "listeners.YouTubePlayerFullScreenListener",
  ),
};

const BY_CLASS = new Map(Object.entries(IMPORTS_BY_CLASS));

/** `fullName` is the class that the author picked. It is empty when there is none. */
export function importsForView(className: string, fullName: string): readonly string[] {
  return BY_CLASS.get(className) ?? (fullName.includes(".") ? [fullName] : []);
}
