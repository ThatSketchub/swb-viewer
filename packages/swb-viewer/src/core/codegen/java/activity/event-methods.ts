/** The Java methods around the scripts of events. */
import { canEndWithoutReturn } from "./fallback-return";

interface EventMethod {
  /** The line that declares the method. */
  signature: string;
  /**
   * Statements in front of the script. They set the variables that the value blocks of the event use,
   * such as `_position`. `owner` is the component that has the event.
   */
  before?: readonly string[] | ((owner: string) => readonly string[]);
  /** Statements behind the script. */
  after?: readonly string[];
  /** What the method returns in the cases that the script does not cover. */
  otherwise?: string;
}

const SUCCESS = "final boolean _success = _param1.isSuccessful();";
const ERROR_OF_TASK =
  'final String _errorMessage = _param1.getException() != null ? _param1.getException().getMessage() : "";';

const FIREBASE_CHILD = [
  "GenericTypeIndicator<HashMap<String, Object>> _ind = new GenericTypeIndicator<HashMap<String, Object>>() {};",
  "final String _childKey = _param1.getKey();",
  "final HashMap<String, Object> _childValue = _param1.getValue(_ind);",
];

const TRANSFER_PROGRESS =
  "double _progressValue = (100.0 * _param1.getBytesTransferred()) / _param1.getTotalByteCount();";

const ACCOUNT_CHANGED: EventMethod = {
  signature: "public void onComplete(Task<Void> _param1)",
  before: [SUCCESS, ERROR_OF_TASK],
};

const SIGNED_IN: EventMethod = {
  signature: "public void onComplete(Task<AuthResult> _param1)",
  before: [SUCCESS, ERROR_OF_TASK],
};

const SIGNED_IN_WITH_CREDENTIAL: EventMethod = {
  signature: "public void onComplete(Task<AuthResult> task)",
  before: [
    "final boolean _success = task.isSuccessful();",
    'final String _errorMessage = task.getException() != null ? task.getException().getMessage() : "";',
  ],
};

const AD_NOT_LOADED: EventMethod = {
  signature: "public void onAdFailedToLoad(LoadAdError _param1)",
  before: [
    "final int _errorCode = _param1.getCode();",
    "final String _errorMessage = _param1.getMessage();",
  ],
};

const TAB_POSITION = ["final int _position = tab.getPosition();"];

const SPEECH_ERRORS = [
  ["ERROR_AUDIO", "audio error"],
  ["ERROR_SPEECH_TIMEOUT", "speech timeout"],
  ["ERROR_NO_MATCH", "speech no match"],
  ["ERROR_RECOGNIZER_BUSY", "recognizer busy"],
  ["ERROR_INSUFFICIENT_PERMISSIONS", "recognizer insufficient permissions"],
];

/** By the name of the event in a project. All of these methods override one of a class or listener. */
const EVENT_METHODS: Record<string, EventMethod> = {
  // The activity
  onBackPressed: { signature: "public void onBackPressed()" },
  onPostCreate: {
    signature: "protected void onPostCreate(Bundle _savedInstanceState)",
    before: ["super.onPostCreate(_savedInstanceState);"],
  },
  onStart: { signature: "public void onStart()", before: ["super.onStart();"] },
  onResume: { signature: "public void onResume()", before: ["super.onResume();"] },
  onPause: { signature: "public void onPause()", before: ["super.onPause();"] },
  onStop: { signature: "public void onStop()", before: ["super.onStop();"] },
  onDestroy: { signature: "public void onDestroy()", before: ["super.onDestroy();"] },
  onSaveInstanceState: {
    signature: "protected void onSaveInstanceState(Bundle outState)",
    after: ["super.onSaveInstanceState(outState);"],
  },
  onRestoreInstanceState: {
    signature: "protected void onRestoreInstanceState(Bundle savedInstanceState)",
    after: ["super.onRestoreInstanceState(savedInstanceState);"],
  },
  onCreateOptionsMenu: {
    signature: "public boolean onCreateOptionsMenu(Menu menu)",
    after: ["return super.onCreateOptionsMenu(menu);"],
  },
  onOptionsItemSelected: {
    signature: "public boolean onOptionsItemSelected(MenuItem item)",
    before: [
      "final int _id = item.getItemId();",
      "final String _title = (String) item.getTitle();",
    ],
    after: ["return super.onOptionsItemSelected(item);"],
  },
  onCreateContextMenu: {
    signature:
      "public void onCreateContextMenu(ContextMenu menu, View view, ContextMenu.ContextMenuInfo menuInfo)",
    after: ["super.onCreateContextMenu(menu, view, menuInfo);"],
  },
  onContextItemSelected: {
    signature: "public boolean onContextItemSelected(MenuItem item)",
    after: ["return super.onContextItemSelected(item);"],
  },

  // Any view
  onClick: { signature: "public void onClick(View _view)" },
  // The name of this event really begins with a space.
  " onLongClick": { signature: "public boolean onLongClick(View _view)", after: ["return true;"] },

  // CheckBox, Switch, EditText and SeekBar
  onCheckedChange: {
    signature: "public void onCheckedChanged(CompoundButton _param1, boolean _param2)",
    before: ["final boolean _isChecked = _param2;"],
  },
  onTextChanged: {
    signature:
      "public void onTextChanged(CharSequence _param1, int _param2, int _param3, int _param4)",
    before: ["final String _charSeq = _param1.toString();"],
  },
  beforeTextChanged: {
    signature:
      "public void beforeTextChanged(CharSequence _param1, int _param2, int _param3, int _param4)",
  },
  afterTextChanged: { signature: "public void afterTextChanged(Editable _param1)" },
  onProgressChanged: {
    signature: "public void onProgressChanged(SeekBar _param1, int _param2, boolean _param3)",
    before: ["final int _progressValue = _param2;"],
  },
  onStartTrackingTouch: { signature: "public void onStartTrackingTouch(SeekBar _param1)" },
  onStopTrackingTouch: { signature: "public void onStopTrackingTouch(SeekBar _param2)" },

  // RatingBar, SearchView and SwipeRefreshLayout
  onRatingChanged: {
    signature: "public void onRatingChanged(RatingBar _ratingBar, float _value, boolean _fromUser)",
  },
  onQueryTextSubmit: {
    signature: "public boolean onQueryTextSubmit(String _charSeq)",
    after: ["return true;"],
  },
  onQueryTextChanged: {
    signature: "public boolean onQueryTextChange(String _charSeq)",
    after: ["return true;"],
  },
  onSwipeRefreshLayout: { signature: "public void onRefresh()" },

  // Spinner, ListView, GridView and RecyclerView
  onItemSelected: {
    signature:
      "public void onItemSelected(AdapterView<?> _param1, View _param2, int _param3, long _param4)",
    before: ["final int _position = _param3;"],
  },
  onNothingSelected: { signature: "public void onNothingSelected(AdapterView<?> _param1)" },
  onItemClicked: {
    signature:
      "public void onItemClick(AdapterView<?> _param1, View _param2, int _param3, long _param4)",
    before: ["final int _position = _param3;"],
  },
  onItemLongClicked: {
    signature:
      "public boolean onItemLongClick(AdapterView<?> _param1, View _param2, int _param3, long _param4)",
    before: ["final int _position = _param3;"],
    after: ["return true;"],
  },
  onScrollChanged: {
    signature: "public void onScrollStateChanged(AbsListView abs, int _scrollState)",
  },
  onScrolled: {
    signature:
      "public void onScroll(AbsListView abs, int _firstVisibleItem, int _visibleItemCount, int _totalItemCount)",
  },
  onRecyclerScrollChanged: {
    signature: "public void onScrollStateChanged(RecyclerView recyclerView, int _scrollState)",
    before: ["super.onScrollStateChanged(recyclerView, _scrollState);"],
  },
  onRecyclerScrolled: {
    signature: "public void onScrolled(RecyclerView recyclerView, int _offsetX, int _offsetY)",
    before: ["super.onScrolled(recyclerView, _offsetX, _offsetY);"],
  },

  // CalendarView, DatePicker and TimePicker
  onDateChange: {
    signature:
      "public void onSelectedDayChange(CalendarView _param1, int _param2, int _param3, int _param4)",
    before: [
      "final int _year = _param2;",
      "final int _month = _param3;",
      "final int _day = _param4;",
    ],
  },
  onDateChanged: {
    signature: "public void onDateChanged(DatePicker _datePicker, int _year, int _month, int _day)",
  },
  onTimeChanged: {
    signature: "public void onTimeChanged(TimePicker _timePicker, int _hour, int _minute)",
  },

  // ViewPager, TabLayout and BottomNavigationView
  onPageScrolled: {
    signature:
      "public void onPageScrolled(int _position, float _positionOffset, int _positionOffsetPixels)",
  },
  onPageSelected: { signature: "public void onPageSelected(int _position)" },
  onPageChanged: { signature: "public void onPageScrollStateChanged(int _scrollState)" },
  onTabSelected: {
    signature: "public void onTabSelected(TabLayout.Tab tab)",
    before: TAB_POSITION,
  },
  onTabUnselected: {
    signature: "public void onTabUnselected(TabLayout.Tab tab)",
    before: TAB_POSITION,
  },
  onTabReselected: {
    signature: "public void onTabReselected(TabLayout.Tab tab)",
    before: TAB_POSITION,
  },
  onNavigationItemSelected: {
    signature: "public boolean onNavigationItemSelected(MenuItem item)",
    before: ["final int _itemId = item.getItemId();"],
    after: ["return true;"],
  },

  // WebView, VideoView and MapView
  onPageStarted: {
    signature: "public void onPageStarted(WebView _param1, String _param2, Bitmap _param3)",
    before: ["final String _url = _param2;"],
    after: ["super.onPageStarted(_param1, _param2, _param3);"],
  },
  onPageFinished: {
    signature: "public void onPageFinished(WebView _param1, String _param2)",
    before: ["final String _url = _param2;"],
    after: ["super.onPageFinished(_param1, _param2);"],
  },
  onPrepared: { signature: "public void onPrepared(MediaPlayer _mediaPlayer)" },
  onError: {
    signature: "public boolean onError(MediaPlayer _mediaPlayer, int _what, int _extra)",
    after: ["return true;"],
  },
  onCompletion: { signature: "public void onCompletion(MediaPlayer _mediaPlayer)" },
  onMarkerClicked: {
    signature: "public boolean onMarkerClick(Marker _param1)",
    before: ["final String _id = _param1.getTag().toString();"],
    after: ["return false;"],
  },

  // PatternLockView and WaveSideBar
  onPatternLockStarted: { signature: "public void onStarted()" },
  onPatternLockProgress: {
    signature: "public void onProgress(List<PatternLockView.Dot> _pattern)",
  },
  onPatternLockComplete: {
    signature: "public void onComplete(List<PatternLockView.Dot> _pattern)",
  },
  onPatternLockCleared: { signature: "public void onCleared()" },
  onLetterSelected: { signature: "public void onLetterSelected(String _index)" },

  // Dialogs that ask for a date or a time
  onDateSet: {
    signature: "public void onDateSet(DatePicker _datePicker, int _year, int _month, int _day)",
  },
  onTimeSet: { signature: "public void onTimeSet(TimePicker _timePicker, int _hour, int _minute)" },

  // Fragment adapter
  onTabAdded: { signature: "public CharSequence getPageTitle(int _position)", otherwise: '""' },
  onFragmentAdded: {
    signature: "public Fragment getItem(int _position)",
    otherwise: "new Fragment()",
  },

  // Object animator
  onAnimationStart: { signature: "public void onAnimationStart(Animator _param1)" },
  onAnimationEnd: { signature: "public void onAnimationEnd(Animator _param1)" },
  onAnimationCancel: { signature: "public void onAnimationCancel(Animator _param1)" },
  onAnimationRepeat: { signature: "public void onAnimationRepeat(Animator _param1)" },

  // AsyncTask
  onPreExecute: { signature: "protected void onPreExecute()" },
  doInBackground: {
    signature: "protected String doInBackground(String... params)",
    before: ["String _param = params[0];"],
  },
  onProgressUpdate: {
    signature: "protected void onProgressUpdate(Integer... values)",
    before: ["int _value = values[0];"],
  },
  onPostExecute: { signature: "protected void onPostExecute(String _result)" },

  // Request network
  onResponse: {
    signature:
      "public void onResponse(String _param1, String _param2, HashMap<String, Object> _param3)",
    before: [
      "final String _tag = _param1;",
      "final String _response = _param2;",
      "final HashMap<String, Object> _responseHeaders = _param3;",
    ],
  },
  onErrorResponse: {
    signature: "public void onErrorResponse(String _param1, String _param2)",
    before: ["final String _tag = _param1;", "final String _message = _param2;"],
  },

  // Firebase Database
  onChildAdded: {
    signature: "public void onChildAdded(DataSnapshot _param1, String _param2)",
    before: FIREBASE_CHILD,
  },
  onChildChanged: {
    signature: "public void onChildChanged(DataSnapshot _param1, String _param2)",
    before: FIREBASE_CHILD,
  },
  onChildMoved: { signature: "public void onChildMoved(DataSnapshot _param1, String _param2)" },
  onChildRemoved: {
    signature: "public void onChildRemoved(DataSnapshot _param1)",
    before: FIREBASE_CHILD,
  },
  onCancelled: {
    signature: "public void onCancelled(DatabaseError _param1)",
    before: [
      "final int _errorCode = _param1.getCode();",
      "final String _errorMessage = _param1.getMessage();",
    ],
  },

  // Firebase Auth
  onCreateUserComplete: SIGNED_IN,
  onSignInUserComplete: SIGNED_IN,
  onResetPasswordEmailSent: {
    signature: "public void onComplete(Task<Void> _param1)",
    before: [SUCCESS],
  },
  onUpdateEmailComplete: ACCOUNT_CHANGED,
  onUpdatePasswordComplete: ACCOUNT_CHANGED,
  onEmailVerificationSent: ACCOUNT_CHANGED,
  onDeleteUserComplete: ACCOUNT_CHANGED,
  onUpdateProfileComplete: ACCOUNT_CHANGED,
  signInWithPhoneAuthComplete: SIGNED_IN_WITH_CREDENTIAL,
  onGoogleSignIn: SIGNED_IN_WITH_CREDENTIAL,
  onVerificationCompleted: {
    signature: "public void onVerificationCompleted(PhoneAuthCredential _credential)",
  },
  onVerificationFailed: {
    signature: "public void onVerificationFailed(FirebaseException e)",
    before: ["final String _exception = e.getMessage();"],
  },
  onCodeSent: {
    signature:
      "public void onCodeSent(String _verificationId, PhoneAuthProvider.ForceResendingToken _token)",
  },

  // Firebase Storage
  onUploadProgress: {
    signature: "public void onProgress(UploadTask.TaskSnapshot _param1)",
    before: [TRANSFER_PROGRESS],
  },
  onDownloadProgress: {
    signature: "public void onProgress(FileDownloadTask.TaskSnapshot _param1)",
    before: [TRANSFER_PROGRESS],
  },
  onUploadSuccess: {
    signature: "public void onComplete(Task<Uri> _param1)",
    before: ["final String _downloadUrl = _param1.getResult().toString();"],
  },
  onDownloadSuccess: {
    signature: "public void onSuccess(FileDownloadTask.TaskSnapshot _param1)",
    before: ["final long _totalByteCount = _param1.getTotalByteCount();"],
  },
  onDeleteSuccess: { signature: "public void onSuccess(Object _param1)" },
  onFailure: {
    signature: "public void onFailure(Exception _param1)",
    before: ["final String _message = _param1.getMessage();"],
  },

  // Ads
  onBannerAdLoaded: { signature: "public void onAdLoaded()" },
  onBannerAdFailedToLoad: AD_NOT_LOADED,
  onBannerAdOpened: { signature: "public void onAdOpened()" },
  onBannerAdClicked: { signature: "public void onAdClicked()" },
  onBannerAdClosed: { signature: "public void onAdClosed()" },
  onInterstitialAdLoaded: {
    signature: "public void onAdLoaded(InterstitialAd _param1)",
    before: keepLoadedAd,
  },
  onInterstitialAdFailedToLoad: AD_NOT_LOADED,
  onRewardAdLoaded: {
    signature: "public void onAdLoaded(RewardedAd _param1)",
    before: keepLoadedAd,
  },
  onRewardAdFailedToLoad: AD_NOT_LOADED,
  onAdDismissedFullScreenContent: {
    signature: "public void onAdDismissedFullScreenContent()",
    before: forgetUsedAd,
  },
  onAdFailedToShowFullScreenContent: {
    signature: "public void onAdFailedToShowFullScreenContent(AdError _adError)",
    before: (ad) => [
      ...forgetUsedAd(ad),
      "final int _errorCode = _adError.getCode();",
      "final String _errorMessage = _adError.getMessage();",
    ],
  },
  onAdShowedFullScreenContent: { signature: "public void onAdShowedFullScreenContent()" },

  // Sensors, speech, Bluetooth and location
  onSensorChanged: {
    signature: "public void onSensorChanged(SensorEvent _param1)",
    before: [
      "float[] _rotationMatrix = new float[16];",
      "SensorManager.getRotationMatrixFromVector(_rotationMatrix, _param1.values);",
      "float[] _remappedRotationMatrix = new float[16];",
      "SensorManager.remapCoordinateSystem(_rotationMatrix, SensorManager.AXIS_X, SensorManager.AXIS_Z, _remappedRotationMatrix);",
      "float[] _orientations = new float[3];",
      "SensorManager.getOrientation(_remappedRotationMatrix, _orientations);",
      "for (int _i = 0; _i < 3; _i++) {",
      "_orientations[_i] = (float)(Math.toDegrees(_orientations[_i]));",
      "}",
      "final double _x = _orientations[0];",
      "final double _y = _orientations[1];",
      "final double _z = _orientations[2];",
    ],
  },
  onAccuracyChanged: { signature: "public void onAccuracyChanged(Sensor _param1, int _param2)" },
  onSpeechResult: {
    signature: "public void onResults(Bundle _param1)",
    before: [
      "final ArrayList<String> _results = _param1.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);",
      "final String _result = _results.get(0);",
    ],
  },
  onSpeechError: {
    signature: "public void onError(int _param1)",
    before: [
      "final String _errorMessage;",
      "switch (_param1) {",
      ...SPEECH_ERRORS.flatMap(([error, message]) => [
        `case SpeechRecognizer.${error}:`,
        `_errorMessage = "${message}";`,
        "break;",
        "",
      ]),
      "default:",
      '_errorMessage = "recognizer other error";',
      "break;",
      "}",
    ],
  },
  onConnected: {
    signature: "public void onConnected(String _param1, HashMap<String, Object> _param2)",
    before: [
      "final String _tag = _param1;",
      "final HashMap<String, Object> _deviceData = _param2;",
    ],
  },
  onDataReceived: {
    signature: "public void onDataReceived(String _param1, byte[] _param2, int _param3)",
    before: [
      "final String _tag = _param1;",
      "final String _data = new String(_param2, 0, _param3);",
    ],
  },
  onDataSent: {
    signature: "public void onDataSent(String _param1, byte[] _param2)",
    before: ["final String _tag = _param1;", "final String _data = new String(_param2);"],
  },
  onConnectionError: {
    signature: "public void onConnectionError(String _param1, String _param2, String _param3)",
    before: [
      "final String _tag = _param1;",
      "final String _connectionState = _param2;",
      "final String _errorMessage = _param3;",
    ],
  },
  onConnectionStopped: {
    signature: "public void onConnectionStopped(String _param1)",
    before: ["final String _tag = _param1;"],
  },
  onLocationChanged: {
    signature: "public void onLocationChanged(Location _param1)",
    before: [
      "final double _lat = _param1.getLatitude();",
      "final double _lng = _param1.getLongitude();",
      "final double _acc = _param1.getAccuracy();",
    ],
  },
};

const METHOD_BY_EVENT = new Map(Object.entries(EVENT_METHODS));

/** The methods of these events are a part of the listener around them. */
const EVENTS_WITHOUT_METHOD: ReadonlySet<string> = new Set(["onMapReady", "onUserEarnedReward"]);

/** Whether Sketchware Pro itself has the code for an event. Other events come from the author. */
export function isBuiltInEvent(eventName: string): boolean {
  return (
    METHOD_BY_EVENT.has(eventName) ||
    EVENTS_WITHOUT_METHOD.has(eventName) ||
    // The adapter of a list runs the script of this one.
    eventName === "onBindCustomView"
  );
}

/**
 * The method that runs a script. `owner` is the component that has the event, or an empty text when
 * the author did not add the event.
 */
export function eventMethod(eventName: string, script: string, owner = ""): string {
  const method = METHOD_BY_EVENT.get(eventName);
  if (!method) return script;

  const { signature, before = [], after = [], otherwise } = method;
  const code = [
    "@Override",
    `${signature} {`,
    ...(typeof before === "function" ? before(owner) : before),
    otherwise === undefined ? script : withReturn(script, `return ${otherwise};`),
    ...after,
    "}",
  ].join("\n");
  // Sketchware Pro leaves an empty line behind these methods.
  return otherwise === undefined ? code : `${code}\n`;
}

function withReturn(script: string, returnStatement: string): string {
  if (script === "") return returnStatement;
  return canEndWithoutReturn(script) ? `${script}\n${returnStatement}` : script;
}

function keepLoadedAd(ad: string): string[] {
  if (ad === "") return [];
  return [
    `${ad} = _param1;`,
    `${ad}.setFullScreenContentCallback(_${ad}_full_screen_content_callback);`,
  ];
}

function forgetUsedAd(ad: string): string[] {
  return ad === "" ? [] : [`${ad} = null;`];
}
