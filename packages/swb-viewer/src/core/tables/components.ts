/** The components that an activity can have, such as a timer or a dialog. */

/** A kind of component that Sketchware Pro has. */
export interface ComponentType {
  /** The number that a project saves. */
  type: number;
  /** The name in Sketchware Pro, for example `Intent` or `SharedPreferences`. */
  name: string;
  /** The menu that lists the components of this type, for example `file` for `%m.file`. */
  menu: string;
}

const COMPONENT_TYPES: readonly ComponentType[] = [
  { type: 1, name: "Intent", menu: "intent" },
  { type: 2, name: "SharedPreferences", menu: "file" },
  { type: 3, name: "Calendar", menu: "calendar" },
  { type: 4, name: "Vibrator", menu: "vibrator" },
  { type: 5, name: "Timer", menu: "timer" },
  { type: 6, name: "Firebase DB", menu: "firebase" },
  { type: 7, name: "Dialog", menu: "dialog" },
  { type: 8, name: "MediaPlayer", menu: "mediaplayer" },
  { type: 9, name: "SoundPool", menu: "soundpool" },
  { type: 10, name: "ObjectAnimator", menu: "objectanimator" },
  { type: 11, name: "Gyroscope", menu: "gyroscope" },
  { type: 12, name: "Firebase Auth", menu: "firebaseauth" },
  { type: 13, name: "Interstitial Ad", menu: "interstitialad" },
  { type: 14, name: "Firebase Storage", menu: "firebasestorage" },
  { type: 15, name: "Camera", menu: "camera" },
  { type: 16, name: "FilePicker", menu: "filepicker" },
  { type: 17, name: "RequestNetwork", menu: "requestnetwork" },
  { type: 18, name: "TextToSpeech", menu: "texttospeech" },
  { type: 19, name: "SpeechToText", menu: "speechtotext" },
  { type: 20, name: "BluetoothConnect", menu: "bluetoothconnect" },
  { type: 21, name: "LocationManager", menu: "locationmanager" },
  { type: 22, name: "RewardedVideoAd", menu: "videoad" },
  { type: 23, name: "ProgressDialog", menu: "progressdialog" },
  { type: 24, name: "DatePickerDialog", menu: "datepickerdialog" },
  { type: 25, name: "TimePickerDialog", menu: "timepickerdialog" },
  { type: 26, name: "Notification", menu: "notification" },
  { type: 27, name: "FragmentAdapter", menu: "fragmentAdapter" },
  { type: 28, name: "PhoneAuth", menu: "phoneauth" },
  { type: 30, name: "Cloud Message", menu: "cloudmessage" },
  { type: 31, name: "Google Login", menu: "googlelogin" },
  { type: 36, name: "AsyncTask", menu: "asynctask" },
];

const COMPONENT_BY_TYPE = new Map(COMPONENT_TYPES.map((component) => [component.type, component]));

/**
 * The kind of component with this number, or `undefined` for a component from the author's own
 * collection.
 */
export function componentType(type: number): ComponentType | undefined {
  return COMPONENT_BY_TYPE.get(type);
}
