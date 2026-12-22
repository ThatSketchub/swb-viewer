/** Sounds, speech and animations. */
import { withoutMarks } from "../../marks";
import { lines, type BlockCodeTable } from "./block-code";

export const MEDIA_BLOCKS: BlockCodeTable = {
  // Media player and sound pool
  mediaplayerCreate: ([player, sound]) =>
    `${player} = MediaPlayer.create(getApplicationContext(), R.raw.${sound.toLowerCase()});`,
  mediaplayerStart: ([player]) => `${player}.start();`,
  mediaplayerPause: ([player]) => `${player}.pause();`,
  mediaplayerSeek: ([player, time]) => `${player}.seekTo((int)(${time}));`,
  mediaplayerGetCurrent: ([player]) => `${player}.getCurrentPosition()`,
  mediaplayerGetDuration: ([player]) => `${player}.getDuration()`,
  mediaplayerIsPlaying: ([player]) => `${player}.isPlaying()`,
  mediaplayerSetLooping: ([player, isOn]) => `${player}.setLooping(${isOn});`,
  mediaplayerIsLooping: ([player]) => `${player}.isLooping()`,
  mediaplayerReset: ([player]) => `${player}.reset();`,
  mediaplayerRelease: ([player]) => `${player}.release();`,
  soundpoolCreate: ([pool, streams]) =>
    `${pool} = new SoundPool((int)(${streams}), AudioManager.STREAM_MUSIC, 0);`,
  soundpoolLoad: ([pool, sound]) => `${pool}.load(getApplicationContext(), R.raw.${sound}, 1);`,
  soundpoolStreamPlay: ([pool, sound, repeats]) =>
    `${pool}.play((int)(${sound}), 1.0f, 1.0f, 1, (int)(${repeats}), 1.0f);`,
  soundpoolStreamStop: ([pool, stream]) => `${pool}.stop((int)(${stream}));`,

  // Speech
  textToSpeechSetPitch: ([speech, pitch]) => `${speech}.setPitch((float)${pitch});`,
  textToSpeechSetSpeechRate: ([speech, rate]) => `${speech}.setSpeechRate((float)${rate});`,
  textToSpeechSpeak: ([speech, text]) => `${speech}.speak(${text}, TextToSpeech.QUEUE_ADD, null);`,
  textToSpeechIsSpeaking: ([speech]) => `${speech}.isSpeaking()`,
  textToSpeechStop: ([speech]) => `${speech}.stop();`,
  textToSpeechShutdown: ([speech]) => `${speech}.shutdown();`,
  speechToTextStartListening: ([speech]) =>
    lines(
      "Intent _intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);",
      "_intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());",
      "_intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);",
      "_intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault());",
      `${speech}.startListening(_intent);`,
    ),
  speechToTextStopListening: ([speech]) => `${speech}.stopListening();`,
  speechToTextShutdown: ([speech]) => lines(`${speech}.cancel();`, `${speech}.destroy();`),

  // Object animator
  objectanimatorSetTarget: ([animator, view]) => `${animator}.setTarget(${view});`,
  objectanimatorSetProperty: ([animator, property]) =>
    `${animator}.setPropertyName("${property}");`,
  objectanimatorSetValue: ([animator, value]) => `${animator}.setFloatValues((float)(${value}));`,
  objectanimatorSetFromTo: ([animator, from, to]) =>
    `${animator}.setFloatValues((float)(${from}), (float)(${to}));`,
  objectanimatorSetDuration: ([animator, duration]) =>
    `${animator}.setDuration((int)(${duration}));`,
  objectanimatorSetRepeatMode: ([animator, mode]) =>
    `${animator}.setRepeatMode(ValueAnimator.${mode});`,
  objectanimatorSetRepeatCount: ([animator, count]) =>
    `${animator}.setRepeatCount((int)(${count}));`,
  objectanimatorSetInterpolator: ([animator, name]) =>
    `${animator}.setInterpolator(new ${interpolatorClass(name)}());`,
  objectanimatorStart: ([animator]) => `${animator}.start();`,
  objectanimatorCancel: ([animator]) => `${animator}.cancel();`,
  objectanimatorIsRunning: ([animator]) => `${animator}.isRunning()`,
};

const INTERPOLATORS: ReadonlyMap<string, string> = new Map([
  ["Accelerate", "AccelerateInterpolator"],
  ["Decelerate", "DecelerateInterpolator"],
  // Sketchware Pro only knows this name with the spelling mistake.
  ["AccelerateDeccelerate", "AccelerateDecelerateInterpolator"],
  ["Bounce", "BounceInterpolator"],
]);

function interpolatorClass(name: string): string {
  return INTERPOLATORS.get(withoutMarks(name)) ?? "LinearInterpolator";
}
