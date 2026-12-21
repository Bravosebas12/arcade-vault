// NEON SNAKE's single AudioContext (SPEC 14). It lives at module level so the canvas (keys, swipes)
// and the virtual gamepad (pad.onGesture, called inside the pointer handler) can create or resume it
// within the user gesture: iOS Safari keeps a context created or resumed outside one suspended.
// Same idea as NEON ASCENT's ascent-audio.ts, kept separate because a game never imports another.

let audio: AudioContext | null = null;

/** Creates the context, or resumes it if suspended. Call it only from a user-gesture handler. */
export function unlockSnakeAudio() {
  if (typeof AudioContext === "undefined") return;
  if (!audio) audio = new AudioContext();
  if (audio.state === "suspended") audio.resume().catch(() => {});
}

/** The context once unlocked, or null (no sound until the first gesture). */
export function getSnakeAudio(): AudioContext | null {
  return audio;
}

/** Closes the context (canvas unmount); the next gesture creates a new one. */
export function closeSnakeAudio() {
  audio?.close().catch(() => {});
  audio = null;
}
