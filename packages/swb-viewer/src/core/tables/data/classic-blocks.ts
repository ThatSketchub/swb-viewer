/**
 * The texts of the classic blocks, the ones that the original Sketchware already had.
 *
 * `%s` is a place for a text, `%d` for a number and `%b` for a condition. `%m.view` is a menu, here one
 * that lists the views. All blocks of a group have the same color.
 */
import type { BlockColor } from "./colors";

/** Blocks with the same color, each with its text. */
export interface ClassicBlockGroup {
  color: BlockColor;
  blocks: Record<string, string>;
}

/** Every classic block. */
export const CLASSIC_BLOCKS: readonly ClassicBlockGroup[] = [
  {
    // Variables and maps.
    color: "#ee7d16",
    blocks: {
      // Variables
      setVarBoolean: "set %m.varBool to %b",
      setVarInt: "set %m.varInt to %d",
      increaseInt: "%m.varInt increase 1",
      decreaseInt: "%m.varInt decrease 1",
      setVarString: "set %m.varStr to %s",

      // Maps
      mapCreateNew: "%m.varMap create new map",
      mapPut: "%m.varMap put key %s value %s",
      mapGet: "%m.varMap get key %s",
      mapContainKey: "%m.varMap contain key %s",
      mapRemoveKey: "%m.varMap remove key %s",
      mapSize: "%m.varMap size",
      mapClear: "%m.varMap clear",
      mapIsEmpty: "%m.varMap is empty",
      mapGetAllKeys: "%m.varMap get all keys to %m.listStr",
    },
  },
  {
    // Lists.
    color: "#cc5b22",
    blocks: {
      // Lists of numbers
      addListInt: "add %d to %m.listInt",
      insertListInt: "insert %d at %d to %m.listInt",
      getAtListInt: "get at %d of %m.listInt",
      indexListInt: "index %d in %m.listInt",
      containListInt: "%m.listInt contains %d",

      // Lists of texts
      addListStr: "add %s to %m.listStr",
      insertListStr: "insert %s at %d to %m.listStr",
      getAtListStr: "get at %d of %m.listStr",
      indexListStr: "index %s in %m.listStr",
      containListStr: "%m.listStr contains %s",

      // Lists of maps
      addListMap: "add key %s value %s to %m.listMap",
      insertListMap: "insert key %s value %s at %d to %m.listMap",
      getAtListMap: "get value at %d key %s of %m.listMap",
      setListMap: "set key %s value %s at %d to %m.listMap",
      containListMap: "%m.listMap contains at %d key %s",
      addMapToList: "add %m.varMap to %m.listMap",
      insertMapToList: "insert %m.varMap at %d to %m.listMap",
      getMapInList: "get at %d of %m.listMap to %m.varMap",

      // Any list
      deleteList: "delete at %d of %m.list",
      lengthList: "length of %m.list",
      clearList: "clear %m.list",
    },
  },
  {
    // Conditions and loops.
    color: "#e1a92a",
    blocks: {
      repeat: "repeat %d",
      forever: "forever",
      break: "stop",
      if: "if %b then",
      ifElse: "if %b then",
    },
  },
  {
    // Conditions, numbers and text.
    color: "#5cb722",
    blocks: {
      // Conditions
      true: "true",
      false: "false",
      "<": "%d < %d",
      "=": "%d = %d",
      ">": "%d > %d",
      "&&": "%b and %b",
      "||": "%b or %b",
      not: "not %b",

      // Numbers
      "+": "%d + %d",
      "-": "%d - %d",
      "*": "%d * %d",
      "/": "%d / %d",
      "%": "%d % %d",
      random: "pick random %d to %d",

      // Text
      stringLength: "length of %s",
      stringJoin: "join %s and %s",
      stringIndex: "index %s of %s",
      stringLastIndex: "last index %s of %s",
      stringSub: "%s substring %d to %d",
      stringEquals: "%s equals %s",
      stringContains: "%s contains %s",
      stringReplace: "%s replace all %s with %s",
      stringReplaceFirst: "%s replace first RegEx %s with %s",
      stringReplaceAll: "%s replace all RegEx %s with %s",
      trim: "trim %s",
      toUpperCase: "toUpperCase %s",
      toLowerCase: "toLowerCase %s",

      // Numbers and text
      toNumber: "toNumber %s",
      toString: "toString %d without decimal",
      toStringWithDecimal: "toString %d with decimal",
      toStringFormat: "%d toDecimalFormat %s",

      // JSON
      mapToStr: "%m.varMap to JSON String",
      strToMap: "JSON %s to %m.varMap",
      listMapToStr: "%m.listMap to JSON String",
      strToListMap: "JSON %s to %m.listMap",

      // Java code
      addSourceDirectly: "add source directly %s.inputOnly",
    },
  },
  {
    // Math.
    color: "#23b9a9",
    blocks: {
      // Sizes
      mathGetDip: "getDip %d",
      mathGetDisplayWidth: "getDisplayWidthPixels",
      mathGetDisplayHeight: "getDisplayHeightPixels",

      // Constants
      mathPi: "PI(π)",
      mathE: "E(e)",

      // Functions
      mathPow: "%d to the %d power",
      mathMin: "minimum of %d and %d",
      mathMax: "maximum of %d and %d",
      mathSqrt: "square root of %d",
      mathAbs: "absolute value of %d",
      mathRound: "round %d",
      mathCeil: "ceil %d",
      mathFloor: "floor %d",
      mathSin: "sin %d",
      mathCos: "cos %d",
      mathTan: "tan %d",
      mathAsin: "arcsin %d",
      mathAcos: "arccos %d",
      mathAtan: "arctan %d",
      mathExp: "exp %d",
      mathLog: "ln %d",
      mathLog10: "log %d",
      mathToRadian: "Degree %d to Radian",
      mathToDegree: "Radian %d to Degree",
    },
  },
  {
    // Files and pictures in files.
    color: "#a1887f",
    blocks: {
      // Files
      fileutildelete: "delete file path %s",
      fileutilcopy: "copy file path %s to path %s",
      fileutilwrite: "write String %s to file path %s",
      fileutilread: "read file path %s",
      fileutilmove: "move file path %s to path %s",
      fileutilisexist: "is exist file path %s",
      fileutilmakedir: "make directory path %s",
      fileutillistdir: "file list in path %s to %m.listStr",
      fileutilisdir: "path %s is directory",
      fileutilisfile: "path %s is file",
      fileutillength: "get length of path %s",
      fileutilStartsWith: "%s starts with %s",
      fileutilEndsWith: "%s ends with %s",
      fileutilGetLastSegmentPath: "get last segment path of %s",

      // Folders
      getExternalStorageDir: "get external storage directory",
      getPackageDataDir: "get package data directory",
      getPublicDir: "get public directory type %m.directoryType",

      // Pictures
      resizeBitmapFileRetainRatio: "resize image retain ratio from path %s to path %s max size %d",
      resizeBitmapFileToSquare: "resize image to square from path %s to path %s max size %d",
      resizeBitmapFileToCircle: "resize image to circle from path %s to path %s",
      resizeBitmapFileWithRoundedBorder:
        "resize image rounded from path %s to path %s round pixels %d",
      cropBitmapFileFromCenter: "crop image center from path %s to path %s width %d height %d",
      rotateBitmapFile: "rotate image from path %s to path %s angle %d",
      scaleBitmapFile: "scale image from path %s to path %s x %d y %d",
      skewBitmapFile: "skew image from path %s to path %s x %d y %d",
      setBitmapFileColorFilter: "set image color filter from path %s to path %s color %m.color",
      setBitmapFileBrightness: "set image brightness from path %s to path %s value %d",
      setBitmapFileContrast: "set image contrast from path %s to path %s value %d",
      getJpegRotate: "get jpeg rotate from file path %s",
    },
  },
  {
    // Views.
    color: "#4a6cd4",
    blocks: {
      // The drawer
      isDrawerOpen: "isDrawerOpen",
      openDrawer: "openDrawer",
      closeDrawer: "closeDrawer",

      // Any view
      viewOnClick: "When %m.view clicked",
      setEnable: "%m.view setEnable %b",
      getEnable: "%m.view getEnable",
      setVisible: "%m.view setVisible %m.visible",
      setClickable: "%m.view setClickable %b",
      setBgColor: "%m.view setBackgroundColor %m.color",
      setBgResource: "%m.view setBackgroundResource %m.resource_bg",
      setColorFilter: "%m.imageview setColorFilter %m.color",
      requestFocus: "%m.view request focus",
      setRotate: "%m.view setRotation %d",
      getRotate: "%m.view getRotation",
      setAlpha: "%m.view setAlpha %d",
      getAlpha: "%m.view getAlpha",
      setTranslationX: "%m.view setTranslationX %d",
      getTranslationX: "%m.view getTranslationX",
      setTranslationY: "%m.view setTranslationY %d",
      getTranslationY: "%m.view getTranslationY",
      setScaleX: "%m.view setScaleX %d",
      getScaleX: "%m.view getScaleX",
      setScaleY: "%m.view setScaleY %d",
      getScaleY: "%m.view getScaleY",
      getLocationX: "%m.view getLocationX",
      getLocationY: "%m.view getLocationY",

      // Text
      setText: "%m.textview setText %s",
      setTypeface: "%m.textview setTypeface %m.font with style %m.typeface",
      getText: "%m.textview getText",
      setTextColor: "%m.textview setTextColor %m.color",
      setHint: "%m.edittext set hint text to %s",
      setHintTextColor: "%m.edittext set hint color to %m.color",

      // ImageView
      setImage: "%m.imageview setImage %m.resource",
      setImageFilePath: "%m.imageview set image from file path %s",
      setImageUrl: "%m.imageview set image from url %s",

      // CheckBox, Switch, SeekBar and ProgressBar
      setChecked: "%m.checkbox setChecked %b",
      getChecked: "%m.checkbox getChecked",
      setThumbResource: "%m.switch setThumbResource %m.resource",
      setTrackResource: "%m.switch setTrackResource %m.resource",
      seekBarGetMax: "%m.seekbar getMax",
      seekBarGetProgress: "%m.seekbar getProgress",
      seekBarSetMax: "%m.seekbar setMax %d",
      seekBarSetProgress: "%m.seekbar setProgress %d",
      progressBarSetIndeterminate: "%m.progressbar setIndeterminate %b",

      // ListView
      listSetData: "%m.listview setListViewData %m.listStr",
      listSetCustomViewData: "%m.listview setListCustomViewData %m.listMap",
      listRefresh: "%m.listview refreshData",
      listSetItemChecked: "%m.listview setItemChecked pos %d value %b",
      listGetCheckedPosition: "%m.listview getCheckedPosition",
      listGetCheckedPositions: "%m.listview getCheckedPositions to %m.listInt",
      listGetCheckedCount: "%m.listview getCheckedCount",
      listSmoothScrollTo: "%m.listview smoothScrollToPosition %d",

      // Spinner
      spnSetData: "%m.spinner setSpinnerData %m.listStr",
      spnRefresh: "%m.spinner refreshData",
      spnSetSelection: "%m.spinner setSelection %d",
      spnGetSelection: "%m.spinner getSelection",

      // WebView
      webViewLoadUrl: "%m.webview loadUrl %s.url",
      webViewGetUrl: "%m.webview getUrl",
      webViewSetCacheMode: "%m.webview setCacheMode %m.cacheMode",
      webViewCanGoBack: "%m.webview canGoBack",
      webViewCanGoForward: "%m.webview canGoForward",
      webViewGoBack: "%m.webview goBack",
      webViewGoForward: "%m.webview goForward",
      webViewClearCache: "%m.webview clearCache",
      webViewClearHistory: "%m.webview clearHistory",
      webViewStopLoading: "%m.webview stopLoading",
      webViewZoomIn: "%m.webview zoomIn",
      webViewZoomOut: "%m.webview zoomOut",

      // CalendarView
      calendarViewGetDate: "%m.calendarview getDate(ms)",
      calendarViewSetDate: "%m.calendarview setDate %d ms",
      calendarViewSetMinDate: "%m.calendarview setMinDate %d ms",
      calnedarViewSetMaxDate: "%m.calendarview setMaxDate %d ms",

      // AdView
      adViewLoadAd: "%m.adview load",

      // MapView
      mapViewSetMapType: "%m.mapview set Map type %m.mapType",
      mapViewMoveCamera: "%m.mapview move camera lat %d lng %d",
      mapViewZoomTo: "%m.mapview zoom to %d",
      mapViewZoomIn: "%m.mapview zoom in",
      mapViewZoomOut: "%m.mapview zoom out",
      mapViewAddMarker: "%m.mapview add marker id %s position lat %d lng %d",
      mapViewSetMarkerInfo: "%m.mapview marker id %s set title %s snippet %s",
      mapViewSetMarkerPosition: "%m.mapview marker id %s set position lat %d lng %d",
      mapViewSetMarkerColor: "%m.mapview marker id %s set color %m.markerColor alpha %d",
      mapViewSetMarkerIcon: "%m.mapview marker id %s set icon %m.resource",
      mapViewSetMarkerVisible: "%m.mapview marker id %s set visible %b",
    },
  },
  {
    // Components, and what an activity can do.
    color: "#2ca5e2",
    blocks: {
      // Activity
      doToast: "Toast %s",
      copyToClipboard: "copyToClipboard %s",
      setTitle: "Activity set title %s",

      // Intent
      intentSetAction: "%m.intent setAction %m.intentAction",
      intentSetData: "%m.intent setData %s.intentData",
      intentSetScreen: "%m.intent setScreen %m.activity",
      intentPutExtra: "%m.intent putExtra key %s value %s",
      intentSetFlags: "%m.intent setFlags %m.intentFlags",
      startActivity: "StartActivity %m.intent",
      intentGetString: "Activity getExtra key %s",
      finishActivity: "Finish Activity",

      // SharedPreferences
      fileGetData: "%m.file getData key %s",
      fileSetData: "%m.file setData key %s value %s",
      fileRemoveData: "%m.file removeData key %s",

      // Calendar
      calendarGetNow: "%m.calendar getNow",
      calendarAdd: "%m.calendar add %m.calendarField value %d",
      calendarSet: "%m.calendar set %m.calendarField value %d",
      calendarFormat: "%m.calendar Format %s",
      calendarDiff: "Difference %m.calendar - %m.calendar",
      calendarGetTime: "%m.calendar getTime(ms)",
      calendarSetTime: "%m.calendar setTime %d ms",

      // Vibrator and Timer
      vibratorAction: "%m.vibrator vibrate for %d ms",
      timerAfter: "%m.timer after %d ms",
      timerEvery: "%m.timer after %d ms for every %d ms",
      timerCancel: "%m.timer cancel",

      // Dialog
      dialogSetTitle: "%m.dialog set title %s",
      dialogSetMessage: "%m.dialog set message %s",
      dialogOkButton: "%m.dialog OK Button %s Clicked",
      dialogCancelButton: "%m.dialog Cancel Button %s Clicked",
      dialogNeutralButton: "%m.dialog Neutral Button %s Clicked",
      dialogShow: "%m.dialog show",
      dialogDismiss: "%m.dialog dismiss",

      // MediaPlayer and SoundPool
      mediaplayerCreate: "%m.mediaplayer create %m.sound",
      mediaplayerStart: "%m.mediaplayer start",
      mediaplayerPause: "%m.mediaplayer pause",
      mediaplayerSeek: "%m.mediaplayer seek to %d",
      mediaplayerGetCurrent: "%m.mediaplayer get current duration",
      mediaplayerGetDuration: "%m.mediaplayer get song duration",
      mediaplayerIsPlaying: "%m.mediaplayer is playing",
      mediaplayerSetLooping: "%m.mediaplayer set looping %b",
      mediaplayerIsLooping: "%m.mediaplayer is looping",
      mediaplayerReset: "%m.mediaplayer reset",
      mediaplayerRelease: "%m.mediaplayer release",
      soundpoolCreate: "%m.soundpool create max stream count %d",
      soundpoolLoad: "SoundID : %m.soundpool load %m.sound",
      soundpoolStreamPlay: "StreamID : %m.soundpool play Sound ID %d 1 + %d times",
      soundpoolStreamStop: "%m.soundpool stop stream ID %d",

      // ObjectAnimator
      objectanimatorSetTarget: "%m.objectanimator set target %m.view",
      objectanimatorSetProperty: "%m.objectanimator set property %m.animatorproperty",
      objectanimatorSetValue: "%m.objectanimator set value %d",
      objectanimatorSetFromTo: "%m.objectanimator set values from %d to %d",
      objectanimatorSetDuration: "%m.objectanimator set duration %d",
      objectanimatorSetRepeatMode: "%m.objectanimator set repeat mode %m.aniRepeatMode",
      objectanimatorSetRepeatCount: "%m.objectanimator set repeat count %d",
      objectanimatorSetInterpolator: "%m.objectanimator set interpolator %m.aniInterpolator",
      objectanimatorStart: "%m.objectanimator start",
      objectanimatorCancel: "%m.objectanimator cancel",
      objectanimatorIsRunning: "%m.objectanimator is running",

      // Firebase
      firebaseAdd: "%m.firebase add key %s value %m.varMap",
      firebasePush: "%m.firebase push value %m.varMap",
      firebaseGetPushKey: "%m.firebase push getKey",
      firebaseDelete: "%m.firebase delete key %s",
      firebaseGetChildren: "%m.firebase get children to %m.listMap then",
      firebaseStartListen: "%m.firebase start Listening",
      firebaseStopListen: "%m.firebase stop Listening",

      // Firebase Auth
      firebaseauthCreateUser: "%m.firebaseauth createUserWith Email %s and Password %s",
      firebaseauthSignInUser: "%m.firebaseauth signInWith Email %s and Password %s",
      firebaseauthSignInAnonymously: "%m.firebaseauth signInAnonymously",
      firebaseauthIsLoggedIn: "FirebaseAuth isLoggedIn",
      firebaseauthGetCurrentUser: "FirebaseAuth getEmail",
      firebaseauthGetUid: "FirebaseAuth getUid",
      firebaseauthResetPassword: "%m.firebaseauth send password reset email to %s",
      firebaseauthSignOutUser: "FirebaseAuth signOut",

      // Firebase Storage
      firebasestorageUploadFile: "%m.firebasestorage upload file path %s name as %s",
      firebasestorageDownloadFile: "%m.firebasestorage download file url %s to file path %s",
      firebasestorageDelete: "%m.firebasestorage delete file url %s",

      // Gyroscope
      gyroscopeStartListen: "%m.gyroscope Sensor start",
      gyroscopeStopListen: "%m.gyroscope Sensor stop",

      // InterstitialAd
      interstitialadCreate: "%m.interstitialad create",
      interstitialadLoadAd: "%m.interstitialad load",
      interstitialadShow: "%m.interstitialad show",

      // Camera and FilePicker
      camerastarttakepicture: "%m.camera take picture",
      filepickerstartpickfiles: "%m.filepicker pick files",

      // RequestNetwork
      requestnetworkSetParams:
        "%m.requestnetwork set params %m.varMap to request type %m.requestType",
      requestnetworkSetHeaders: "%m.requestnetwork set headers %m.varMap",
      requestnetworkStartRequestNetwork:
        "%m.requestnetwork start network request to method %m.method to url %s with tag %s",

      // TextToSpeech and SpeechToText
      textToSpeechSetPitch: "%m.texttospeech set pitch %d",
      textToSpeechSetSpeechRate: "%m.texttospeech set speech rate %d",
      textToSpeechSpeak: "%m.texttospeech set speak %s",
      textToSpeechIsSpeaking: "%m.texttospeech is speaking",
      textToSpeechStop: "%m.texttospeech stop",
      textToSpeechShutdown: "%m.texttospeech shutdown",
      speechToTextStartListening: "%m.speechtotext start listening",
      speechToTextStopListening: "%m.speechtotext stop listening",
      speechToTextShutdown: "%m.speechtotext shutdown",

      // BluetoothConnect
      bluetoothConnectReadyConnection: "%m.bluetoothconnect ready connection with tag %s",
      bluetoothConnectReadyConnectionToUuid:
        "%m.bluetoothconnect ready connection to uuid %s with tag %s",
      bluetoothConnectStartConnection:
        "%m.bluetoothconnect start connection to address %s with tag %s",
      bluetoothConnectStartConnectionToUuid:
        "%m.bluetoothconnect start connection to uuid %s and address %s with tag %s",
      bluetoothConnectStopConnection: "%m.bluetoothconnect stop connection with tag %s",
      bluetoothConnectSendData: "%m.bluetoothconnect send data %s with tag %s",
      bluetoothConnectIsBluetoothEnabled: "%m.bluetoothconnect is bluetooth enabled",
      bluetoothConnectIsBluetoothActivated: "%m.bluetoothconnect is bluetooth activated",
      bluetoothConnectActivateBluetooth: "%m.bluetoothconnect activate bluetooth",
      bluetoothConnectGetPairedDevices: "%m.bluetoothconnect get paired devices to %m.listMap",
      bluetoothConnectGetRandomUuid: "%m.bluetoothconnect get random uuid",

      // LocationManager
      locationManagerRequestLocationUpdates:
        "%m.locationmanager request location updates type %m.providerType min time %d min distance %d",
      locationManagerRemoveUpdates: "%m.locationmanager remove updates",
    },
  },
];
