import type {
  LogicDescription,
  ScreenDescription,
  ViewDescription,
} from "../../../../packages/swb-viewer/test/support/build-swb.ts";

/** One activity of a sample, with everything that belongs to it. */
export interface SampleScreen {
  screen: ScreenDescription;
  /** The layout of the screen and of the custom views in it, by file name. */
  layouts: Record<string, ViewDescription[]>;
  logic: LogicDescription;
}
