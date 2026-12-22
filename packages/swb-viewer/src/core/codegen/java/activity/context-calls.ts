/** Changes calls that only work in one kind of class, and fills in the name of the class. */
import type { GeneratedText } from "../../types";
import { applyEdits, type TextEdit } from "../../text-edits";
import type { ActivityScope } from "./scope";

/** An activity has these methods, but a fragment has to ask its activity for them. */
const CALLS_IN_FRAGMENTS = {
  "getApplicationContext()": "getContext().getApplicationContext()",
  "getBaseContext()": "getActivity().getBaseContext()",
  "(ClipboardManager) getSystemService": "(ClipboardManager) getContext().getSystemService",
  "(Vibrator) getSystemService": "(Vibrator) getContext().getSystemService",
  "(SensorManager) getSystemService": "(SensorManager) getContext().getSystemService",
  "Typeface.createFromAsset(getAssets()": "Typeface.createFromAsset(getContext().getAssets()",
  "= getAssets().open": "= getContext().getAssets().open",
  "AlertDialog.Builder(this);": "AlertDialog.Builder(getActivity());",
  "SpeechRecognizer.createSpeechRecognizer(this);":
    "SpeechRecognizer.createSpeechRecognizer(getContext());",
  "new RequestNetwork(this);": "new RequestNetwork((Activity) getContext());",
  "new BluetoothConnect(this);": "new BluetoothConnect((Activity) getContext());",
  "MobileAds.getRewardedVideoAdInstance(this);":
    "MobileAds.getRewardedVideoAdInstance(getContext());",
  "runOnUiThread(new": "getActivity().runOnUiThread(new",
  ".setLayoutManager(new LinearLayoutManager(this":
    ".setLayoutManager(new LinearLayoutManager(getContext()",
  "getLayoutInflater()": "getActivity().getLayoutInflater()",
  "getSupportFragmentManager()": "getActivity().getSupportFragmentManager()",
};

/** With AppCompat, an activity has another method for its fragments. */
const CALLS_WITH_APP_COMPAT = { getFragmentManager: "getSupportFragmentManager" };

/** What the code has to know about the class that it is in. */
export type ClassOfCode = Pick<ActivityScope, "className" | "isFragment" | "facts">;

/** What a regular expression would not take literally. A name in a project can have any sign. */
const SIGNS_OF_PATTERNS = /[\\^$.*+?()[\]{}|]/g;

/**
 * Goes through the whole code of an activity, also through the author's own statements. The result
 * is `null` when it would have more letters than `longest`.
 */
export function fitCallsToClass(
  code: GeneratedText,
  { className, isFragment, facts }: ClassOfCode,
  longest: number,
): GeneratedText | null {
  const names = {
    $className: className,
    $context: isFragment ? "getContext()" : `${className}.this`,
  };
  if (!isFragment) {
    const calls = facts.usesAppCompat ? CALLS_WITH_APP_COMPAT : {};
    return replaceWords(code, { ...calls, ...names }, longest);
  }
  const changed = replaceWords(code, { ...CALLS_IN_FRAGMENTS, ...names }, longest);
  const addContext = (call: string) => (call.startsWith(".") ? call : `getContext().${call}`);
  const withContext =
    changed && replacePattern(changed, /\.?getSharedPreferences/g, addContext, longest);
  return (
    withContext && replaceWords(withContext, { [`${className}.this`]: "getContext()" }, longest)
  );
}

function replaceWords(
  code: GeneratedText,
  words: Record<string, string>,
  longest: number,
): GeneratedText | null {
  const alternatives = Object.keys(words).map((word) => word.replace(SIGNS_OF_PATTERNS, "\\$&"));
  const pattern = new RegExp(alternatives.join("|"), "g");
  return replacePattern(code, pattern, (word) => words[word]!, longest);
}

function replacePattern(
  code: GeneratedText,
  pattern: RegExp,
  replacement: (found: string) => string,
  longest: number,
): GeneratedText | null {
  const edits: TextEdit[] = [];
  let { length } = code.text;
  for (const { 0: found, index } of code.text.matchAll(pattern)) {
    const text = replacement(found);
    length += text.length - found.length;
    if (length > longest) return null;
    edits.push({ start: index, end: index + found.length, text });
  }
  return edits.length === 0 ? code : applyEdits(code, edits);
}
