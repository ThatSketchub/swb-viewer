/** Names that generated code makes out of the names in a project. */

/** The field of a view in its binding class: `my_button` becomes `myButton`. */
export function bindingFieldName(viewId: string): string {
  const [first = "", ...rest] = viewId.split("_");
  return first + rest.map(startUpperCase).join("");
}

/** The binding class of a layout: `list_row` becomes `ListRowBinding`. */
export function bindingClassName(layout: string): string {
  return `${layout.split("_").map(startUpperCase).join("")}Binding`;
}

function startUpperCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
