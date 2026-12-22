/** The listeners of the components. */
import { keptIn, passedTo, type Listener } from "./listener";

const TASKS = "com.google.android.gms.tasks";

/** Methods that a listener needs but that no event stands for. */
const emptyMethods = (...signatures: string[]) =>
  signatures.map((signature) => `@Override\npublic void ${signature} {\n}`).join("\n\n");

/** The class that hands out the pages of a fragment adapter: `pages` has a `PagesFragmentAdapter`. */
export function fragmentAdapterClass(id: string): string {
  return `${id.charAt(0).toUpperCase()}${id.slice(1)}FragmentAdapter`;
}

export const ANIMATION = passedTo(
  "addListener",
  "Animator.AnimatorListener",
  ["onAnimationStart", "onAnimationEnd", "onAnimationCancel", "onAnimationRepeat"],
  ["android.animation.Animator"],
);

export const FIREBASE_CHILDREN: Listener = {
  events: ["onChildAdded", "onChildChanged", "onChildMoved", "onChildRemoved", "onCancelled"],
  open: (id) => `_${id}_child_listener = new ChildEventListener() {`,
  close: (id) => `};\n${id}.addChildEventListener(_${id}_child_listener);`,
  imports: [],
};

export const GYROSCOPE: Listener = {
  events: ["onSensorChanged", "onAccuracyChanged"],
  open: (id) => `_${id}_sensor_listener = new SensorEventListener() {`,
  close: (id) =>
    `};\n${id}.registerListener(_${id}_sensor_listener, ${id}.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR), SensorManager.SENSOR_DELAY_NORMAL);`,
  imports: [],
};

/** A listener for the result of a task that Firebase works on. */
const firebaseResult = (field: (id: string) => string, result: string, event: string) =>
  keptIn(field, `OnCompleteListener<${result}>`, [event]);

export const FIREBASE_AUTH: readonly Listener[] = [
  firebaseResult((id) => `${id}_updateEmailListener`, "Void", "onUpdateEmailComplete"),
  firebaseResult((id) => `${id}_updatePasswordListener`, "Void", "onUpdatePasswordComplete"),
  firebaseResult((id) => `${id}_emailVerificationSentListener`, "Void", "onEmailVerificationSent"),
  firebaseResult((id) => `${id}_deleteUserListener`, "Void", "onDeleteUserComplete"),
  firebaseResult((id) => `${id}_phoneAuthListener`, "AuthResult", "signInWithPhoneAuthComplete"),
  firebaseResult((id) => `${id}_updateProfileListener`, "Void", "onUpdateProfileComplete"),
  firebaseResult((id) => `${id}_googleSignInListener`, "AuthResult", "onGoogleSignIn"),
  firebaseResult((id) => `_${id}_create_user_listener`, "AuthResult", "onCreateUserComplete"),
  firebaseResult((id) => `_${id}_sign_in_listener`, "AuthResult", "onSignInUserComplete"),
  firebaseResult((id) => `_${id}_reset_password_listener`, "Void", "onResetPasswordEmailSent"),
];

export const PHONE_AUTH = keptIn(
  (id) => id,
  "PhoneAuthProvider.OnVerificationStateChangedCallbacks",
  ["onVerificationCompleted", "onVerificationFailed", "onCodeSent"],
);

export const FIREBASE_STORAGE: readonly Listener[] = [
  keptIn(
    (id) => `_${id}_upload_progress_listener`,
    "OnProgressListener<UploadTask.TaskSnapshot>",
    ["onUploadProgress"],
    ["com.google.firebase.storage.OnProgressListener"],
  ),
  keptIn(
    (id) => `_${id}_download_progress_listener`,
    "OnProgressListener<FileDownloadTask.TaskSnapshot>",
    ["onDownloadProgress"],
    ["com.google.firebase.storage.OnProgressListener"],
  ),
  keptIn(
    (id) => `_${id}_upload_success_listener`,
    "OnCompleteListener<Uri>",
    ["onUploadSuccess"],
    [`${TASKS}.OnSuccessListener`],
  ),
  keptIn(
    (id) => `_${id}_download_success_listener`,
    "OnSuccessListener<FileDownloadTask.TaskSnapshot>",
    ["onDownloadSuccess"],
    [`${TASKS}.OnSuccessListener`],
  ),
  keptIn(
    (id) => `_${id}_delete_success_listener`,
    "OnSuccessListener",
    ["onDeleteSuccess"],
    [`${TASKS}.OnSuccessListener`],
  ),
  keptIn(
    (id) => `_${id}_failure_listener`,
    "OnFailureListener",
    ["onFailure"],
    [`${TASKS}.OnFailureListener`],
  ),
];

export const REQUEST = keptIn((id) => `_${id}_request_listener`, "RequestNetwork.RequestListener", [
  "onResponse",
  "onErrorResponse",
]);

const FULL_SCREEN_AD = keptIn(
  (id) => `_${id}_full_screen_content_callback`,
  "FullScreenContentCallback",
  [
    "onAdDismissedFullScreenContent",
    "onAdFailedToShowFullScreenContent",
    "onAdShowedFullScreenContent",
  ],
  ["com.google.android.gms.ads.FullScreenContentCallback"],
);

export const INTERSTITIAL_AD: readonly Listener[] = [
  keptIn((id) => `_${id}_interstitial_ad_load_callback`, "InterstitialAdLoadCallback", [
    "onInterstitialAdLoaded",
    "onInterstitialAdFailedToLoad",
  ]),
  FULL_SCREEN_AD,
];

export const REWARDED_AD: readonly Listener[] = [
  keptIn(
    (id) => `_${id}_rewarded_ad_load_callback`,
    "RewardedAdLoadCallback",
    ["onRewardAdLoaded", "onRewardAdFailedToLoad"],
    ["com.google.android.gms.ads.rewarded.RewardedAdLoadCallback"],
  ),
  FULL_SCREEN_AD,
  {
    events: ["onUserEarnedReward"],
    open: (id) =>
      [
        `_${id}_on_user_earned_reward_listener = new OnUserEarnedRewardListener() {`,
        "@Override",
        "public void onUserEarnedReward(RewardItem _param1) {",
        "int _rewardAmount = _param1.getAmount();",
        "String _rewardType = _param1.getType();",
      ].join("\n"),
    close: () => "}\n};",
    imports: ["com.google.android.gms.ads.OnUserEarnedRewardListener"],
  },
];

export const SPEECH: Listener = {
  events: ["onSpeechResult", "onSpeechError"],
  open: (id) =>
    [
      `${id}.setRecognitionListener(new RecognitionListener() {`,
      emptyMethods(
        "onReadyForSpeech(Bundle _param1)",
        "onBeginningOfSpeech()",
        "onRmsChanged(float _param1)",
        "onBufferReceived(byte[] _param1)",
        "onEndOfSpeech()",
        "onPartialResults(Bundle _param1)",
        "onEvent(int _param1, Bundle _param2)",
      ),
      "",
    ].join("\n"),
  close: () => "});",
  imports: ["android.speech.RecognitionListener"],
};

export const BLUETOOTH = keptIn(
  (id) => `_${id}_bluetooth_connection_listener`,
  "BluetoothConnect.BluetoothConnectionListener",
  ["onConnected", "onDataReceived", "onDataSent", "onConnectionError", "onConnectionStopped"],
);

export const LOCATION: Listener = {
  events: ["onLocationChanged"],
  open: (id) => `_${id}_location_listener = new LocationListener() {`,
  close: () =>
    [
      "",
      emptyMethods(
        "onStatusChanged(String provider, int status, Bundle extras)",
        "onProviderEnabled(String provider)",
        "onProviderDisabled(String provider)",
      ),
      "};",
    ].join("\n"),
  imports: ["android.location.LocationListener"],
};

export const TIME_DIALOG = keptIn((id) => `${id}_listener`, "TimePickerDialog.OnTimeSetListener", [
  "onTimeSet",
]);

export const DATE_DIALOG: Listener = {
  events: ["onDateSet"],
  open: () =>
    [
      "public static class DatePickerFragment extends DialogFragment implements DatePickerDialog.OnDateSetListener {",
      "@Override",
      "public Dialog onCreateDialog(Bundle savedInstanceState) {",
      "final Calendar c = Calendar.getInstance();",
      "int year = c.get(Calendar.YEAR);",
      "int month = c.get(Calendar.MONTH);",
      "int day = c.get(Calendar.DAY_OF_MONTH);",
      "return new DatePickerDialog(getActivity(), this, year, month, day);",
      "}",
    ].join("\n"),
  close: () => "}",
  imports: [],
};

export const FRAGMENT_ADAPTER: Listener = {
  events: ["onTabAdded", "onFragmentAdded"],
  open: (id) =>
    [
      `public class ${fragmentAdapterClass(id)} extends FragmentStatePagerAdapter {`,
      "// This class is deprecated, you should migrate to ViewPager2:",
      "// https://developer.android.com/reference/androidx/viewpager2/widget/ViewPager2",
      "Context context;",
      "int tabCount;",
      "",
      `public ${fragmentAdapterClass(id)}(Context context, FragmentManager manager) {`,
      "super(manager);",
      "this.context = context;",
      "}",
      "",
      "public void setTabCount(int tabCount) {",
      "this.tabCount = tabCount;",
      "}",
      "",
      "@Override",
      "public int getCount() {",
      "return tabCount;",
      "}",
      "",
    ].join("\n"),
  close: () => "}",
  imports: [
    "androidx.fragment.app.Fragment",
    "androidx.fragment.app.FragmentManager",
    "androidx.fragment.app.FragmentStatePagerAdapter",
  ],
};

export const ASYNC_TASK: Listener = {
  events: ["onPreExecute", "doInBackground", "onProgressUpdate", "onPostExecute"],
  open: (id) => `private class ${id} extends AsyncTask<String, Integer, String> {`,
  close: () => "}",
  imports: [],
};
