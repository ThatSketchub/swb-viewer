import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../../test/support/build-project";
import {
  block,
  numberBlocks,
  otherBlock,
  within,
  type BlockDescription,
  type SwbDescription,
} from "../../../../../test/support/build-swb";
import { classicSpec } from "../../../tables/blocks";
import { CLASSIC_BLOCKS } from "../../../tables/data/classic-blocks";
import { collectAppFacts } from "../../facts";
import { createCodeMarks } from "../../marks";
import { blocksToJava } from "../blocks";
import { COMPONENT_BLOCKS } from "./components";
import { CONTROL_BLOCKS } from "./control";
import { DEVICE_BLOCKS } from "./devices";
import { FILE_BLOCKS } from "./files";
import { FIREBASE_BLOCKS } from "./firebase";
import { LIST_VIEW_BLOCKS } from "./list-views";
import { LIST_BLOCKS } from "./lists";
import { MATH_BLOCKS } from "./maths";
import { MEDIA_BLOCKS } from "./media";
import { ONLINE_VIEW_BLOCKS } from "./online-views";
import { OPERATOR_BLOCKS } from "./operators";
import { TEXT_BLOCKS } from "./texts";
import { VARIABLE_BLOCKS } from "./variables";
import { VIEW_BLOCKS } from "./views";

/** The texts of the blocks that the table of the classic ones leaves out. */
const OTHER_SPECS: Record<string, string> = {
  currentTime: "current time",
  fabIcon: "fab set icon %m.resource",
  fabSize: "fab set size %m.fabsize",
  fabVisibility: "fab %m.fabvisible",
  fileSetFileName: "%m.file set file name %s",
  gridSetCustomViewData: "%m.gridview set custom view data %m.listMap",
  pagerSetCustomViewData: "%m.viewpager set custom view data %m.listMap",
  recyclerSetCustomViewData: "%m.recyclerview set custom view data %m.listMap",
  spnSetCustomViewData: "%m.spinner set custom view data %m.listMap",
};

/** A block that is not in the small table of the test support. */
function classic(opCode: string, ...values: string[]): BlockDescription {
  const spec = Object.hasOwn(OTHER_SPECS, opCode) ? OTHER_SPECS[opCode] : classicSpec(opCode);
  return otherBlock({ opCode, type: " ", spec: spec ?? "" }, ...values);
}

function javaOf(script: BlockDescription, description: SwbDescription = {}): string {
  const project = buildProject(description);
  const marks = createCodeMarks();
  const code = blocksToJava(numberBlocks([script]), {
    project,
    facts: collectAppFacts(project),
    className: "MainActivity",
    scriptKey: "test",
    marks,
  });
  return marks.finish(code).text;
}

const WITH_VIEW_BINDING: SwbDescription = { settings: { enable_viewbinding: "true" } };
const LISTENER = "new View.OnClickListener() {\n@Override\npublic void onClick(View _view) {";

type Case = [opCode: string, values: string[], java: string];

const CASES: Record<string, Case[]> = {
  "variables, maps and JSON": [
    ["setVarBoolean", ["isOpen", "true"], "isOpen = true;"],
    ["setVarInt", ["total", "1.5"], "total = 1.5d;"],
    ["setVarString", ["name", "Fern"], 'name = "Fern";'],
    ["increaseInt", ["total"], "total++;"],
    ["mapCreateNew", ["plant"], "plant = new HashMap<>();"],
    ["mapPut", ["plant", "name", "Fern"], 'plant.put("name", "Fern");'],
    ["mapGet", ["plant", "name"], 'plant.get("name").toString()'],
    ["mapContainKey", ["plant", "name"], 'plant.containsKey("name")'],
    ["mapRemoveKey", ["plant", "name"], 'plant.remove("name");'],
    ["mapIsEmpty", ["plant"], "plant.isEmpty()"],
    ["mapGetAllKeys", ["plant", "keys"], "SketchwareUtil.getAllKeysFromMap(plant, keys);"],
    ["mapToStr", ["plant"], "new Gson().toJson(plant)"],
    [
      "strToMap",
      ["{}", "plant"],
      'plant = new Gson().fromJson("{}", new TypeToken<HashMap<String, Object>>(){}.getType());',
    ],
    [
      "strToListMap",
      ["[]", "plants"],
      'plants = new Gson().fromJson("[]", new TypeToken<ArrayList<HashMap<String, Object>>>(){}.getType());',
    ],
  ],
  lists: [
    ["addListInt", ["5", "prices"], "prices.add(Double.valueOf(5));"],
    ["insertListInt", ["5", "0", "prices"], "prices.add((int)(0), Double.valueOf(5));"],
    ["getAtListInt", ["0", "prices"], "prices.get((int)(0)).doubleValue()"],
    ["containListInt", ["prices", "5"], "prices.contains(5)"],
    ["addListStr", ["Fern", "names"], 'names.add("Fern");'],
    ["insertListStr", ["Fern", "0", "names"], 'names.add((int)(0), "Fern");'],
    ["getAtListStr", ["0", "names"], "names.get((int)(0))"],
    ["indexListStr", ["Fern", "names"], 'names.indexOf("Fern")'],
    [
      "insertListMap",
      ["name", "Fern", "0", "plants"],
      '{\nHashMap<String, Object> _item = new HashMap<>();\n_item.put("name", "Fern");\nplants.add((int)0, _item);\n}',
    ],
    ["getAtListMap", ["0", "name", "plants"], 'plants.get((int)0).get("name").toString()'],
    ["setListMap", ["name", "Fern", "0", "plants"], 'plants.get((int)0).put("name", "Fern");'],
    ["containListMap", ["plants", "0", "name"], 'plants.get((int)0).containsKey("name")'],
    ["insertMapToList", ["plant", "0", "plants"], "plants.add((int)0, plant);"],
    ["getMapInList", ["0", "plants", "plant"], "plant = plants.get((int)0);"],
    ["deleteList", ["0", "names"], "names.remove((int)(0));"],
    ["lengthList", ["names"], "names.size()"],
    ["clearList", ["names"], "names.clear();"],
  ],
  "operators and texts": [
    ["=", ["a", "1"], "a == 1"],
    ["%", ["a", "2"], "a % 2"],
    ["||", ["a", "b"], "a || b"],
    ["not", ["a"], "!a"],
    ["stringLength", ["Fern"], '"Fern".length()'],
    ["stringIndex", ["e", "Fern"], '"Fern".indexOf("e")'],
    ["stringSub", ["Fern", "0", "2"], '"Fern".substring((int)(0), (int)(2))'],
    ["stringReplaceAll", ["Fern", "[a-z]", ""], '"Fern".replaceAll("[a-z]", "")'],
    ["toNumber", ["5"], 'Double.parseDouble("5")'],
    ["toNumber", [""], 'Double.parseDouble("0")'],
    ["toString", ["5"], "String.valueOf((long)(5))"],
    ["toStringWithDecimal", ["5"], "String.valueOf(5)"],
    ["toStringFormat", ["5", "0.00"], 'new DecimalFormat("0.00").format(5)'],
    ["addSourceDirectly", ['log("x");\r\nrun();'], 'log("x");\nrun();'],
  ],
  maths: [
    ["random", ["1", "6"], "SketchwareUtil.getRandom((int)(1), (int)(6))"],
    ["currentTime", [], "System.currentTimeMillis()"],
    ["mathPi", [], "Math.PI"],
    ["mathPow", ["2", "8"], "Math.pow(2, 8)"],
    ["mathLog10", ["100"], "Math.log10(100)"],
    ["mathToDegree", ["3"], "Math.toDegrees(3)"],
    ["mathGetDip", ["8"], "SketchwareUtil.getDip(getApplicationContext(), (int)(8))"],
  ],
  views: [
    ["viewOnClick", ["save"], `save.setOnClickListener(${LISTENER}\n\n}\n});`],
    ["setEnable", ["save", "false"], "save.setEnabled(false);"],
    ["setVisible", ["save", "GONE"], "save.setVisibility(View.GONE);"],
    ["setRotate", ["photo", "90"], "photo.setRotation((float)(90));"],
    ["setAlpha", ["photo", "0.5"], "photo.setAlpha((float)(0.5d));"],
    ["getLocationX", ["photo"], "SketchwareUtil.getLocationX(photo)"],
    ["setBgResource", ["photo", "leaf.9"], "photo.setBackgroundResource(R.drawable.leaf);"],
    ["setBgResource", ["photo", "NONE"], "photo.setBackgroundResource(0);"],
    ["setImage", ["photo", "Leaf"], "photo.setImageResource(R.drawable.leaf);"],
    [
      "setImageUrl",
      ["photo", "https://example.com/leaf.png"],
      'Glide.with(getApplicationContext()).load(Uri.parse("https://example.com/leaf.png")).into(photo);',
    ],
    ["setImageUrl", ["photo", ""], ""],
    ["setTypeface", ["title", "default_font", "bold"], "title.setTypeface(Typeface.DEFAULT, 1);"],
    [
      "setTypeface",
      ["title", "leaves", "bold|italic"],
      'title.setTypeface(Typeface.createFromAsset(getAssets(),"fonts/leaves.ttf"), 3);',
    ],
    ["seekBarSetMax", ["volume", "10"], "volume.setMax((int)10);"],
    ["setThumbResource", ["wifi", "Dot"], "wifi.setThumbResource(R.drawable.dot)"],
    ["calnedarViewSetMaxDate", ["days", "5"], "days.setMaxDate((long)(5));"],
    ["fabIcon", ["add"], "_fab.setImageResource(R.drawable.add);"],
    ["fabSize", ["MINI"], "_fab.setSize(FloatingActionButton.SIZE_MINI);"],
    ["fabVisibility", ["hide"], "_fab.hide();"],
  ],
  "lists on the screen": [
    [
      "listSetData",
      ["list1", "names"],
      "list1.setAdapter(new ArrayAdapter<String>(getBaseContext(), android.R.layout.simple_list_item_1, names));",
    ],
    ["listSetCustomViewData", ["list1", "plants"], "list1.setAdapter(new List1Adapter(plants));"],
    ["listRefresh", ["list1"], "((BaseAdapter)list1.getAdapter()).notifyDataSetChanged();"],
    [
      "listGetCheckedPositions",
      ["list1", "chosen"],
      "chosen = SketchwareUtil.getCheckedItemPositionsToArray(list1);",
    ],
    [
      "recyclerSetCustomViewData",
      ["my_rows", "plants"],
      "my_rows.setAdapter(new My_rowsAdapter(plants));",
    ],
    ["spnSetSelection", ["sizes", "2"], "sizes.setSelection((int)(2));"],
  ],
  "views that are online": [
    ["webViewLoadUrl", ["web", "https://example.com"], 'web.loadUrl("https://example.com");'],
    [
      "webViewSetCacheMode",
      ["web", "LOAD_NO_CACHE"],
      "web.getSettings().setCacheMode(WebSettings.LOAD_NO_CACHE);",
    ],
    ["mapViewZoomIn", ["map"], "_map_controller.zoomIn();"],
    [
      "mapViewSetMarkerColor",
      ["map", "home", "HUE_RED", "1"],
      '_map_controller.setMarkerColor("home", BitmapDescriptorFactory.HUE_RED, 1);',
    ],
    [
      "mapViewSetMarkerIcon",
      ["map", "home", "Pin"],
      '_map_controller.setMarkerIcon("home", R.drawable.pin);',
    ],
    ["adViewLoadAd", ["ad"], "ad.loadAd(new AdRequest.Builder().build());"],
  ],
  "components for data and time": [
    ["intentSetAction", ["go", "ACTION_VIEW"], "go.setAction(Intent.ACTION_VIEW);"],
    [
      "intentSetScreen",
      ["go", "HelpActivity"],
      "go.setClass(getApplicationContext(), HelpActivity.class);",
    ],
    ["intentSetFlags", ["go", "CLEAR_TOP"], "go.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);"],
    ["fileGetData", ["data", "name"], 'data.getString("name", "")'],
    ["fileSetData", ["data", "name", "Fern"], 'data.edit().putString("name", "Fern").commit();'],
    ["calendarAdd", ["day", "MONTH", "1"], "day.add(Calendar.MONTH, (int)(1));"],
    ["calendarFormat", ["day", "yyyy"], 'new SimpleDateFormat("yyyy").format(day.getTime())'],
    [
      "calendarFormat",
      ["day", ""],
      'new SimpleDateFormat("yyyy/MM/dd hh:mm:ss").format(day.getTime())',
    ],
    ["calendarDiff", ["end", "start"], "(long)(end.getTimeInMillis() - start.getTimeInMillis())"],
    ["timerCancel", ["tick"], "tick.cancel();"],
    [
      "requestnetworkStartRequestNetwork",
      ["net", "GET", "https://example.com", "a"],
      'net.startRequestNetwork(RequestNetworkController.GET, "https://example.com", "a", _net_request_listener);',
    ],
    ["interstitialadShow", ["ad"], ""],
  ],
  "sounds, speech and animations": [
    [
      "mediaplayerCreate",
      ["song", "Rain"],
      "song = MediaPlayer.create(getApplicationContext(), R.raw.rain);",
    ],
    ["soundpoolLoad", ["pool", "drop"], "pool.load(getApplicationContext(), R.raw.drop, 1);"],
    [
      "soundpoolStreamPlay",
      ["pool", "1", "2"],
      "pool.play((int)(1), 1.0f, 1.0f, 1, (int)(2), 1.0f);",
    ],
    ["textToSpeechSpeak", ["voice", "Hi"], 'voice.speak("Hi", TextToSpeech.QUEUE_ADD, null);'],
    ["speechToTextShutdown", ["ear"], "ear.cancel();\near.destroy();"],
    ["objectanimatorSetProperty", ["turn", "rotation"], 'turn.setPropertyName("rotation");'],
    [
      "objectanimatorSetFromTo",
      ["turn", "0", "90"],
      "turn.setFloatValues((float)(0), (float)(90));",
    ],
    [
      "objectanimatorSetInterpolator",
      ["turn", "Bounce"],
      "turn.setInterpolator(new BounceInterpolator());",
    ],
    [
      "objectanimatorSetInterpolator",
      ["turn", "AccelerateDecelerate"],
      "turn.setInterpolator(new LinearInterpolator());",
    ],
  ],
  devices: [
    ["vibratorAction", ["buzz", "200"], "buzz.vibrate((long)(200));"],
    ["filepickerstartpickfiles", ["picker"], "startActivityForResult(picker, REQ_CD_PICKER);"],
    ["gyroscopeStopListen", ["gyro"], "gyro.unregisterListener(_gyro_sensor_listener);"],
    [
      "bluetoothConnectSendData",
      ["blue", "Hi", "a"],
      'blue.sendData(_blue_bluetooth_connection_listener, "Hi", "a");',
    ],
    [
      "locationManagerRequestLocationUpdates",
      ["place", "GPS_PROVIDER", "1000", "5"],
      "if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {\nplace.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 5, _place_location_listener);\n}",
    ],
  ],
  Firebase: [
    ["firebaseAdd", ["plants", "fern", "plant"], 'plants.child("fern").updateChildren(plant);'],
    ["firebaseStartListen", ["plants"], "plants.addChildEventListener(_plants_child_listener);"],
    [
      "firebaseauthSignInUser",
      ["auth", "me@example.com", "secret"],
      'auth.signInWithEmailAndPassword("me@example.com", "secret").addOnCompleteListener(MainActivity.this, _auth_sign_in_listener);',
    ],
    ["firebaseauthSignInUser", ["auth", "me@example.com", ""], ""],
    [
      "firebaseauthGetUid",
      [],
      '(FirebaseAuth.getInstance().getCurrentUser() != null ? FirebaseAuth.getInstance().getCurrentUser().getUid() : "")',
    ],
    [
      "firebasestorageDelete",
      ["photos", "gs://a"],
      '_firebase_storage.getReferenceFromUrl("gs://a").delete().addOnSuccessListener(_photos_delete_success_listener).addOnFailureListener(_photos_failure_listener);',
    ],
  ],
  files: [
    ["fileutilwrite", ["text", "a.txt"], 'FileUtil.writeFile("a.txt", "text");'],
    ["fileutilread", ["a.txt"], 'FileUtil.readFile("a.txt")'],
    ["fileutilread", [""], ""],
    ["fileutilcopy", ["a.txt", ""], ""],
    ["fileutilisdir", [""], 'FileUtil.isDirectory("")'],
    ["getPublicDir", ["DIRECTORY_MUSIC"], "FileUtil.getPublicDir(Environment.DIRECTORY_MUSIC)"],
    ["resizeBitmapFileToCircle", ["a", "b"], 'FileUtil.resizeBitmapFileToCircle("a", "b");'],
    ["rotateBitmapFile", ["a", "b", "90"], 'FileUtil.rotateBitmapFile("a", "b", 90);'],
    // The method takes the height first.
    [
      "cropBitmapFileFromCenter",
      ["a", "b", "10", "20"],
      'FileUtil.cropBitmapFileFromCenter("a", "b", 20, 10);',
    ],
  ],
};

describe.each(Object.entries(CASES))("the code for %s", (_, cases) => {
  it.each(cases)("%s with %j", (opCode, values, java) => {
    expect(javaOf(classic(opCode, ...values))).toBe(java);
  });
});

describe("blocks with others inside", () => {
  const inside = [block("break")];

  it("run them when a timer is over", () => {
    expect(javaOf(within(block("timerEvery", "tick", 0, 500), inside))).toBe(
      [
        "tick = new TimerTask() {",
        "@Override",
        "public void run() {",
        "runOnUiThread(new Runnable() {",
        "@Override",
        "public void run() {",
        "break;",
        "}",
        "});",
        "}",
        "};",
        "_timer.scheduleAtFixedRate(tick, (int)(0), (int)(500));",
      ].join("\n"),
    );
  });

  it("run them when a button of a dialog is clicked", () => {
    expect(javaOf(within(block("dialogCancelButton", "ask", "No"), inside))).toBe(
      'ask.setNegativeButton("No", new DialogInterface.OnClickListener() {\n@Override\npublic void onClick(DialogInterface _dialog, int _which) {\nbreak;\n}\n});',
    );
  });

  it("run them when Firebase has sent a list", () => {
    const java = javaOf(within(classic("firebaseGetChildren", "plants", "all"), inside));

    expect(java).toContain("all = new ArrayList<>();\ntry {");
    expect(java).toContain("_e.printStackTrace();\n}\nbreak;\n}\n@Override");
  });
});

describe("code that depends on the project", () => {
  it("only opens a drawer that is there", () => {
    const withDrawer: SwbDescription = { screens: [{ name: "main", drawer: true }] };

    expect(javaOf(block("openDrawer"))).toBe("");
    expect(javaOf(block("openDrawer"), withDrawer)).toBe(
      "_drawer.openDrawer(GravityCompat.START);",
    );
    expect(javaOf(block("isDrawerOpen"), { ...withDrawer, ...WITH_VIEW_BINDING })).toBe(
      "binding.Drawer.isDrawerOpen(GravityCompat.START)",
    );
  });

  it("uses the names of the binding class with view binding", () => {
    expect(javaOf(classic("fabVisibility", "show"), WITH_VIEW_BINDING)).toBe("binding.Fab.show();");
    expect(javaOf(classic("listSetCustomViewData", "my_rows", "all"), WITH_VIEW_BINDING)).toBe(
      "binding.myRows.setAdapter(new MyRowsAdapter(all));",
    );
  });

  it("asks for the location in the way of an old activity without AppCompat", () => {
    const java = javaOf(
      classic("locationManagerRequestLocationUpdates", "place", "GPS_PROVIDER", "0", "0"),
      { libraries: { compat: { enabled: false } } },
    );

    expect(java).toContain("if (Build.VERSION.SDK_INT >= 23) {\nif (checkSelfPermission(");
    expect(java.match(/place\.requestLocationUpdates/g)).toHaveLength(2);
  });

  it("shows test ads on the devices of the author", () => {
    const ads = { admob: { enabled: true, testDevices: ["A1", "B2"] } };

    expect(javaOf(classic("adViewLoadAd", "ad"), { libraries: ads })).toBe(
      'ad.loadAd(new AdRequest.Builder().addTestDevice("A1")\n.addTestDevice("B2")\n.build());',
    );
  });
});

describe("the tables", () => {
  const tables = [
    COMPONENT_BLOCKS,
    CONTROL_BLOCKS,
    DEVICE_BLOCKS,
    FILE_BLOCKS,
    FIREBASE_BLOCKS,
    LIST_BLOCKS,
    LIST_VIEW_BLOCKS,
    MATH_BLOCKS,
    MEDIA_BLOCKS,
    ONLINE_VIEW_BLOCKS,
    OPERATOR_BLOCKS,
    TEXT_BLOCKS,
    VARIABLE_BLOCKS,
    VIEW_BLOCKS,
  ];
  const opCodes = tables.flatMap((table) => Object.keys(table));

  it("have every block once", () => {
    expect(new Set(opCodes).size).toBe(opCodes.length);
  });

  it("have every classic block", () => {
    const known = new Set(opCodes);
    const missing = CLASSIC_BLOCKS.flatMap(({ blocks }) => Object.keys(blocks)).filter(
      (opCode) => !known.has(opCode),
    );

    // Sketchware Pro itself has no code for this one.
    expect(missing).toEqual(["dialogDismiss"]);
  });
});
