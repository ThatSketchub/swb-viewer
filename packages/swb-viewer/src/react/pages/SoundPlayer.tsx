import { useState } from "react";

import { markDirectionLetters } from "../../core/text/direction";

/** Plays a sound, or says that the browser cannot do it. That only shows when somebody tries. */
export function SoundPlayer({ url, name }: { url: string; name: string }) {
  const [hasFailed, setHasFailed] = useState(false);
  if (hasFailed) {
    return (
      <p className="swb-note" role="alert">
        The browser cannot play this sound. You can download it.
      </p>
    );
  }
  // Nobody has written down what is said in these sounds.
  return (
    <audio
      className="swb-sound"
      controls
      preload="none"
      src={url}
      aria-label={markDirectionLetters(name)}
      onError={() => setHasFailed(true)}
    />
  );
}
