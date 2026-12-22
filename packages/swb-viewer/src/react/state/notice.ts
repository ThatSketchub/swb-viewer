import { useCallback, useEffect, useState } from "react";

/** How long a notice stays, in milliseconds. It is long enough to read two short sentences. */
const NOTICE_TIME = 5_000;

/** The text of the notice at the bottom of the viewer, and a function that shows another one. */
export function useNotice(): [text: string, showNotice: (text: string) => void] {
  // An object, so that the same text can be shown again and gets its full time.
  const [notice, setNotice] = useState({ text: "" });
  useEffect(() => {
    if (notice.text === "") return;
    const timer = setTimeout(() => setNotice({ text: "" }), NOTICE_TIME);
    return () => clearTimeout(timer);
  }, [notice]);
  const showNotice = useCallback((text: string) => setNotice({ text }), []);
  return [notice.text, showNotice];
}
