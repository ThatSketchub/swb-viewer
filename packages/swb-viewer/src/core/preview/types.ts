/**
 * The picture of a screen: boxes with shapes in them. All sizes are in dp, which is the same as a
 * CSS pixel. The layout engine makes it, and the viewer only has to draw it.
 */
import type { FontWeight, TextMeasurer } from "../text/measure";
import type { SwbProject, ViewNode } from "../types";
import type { ProjectResources } from "./resources/resources";

/** A CSS color. */
export type CssColor = string;

/** Colors that change from one place to another. The places are relative to the box. */
export type Gradient = {
  /** In order. `offset` is 0 where the gradient starts and 1 where it ends. */
  stops: readonly { offset: number; color: CssColor }[];
} & (
  | { kind: "linear"; fromX: number; fromY: number; toX: number; toY: number }
  | { kind: "radial"; centerX: number; centerY: number; radius: number }
);

/** One thing to draw. The places are in dp, from the top left corner of its box. */
export type Shape =
  | {
      kind: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
      /** The corners: all the same, or top left, top right, bottom right and bottom left. */
      radius?: number | readonly [number, number, number, number];
      fill?: CssColor;
      /** Used instead of `fill`, which then has the color in the middle. */
      gradient?: Gradient;
      stroke?: CssColor;
      /** The line is drawn on the edge, half inside and half outside, like in SVG. */
      strokeWidth?: number;
      /** A shadow below the shape, like the elevation of an Android view. */
      elevation?: number;
    }
  | {
      kind: "path";
      /** SVG path data. */
      d: string;
      /** Where the 0,0 of the path data is. */
      x: number;
      y: number;
      /** Applied to the path data. 1 when left out. */
      scale?: number;
      fill?: CssColor;
      /** Used instead of `fill`, which then has the color in the middle. */
      gradient?: Gradient;
      stroke?: CssColor;
      strokeWidth?: number;
    }
  | {
      kind: "text";
      text: string;
      /** The left edge, the middle or the right edge, depending on `align`. */
      x: number;
      /** The baseline. */
      y: number;
      align?: "left" | "center" | "right";
      size: number;
      color: CssColor;
      /** 400 when left out. */
      weight?: FontWeight;
      italic?: boolean;
      underline?: boolean;
      /** The name of a font in the project's resources. The system font when left out. */
      font?: string;
      /** Written with the font of Android whose letters are all equally wide. */
      isMonospace?: boolean;
      /** Whether the paragraph of the text runs from right to left. */
      isRightToLeft?: boolean;
      /** How wide the text is in the app, where every letter is a whole number of pixels wide. */
      width?: number;
      /** In dp. */
      letterSpacing?: number;
    }
  | {
      kind: "image";
      /** The name of a picture in the project's resources. */
      name: string;
      /** Where the whole picture goes. */
      x: number;
      y: number;
      width: number;
      height: number;
      /** Nothing outside this rectangle is visible. */
      clip?: { x: number; y: number; width: number; height: number; radius?: number };
      /** Shows the shape of the picture in this color. */
      tint?: CssColor;
      opacity?: number;
    };

/** One view of the picture, or a part of the phone, with everything inside it. */
export interface PreviewBox {
  /** Unique inside one picture. */
  key: string;
  /** The view that the box belongs to. `null` for parts such as the toolbar. */
  view: ViewNode | null;
  /** The class name of the view, or a plain name such as `Status bar`. */
  label: string;
  /** Relative to the box around it. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Relative to the box, and drawn below `children`. */
  shapes: Shape[];
  /** Drawn from the first to the last. */
  children: PreviewBox[];
  /** Whether what lies outside the box is cut off. */
  clip: boolean;
  /** The corners of the part that stays visible, in the same form as the ones of a `rect`. */
  clipRadius?: number | readonly [number, number, number, number];
  /**
   * The direction in which the children can be moved, when they need more room than the box has. The
   * shapes stay where they are.
   */
  scroll: "none" | "vertical" | "horizontal";
  /** 1 when left out, and so on: a box without these is drawn as it is. */
  opacity?: number;
  /** In degrees, around the middle. */
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  translationX?: number;
  translationY?: number;
  /** A view that the app hides (`gone` or `invisible`) and that the preview shows as a ghost. */
  isHidden?: boolean;
}

/** The picture of a screen. */
export interface ScreenPreview {
  width: number;
  height: number;
  root: PreviewBox;
  /** What could not be shown as it is in the app, in plain English. */
  notes: string[];
}

/** How a picture is made. */
export interface PreviewOptions {
  /** The size of the phone in dp. 360 by 740 when left out. */
  width?: number;
  height?: number;
  measurer: TextMeasurer;
  /**
   * The CSS name of a font in the project, or `null` when it is not there. The measurer gets this
   * name. Without this function, such texts are measured with the system font.
   */
  fontFamily?(name: string): string | null;
  /** Draws the status bar and, when the screen has one, the toolbar. */
  showSystemBars?: boolean;
}

/** A picture from the project's resources. */
export interface PreviewImage {
  name: string;
  /** Where the file is in `SwbProject.files`. */
  path: string;
  /** The size in the app, in dp. */
  width: number;
  height: number;
  kind: "bitmap" | "vector";
}

/** What the widgets need from the project. The engine makes one for every picture. */
export interface PreviewContext {
  project: SwbProject;
  measurer: TextMeasurer;
  /** See `PreviewOptions`. */
  fontFamily(name: string): string | null;
  /** The resources of the app, in the theme of the screen. */
  resources: ProjectResources;
  /** `null` when the project has no such picture. */
  image(name: string): PreviewImage | null;
  /** Reads `@string/…` and turns `\n` into a line break. Any other text stays the same. */
  text(value: string): string;
  /** Reads `#rgb`, `#aarrggbb`, `@color/…`, `@android:color/…` and `?attr/…`. */
  color(value: string): CssColor | null;
}
