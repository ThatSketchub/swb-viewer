/** Numbers: functions of `Math`, random numbers and sizes of the screen. */
import type { BlockCode, BlockCodeTable } from "./block-code";

export const MATH_BLOCKS: BlockCodeTable = {
  random: ([from, to]) => `SketchwareUtil.getRandom((int)(${from}), (int)(${to}))`,
  currentTime: "System.currentTimeMillis()",

  mathPi: "Math.PI",
  mathE: "Math.E",
  mathPow: ([base, exponent]) => `Math.pow(${base}, ${exponent})`,
  mathMin: ([first, second]) => `Math.min(${first}, ${second})`,
  mathMax: ([first, second]) => `Math.max(${first}, ${second})`,
  mathSqrt: mathFunction("sqrt"),
  mathAbs: mathFunction("abs"),
  mathRound: mathFunction("round"),
  mathCeil: mathFunction("ceil"),
  mathFloor: mathFunction("floor"),
  mathSin: mathFunction("sin"),
  mathCos: mathFunction("cos"),
  mathTan: mathFunction("tan"),
  mathAsin: mathFunction("asin"),
  mathAcos: mathFunction("acos"),
  mathAtan: mathFunction("atan"),
  mathExp: mathFunction("exp"),
  mathLog: mathFunction("log"),
  mathLog10: mathFunction("log10"),
  mathToRadian: mathFunction("toRadians"),
  mathToDegree: mathFunction("toDegrees"),

  mathGetDip: ([size]) => `SketchwareUtil.getDip(getApplicationContext(), (int)(${size}))`,
  mathGetDisplayWidth: "SketchwareUtil.getDisplayWidthPixels(getApplicationContext())",
  mathGetDisplayHeight: "SketchwareUtil.getDisplayHeightPixels(getApplicationContext())",
};

function mathFunction(name: string): BlockCode {
  return ([value]) => `Math.${name}(${value})`;
}
