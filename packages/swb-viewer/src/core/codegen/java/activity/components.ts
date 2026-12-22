/** The code that every kind of component brings into an activity. */
import type { ComponentEntry } from "../../../types";
import {
  ANIMATION,
  ASYNC_TASK,
  BLUETOOTH,
  DATE_DIALOG,
  FIREBASE_AUTH,
  FIREBASE_CHILDREN,
  FIREBASE_STORAGE,
  FRAGMENT_ADAPTER,
  fragmentAdapterClass,
  GYROSCOPE,
  INTERSTITIAL_AD,
  LOCATION,
  PHONE_AUTH,
  REQUEST,
  REWARDED_AD,
  SPEECH,
  TIME_DIALOG,
} from "./component-listeners";
import { inPackage } from "./java-package";
import type { Listener } from "./listener";

/** What a component adds to the code of its activity. */
export interface ComponentCode {
  /** The fields of the component. `id` is its name and `value` what the author typed for it. */
  fields: (id: string, value: string) => readonly string[];
  /** A field that all components of this kind share. */
  sharedField?: string;
  /** The statements that prepare the component when the activity starts. */
  initialize?: (id: string, value: string) => readonly string[];
  listeners?: readonly Listener[];
  /** The listeners are there even when no event uses them. */
  alwaysListens?: boolean;
  /** The component opens another app and gets the result in `onActivityResult`. */
  opensOtherApp?: boolean;
  imports?: readonly string[];
}

/** The numbers that a project saves for some kinds of components. */
export const ComponentType = {
  Timer: 5,
  FirebaseDatabase: 6,
  FirebaseAuth: 12,
  InterstitialAd: 13,
  FirebaseStorage: 14,
  Camera: 15,
  FilePicker: 16,
  RewardedVideoAd: 22,
  GoogleSignIn: 31,
} as const;

const TASKS = "com.google.android.gms.tasks";
const ADS = "com.google.android.gms.ads";
const FIREBASE = "com.google.firebase";

/** A component whose only field has the type `type`. */
const field =
  (type: string, value = "") =>
  (id: string) => [`private ${type} ${id}${value && ` = ${value}`};`];

const CAMERA_AND_FILES = ["android.content.Intent", "android.net.Uri"];

/** By the number of the type. */
const COMPONENTS: ReadonlyMap<number, ComponentCode> = new Map<number, ComponentCode>([
  // Intent
  [1, { fields: field("Intent", "new Intent()"), imports: CAMERA_AND_FILES }],
  // Shared preferences
  [
    2,
    {
      fields: field("SharedPreferences"),
      initialize: (id, fileName) => [
        `${id} = getSharedPreferences("${fileName}", Activity.MODE_PRIVATE);`,
      ],
      imports: ["android.app.Activity", "android.content.SharedPreferences"],
    },
  ],
  // Calendar
  [
    3,
    {
      fields: field("Calendar", "Calendar.getInstance()"),
      imports: ["java.util.Calendar", "java.text.SimpleDateFormat"],
    },
  ],
  // Vibrator
  [
    4,
    {
      fields: field("Vibrator"),
      initialize: (id) => [`${id} = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);`],
      imports: ["android.content.Context", "android.os.Vibrator"],
    },
  ],
  // Timer
  [
    ComponentType.Timer,
    {
      fields: field("TimerTask"),
      sharedField: "private Timer _timer = new Timer();",
      imports: ["java.util.Timer", "java.util.TimerTask"],
    },
  ],
  // Firebase Database
  [
    ComponentType.FirebaseDatabase,
    {
      fields: (id, path) => [
        `private DatabaseReference ${id} = _firebase.getReference("${path}");`,
        `private ChildEventListener _${id}_child_listener;`,
      ],
      sharedField: "private FirebaseDatabase _firebase = FirebaseDatabase.getInstance();",
      listeners: [FIREBASE_CHILDREN],
      alwaysListens: true,
      imports: [
        ...inPackage(
          `${FIREBASE}.database`,
          "FirebaseDatabase",
          "DatabaseReference",
          "ValueEventListener",
          "DataSnapshot",
          "DatabaseError",
          "GenericTypeIndicator",
          "ChildEventListener",
        ),
        "java.util.HashMap",
      ],
    },
  ],
  // Dialog
  [
    7,
    {
      fields: field("AlertDialog.Builder"),
      initialize: (id) => [`${id} = new AlertDialog.Builder(this);`],
      imports: ["android.app.AlertDialog", "android.content.DialogInterface"],
    },
  ],
  // Media player
  [8, { fields: field("MediaPlayer"), imports: ["android.media.MediaPlayer"] }],
  // Sound pool
  [9, { fields: field("SoundPool"), imports: ["android.media.SoundPool"] }],
  // Object animator
  [
    10,
    {
      fields: field("ObjectAnimator", "new ObjectAnimator()"),
      listeners: [ANIMATION],
      imports: [
        "android.animation.ObjectAnimator",
        ...inPackage(
          "android.view.animation",
          "LinearInterpolator",
          "AccelerateInterpolator",
          "DecelerateInterpolator",
          "AccelerateDecelerateInterpolator",
          "BounceInterpolator",
        ),
      ],
    },
  ],
  // Gyroscope
  [
    11,
    {
      fields: (id) => [
        `private SensorManager ${id};`,
        `private SensorEventListener _${id}_sensor_listener;`,
      ],
      initialize: (id) => [
        `${id} = (SensorManager) getSystemService(Context.SENSOR_SERVICE);`,
        `if (${id}.getDefaultSensor(Sensor.TYPE_GYROSCOPE) == null) {`,
        'SketchwareUtil.showMessage(getApplicationContext(), "Gyroscope is not supported on this device");',
        "}",
      ],
      listeners: [GYROSCOPE],
      alwaysListens: true,
      imports: [
        "android.content.Context",
        ...inPackage(
          "android.hardware",
          "Sensor",
          "SensorManager",
          "SensorEvent",
          "SensorEventListener",
        ),
      ],
    },
  ],
  // Firebase Auth
  [
    ComponentType.FirebaseAuth,
    {
      fields: (id) => [
        `private FirebaseAuth ${id};`,
        `private OnCompleteListener<AuthResult> _${id}_create_user_listener;`,
        `private OnCompleteListener<AuthResult> _${id}_sign_in_listener;`,
        `private OnCompleteListener<Void> _${id}_reset_password_listener;`,
        `private OnCompleteListener<Void> ${id}_updateEmailListener;`,
        `private OnCompleteListener<Void> ${id}_updatePasswordListener;`,
        `private OnCompleteListener<Void> ${id}_emailVerificationSentListener;`,
        `private OnCompleteListener<Void> ${id}_deleteUserListener;`,
        `private OnCompleteListener<Void> ${id}_updateProfileListener;`,
        `private OnCompleteListener<AuthResult> ${id}_phoneAuthListener;`,
        `private OnCompleteListener<AuthResult> ${id}_googleSignInListener;`,
      ],
      initialize: (id) => [`${id} = FirebaseAuth.getInstance();`],
      listeners: FIREBASE_AUTH,
      alwaysListens: true,
      imports: [
        ...inPackage(`${FIREBASE}.auth`, "AuthResult", "FirebaseUser", "FirebaseAuth"),
        ...inPackage(TASKS, "OnCompleteListener", "Task"),
      ],
    },
  ],
  // Interstitial ad
  [
    ComponentType.InterstitialAd,
    {
      fields: (id) => [
        `private InterstitialAd ${id};`,
        `private InterstitialAdLoadCallback _${id}_interstitial_ad_load_callback;`,
        `private FullScreenContentCallback _${id}_full_screen_content_callback;`,
      ],
      sharedField: "private String _ad_unit_id;",
      listeners: INTERSTITIAL_AD,
      alwaysListens: true,
      imports: [
        ...inPackage(ADS, "AdRequest", "AdError", "FullScreenContentCallback", "LoadAdError"),
        ...inPackage(`${ADS}.interstitial`, "InterstitialAd", "InterstitialAdLoadCallback"),
      ],
    },
  ],
  // Firebase Storage
  [
    ComponentType.FirebaseStorage,
    {
      fields: (id, path) => [
        `private StorageReference ${id} = _firebase_storage.getReference("${path}");`,
        `private OnCompleteListener<Uri> _${id}_upload_success_listener;`,
        `private OnSuccessListener<FileDownloadTask.TaskSnapshot> _${id}_download_success_listener;`,
        `private OnSuccessListener _${id}_delete_success_listener;`,
        `private OnProgressListener _${id}_upload_progress_listener;`,
        `private OnProgressListener _${id}_download_progress_listener;`,
        `private OnFailureListener _${id}_failure_listener;`,
      ],
      sharedField: "private FirebaseStorage _firebase_storage = FirebaseStorage.getInstance();",
      listeners: FIREBASE_STORAGE,
      alwaysListens: true,
      imports: [
        ...inPackage(
          `${FIREBASE}.storage`,
          "FileDownloadTask",
          "FirebaseStorage",
          "StorageReference",
          "UploadTask",
          "OnProgressListener",
        ),
        ...inPackage(
          TASKS,
          "Task",
          "OnSuccessListener",
          "OnFailureListener",
          "OnCompleteListener",
          "Continuation",
        ),
        "android.net.Uri",
        "java.io.File",
      ],
    },
  ],
  // Camera
  [
    ComponentType.Camera,
    {
      fields: (id) => [
        `private Intent ${id} = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);`,
        `private File _file_${id};`,
      ],
      initialize: (id) => [
        `_file_${id} = FileUtil.createNewPictureFile(getApplicationContext());`,
        `Uri _uri_${id};`,
        "if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {",
        `_uri_${id} = FileProvider.getUriForFile(getApplicationContext(), getApplicationContext().getPackageName() + ".provider", _file_${id});`,
        "} else {",
        `_uri_${id} = Uri.fromFile(_file_${id});`,
        "}",
        `${id}.putExtra(MediaStore.EXTRA_OUTPUT, _uri_${id});`,
        `${id}.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);`,
      ],
      opensOtherApp: true,
      imports: [
        ...CAMERA_AND_FILES,
        "android.provider.MediaStore",
        "android.os.Build",
        "androidx.core.content.FileProvider",
        "java.io.File",
      ],
    },
  ],
  // File picker
  [
    ComponentType.FilePicker,
    {
      fields: field("Intent", "new Intent(Intent.ACTION_GET_CONTENT)"),
      initialize: (id, mimeType) => [
        `${id}.setType("${mimeType || "*/*"}");`,
        `${id}.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);`,
      ],
      opensOtherApp: true,
      imports: ["android.content.Intent", "android.content.ClipData"],
    },
  ],
  // Request network
  [
    17,
    {
      fields: (id) => [
        `private RequestNetwork ${id};`,
        `private RequestNetwork.RequestListener _${id}_request_listener;`,
      ],
      initialize: (id) => [`${id} = new RequestNetwork(this);`],
      listeners: [REQUEST],
      alwaysListens: true,
    },
  ],
  // Text to speech
  [
    18,
    {
      fields: field("TextToSpeech"),
      initialize: (id) => [`${id} = new TextToSpeech(getApplicationContext(), null);`],
      imports: ["android.speech.tts.TextToSpeech"],
    },
  ],
  // Speech to text
  [
    19,
    {
      fields: field("SpeechRecognizer"),
      initialize: (id) => [`${id} = SpeechRecognizer.createSpeechRecognizer(this);`],
      listeners: [SPEECH],
      imports: inPackage(
        "android.speech",
        "SpeechRecognizer",
        "RecognizerIntent",
        "RecognitionListener",
      ),
    },
  ],
  // Bluetooth connect
  [
    20,
    {
      fields: (id) => [
        `private BluetoothConnect ${id};`,
        `private BluetoothConnect.BluetoothConnectionListener _${id}_bluetooth_connection_listener;`,
      ],
      initialize: (id) => [`${id} = new BluetoothConnect(this);`],
      listeners: [BLUETOOTH],
      alwaysListens: true,
    },
  ],
  // Location manager
  [
    21,
    {
      fields: (id) => [
        `private LocationManager ${id};`,
        `private LocationListener _${id}_location_listener;`,
      ],
      initialize: (id) => [`${id} = (LocationManager) getSystemService(Context.LOCATION_SERVICE);`],
      listeners: [LOCATION],
      imports: inPackage("android.location", "Location", "LocationManager", "LocationListener"),
    },
  ],
  // Rewarded video ad
  [
    ComponentType.RewardedVideoAd,
    {
      fields: (id) => [
        `private RewardedAd ${id};`,
        `private OnUserEarnedRewardListener _${id}_on_user_earned_reward_listener;`,
        `private RewardedAdLoadCallback _${id}_rewarded_ad_load_callback;`,
        `private FullScreenContentCallback _${id}_full_screen_content_callback;`,
      ],
      sharedField: "private String _reward_ad_unit_id;",
      listeners: REWARDED_AD,
      imports: [
        ...inPackage(ADS, "AdError", "MobileAds", "OnUserEarnedRewardListener"),
        ...inPackage(`${ADS}.rewarded`, "RewardItem", "RewardedAd", "RewardedAdLoadCallback"),
      ],
    },
  ],
  // Progress dialog
  [23, { fields: field("ProgressDialog") }],
  // Date picker dialog
  [
    24,
    {
      fields: field("DatePickerDialog"),
      initialize: (id) => [`${id} = new DatePickerDialog(this);`],
      listeners: [DATE_DIALOG],
    },
  ],
  // Time picker dialog
  [
    25,
    {
      fields: (id) => [
        `private TimePickerDialog ${id};`,
        `private TimePickerDialog.OnTimeSetListener ${id}_listener;`,
      ],
      initialize: (id) => [
        `${id} = new TimePickerDialog(this, ${id}_listener, Calendar.HOUR_OF_DAY, Calendar.MINUTE, false);`,
      ],
      listeners: [TIME_DIALOG],
    },
  ],
  // Notification
  [26, { fields: field("Notification") }],
  // Fragment adapter
  [
    27,
    {
      fields: (id) => [`private ${fragmentAdapterClass(id)} ${id};`],
      initialize: (id) => [
        `${id} = new ${fragmentAdapterClass(id)}(getApplicationContext(), getSupportFragmentManager());`,
      ],
      listeners: [FRAGMENT_ADAPTER],
      alwaysListens: true,
    },
  ],
  // Firebase phone auth
  [
    28,
    {
      fields: (id) => [
        // Both are on one line in Sketchware Pro too.
        `private PhoneAuthProvider.OnVerificationStateChangedCallbacks ${id};private PhoneAuthProvider.ForceResendingToken ${id}_resendToken;`,
      ],
      listeners: [PHONE_AUTH],
      imports: [
        ...inPackage(TASKS, "OnCompleteListener", "Task"),
        ...inPackage(FIREBASE, "FirebaseException", "FirebaseTooManyRequestsException"),
        ...inPackage(
          `${FIREBASE}.auth`,
          "AuthResult",
          "FirebaseAuth",
          "FirebaseAuthInvalidCredentialsException",
          "FirebaseUser",
          "PhoneAuthCredential",
          "PhoneAuthProvider",
        ),
        "java.util.concurrent.TimeUnit",
      ],
    },
  ],
  // Firebase Cloud Messaging, which blocks reach without a field
  [30, { fields: () => [], imports: [`${TASKS}.Task`, `${FIREBASE}.messaging.FirebaseMessaging`] }],
  // Google sign-in
  [
    ComponentType.GoogleSignIn,
    {
      fields: field("GoogleSignInClient"),
      opensOtherApp: true,
      imports: [
        ...inPackage(
          "com.google.android.gms.auth.api.signin",
          "GoogleSignIn",
          "GoogleSignInAccount",
          "GoogleSignInClient",
          "GoogleSignInOptions",
        ),
        "com.google.android.gms.common.api.ApiException",
        `${TASKS}.Task`,
        ...inPackage(
          `${FIREBASE}.auth`,
          "AuthCredential",
          "AuthResult",
          "FirebaseAuth",
          "FirebaseUser",
          "GoogleAuthProvider",
        ),
      ],
    },
  ],
  // Async task, whose blocks make their own object
  [36, { fields: () => [], listeners: [ASYNC_TASK] }],
]);

/** The types with a shared field, in the order in which the fields stand in the class. */
export const SHARED_FIELD_ORDER: readonly number[] = [
  ComponentType.Timer,
  ComponentType.FirebaseDatabase,
  ComponentType.FirebaseStorage,
  ComponentType.InterstitialAd,
  ComponentType.RewardedVideoAd,
];

/** `undefined` for a component from the author's own collection. */
export function componentCode({ type }: Pick<ComponentEntry, "type">): ComponentCode | undefined {
  return COMPONENTS.get(type);
}

/** What the author typed for a component, for example the name of a file. */
export function typedValue({ param1 }: ComponentEntry): string {
  return param1.replaceAll(";", "");
}
