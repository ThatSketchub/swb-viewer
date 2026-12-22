/** What the code generators return. */

/** The language of a file. It decides about the colors in the code view. */
export type CodeLanguage = "java" | "kotlin" | "xml" | "json" | "gradle" | "text";

/**
 * Where something from the project ended up in a generated text. `start` and `end` count UTF-16
 * units, like the indexes of a JavaScript string. `end` is the first position after it.
 */
export type CodeSpan =
  | {
      kind: "block";
      /** The key in `ActivityLogic.scripts`. */
      script: string;
      /** The id of the block. */
      id: string;
      start: number;
      end: number;
    }
  | {
      kind: "script";
      /** The key in `ActivityLogic.scripts`. */
      id: string;
      start: number;
      end: number;
    }
  | {
      kind: "view";
      /** The id of the view. */
      id: string;
      start: number;
      end: number;
    };

/** A text with the places of the blocks, scripts and views in it. */
export interface GeneratedText {
  text: string;
  /** Sorted by `start`. A span can lie inside another one. */
  spans: CodeSpan[];
}

/** A source file of the app. */
export interface GeneratedFile extends GeneratedText {
  /** The path in an Android project, for example `app/src/main/res/layout/main.xml`. */
  path: string;
  language: CodeLanguage;
}
