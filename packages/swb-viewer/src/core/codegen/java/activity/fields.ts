/** The fields at the top of the class. */
import type { VariableEntry, ViewNode } from "../../../types";
import { bindingClassName } from "../../names";
import { commentToJava } from "../blocks/comments";
import { requestCodeFields } from "./activity-result";
import { componentCode, SHARED_FIELD_ORDER, typedValue } from "./components";
import { classInCode, hasField } from "./names-in-code";
import type { ActivityScope } from "./scope";
import { screenParts } from "./screen-parts";

/** The fields in groups. An empty line stands between two groups, but an empty group has none. */
export function fieldGroups(scope: ActivityScope): string[][] {
  return [
    requestCodeFields(scope),
    sharedFields(scope),
    [
      ...typedFields(scope),
      ...bindingField(scope),
      ...screenParts(scope).flatMap(({ fields }) => fields),
      ...scope.logic.variables.flatMap(variableField),
    ],
    scope.logic.lists.map(listField),
    viewFields(scope),
    componentFields(scope),
  ].filter((group) => group.length > 0);
}

function sharedFields({ logic }: ActivityScope): string[] {
  const types = new Set(logic.components.map(({ type }) => type));
  return SHARED_FIELD_ORDER.filter((type) => types.has(type)).flatMap((type) => {
    const field = componentCode({ type })?.sharedField;
    return field === undefined ? [] : [field];
  });
}

/** Whole lines that the author typed into a block. */
function typedFields({ blocks }: ActivityScope): string[] {
  return blocks
    .filter(({ opCode }) => opCode === "addCustomVariable")
    .map(({ parameters }) => parameters[0] ?? "")
    .filter((field) => field.trim() !== "");
}

function bindingField({ facts, screen }: ActivityScope): string[] {
  return facts.usesViewBinding ? [`private ${bindingClassName(screen.name)} binding;`] : [];
}

function variableField({ type, name }: VariableEntry): string[] {
  switch (type) {
    case 0:
      return [`private boolean ${name} = false;`];
    case 1:
      return [`private double ${name} = 0;`];
    case 2:
      return [`private String ${name} = "";`];
    case 3:
      return [`private HashMap<String, Object> ${name} = new HashMap<>();`];
    // The author typed the whole field.
    case 6:
      return [`${name};`];
    // An import. It is not a field.
    case IMPORT_VARIABLE:
      return [];
    // The name begins with the type. The second space is there in Sketchware Pro too.
    default:
      return [`private  ${name};`];
  }
}

/** Sketchware Pro saves an import that the author added as if it was a variable. */
export const IMPORT_VARIABLE = 9;

function listField({ type, name }: VariableEntry): string {
  switch (type) {
    case 1:
      return `private ArrayList<Double> ${name} = new ArrayList<>();`;
    case 2:
      return `private ArrayList<String> ${name} = new ArrayList<>();`;
    case 3:
      return `private ArrayList<HashMap<String, Object>> ${name} = new ArrayList<>();`;
    default:
      return `private  ${name};`;
  }
}

function viewFields({ views, drawerViews, facts }: ActivityScope): string[] {
  const fieldsOf = (view: ViewNode, name: string) => {
    const className = classInCode(view);
    // With view binding, the binding class has the field for the view itself.
    const fields = facts.usesViewBinding ? [] : [`private ${className} ${name};`];
    if (className === "MapView") fields.push(`private GoogleMapController _${name}_controller;`);
    return fields;
  };
  return [
    ...views.filter(hasField).flatMap((view) => fieldsOf(view, view.id)),
    ...drawerViews.filter(hasField).flatMap((view) => fieldsOf(view, `_drawer_${view.id}`)),
  ];
}

function componentFields({ logic }: ActivityScope): string[] {
  return logic.components.map((component) => {
    const code = componentCode(component);
    if (code) return code.fields(component.id, typedValue(component)).join("\n");
    const comment = commentToJava("The project does not say what kind of component this is.");
    return `private ${comment} ${component.id};`;
  });
}
