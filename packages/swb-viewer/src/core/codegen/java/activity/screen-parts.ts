/** The toolbar, the floating action button and the drawer, which an author switches on for a screen. */
import type { AppFacts } from "../../facts";
import { inPackage } from "./java-package";
import type { ActivityScope } from "./scope";

/** What a part adds to the code of its activity. */
export interface PartCode {
  imports: readonly string[];
  /** With view binding, the binding class has the fields. */
  fields: readonly string[];
  /** The statements that prepare the part when the activity starts. */
  initialize: readonly string[];
}

/** All of them come from the AppCompat libraries, so without those there are none. */
export function screenParts({ screen, facts, className, isFragment }: ActivityScope): PartCode[] {
  if (!facts.usesAppCompat) return [];
  const { hasToolbar, hasFab, hasDrawer } = screen;
  const parts: PartCode[] = [];
  if (hasToolbar && !isFragment) parts.push(toolbar(facts));
  if (hasFab) parts.push(floatingButton(facts, isFragment));
  if (hasDrawer && !isFragment) parts.push(drawer(facts, className, hasToolbar));
  return parts;
}

/** Material 3 brings its own class for the toolbar. */
export function toolbarImport({ usesMaterial3 }: AppFacts): string {
  return usesMaterial3
    ? "com.google.android.material.appbar.MaterialToolbar"
    : "androidx.appcompat.widget.Toolbar";
}

function toolbar(facts: AppFacts): PartCode {
  const { usesViewBinding, usesMaterial3 } = facts;
  const name = usesViewBinding ? "binding.Toolbar" : "_toolbar";
  const findViews = [
    "_app_bar = findViewById(R.id._app_bar);",
    "_coordinator = findViewById(R.id._coordinator);",
    "_toolbar = findViewById(R.id._toolbar);",
  ];
  const fields = [
    `private ${usesMaterial3 ? "MaterialToolbar" : "Toolbar"} _toolbar;`,
    "private AppBarLayout _app_bar;",
    "private CoordinatorLayout _coordinator;",
  ];
  return {
    imports: [
      toolbarImport(facts),
      "androidx.coordinatorlayout.widget.CoordinatorLayout",
      "com.google.android.material.appbar.AppBarLayout",
    ],
    fields: usesViewBinding ? [] : fields,
    initialize: [
      ...(usesViewBinding ? [] : findViews),
      `setSupportActionBar(${name});`,
      "getSupportActionBar().setDisplayHomeAsUpEnabled(true);",
      "getSupportActionBar().setHomeButtonEnabled(true);",
      `${name}.setNavigationOnClickListener(new View.OnClickListener() {`,
      "@Override",
      "public void onClick(View _v) {",
      "onBackPressed();",
      "}",
      "});",
    ],
  };
}

function floatingButton({ usesViewBinding }: AppFacts, isFragment: boolean): PartCode {
  const imports = ["com.google.android.material.floatingactionbutton.FloatingActionButton"];
  if (usesViewBinding) return { imports, fields: [], initialize: [] };
  return {
    imports,
    fields: ["private FloatingActionButton _fab;"],
    initialize: [`_fab = ${isFragment ? "_view." : ""}findViewById(R.id._fab);`],
  };
}

function drawer({ usesViewBinding }: AppFacts, className: string, hasToolbar: boolean): PartCode {
  const name = usesViewBinding ? "binding.Drawer" : "_drawer";
  const toolbarName = usesViewBinding ? "binding.Toolbar" : "_toolbar";
  const views = hasToolbar ? `${name}, ${toolbarName}` : name;
  const connect = [
    `ActionBarDrawerToggle _toggle = new ActionBarDrawerToggle(${className}.this, ${views}, R.string.app_name, R.string.app_name);`,
    `${name}.addDrawerListener(_toggle);`,
    "_toggle.syncState();",
    "",
  ];
  return {
    imports: [
      ...inPackage(
        "androidx",
        "core.view.GravityCompat",
        "drawerlayout.widget.DrawerLayout",
        "appcompat.app.ActionBarDrawerToggle",
      ),
      "android.widget.LinearLayout",
    ],
    fields: usesViewBinding ? [] : ["private DrawerLayout _drawer;"],
    initialize: usesViewBinding
      ? connect
      : [
          "_drawer = findViewById(R.id._drawer);",
          ...connect,
          "LinearLayout _nav_view = findViewById(R.id._nav_view);",
          "",
        ],
  };
}
