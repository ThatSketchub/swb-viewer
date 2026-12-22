/** Variables, maps and JSON. */
import type { BlockCodeTable } from "./block-code";

export const VARIABLE_BLOCKS: BlockCodeTable = {
  getVar: (_, { block }) => block.spec,
  getArg: (_, { block }) => `_${block.spec}`,
  getResStr: (_, { block }) => `getString(R.string.${block.spec})`,
  setVarBoolean: ([name, value]) => `${name} = ${value};`,
  setVarInt: ([name, value]) => `${name} = ${value};`,
  setVarString: ([name, value]) => `${name} = ${value};`,
  increaseInt: ([name]) => `${name}++;`,
  decreaseInt: ([name]) => `${name}--;`,

  mapCreateNew: ([map]) => `${map} = new HashMap<>();`,
  mapPut: ([map, key, value]) => `${map}.put(${key}, ${value});`,
  mapGet: ([map, key]) => `${map}.get(${key}).toString()`,
  mapContainKey: ([map, key]) => `${map}.containsKey(${key})`,
  mapRemoveKey: ([map, key]) => `${map}.remove(${key});`,
  mapSize: ([map]) => `${map}.size()`,
  mapClear: ([map]) => `${map}.clear();`,
  mapIsEmpty: ([map]) => `${map}.isEmpty()`,
  mapGetAllKeys: ([map, keys]) => `SketchwareUtil.getAllKeysFromMap(${map}, ${keys});`,

  strToMap: ([json, map]) =>
    `${map} = new Gson().fromJson(${json}, new TypeToken<HashMap<String, Object>>(){}.getType());`,
  strToListMap: ([json, list]) =>
    `${list} = new Gson().fromJson(${json}, new TypeToken<ArrayList<HashMap<String, Object>>>(){}.getType());`,
  mapToStr: ([map]) => `new Gson().toJson(${map})`,
  listMapToStr: ([list]) => `new Gson().toJson(${list})`,
};
