/** `onActivityResult`, where a picture, a picked file or an account comes back from another app. */
import type { ComponentEntry } from "../../../types";
import { withoutMarks } from "../../marks";
import { componentCode, ComponentType } from "./components";
import type { ActivityScope } from "./scope";

const FIRST_REQUEST_CODE = 101;

/** The events after which `_resultCode` is `RESULT_OK`. */
const SUCCESS_EVENTS: ReadonlySet<string> = new Set([
  "onPictureTaken",
  "onFilesPicked",
  "onAccountPicker",
]);

const CANCEL_EVENTS: ReadonlySet<string> = new Set([
  "onPictureTakenCancel",
  "onFilesPickedCancel",
  "onAccountPickerCancelled",
]);

/** The code of both events of a component. */
interface Result {
  type: number;
  onSuccess: string;
  onCancel: string;
}

/** The numbers that tell the answers of different components apart. */
export function requestCodeFields({ logic }: ActivityScope): string[] {
  return logic.components
    .filter(opensOtherApp)
    .map(({ id }, index) => `public final int ${requestCode(id)} = ${FIRST_REQUEST_CODE + index};`);
}

/** Whether the component opens another app and waits for its answer. */
export function opensOtherApp({ type }: Pick<ComponentEntry, "type">): boolean {
  return componentCode({ type })?.opensOtherApp ?? false;
}

function requestCode(id: string): string {
  return `REQ_CD_${id.toUpperCase()}`;
}

/** The whole method, or nothing when no script needs it. */
export function activityResultMethod(scope: ActivityScope): string[] {
  const script = scope.script("onActivityResult_onActivityResult");
  const cases = [...results(scope)].map(([id, result]) => resultCase(id, result));
  if (withoutMarks(script) === "" && cases.length === 0) return [];
  return [
    "",
    "@Override",
    `${scope.isFragment ? "public" : "protected"} void onActivityResult(int _requestCode, int _resultCode, Intent _data) {`,
    "super.onActivityResult(_requestCode, _resultCode, _data);",
    script,
    "switch (_requestCode) {",
    cases.join("\n\n"),
    "default:",
    "break;",
    "}",
    "}",
  ];
}

/** By the id of the component, in the order of the events. */
function results(scope: ActivityScope): Map<string, Result> {
  const found = new Map<string, Result>();
  for (const { key, eventType, eventName, targetId, targetType } of scope.logic.events) {
    if (eventType !== 2 || !opensOtherApp({ type: targetType })) continue;
    const result = found.get(targetId) ?? { type: targetType, onSuccess: "", onCancel: "" };
    found.set(targetId, result);
    if (SUCCESS_EVENTS.has(eventName)) result.onSuccess = scope.script(key);
    else if (CANCEL_EVENTS.has(eventName)) result.onCancel = scope.script(key);
  }
  return found;
}

function resultCase(id: string, { type, onSuccess, onCancel }: Result): string {
  return [
    `case ${requestCode(id)}:`,
    "if (_resultCode == Activity.RESULT_OK) {",
    ...readResult(type, id),
    onSuccess,
    "}",
    "else {",
    onCancel,
    "}",
    "break;",
  ].join("\n");
}

/** The statements that set the variable for the value blocks of the event. */
function readResult(type: number, id: string): string[] {
  switch (type) {
    case ComponentType.FilePicker:
      return [
        "ArrayList<String> _filePath = new ArrayList<>();",
        "if (_data != null) {",
        "if (_data.getClipData() != null) {",
        "for (int _index = 0; _index < _data.getClipData().getItemCount(); _index++) {",
        "ClipData.Item _item = _data.getClipData().getItemAt(_index);",
        "_filePath.add(FileUtil.convertUriToFilePath(getApplicationContext(), _item.getUri()));",
        "}",
        "}",
        "else if (_data.getData() != null) {",
        "_filePath.add(FileUtil.convertUriToFilePath(getApplicationContext(), _data.getData()));",
        "}",
        "}",
      ];
    case ComponentType.Camera:
      return [`String _filePath = _file_${id}.getAbsolutePath();`, ""];
    default:
      return [
        "Task<GoogleSignInAccount> _task = GoogleSignIn.getSignedInAccountFromIntent(_data);",
        "",
      ];
  }
}
