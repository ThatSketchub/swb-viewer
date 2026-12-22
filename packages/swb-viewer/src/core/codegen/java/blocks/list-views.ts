/** Lists, grids, pages and spinners, and the adapters that fill them. */
import { bindingFieldName } from "../../names";
import { withoutMarks } from "../../marks";
import type { BlockCode, BlockCodeTable, BlockContext, BlockValues } from "./block-code";

export const LIST_VIEW_BLOCKS: BlockCodeTable = {
  listSetData: arrayAdapter("simple_list_item_1"),
  listSetCustomViewData: customViewAdapter,
  listRefresh: ([view]) => `((BaseAdapter)${view}.getAdapter()).notifyDataSetChanged();`,
  listSetItemChecked: ([view, position, isOn]) =>
    `${view}.setItemChecked((int)(${position}), ${isOn});`,
  listGetCheckedPosition: ([view]) => `${view}.getCheckedItemPosition()`,
  listGetCheckedPositions: ([view, list]) =>
    `${list} = SketchwareUtil.getCheckedItemPositionsToArray(${view});`,
  listGetCheckedCount: ([view]) => `${view}.getCheckedItemCount()`,
  listSmoothScrollTo: ([view, position]) => `${view}.smoothScrollToPosition((int)(${position}));`,

  recyclerSetCustomViewData: customViewAdapter,
  gridSetCustomViewData: customViewAdapter,
  pagerSetCustomViewData: customViewAdapter,

  spnSetData: arrayAdapter("simple_spinner_dropdown_item"),
  spnSetCustomViewData: customViewAdapter,
  spnRefresh: ([view]) => `((ArrayAdapter)${view}.getAdapter()).notifyDataSetChanged();`,
  spnSetSelection: ([view, position]) => `${view}.setSelection((int)(${position}));`,
  spnGetSelection: ([view]) => `${view}.getSelectedItemPosition()`,
};

/** Shows a list of texts, one text in each row. */
function arrayAdapter(rowLayout: string): BlockCode {
  return ([view, list]) =>
    `${view}.setAdapter(new ArrayAdapter<String>(getBaseContext(), android.R.layout.${rowLayout}, ${list}));`;
}

/** Shows a list of maps in the rows that the author drew. */
function customViewAdapter([view, list]: BlockValues, { scope }: BlockContext): string {
  return `${view}.setAdapter(new ${adapterName(view, scope.facts.usesViewBinding)}(${list}));`;
}

/** The class that Sketchware Pro generates for the rows of a view: `List1Adapter`. */
function adapterName(view: string, usesViewBinding: boolean): string {
  const name = withoutMarks(view);
  const field = usesViewBinding ? bindingFieldName(name.replace(/^binding\./, "")) : name;
  return `${field.charAt(0).toUpperCase()}${field.slice(1)}Adapter`;
}
