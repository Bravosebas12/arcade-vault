// CIRCUIT CROSS's single AudioContext (its own, never shared with another game). It lives at
// module level so both the canvas (keys, swipes) and the virtual gamepad (pad.onGesture, called
// inside the pointer handler) can create or resume it within the user gesture: iOS Safari keeps a
// context created or resumed outside one suspended.

let audio: AudioContext | null = null;
/** The game is paused (SPEC 16): a gesture (e.g. the pointerup of START itself) must not resume the beeps. */
let paused = false;

/** Creates the context, or resumes it if suspended (not while paused). Call it only from a user-gesture handler. */
export function unlockCrossAudio() {
  if (typeof AudioContext === "undefined") return;
  if (!audio) audio = new AudioContext();
  if (audio.state === "suspended" && !paused) audio.resume().catch(() => {});
}

/** The context once unlocked, or null (no sound until the first gesture). */
export function getCrossAudio(): AudioContext | null {
  return audio;
}

/** Closes the context (canvas unmount); the next gesture creates a new one. */
export function closeCrossAudio() {
  audio?.close().catch(() => {});
  audio = null;
  paused = false;
}

/**
 * Suspends the context while the game is paused and resumes it when play continues (SPEC 16); does
 * nothing before the first gesture. If a browser refuses to resume outside a gesture, the next key,
 * swipe or pad press resumes it through unlockCrossAudio.
 */
export function setCrossAudioPaused(isPaused: boolean) {
  paused = isPaused;
  if (!audio) return;
  if (isPaused && audio.state !== "suspended") audio.suspend().catch(() => {});
  else if (!isPaused && audio.state === "suspended") audio.resume().catch(() => {});
}
