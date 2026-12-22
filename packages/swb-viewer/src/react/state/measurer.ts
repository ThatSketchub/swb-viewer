import { useEffect, useState } from "react";

import {
  createCanvasMeasurer,
  cssFont,
  SYSTEM_FONT,
  type TextMeasurer,
} from "../../core/text/measure";

/** After this time the viewer goes on with whatever font the browser has. */
const FONT_WAIT = 3_000;

/**
 * Measures text with the font of the drawings. `null` until the font has arrived, because sizes
 * from before that would be wrong. A new measurer follows when more letters have been loaded.
 */
export function useTextMeasurer(): TextMeasurer | null {
  const [measurer, setMeasurer] = useState<TextMeasurer | null>(null);

  useEffect(() => {
    let isActive = true;
    const renew = () => {
      if (isActive) setMeasurer(createCanvasMeasurer());
    };
    const loading = ([400, 500, 700] as const).map((weight) =>
      document.fonts.load(cssFont({ size: 10, weight, family: `"${SYSTEM_FONT}"` })),
    );
    const timeout = new Promise((resolve) => setTimeout(resolve, FONT_WAIT));
    Promise.race([Promise.all(loading), timeout]).then(renew, renew);

    const loaded = (event: Event) => {
      const faces = "fontfaces" in event ? (event.fontfaces as FontFace[]) : [];
      if (faces.some((face) => face.family.replaceAll('"', "") === SYSTEM_FONT)) renew();
    };
    document.fonts.addEventListener("loadingdone", loaded);
    return () => {
      isActive = false;
      document.fonts.removeEventListener("loadingdone", loaded);
    };
  }, []);

  return measurer;
}
