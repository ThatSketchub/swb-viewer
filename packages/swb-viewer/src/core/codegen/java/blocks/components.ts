/** The activity, and components for data and time: intents, files, dates, timers and dialogs. */
import { isEmptyText, lines, type BlockCode, type BlockCodeTable } from "./block-code";

export const COMPONENT_BLOCKS: BlockCodeTable = {
  // The activity itself
  doToast: ([text]) => `SketchwareUtil.showMessage(getApplicationContext(), ${text});`,
  copyToClipboard: ([text]) =>
    `((ClipboardManager) getSystemService(getApplicationContext().CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("clipboard", ${text}));`,
  setTitle: ([title]) => `setTitle(${title});`,
  finishActivity: "finish();",

  // Intent
  intentSetAction: ([intent, action]) =>
    `${intent}.setAction(${isEmptyText(action) ? "" : `Intent.${action}`});`,
  intentSetData: ([intent, address]) => `${intent}.setData(Uri.parse(${address}));`,
  intentSetScreen: ([intent, activity]) =>
    `${intent}.setClass(getApplicationContext(), ${activity}.class);`,
  intentPutExtra: ([intent, key, value]) => `${intent}.putExtra(${key}, ${value});`,
  intentSetFlags: ([intent, flags]) => `${intent}.setFlags(Intent.FLAG_ACTIVITY_${flags});`,
  intentGetString: ([key]) => `getIntent().getStringExtra(${key})`,
  startActivity: ([intent]) => `startActivity(${intent});`,

  // Shared preferences
  fileSetFileName: ([file, name]) =>
    `${file} = getApplicationContext().getSharedPreferences(${name}, Activity.MODE_PRIVATE);`,
  fileGetData: ([file, key]) => `${file}.getString(${key}, "")`,
  fileSetData: ([file, key, value]) => `${file}.edit().putString(${key}, ${value}).commit();`,
  fileRemoveData: ([file, key]) => `${file}.edit().remove(${key}).commit();`,

  // Calendar
  calendarGetNow: ([calendar]) => `${calendar} = Calendar.getInstance();`,
  calendarAdd: ([calendar, field, amount]) =>
    `${calendar}.add(Calendar.${field}, (int)(${amount}));`,
  calendarSet: ([calendar, field, value]) => `${calendar}.set(Calendar.${field}, (int)(${value}));`,
  calendarFormat: ([calendar, pattern]) => {
    const used = isEmptyText(pattern) ? '"yyyy/MM/dd hh:mm:ss"' : pattern;
    return `new SimpleDateFormat(${used}).format(${calendar}.getTime())`;
  },
  calendarDiff: ([later, earlier]) =>
    `(long)(${later}.getTimeInMillis() - ${earlier}.getTimeInMillis())`,
  calendarGetTime: ([calendar]) => `${calendar}.getTimeInMillis()`,
  calendarSetTime: ([calendar, time]) => `${calendar}.setTimeInMillis((long)(${time}));`,

  // Timer
  timerAfter: ([timer, delay], { inside }) =>
    lines(newTimerTask(timer, inside), `_timer.schedule(${timer}, (int)(${delay}));`),
  timerEvery: ([timer, delay, period], { inside }) =>
    lines(
      newTimerTask(timer, inside),
      `_timer.scheduleAtFixedRate(${timer}, (int)(${delay}), (int)(${period}));`,
    ),
  timerCancel: ([timer]) => `${timer}.cancel();`,

  // Dialog
  dialogSetTitle: ([dialog, title]) => `${dialog}.setTitle(${title});`,
  dialogSetMessage: ([dialog, message]) => `${dialog}.setMessage(${message});`,
  dialogOkButton: dialogButton("setPositiveButton"),
  dialogCancelButton: dialogButton("setNegativeButton"),
  dialogNeutralButton: dialogButton("setNeutralButton"),
  dialogShow: ([dialog]) => `${dialog}.create().show();`,

  // Request network
  requestnetworkSetParams: ([network, map, type]) =>
    `${network}.setParams(${map}, RequestNetworkController.${type});`,
  requestnetworkSetHeaders: ([network, map]) => `${network}.setHeaders(${map});`,
  requestnetworkStartRequestNetwork: ([network, method, address, tag]) =>
    `${network}.startRequestNetwork(RequestNetworkController.${method}, ${address}, ${tag}, _${network}_request_listener);`,

  // Sketchware Pro has no code for these any more.
  interstitialadCreate: "",
  interstitialadLoadAd: "",
  interstitialadShow: "",
};

function newTimerTask(timer: string, inside: string): string {
  return lines(
    `${timer} = new TimerTask() {`,
    "@Override",
    "public void run() {",
    "runOnUiThread(new Runnable() {",
    "@Override",
    "public void run() {",
    inside,
    "}",
    "});",
    "}",
    "};",
  );
}

function dialogButton(method: string): BlockCode {
  return ([dialog, label], { inside }) =>
    lines(
      `${dialog}.${method}(${label}, new DialogInterface.OnClickListener() {`,
      "@Override",
      "public void onClick(DialogInterface _dialog, int _which) {",
      inside,
      "}",
      "});",
    );
}
