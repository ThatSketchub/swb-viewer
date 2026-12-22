/** Lists of numbers, texts and maps. */
import { lines, type BlockCodeTable } from "./block-code";

export const LIST_BLOCKS: BlockCodeTable = {
  lengthList: ([list]) => `${list}.size()`,
  clearList: ([list]) => `${list}.clear();`,
  deleteList: ([position, list]) => `${list}.remove((int)(${position}));`,

  addListInt: ([value, list]) => `${list}.add(Double.valueOf(${value}));`,
  insertListInt: ([value, position, list]) =>
    `${list}.add((int)(${position}), Double.valueOf(${value}));`,
  getAtListInt: ([position, list]) => `${list}.get((int)(${position})).doubleValue()`,
  indexListInt: ([value, list]) => `${list}.indexOf(${value})`,
  containListInt: ([list, value]) => `${list}.contains(${value})`,

  addListStr: ([value, list]) => `${list}.add(${value});`,
  insertListStr: ([value, position, list]) => `${list}.add((int)(${position}), ${value});`,
  getAtListStr: ([position, list]) => `${list}.get((int)(${position}))`,
  indexListStr: ([value, list]) => `${list}.indexOf(${value})`,
  containListStr: ([list, value]) => `${list}.contains(${value})`,

  addListMap: ([key, value, list]) => withNewMap(key, value, `${list}.add(_item);`),
  insertListMap: ([key, value, position, list]) =>
    withNewMap(key, value, `${list}.add((int)${position}, _item);`),
  getAtListMap: ([position, key, list]) => `${list}.get((int)${position}).get(${key}).toString()`,
  setListMap: ([key, value, position, list]) =>
    `${list}.get((int)${position}).put(${key}, ${value});`,
  containListMap: ([list, position, key]) => `${list}.get((int)${position}).containsKey(${key})`,
  addMapToList: ([map, list]) => `${list}.add(${map});`,
  insertMapToList: ([map, position, list]) => `${list}.add((int)${position}, ${map});`,
  getMapInList: ([position, list, map]) => `${map} = ${list}.get((int)${position});`,
};

/** Makes a map with one entry for the statement that adds it to a list. */
function withNewMap(key: string, value: string, statement: string): string {
  return lines(
    "{",
    "HashMap<String, Object> _item = new HashMap<>();",
    `_item.put(${key}, ${value});`,
    statement,
    "}",
  );
}
