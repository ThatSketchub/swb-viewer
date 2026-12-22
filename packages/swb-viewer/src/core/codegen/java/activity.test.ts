import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import {
  activityEvent,
  argument,
  block,
  component,
  componentEvent,
  drawerViewEvent,
  moreBlock,
  onCreate,
  otherBlock,
  variable,
  view,
  viewEvent,
  within,
  type BlockDescription,
  type LogicDescription,
  type SwbDescription,
} from "../../../../test/support/build-swb";
import { SwbError } from "../../errors";
import { ViewType } from "../../tables/view-types";
import type { SwbProject, ViewNode } from "../../types";
import type { CodeSpan } from "../types";
import { activityToJava } from "./activity";

const MAIN = "MainActivity.java";
const WITH_VIEW_BINDING = { enable_viewbinding: "true" };
/** The type of the component that the test helpers do not have. */
const FRAGMENT_ADAPTER = 27;
const WITHOUT_APP_COMPAT = { compat: { enabled: false } };

function javaOf(description: SwbDescription, javaName = MAIN): string {
  return activityToJava(buildProject(description), javaName).text;
}

/** The Java file of an activity with these variables, components, scripts and so on. */
function javaWith(logic: LogicDescription, rest: SwbDescription = {}): string {
  return javaOf({ ...rest, logic: { [MAIN]: logic } });
}

/** Java code as a test shows it: indented with two spaces, and further to the right. */
function java({ raw: [code = ""] }: TemplateStringsArray): string {
  const lines = code.split("\n").slice(1, -1);
  const margin = /^ */.exec(lines[0] ?? "")![0].length;
  return lines
    .map((line) => line.slice(margin).replace(/^(?: {2})+/, (it) => "\t".repeat(it.length / 2)))
    .join("\n");
}

/** A method, class or listener: the lines from its start to the bracket that closes it. */
function partOf(code: string, start: string): string {
  const lines = code.split("\n");
  const first = lines.findIndex((line) => line.trimStart().startsWith(start));
  if (first < 0) return "";
  const margin = /^\t*/.exec(lines[first]!)![0];
  const last = lines.findIndex((line, at) => at > first && line.startsWith(`${margin}}`));
  return lines
    .slice(first, last + 1)
    .map((line) => (line.startsWith(margin) ? line.slice(margin.length) : line))
    .join("\n");
}

function importsOf(code: string): string[] {
  return [...code.matchAll(/^import (.+);$/gm)].map(([, name]) => name!);
}

/** The lines between the head of the class and its first method. */
function fieldsOf(code: string): string[] {
  const inClass = code.slice(code.indexOf(" {\n") + 3, code.indexOf("\n\t@"));
  return inClass.trim().split(/\n\t?/);
}

/** Gives a view a class that the test helpers do not have. */
function changeView(project: SwbProject, id: string, changes: Partial<ViewNode>): void {
  const views = Object.values(project.layouts).flatMap(({ all }) => all);
  Object.assign(
    views.find((candidate) => candidate.id === id)!,
    changes,
  );
}

describe("activityToJava", () => {
  const description: SwbDescription = {
    layouts: { "main.xml": [view("TextView", "title"), view("Button", "save")] },
    logic: {
      [MAIN]: {
        variables: { count: "number" },
        scripts: [
          onCreate([block("setText", "title", "Hello")]),
          viewEvent("Button", "save", "onClick", [
            block("increaseInt", "count"),
            block("doToast", "Saved"),
          ]),
        ],
      },
    },
  };

  it("writes the whole file of an activity", () => {
    expect(javaOf(description)).toBe(java`
      package com.example.sample;

      import android.animation.*;
      import android.app.*;
      import android.content.*;
      import android.content.res.*;
      import android.graphics.*;
      import android.graphics.drawable.*;
      import android.media.*;
      import android.net.*;
      import android.os.*;
      import android.text.*;
      import android.text.style.*;
      import android.util.*;
      import android.view.*;
      import android.view.View;
      import android.view.View.*;
      import android.view.animation.*;
      import android.webkit.*;
      import android.widget.*;
      import android.widget.Button;
      import android.widget.TextView;
      import androidx.annotation.*;
      import androidx.appcompat.app.AppCompatActivity;
      import androidx.fragment.app.DialogFragment;
      import androidx.fragment.app.Fragment;
      import androidx.fragment.app.FragmentManager;
      import java.io.*;
      import java.text.*;
      import java.util.*;
      import java.util.regex.*;
      import org.json.*;

      public class MainActivity extends AppCompatActivity {

        private double count = 0;

        private TextView title;
        private Button save;

        @Override
        protected void onCreate(Bundle _savedInstanceState) {
          super.onCreate(_savedInstanceState);
          setContentView(R.layout.main);
          initialize(_savedInstanceState);
          initializeLogic(_savedInstanceState);
        }

        private void initialize(Bundle _savedInstanceState) {
          title = findViewById(R.id.title);
          save = findViewById(R.id.save);
          SketchwareUtil.applyEdgeToEdgeInsets(this, false, false, null);


          save.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View _view) {
              count++;
              SketchwareUtil.showMessage(getApplicationContext(), "Saved");
            }
          });
        }

        private void initializeLogic(Bundle _savedInstanceState) {
          title.setText("Hello");
        }

      }

    `);
  });

  it("tells where every script and block is", () => {
    const { text, spans } = activityToJava(buildProject(description), MAIN);
    const codeOf = ({ start, end }: CodeSpan) => text.slice(start, end);

    expect(spans.map((span) => [span.kind, span.id, codeOf(span)])).toEqual([
      [
        "script",
        "save_onClick",
        'count++;\n\t\t\t\tSketchwareUtil.showMessage(getApplicationContext(), "Saved");',
      ],
      ["block", "10", "count++;"],
      ["block", "11", 'SketchwareUtil.showMessage(getApplicationContext(), "Saved");'],
      ["script", "onCreate_initializeLogic", 'title.setText("Hello");'],
      ["block", "10", 'title.setText("Hello");'],
    ]);
  });

  it("puts the file into the folders of its package", () => {
    const project = buildProject({
      info: { packageName: "org.example.moss" },
      screens: [{ name: "main" }, { name: "plant_list" }],
    });

    const file = activityToJava(project, "PlantListActivity.java");
    expect(file.path).toBe("app/src/main/java/org/example/moss/PlantListActivity.java");
    expect(file.language).toBe("java");
    expect(file.text).toContain("package org.example.moss;");
    expect(file.text).toContain("setContentView(R.layout.plant_list);");
  });

  it("says which activity the project does not have", () => {
    const project = buildProject({});

    for (const name of ["OtherActivity.java", "main", "__proto__", "constructor"]) {
      expect(() => activityToJava(project, name)).toThrow(
        new SwbError("missing-file", `The project has no activity with the name ${name}.`),
      );
    }
  });
});

describe("the fields of an activity", () => {
  const description: SwbDescription = {
    layouts: { "main.xml": [view("EditText", "plant_name"), view("Button", "save")] },
    logic: {
      [MAIN]: {
        variables: {
          isWet: "boolean",
          height: "number",
          note: "text",
          plant: "map",
          "private File picture": "own",
        },
        lists: { heights: "number", names: "text", plants: "map" },
        components: [component("Timer", "clock"), component("Intent", "next")],
      },
    },
  };

  it("are the variables, lists, views and components", () => {
    expect(fieldsOf(javaOf(description))).toEqual([
      "private Timer _timer = new Timer();",
      "",
      "private boolean isWet = false;",
      "private double height = 0;",
      'private String note = "";',
      "private HashMap<String, Object> plant = new HashMap<>();",
      "private File picture;",
      "",
      "private ArrayList<Double> heights = new ArrayList<>();",
      "private ArrayList<String> names = new ArrayList<>();",
      "private ArrayList<HashMap<String, Object>> plants = new ArrayList<>();",
      "",
      "private EditText plant_name;",
      "private Button save;",
      "",
      "private TimerTask clock;",
      "private Intent next = new Intent();",
    ]);
  });

  it("have the binding class instead of the views with view binding", () => {
    const fields = fieldsOf(javaOf({ ...description, settings: WITH_VIEW_BINDING }));

    expect(fields).toContain("private MainBinding binding;");
    expect(fields).not.toContain("private Button save;");
  });

  it("have a second field for a map, also in the drawer", () => {
    const project = buildProject({
      screens: [{ name: "main", drawer: true }],
      settings: WITH_VIEW_BINDING,
      layouts: { "main.xml": [view("Button", "map")], "_drawer_main.xml": [view("Button", "map")] },
    });
    for (const { all } of Object.values(project.layouts)) all[0]!.type = ViewType.MapView;

    expect(fieldsOf(activityToJava(project, MAIN).text)).toEqual([
      "private MainBinding binding;",
      "",
      "private GoogleMapController _map_controller;",
      "private GoogleMapController __drawer_map_controller;",
    ]);
  });

  it("have the class that the author picked for a view", () => {
    const code = javaOf({
      layouts: {
        "main.xml": [
          view("TextView", "tag", { convert: "com.google.android.material.chip.Chip" }),
          view("LinearLayout", "more", { convert: "include" }),
          view("Button", "hidden", { inject: 'tools:replace="android:id"' }),
        ],
      },
    });

    expect(fieldsOf(code)).toEqual(["private Chip tag;"]);
    expect(importsOf(code)).toContain("com.google.android.material.chip.*");
  });
});

describe("the events of a view", () => {
  const description: SwbDescription = {
    layouts: { "main.xml": [view("Button", "save_all"), view("EditText", "note")] },
    logic: {
      [MAIN]: {
        scripts: [
          viewEvent("EditText", "note", "onTextChanged", [block("doToast", "Typed")]),
          viewEvent("Button", "save_all", "onClick", [block("doToast", "Saved")]),
        ],
      },
    },
  };

  it("stand in the order of the views", () => {
    const code = partOf(javaOf(description), "private void initialize(");

    expect(code.indexOf('"Saved"')).toBeGreaterThan(0);
    expect(code.indexOf('"Saved"')).toBeLessThan(code.indexOf('"Typed"'));
  });

  it("bring all the methods of their listener along", () => {
    expect(partOf(javaOf(description), "note.addTextChangedListener")).toBe(java`
      note.addTextChangedListener(new TextWatcher() {
        @Override
        public void onTextChanged(CharSequence _param1, int _param2, int _param3, int _param4) {
          final String _charSeq = _param1.toString();
          SketchwareUtil.showMessage(getApplicationContext(), "Typed");
        }

        @Override
        public void beforeTextChanged(CharSequence _param1, int _param2, int _param3, int _param4) {

        }

        @Override
        public void afterTextChanged(Editable _param1) {

        }
      });
    `);
  });

  it("reach the view through the binding with view binding", () => {
    const code = javaOf({ ...description, settings: WITH_VIEW_BINDING });

    expect(code).toContain("binding.saveAll.setOnClickListener(new View.OnClickListener() {");
    expect(code).not.toContain("findViewById(R.id.save_all)");
    expect(partOf(code, "protected void onCreate")).toBe(java`
      protected void onCreate(Bundle _savedInstanceState) {
        super.onCreate(_savedInstanceState);
        binding = MainBinding.inflate(getLayoutInflater());
        setContentView(binding.getRoot());
        initialize(_savedInstanceState);
        initializeLogic(_savedInstanceState);
      }
    `);
    expect(importsOf(code)).toContain("com.example.sample.databinding.*");
  });

  it("are left out when the view is not there", () => {
    const code = javaOf({ ...description, layouts: { "main.xml": [] } });

    expect(code).not.toContain("Listener");
  });

  it("have a comment instead of code that the project does not bring along", () => {
    const { text, spans } = activityToJava(
      buildProject({
        layouts: { "main.xml": [view("Button", "save")] },
        logic: {
          [MAIN]: {
            scripts: [viewEvent("Button", "save", "onShake", [block("doToast", "Shaken")])],
          },
        },
      }),
      MAIN,
    );

    const comment = '/* The project does not include the code for the event "onShake" of save. */';
    expect(text).toContain(`\t\t${comment}\n`);
    expect(spans).toEqual([
      {
        kind: "script",
        id: "save_onShake",
        start: text.indexOf(comment),
        end: text.indexOf(comment) + comment.length,
      },
    ]);
  });
});

describe("a view that is more than a button", () => {
  const VIEWS = {
    EditText: "addTextChangedListener(new TextWatcher() {",
    AutoCompleteTextView: "addTextChangedListener(new TextWatcher() {",
    CheckBox: "setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {",
    RatingBar: "setOnRatingBarChangeListener(new RatingBar.OnRatingBarChangeListener() {",
    TimePicker: "setOnTimeChangedListener(new TimePicker.OnTimeChangedListener() {",
    DatePicker: "init(_calendar.get(Calendar.YEAR)",
  };
  const EVENTS = {
    EditText: "onTextChanged",
    AutoCompleteTextView: "onTextChanged",
    CheckBox: "onCheckedChange",
    RatingBar: "onRatingChanged",
    TimePicker: "onTimeChanged",
    DatePicker: "onDateChanged",
  };

  it.each(Object.keys(VIEWS) as (keyof typeof VIEWS)[])(
    "has its own event and can also be clicked: %s",
    (className) => {
      // Sketchware Pro saves the second name with a space in front of it.
      const events = ["onClick", " onLongClick", EVENTS[className]];
      const project = buildProject({
        layouts: { "main.xml": [view("Button", "field")] },
        logic: {
          [MAIN]: {
            scripts: events.map((name) =>
              viewEvent("Button", "field", name, [block("doToast", name)]),
            ),
          },
        },
      });
      changeView(project, "field", { type: ViewType[className] });
      const { text } = activityToJava(project, MAIN);

      expect(text).toContain(`field.${VIEWS[className]}`);
      expect(text).toContain("field.setOnClickListener(new View.OnClickListener() {");
      expect(text).toContain("field.setOnLongClickListener(new View.OnLongClickListener() {");
      for (const name of events) expect(text).toContain(`"${name}");`);
    },
  );
});

describe("the imports of an activity", () => {
  const withView = (type: number, layoutName = "main.xml") => {
    const project = buildProject({
      screens: [{ name: "main", drawer: layoutName !== "main.xml" }],
      layouts: { [layoutName]: [view("Button", "field")] },
    });
    changeView(project, "field", { type });
    return importsOf(activityToJava(project, MAIN).text);
  };
  const withComponent = (type: number) => {
    const project = buildProject({
      logic: { [MAIN]: { components: [component("Intent", "it")] } },
    });
    project.logic[MAIN]!.components[0]!.type = type;
    return importsOf(activityToJava(project, MAIN).text);
  };

  it("have what blocks need", () => {
    const blocks = [block("strToListMap", "[]", "rows"), block("copyToClipboard", "text")];

    expect(importsOf(javaWith({ scripts: [onCreate(blocks)] }))).toEqual(
      expect.arrayContaining([
        "android.content.ClipboardManager",
        "com.google.gson.Gson",
        "com.google.gson.reflect.TypeToken",
      ]),
    );
    expect(importsOf(javaWith({}))).not.toContain("com.google.gson.Gson");
  });

  it("have what listeners need", () => {
    const code = javaWith(
      { scripts: [viewEvent("EditText", "note", "onTextChanged", [])] },
      { layouts: { "main.xml": [view("EditText", "note")] } },
    );

    expect(importsOf(code)).toContain("android.text.TextWatcher");
  });

  it("have the classes of the views, also of the ones in the drawer", () => {
    const map = [
      "com.google.android.gms.maps.GoogleMap",
      "com.google.android.gms.maps.MapView",
      "com.google.android.gms.maps.OnMapReadyCallback",
      "com.google.android.gms.maps.model.BitmapDescriptorFactory",
      "com.google.android.gms.maps.model.Marker",
    ];

    expect(withView(ViewType.MapView)).toEqual(expect.arrayContaining(map));
    expect(withView(ViewType.MapView, "_drawer_main.xml")).toEqual(
      expect.arrayContaining([
        ...map,
        "androidx.appcompat.app.ActionBarDrawerToggle",
        "androidx.core.view.GravityCompat",
        "androidx.drawerlayout.widget.DrawerLayout",
      ]),
    );
  });

  it("have the classes of Firebase for signing in", () => {
    expect(withComponent(12)).toEqual(
      expect.arrayContaining([
        "com.google.firebase.auth.AuthResult",
        "com.google.firebase.auth.FirebaseAuth",
        "com.google.firebase.auth.FirebaseUser",
      ]),
    );
    expect(withComponent(31)).toEqual(
      expect.arrayContaining([
        "com.google.firebase.auth.AuthCredential",
        "com.google.firebase.auth.GoogleAuthProvider",
      ]),
    );
  });
});

describe("an event that has to return something", () => {
  const titleOf = (blocks: BlockDescription[]) => {
    const project = buildProject({
      logic: {
        [MAIN]: {
          components: [component("Intent", "pages")],
          scripts: [componentEvent("Intent", "pages", "onTabAdded", blocks)],
        },
      },
    });
    const { components, events } = project.logic[MAIN]!;
    components[0]!.type = FRAGMENT_ADAPTER;
    events.find(({ targetId }) => targetId === "pages")!.targetType = FRAGMENT_ADAPTER;
    return partOf(activityToJava(project, MAIN).text, "public CharSequence getPageTitle").split(
      "\n\t",
    );
  };

  it("does so also when its blocks do not", () => {
    expect(titleOf([])).toEqual([
      "public CharSequence getPageTitle(int _position) {",
      'return "";\n}',
    ]);
    const isFirst = block("=", argument("position", "number"), 0);
    expect(titleOf([within(block("if", isFirst), [block("returnString", "Moss")])]).at(-1)).toBe(
      'return "";\n}',
    );
  });

  it("keeps the blocks that always return", () => {
    expect(titleOf([block("returnString", "Moss")]).at(-1)).toBe('return ("Moss");\n}');
  });
});

describe("a list with a view of its own", () => {
  const description: SwbDescription = {
    customViews: ["plant_row"],
    layouts: {
      "main.xml": [
        view("ListView", "plant_list", { customView: "plant_row" }),
        view("ListView", "simple_list"),
      ],
      "plant_row.xml": [
        view("LinearLayout", "row", {}, [
          view("TextView", "plant_name"),
          view("ImageView", "photo", { convert: "com.example.RoundImage" }),
        ]),
      ],
    },
    logic: {
      [MAIN]: {
        lists: { plants: "map" },
        scripts: [
          onCreate([block("listSetCustomViewData", "plant_list", "plants")]),
          viewEvent("ListView", "plant_list", "onBindCustomView", [
            block("setText", "plant_name", "Fern"),
          ]),
        ],
      },
    },
  };

  it("has an adapter that fills the items", () => {
    const code = javaOf(description);

    expect(code).toContain("plant_list.setAdapter(new Plant_listAdapter(plants));");
    expect(partOf(code, "public class Plant_listAdapter")).toBe(java`
      public class Plant_listAdapter extends BaseAdapter {

        ArrayList<HashMap<String, Object>> _data;

        public Plant_listAdapter(ArrayList<HashMap<String, Object>> _arr) {
          _data = _arr;
        }

        @Override
        public int getCount() {
          return _data.size();
        }

        @Override
        public HashMap<String, Object> getItem(int _index) {
          return _data.get(_index);
        }

        @Override
        public long getItemId(int _index) {
          return _index;
        }

        @Override
        public View getView(final int _position, View _v, ViewGroup _container) {
          LayoutInflater _inflater = getLayoutInflater();
          View _view = _v;
          if (_view == null) {
            _view = _inflater.inflate(R.layout.plant_row, null);
          }

          final LinearLayout row = _view.findViewById(R.id.row);
          final TextView plant_name = _view.findViewById(R.id.plant_name);
          final com.example.RoundImage photo = _view.findViewById(R.id.photo);

          plant_name.setText("Fern");

          return _view;
        }
      }
    `);
    expect(code).not.toContain("Simple_listAdapter");
  });

  it("uses the binding class of the item with view binding", () => {
    const code = javaOf({ ...description, settings: WITH_VIEW_BINDING });

    expect(code).toContain("binding.plantList.setAdapter(new PlantListAdapter(plants));");
    expect(partOf(code, "public View getView")).toBe(java`
      public View getView(final int _position, View _v, ViewGroup _container) {
        PlantRowBinding binding = PlantRowBinding.inflate(getLayoutInflater());
        View _view = binding.getRoot();

        binding.plantName.setText("Fern");

        return _view;
      }
    `);
  });

  it("works without the view and without a script", () => {
    const code = javaOf({
      layouts: { "main.xml": [view("GridView", "plants", { customView: "__proto__" })] },
    });

    expect(partOf(code, "public View getView")).toBe(java`
      public View getView(final int _position, View _v, ViewGroup _container) {
        LayoutInflater _inflater = getLayoutInflater();
        View _view = _v;
        if (_view == null) {
          _view = _inflater.inflate(R.layout.__proto__, null);
        }

        return _view;
      }
    `);
  });

  it("has a holder for the items of a RecyclerView", () => {
    const code = javaOf({
      ...description,
      layouts: {
        ...description.layouts,
        "main.xml": [view("RecyclerView", "plant_list", { customView: "plant_row" })],
      },
    });

    expect(partOf(code, "public class Plant_listAdapter")).toContain(
      "extends RecyclerView.Adapter<Plant_listAdapter.ViewHolder> {",
    );
    expect(partOf(code, "public void onBindViewHolder")).toBe(java`
      public void onBindViewHolder(ViewHolder _holder, final int _position) {
        View _view = _holder.itemView;

        final LinearLayout row = _view.findViewById(R.id.row);
        final TextView plant_name = _view.findViewById(R.id.plant_name);
        final com.example.RoundImage photo = _view.findViewById(R.id.photo);

        plant_name.setText("Fern");
      }
    `);
    expect(importsOf(code)).toContain("androidx.recyclerview.widget.LinearLayoutManager");
  });

  describe("of pages", () => {
    const pagesWith = (
      scripts: ReturnType<typeof activityEvent>[],
      settings: Record<string, string> = {},
    ) => {
      const project = buildProject({
        ...description,
        settings,
        logic: { [MAIN]: { lists: { plants: "map" }, scripts } },
      });
      changeView(project, "plant_list", { type: ViewType.ViewPager });
      return activityToJava(project, MAIN).text;
    };

    it("shows a number as the title of a tab", () => {
      expect(partOf(pagesWith([]), "public CharSequence getPageTitle")).toBe(java`
        public CharSequence getPageTitle(int pos) {
          // Use the Activity Event (onTabLayoutNewTabAdded) in order to use this method
          return "page " + String.valueOf(pos);
        }
      `);
    });

    it("shows an item through its binding class with view binding", () => {
      const code = pagesWith([], WITH_VIEW_BINDING);

      expect(code).toContain("public class PlantListAdapter extends PagerAdapter {");
      expect(partOf(code, "public Object instantiateItem")).toBe(java`
        public Object instantiateItem(ViewGroup _container, final int _position) {
          PlantRowBinding binding = PlantRowBinding.inflate(LayoutInflater.from(_context), _container, false);
          View _view = binding.getRoot();

          _container.addView(_view);
          return _view;
        }
      `);
      expect(partOf(pagesWith([]), "public Object instantiateItem")).toContain(
        "View _view = LayoutInflater.from(_context).inflate(R.layout.plant_row, _container, false);",
      );
    });

    it("asks the event of the author for the title", () => {
      const code = pagesWith([
        activityEvent("onTabLayoutNewTabAdded", [block("returnString", "Moss")]),
      ]);

      expect(partOf(code, "public CharSequence onTabLayoutNewTabAdded")).toBe(java`
        public CharSequence onTabLayoutNewTabAdded(int _position) {
          return ("Moss");
        }
      `);
      expect(partOf(code, "public CharSequence getPageTitle")).toBe(java`
        public CharSequence getPageTitle(int pos) {
          return onTabLayoutNewTabAdded(pos);
        }
      `);
    });

    it("finds the method for the title also in the code of another event", () => {
      const method = "}\npublic CharSequence onTabLayoutNewTabAdded(int _position) {\nreturn null;";
      const code = pagesWith([activityEvent("onStart", [block("addSourceDirectly", method)])]);

      expect(code).toContain("return onTabLayoutNewTabAdded(pos);");
    });
  });
});

describe("the components of an activity", () => {
  it("get a timer that they share", () => {
    const code = javaWith({
      components: [component("Timer", "clock"), component("Timer", "alarm")],
      scripts: [onCreate([within(block("timerAfter", "clock", 500), [])])],
    });

    expect(fieldsOf(code)).toEqual([
      "private Timer _timer = new Timer();",
      "",
      "private TimerTask clock;",
      "private TimerTask alarm;",
    ]);
    expect(code).toContain("_timer.schedule(clock, (int)(500));");
    expect(importsOf(code)).toEqual(
      expect.arrayContaining(["java.util.Timer", "java.util.TimerTask"]),
    );
  });

  it("are prepared before the app starts", () => {
    const code = javaWith({
      components: [
        component("Dialog", "question"),
        component("SharedPreferences", "settings", "garden;"),
        component("FilePicker", "pictures", "image/*"),
        component("FilePicker", "files"),
      ],
    });

    expect(partOf(code, "private void initialize(")).toBe(java`
      private void initialize(Bundle _savedInstanceState) {
        question = new AlertDialog.Builder(this);
        settings = getSharedPreferences("garden", Activity.MODE_PRIVATE);
        pictures.setType("image/*");
        pictures.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        files.setType("*/*");
        files.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        SketchwareUtil.applyEdgeToEdgeInsets(this, false, false, null);

      }
    `);
  });

  it("listen to the answer of a request, also without an event", () => {
    const components = [component("RequestNetwork", "weather")];
    const listener = "_weather_request_listener = new RequestNetwork.RequestListener() {";
    expect(javaWith({ components })).toContain(listener);

    const showAnswer = [block("doToast", argument("response", "text"))];
    const scripts = [componentEvent("RequestNetwork", "weather", "onResponse", showAnswer)];
    expect(partOf(javaWith({ components, scripts }), listener)).toBe(java`
      _weather_request_listener = new RequestNetwork.RequestListener() {
        @Override
        public void onResponse(String _param1, String _param2, HashMap<String, Object> _param3) {
          final String _tag = _param1;
          final String _response = _param2;
          final HashMap<String, Object> _responseHeaders = _param3;
          SketchwareUtil.showMessage(getApplicationContext(), _response);
        }

        @Override
        public void onErrorResponse(String _param1, String _param2) {
          final String _tag = _param1;
          final String _message = _param2;

        }
      };
    `);
  });

  it("get the result of another app", () => {
    const code = javaWith({
      components: [component("Intent", "next"), component("FilePicker", "pictures")],
      scripts: [
        componentEvent("FilePicker", "pictures", "onFilesPicked", [block("doToast", "Yes")]),
        componentEvent("FilePicker", "pictures", "onFilesPickedCancel", [block("doToast", "No")]),
      ],
    });

    expect(fieldsOf(code)[0]).toBe("public final int REQ_CD_PICTURES = 101;");
    expect(partOf(code, "protected void onActivityResult")).toBe(java`
      protected void onActivityResult(int _requestCode, int _resultCode, Intent _data) {
        super.onActivityResult(_requestCode, _resultCode, _data);

        switch (_requestCode) {
          case REQ_CD_PICTURES:
          if (_resultCode == Activity.RESULT_OK) {
            ArrayList<String> _filePath = new ArrayList<>();
            if (_data != null) {
              if (_data.getClipData() != null) {
                for (int _index = 0; _index < _data.getClipData().getItemCount(); _index++) {
                  ClipData.Item _item = _data.getClipData().getItemAt(_index);
                  _filePath.add(FileUtil.convertUriToFilePath(getApplicationContext(), _item.getUri()));
                }
              }
              else if (_data.getData() != null) {
                _filePath.add(FileUtil.convertUriToFilePath(getApplicationContext(), _data.getData()));
              }
            }
            SketchwareUtil.showMessage(getApplicationContext(), "Yes");
          }
          else {
            SketchwareUtil.showMessage(getApplicationContext(), "No");
          }
          break;
          default:
          break;
        }
      }
    `);
  });

  it("have a comment instead of a type that the project does not bring along", () => {
    const project = buildProject({
      logic: { [MAIN]: { components: [component("Timer", "nfc")] } },
    });
    project.logic[MAIN]!.components[0]!.type = 1000;

    expect(fieldsOf(activityToJava(project, MAIN).text)).toEqual([
      "private /* The project does not say what kind of component this is. */ nfc;",
    ]);
  });
});

describe("a more block", () => {
  it("becomes a method that can return a value", () => {
    const returnSize = block("returnNumber", argument("size", "number"));
    const code = javaWith({
      moreBlocks: [
        moreBlock("same %d.size", [returnSize], "number"),
        moreBlock("plantsIn %s.month", [], "listOfMaps"),
      ],
    });

    expect(partOf(code, "public double _same(")).toBe(java`
      public double _same(final double _size) {
        return (_size);
      }
    `);
    expect(partOf(code, "public ArrayList<HashMap<String, Object>> _plantsIn(")).toBe(java`
      public ArrayList<HashMap<String, Object>> _plantsIn(final String _month) {

      }
    `);
  });

  it("takes values of all kinds", () => {
    const spec =
      "show %s.title in %m.listview.list with %m.listMap.plants if %b.isOpen %m.Bitmap.photo";

    expect(javaWith({ moreBlocks: [moreBlock(spec, [])] })).toContain(
      "public void _show(final String _title, final ListView _list, " +
        "final ArrayList<HashMap<String, Object>> _plants, final boolean _isOpen, " +
        "final Bitmap _photo) {",
    );
  });
});

describe("a fragment", () => {
  const FRAGMENT = "HelpFragmentActivity.java";
  const description: SwbDescription = {
    screens: [{ name: "main" }, { name: "help_fragment", toolbar: true, fab: true }],
    layouts: { "help_fragment.xml": [view("Button", "back")] },
    logic: {
      [FRAGMENT]: {
        components: [
          component("Dialog", "question"),
          component("SharedPreferences", "settings", "garden"),
        ],
        scripts: [
          onCreate([
            block("doToast", "Help"),
            block("addSourceDirectly", "open($context, HelpFragmentActivity.this);"),
          ]),
        ],
      },
    },
  };

  it("shows its layout in onCreateView", () => {
    const code = javaOf(description, FRAGMENT);

    expect(code).toContain("public class HelpFragmentActivity extends Fragment {");
    expect(code).toContain("\t@NonNull\n\t@Override\n\tpublic View onCreateView(");
    expect(partOf(code, "public View onCreateView(")).toBe(java`
      public View onCreateView(@NonNull LayoutInflater _inflater, @Nullable ViewGroup _container, @Nullable Bundle _savedInstanceState) {
        View _view = _inflater.inflate(R.layout.help_fragment, _container, false);
        initialize(_savedInstanceState, _view);
        initializeLogic(_savedInstanceState, _view);
        return _view;
      }
    `);
    expect(code).not.toContain("onCreate(");
  });

  it("asks its activity for what only an activity has", () => {
    const code = javaOf(description, FRAGMENT);

    expect(partOf(code, "private void initialize(")).toBe(java`
      private void initialize(Bundle _savedInstanceState, View _view) {
        _fab = _view.findViewById(R.id._fab);
        back = _view.findViewById(R.id.back);
        question = new AlertDialog.Builder(getActivity());
        settings = getContext().getSharedPreferences("garden", Activity.MODE_PRIVATE);
      }
    `);
    expect(partOf(code, "private void initializeLogic(")).toBe(java`
      private void initializeLogic(Bundle _savedInstanceState, View _view) {
        SketchwareUtil.showMessage(getContext().getApplicationContext(), "Help");
        open(getContext(), getContext());
      }
    `);
  });

  it("uses the binding class with view binding", () => {
    const code = javaOf({ ...description, settings: WITH_VIEW_BINDING }, FRAGMENT);

    expect(partOf(code, "public View onCreateView")).toBe(java`
      public View onCreateView(@NonNull LayoutInflater _inflater, @Nullable ViewGroup _container, @Nullable Bundle _savedInstanceState) {
        binding = HelpFragmentBinding.inflate(_inflater, _container, false);
        initialize(_savedInstanceState, binding.getRoot());
        initializeLogic(_savedInstanceState, binding.getRoot());
        return binding.getRoot();
      }
    `);
  });

  it("can be a dialog", () => {
    const headOf = (name: string, libraries: SwbDescription["libraries"] = {}) => {
      const project = buildProject({ screens: [{ name: "main" }, { name }], libraries });
      const code = activityToJava(project, project.activities[1]!.javaName!).text;
      return /^public class .*$/m.exec(code)?.[0];
    };

    expect(headOf("help_dialog_fragment")).toBe(
      "public class HelpDialogFragmentActivity extends DialogFragment {",
    );
    expect(headOf("help_bottomdialog_fragment")).toBe(
      "public class HelpBottomdialogFragmentActivity extends BottomSheetDialogFragment {",
    );
    expect(headOf("help_bottomdialog_fragment", WITHOUT_APP_COMPAT)).toBe(
      "public class HelpBottomdialogFragmentActivity extends /* Enable AppCompat to use it */ {",
    );
  });
});

describe("a screen with a toolbar, a drawer and a floating button", () => {
  const description: SwbDescription = {
    screens: [{ name: "main", toolbar: true, drawer: true, fab: true }],
    layouts: { "main.xml": [], "_drawer_main.xml": [view("Button", "log_out")] },
    logic: {
      [MAIN]: {
        scripts: [
          drawerViewEvent("Button", "log_out", "onClick", [block("closeDrawer")]),
          viewEvent("FloatingActionButton", "_fab", "onClick", [block("openDrawer")]),
        ],
      },
    },
  };

  it("finds and connects them", () => {
    const code = javaOf(description);

    expect(fieldsOf(code)).toEqual([
      "private Toolbar _toolbar;",
      "private AppBarLayout _app_bar;",
      "private CoordinatorLayout _coordinator;",
      "private FloatingActionButton _fab;",
      "private DrawerLayout _drawer;",
      "",
      "private Button _drawer_log_out;",
    ]);
    expect(partOf(code, "private void initialize(")).toBe(java`
      private void initialize(Bundle _savedInstanceState) {
        _app_bar = findViewById(R.id._app_bar);
        _coordinator = findViewById(R.id._coordinator);
        _toolbar = findViewById(R.id._toolbar);
        setSupportActionBar(_toolbar);
        getSupportActionBar().setDisplayHomeAsUpEnabled(true);
        getSupportActionBar().setHomeButtonEnabled(true);
        _toolbar.setNavigationOnClickListener(new View.OnClickListener() {
          @Override
          public void onClick(View _v) {
            onBackPressed();
          }
        });
        _fab = findViewById(R.id._fab);
        _drawer = findViewById(R.id._drawer);
        ActionBarDrawerToggle _toggle = new ActionBarDrawerToggle(MainActivity.this, _drawer, _toolbar, R.string.app_name, R.string.app_name);
        _drawer.addDrawerListener(_toggle);
        _toggle.syncState();

        LinearLayout _nav_view = findViewById(R.id._nav_view);

        _drawer_log_out = _nav_view.findViewById(R.id.log_out);
        SketchwareUtil.applyEdgeToEdgeInsets(this, true, false, findViewById(R.id._app_bar));


        _fab.setOnClickListener(new View.OnClickListener() {
          @Override
          public void onClick(View _view) {
            _drawer.openDrawer(GravityCompat.START);
          }
        });

        _drawer_log_out.setOnClickListener(new View.OnClickListener() {
          @Override
          public void onClick(View _view) {
            _drawer.closeDrawer(GravityCompat.START);
          }
        });
      }
    `);
  });

  it("closes the drawer with the back button, unless the author has a script for it", () => {
    expect(partOf(javaOf(description), "public void onBackPressed")).toBe(java`
      public void onBackPressed() {
        if (_drawer.isDrawerOpen(GravityCompat.START)) {
          _drawer.closeDrawer(GravityCompat.START);
        } else {
          super.onBackPressed();
        }
      }
    `);

    const logic = {
      [MAIN]: { scripts: [activityEvent("onBackPressed", [block("doToast", "No")])] },
    };
    expect(partOf(javaOf({ ...description, logic }), "public void onBackPressed")).toBe(java`
      public void onBackPressed() {
        SketchwareUtil.showMessage(getApplicationContext(), "No");
      }
    `);
  });

  it("reaches them through the binding with view binding", () => {
    const code = javaOf({ ...description, settings: WITH_VIEW_BINDING });

    expect(fieldsOf(code)).toEqual(["private MainBinding binding;"]);
    expect(code).toContain("setSupportActionBar(binding.Toolbar);");
    expect(code).toContain("binding.Drawer.addDrawerListener(_toggle);");
    expect(code).toContain("binding.Fab.setOnClickListener(");
    expect(code).toContain("binding.drawer.logOut.setOnClickListener(");
    expect(code).not.toContain("isDrawerOpen");
  });

  it("has none of them without AppCompat", () => {
    const code = javaOf({ ...description, libraries: WITHOUT_APP_COMPAT });

    expect(code).not.toContain("_toolbar");
    expect(code).not.toContain("ActionBarDrawerToggle");
  });

  it("has another class for the toolbar with Material 3", () => {
    const libraries = { compat: { enabled: true, configurations: { material3: true } } };
    const code = javaOf({ ...description, libraries });

    expect(fieldsOf(code)[0]).toBe("private MaterialToolbar _toolbar;");
    expect(importsOf(code)).toContain("com.google.android.material.appbar.MaterialToolbar");
  });
});

describe("AppCompat", () => {
  const description: SwbDescription = {
    logic: {
      [MAIN]: {
        components: [component("FilePicker", "pictures")],
        scripts: [onCreate([block("addSourceDirectly", "getFragmentManager().popBackStack();")])],
      },
    },
  };

  it("decides about the classes that an activity is made of", () => {
    const withAppCompat = javaOf(description);
    expect(withAppCompat).toContain("public class MainActivity extends AppCompatActivity {");
    expect(withAppCompat).toContain("getSupportFragmentManager().popBackStack();");

    const without = javaOf({ ...description, libraries: WITHOUT_APP_COMPAT });
    expect(without).toContain("public class MainActivity extends Activity {");
    expect(without).toContain("getFragmentManager().popBackStack();");
    expect(importsOf(without).filter((name) => name.startsWith("androidx"))).toEqual([]);
    expect(importsOf(without)).toContain("android.app.FragmentManager");
  });

  it("asks for permissions on every version of Android", () => {
    const code = javaOf(description);

    expect(partOf(code, "protected void onCreate(")).toBe(java`
      protected void onCreate(Bundle _savedInstanceState) {
        super.onCreate(_savedInstanceState);
        setContentView(R.layout.main);
        initialize(_savedInstanceState);

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_DENIED) {
          ActivityCompat.requestPermissions(this, new String[] {Manifest.permission.READ_EXTERNAL_STORAGE}, 1000);
        } else {
          initializeLogic(_savedInstanceState);
        }
      }
    `);
    expect(partOf(code, "public void onRequestPermissionsResult(")).toBe(java`
      public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 1000) {
          initializeLogic(null);
        }
      }
    `);
  });

  it("is not needed to ask for permissions on newer versions", () => {
    const code = javaOf({ ...description, libraries: WITHOUT_APP_COMPAT });

    expect(partOf(code, "protected void onCreate(")).toBe(java`
      protected void onCreate(Bundle _savedInstanceState) {
        super.onCreate(_savedInstanceState);
        setContentView(R.layout.main);
        initialize(_savedInstanceState);

        if (Build.VERSION.SDK_INT >= 23) {
          if (checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_DENIED) {
            requestPermissions(new String[] {Manifest.permission.READ_EXTERNAL_STORAGE}, 1000);
          } else {
            initializeLogic(_savedInstanceState);
          }
        } else {
          initializeLogic(_savedInstanceState);
        }
      }
    `);
  });
});

describe("the permissions that blocks change", () => {
  const change = (opCode: string, name: string) =>
    otherBlock({ opCode, type: " ", spec: "permission %m.Permission" }, name);
  const requested = (blocks: ReturnType<typeof change>[]) => {
    const code = javaWith({
      components: [component("FilePicker", "pictures")],
      scripts: [onCreate(blocks)],
    });
    return {
      names: [...(/new String\[\] \{(.*)\}/.exec(code)?.[1]?.split(", ") ?? [])],
      hasImport: importsOf(code).includes("android.Manifest"),
    };
  };

  it("come first when a block adds them", () => {
    const blocks = [change("addPermission", "CAMERA"), change("addPermission", "Manifest.x.NFC")];

    expect(requested(blocks).names).toEqual([
      "Manifest.permission.CAMERA",
      "Manifest.x.NFC",
      "Manifest.permission.READ_EXTERNAL_STORAGE",
    ]);
  });

  it("are removed once for every block that removes them", () => {
    const add = change("addPermission", "READ_EXTERNAL_STORAGE");
    const remove = change("removePermission", "READ_EXTERNAL_STORAGE");

    expect(requested([add, remove]).names).toEqual(["Manifest.permission.READ_EXTERNAL_STORAGE"]);
    expect(requested([remove])).toEqual({ names: [], hasImport: true });
  });
});

describe("the events of an activity", () => {
  it("become methods that also run the ones of Android", () => {
    const code = javaWith({ scripts: [activityEvent("onStart", [block("doToast", "Hello")])] });

    expect(partOf(code, "public void onStart(")).toBe(java`
      public void onStart() {
        super.onStart();
        SketchwareUtil.showMessage(getApplicationContext(), "Hello");
      }
    `);
  });

  it("can hold imports, which go to the top of the file", () => {
    const script = [block("addSourceDirectly", "import java.util.zip.*;")];
    const { text, spans } = activityToJava(
      buildProject({ logic: { [MAIN]: { scripts: [activityEvent("Import", script)] } } }),
      MAIN,
    );

    expect(text).toContain("import org.json.*;\nimport java.util.zip.*;\n\npublic class");
    expect(spans[0]).toMatchObject({ kind: "script", id: "Import_Import" });
  });

  it("have a comment instead of code that the project does not bring along", () => {
    const scripts = [activityEvent("onShake", [block("doToast", "Shaken")])];

    expect(javaWith({ scripts })).toContain(
      '\t/* The project does not include the code for the event "onShake". */\n',
    );
  });

  it("can have the names of what every object in JavaScript has", () => {
    const names = ["constructor", "__proto__", "toString"];
    const code = javaWith({ scripts: names.map((name) => activityEvent(name, [])) });

    for (const name of names) expect(code).toContain(`the code for the event "${name}".`);
  });
});

describe("the settings of a project", () => {
  it("bring back the methods of older versions", () => {
    const settings = { disable_old_methods: "false" };

    expect(javaOf({ settings })).toContain("@Deprecated\n\tpublic void showMessage(String _s) {");
    expect(javaOf({})).not.toContain("@Deprecated");
  });

  it("can name another activity that the app starts with", () => {
    const files = { "data/Injection/androidmanifest/activity_launcher.txt": "plant_list" };
    const screens = [{ name: "main" }, { name: "plant_list" }];

    expect(importsOf(javaOf({ screens, files }))[0]).toBe("com.example.sample.PlantListActivity");
    expect(importsOf(javaOf({ screens, files }, "PlantListActivity.java"))[0]).toBe(
      "android.animation.*",
    );
  });

  it("add the packages of the author's own libraries", () => {
    const localLibraries = [
      { name: "charts_v1", packageName: "org.example.charts" },
      { name: "without_code", packageName: "" },
    ];

    expect(importsOf(javaOf({ localLibraries }))).toContain("org.example.charts.*");
  });

  it("start Firebase and ads", () => {
    const code = javaOf({
      libraries: {
        firebase: { enabled: true },
        admob: { enabled: true, reserved2: "full : ca-app-pub-1/2" },
      },
    });

    expect(partOf(code, "protected void onCreate(")).toBe(java`
      protected void onCreate(Bundle _savedInstanceState) {
        super.onCreate(_savedInstanceState);
        setContentView(R.layout.main);
        initialize(_savedInstanceState);
        FirebaseApp.initializeApp(this);
        MobileAds.initialize(this);

        initializeLogic(_savedInstanceState);
      }
    `);
  });

  it("only make room for the bars of the system since Android 15", () => {
    const call = "SketchwareUtil.applyEdgeToEdgeInsets(";

    expect(javaOf({ settings: { target_sdk: "35" } })).toContain(call);
    expect(javaOf({ settings: { target_sdk: "34" } })).not.toContain(call);
  });
});

describe("a project that was made to do harm", () => {
  const LIMIT = 25_000_000;
  const longName = "a".repeat(100_000);

  /** The Java code after `change` has made one part of the project very large. */
  const javaAfter = (description: SwbDescription, change: (project: SwbProject) => void) => {
    const project = buildProject(description);
    change(project);
    return activityToJava(project, MAIN).text;
  };

  it("cannot fill the memory with one layout that many lists show", () => {
    const lists = Array.from({ length: 300 }, (_, index) =>
      view("ListView", `list${index}`, { customView: "row" }),
    );
    const layouts = { "main.xml": lists, "row.xml": [view("TextView", longName)] };
    const code = javaOf({ customViews: ["row"], layouts });

    expect(code).toContain("public class List0Adapter extends BaseAdapter {");
    expect(code).toContain("/* This file is too long to show all of its code. */");
    expect(code.length).toBeLessThan(LIMIT);
  });

  it("cannot do so with a more block that is there many times", () => {
    const again = moreBlock("again", [block("addSourceDirectly", longName)]);
    const code = javaAfter({ logic: { [MAIN]: { moreBlocks: [again] } } }, ({ logic }) => {
      const { moreBlocks } = logic[MAIN]!;
      logic[MAIN]!.moreBlocks = Array.from({ length: 300 }, () => moreBlocks[0]!);
    });

    expect(code).toContain("public void _again() {");
    expect(code).toContain("/* This file is too long to show all of its code. */");
    expect(code.length).toBeLessThan(LIMIT);
  });

  it("cannot do so with brackets that are never closed or with the name of a class", () => {
    const codeWith = (code: string, className = "MainActivity") =>
      javaAfter(
        { logic: { [MAIN]: { scripts: [onCreate([block("addSourceDirectly", code)])] } } },
        ({ activities }) => {
          activities[0]!.className = className;
        },
      );

    expect(codeWith("{\n".repeat(30_000)).length).toBeLessThan(3_100_000);
    expect(codeWith("{\n".repeat(1_000_000))).toBe("/* This file is too long to be shown. */");
    expect(codeWith("$className ".repeat(200_000), "a".repeat(255))).toBe(
      "/* This file is too long to be shown. */",
    );
  });

  it("cannot do so with names", () => {
    const layouts = { "main.xml": [view("TextView", "note")] };
    const code = javaAfter({ layouts }, (project) => {
      const layout = project.layouts["main.xml"]!;
      const note = layout.all[0]!;
      layout.all = Array.from({ length: 100 }, (_, index) => ({ ...note, id: longName + index }));
    });

    expect(code).toBe("/* This file is too long to be shown. */");
    expect(javaOf({ screens: [{ name: longName }] }, `A${longName.slice(1)}Activity.java`)).toBe(
      "",
    );
  });
});

it("runs the commands of the author", () => {
  const command = otherBlock(
    {
      opCode: "CommandBlockJava",
      type: " ",
      spec: "reference %s distance %d after %d before %d command %m.Command input %s.inputOnly",
    },
    "setContentView(",
    0,
    0,
    0,
    "add",
    "setTitle(note);",
  );
  const code = javaWith({
    variables: { note: "text" },
    scripts: [onCreate([block("doToast", variable("note", "text")), command])],
  });

  expect(partOf(code, "protected void onCreate(")).toBe(java`
    protected void onCreate(Bundle _savedInstanceState) {
      super.onCreate(_savedInstanceState);
      setContentView(R.layout.main);
    setTitle(note);
      initialize(_savedInstanceState);
      initializeLogic(_savedInstanceState);
    }
  `);
  expect(partOf(code, "private void initializeLogic(")).toBe(java`
    private void initializeLogic(Bundle _savedInstanceState) {
      SketchwareUtil.showMessage(getApplicationContext(), note);
    }
  `);
});
