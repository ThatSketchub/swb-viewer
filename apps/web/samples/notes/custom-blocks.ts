/** The blocks that the author of the app made. */
import type { CustomBlockDescription } from "../../../../packages/swb-viewer/test/support/build-swb.ts";

export const showPictureNamed: CustomBlockDescription = {
  name: "showPictureNamed",
  type: " ",
  spec: "show picture %s in %m.imageview",
  code: '%2$s.setImageResource(getResources().getIdentifier(%1$s, "drawable", getPackageName()));',
  color: 0xff00897b | 0,
};

export const leaveScript: CustomBlockDescription = {
  name: "leaveScript",
  type: "f",
  spec: "leave this script",
  code: "return;",
  color: 0xffc4532d | 0,
};

/** Without a color of its own, a block has the color of the palette that it is in. */
const PALETTE_COLOR = 0xff8e5bb5 | 0;

export const forEachPlant: CustomBlockDescription = {
  name: "forEachPlant",
  type: "c",
  spec: "for each plant in %m.listMap",
  code: "for (HashMap<String, Object> _plant : %1$s) {\n%2$s\n}",
  paletteColor: PALETTE_COLOR,
};

export const ifOnline: CustomBlockDescription = {
  name: "ifOnline",
  type: "e",
  spec: "if the phone is online",
  spec2: "if it is offline",
  code: "if (SketchwareUtil.isConnected(getApplicationContext())) {\n%s\n} else {\n%s\n}",
  paletteColor: PALETTE_COLOR,
};
