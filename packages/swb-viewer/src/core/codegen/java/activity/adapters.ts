/** The classes that fill the items of a list, one for every list with a custom view. */
import { ViewType, viewClassName } from "../../../tables/view-types";
import type { ViewNode } from "../../../types";
import { withoutMarks } from "../../marks";
import { bindingClassName, bindingFieldName } from "../../names";
import { hasId } from "./names-in-code";
import type { ActivityScope } from "./scope";

/** What the three kinds of adapters are made of. */
interface AdapterParts {
  className: string;
  /** The layout of an item, for example `list_row`. */
  layout: string;
  /** The binding class of that layout, or an empty text without view binding. */
  binding: string;
  /** The statements that find the views of an item. */
  findViews: readonly string[];
  script: string;
}

const LISTS: ReadonlySet<number> = new Set([
  ViewType.ListView,
  ViewType.Spinner,
  ViewType.GridView,
  ViewType.RecyclerView,
  ViewType.ViewPager,
]);

/** The lists whose items show a layout of the author. */
export function listsWithAdapter({ views }: ActivityScope): ViewNode[] {
  return views.filter(
    ({ type, customView }) => LISTS.has(type) && customView !== "" && customView !== "none",
  );
}

/** `hasTabTitles` says whether the activity has a method that returns the title of a tab. */
export function classesForLists(scope: ActivityScope, hasTabTitles: boolean): string[] {
  return listsWithAdapter(scope).map((list) =>
    scope.withinLimit(() => adapterClass(list, adapterParts(list, scope), hasTabTitles).join("\n")),
  );
}

function adapterClass(list: ViewNode, parts: AdapterParts, hasTabTitles: boolean): string[] {
  switch (list.type) {
    case ViewType.ViewPager:
      return pagerAdapter(parts, hasTabTitles);
    case ViewType.RecyclerView:
      return recyclerAdapter(parts);
    default:
      return listAdapter(parts);
  }
}

function viewsOfItem(customView: string, { project }: ActivityScope): readonly ViewNode[] {
  const layoutName = `${customView}.xml`;
  if (!Object.hasOwn(project.layouts, layoutName)) return [];
  return project.layouts[layoutName]?.all.filter(hasId) ?? [];
}

function adapterParts({ id, customView }: ViewNode, scope: ActivityScope): AdapterParts {
  const { facts, script } = scope;
  const name = facts.usesViewBinding ? bindingFieldName(id) : id;
  return {
    className: `${name.charAt(0).toUpperCase()}${name.slice(1)}Adapter`,
    layout: customView,
    binding: facts.usesViewBinding ? bindingClassName(customView) : "",
    findViews: facts.usesViewBinding ? [] : viewsOfItem(customView, scope).map(findView),
    script: script(`${id}_onBindCustomView`),
  };
}

function findView({ id, convert, type }: ViewNode): string {
  return `final ${convert || viewClassName(type)} ${id} = _view.findViewById(R.id.${id});`;
}

const DATA = "ArrayList<HashMap<String, Object>>";

const COUNT = ["public int getCount() {", "return _data.size();", "}"];

/** An empty line and the statements, or nothing at all. */
function afterEmptyLine(statements: readonly string[]): readonly string[] {
  return statements.length === 0 ? [] : ["", ...statements];
}

function listAdapter({ className, layout, binding, findViews, script }: AdapterParts): string[] {
  const inflate = binding
    ? [
        `${binding} binding = ${binding}.inflate(getLayoutInflater());`,
        "View _view = binding.getRoot();",
      ]
    : [
        "LayoutInflater _inflater = getLayoutInflater();",
        "View _view = _v;",
        "if (_view == null) {",
        `_view = _inflater.inflate(R.layout.${layout}, null);`,
        "}",
      ];
  return [
    `public class ${className} extends BaseAdapter {`,
    "",
    `${DATA} _data;`,
    "",
    `public ${className}(${DATA} _arr) {`,
    "_data = _arr;",
    "}",
    "",
    "@Override",
    ...COUNT,
    "",
    "@Override",
    "public HashMap<String, Object> getItem(int _index) {",
    "return _data.get(_index);",
    "}",
    "",
    "@Override",
    "public long getItemId(int _index) {",
    "return _index;",
    "}",
    "",
    "@Override",
    "public View getView(final int _position, View _v, ViewGroup _container) {",
    ...inflate,
    ...afterEmptyLine(findViews),
    ...afterEmptyLine(withoutMarks(script).trim() === "" ? [] : [script]),
    "",
    "return _view;",
    "}",
    "}",
  ];
}

function recyclerAdapter({
  className,
  layout,
  binding,
  findViews,
  script,
}: AdapterParts): string[] {
  return [
    `public class ${className} extends RecyclerView.Adapter<${className}.ViewHolder> {`,
    "",
    `${DATA} _data;`,
    "",
    `public ${className}(${DATA} _arr) {`,
    "_data = _arr;",
    "}",
    "",
    "@Override",
    "public ViewHolder onCreateViewHolder(ViewGroup parent, int viewType) {",
    "LayoutInflater _inflater = getLayoutInflater();",
    `View _v = _inflater.inflate(R.layout.${layout}, null);`,
    "RecyclerView.LayoutParams _lp = new RecyclerView.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);",
    "_v.setLayoutParams(_lp);",
    "return new ViewHolder(_v);",
    "}",
    "",
    "@Override",
    "public void onBindViewHolder(ViewHolder _holder, final int _position) {",
    "View _view = _holder.itemView;",
    ...(binding ? [`${binding} binding = ${binding}.bind(_view);`] : []),
    ...afterEmptyLine(findViews),
    ...afterEmptyLine(script === "" ? [] : [script]),
    "}",
    "",
    "@Override",
    "public int getItemCount() {",
    "return _data.size();",
    "}",
    "",
    "public class ViewHolder extends RecyclerView.ViewHolder {",
    "public ViewHolder(View v) {",
    "super(v);",
    "}",
    "}",
    "}",
  ];
}

function pagerAdapter(parts: AdapterParts, hasTabTitles: boolean): string[] {
  const { className, layout, binding, findViews, script } = parts;
  const tabTitle = hasTabTitles
    ? ["return onTabLayoutNewTabAdded(pos);"]
    : [
        "// Use the Activity Event (onTabLayoutNewTabAdded) in order to use this method",
        'return "page " + String.valueOf(pos);',
      ];
  const inflate = binding
    ? `${binding} binding = ${binding}.inflate(LayoutInflater.from(_context), _container, false);`
    : `View _view = LayoutInflater.from(_context).inflate(R.layout.${layout}, _container, false);`;
  return [
    `public class ${className} extends PagerAdapter {`,
    "",
    "Context _context;",
    `${DATA} _data;`,
    "",
    `public ${className}(Context _ctx, ${DATA} _arr) {`,
    "_context = _ctx;",
    "_data = _arr;",
    "}",
    "",
    `public ${className}(${DATA} _arr) {`,
    "_context = getApplicationContext();",
    "_data = _arr;",
    "}",
    "",
    "@Override",
    ...COUNT,
    "",
    "@Override",
    "public boolean isViewFromObject(View _view, Object _object) {",
    "return _view == _object;",
    "}",
    "",
    "@Override",
    "public void destroyItem(ViewGroup _container, int _position, Object _object) {",
    "_container.removeView((View) _object);",
    "}",
    "",
    "@Override",
    "public int getItemPosition(Object _object) {",
    "return super.getItemPosition(_object);",
    "}",
    "",
    "@Override",
    "public CharSequence getPageTitle(int pos) {",
    ...tabTitle,
    "}",
    "",
    "@Override",
    // The second space is there in Sketchware Pro too.
    `public Object instantiateItem(ViewGroup _container, ${binding ? "" : " "}final int _position) {`,
    inflate,
    ...afterEmptyLine(findViews),
    ...afterEmptyLine(script === "" ? [] : [script]),
    ...(binding ? ["View _view = binding.getRoot();"] : []),
    "",
    "_container.addView(_view);",
    "return _view;",
    "}",
    "}",
  ];
}
