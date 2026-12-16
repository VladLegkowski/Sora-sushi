const AUDIO_STORAGE_KEY = 'secret_kitchen_sound';

let ctx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

// Call from a user gesture (PIN submit, sound toggle) so autoplay policies
// never block the chime later.
export function unlockAudioContext() {
  const audioCtx = getAudioContext();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
}

let unlockListenersInstalled = false;

// Safari (and iOS) keep a lazily-created AudioContext suspended until
// resume() is called from a user gesture. If the panel is restored after a
// refresh via the session PIN, no gesture ever unlocks audio and every chime
// silently no-ops. These one-time global listeners unlock audio on the first
// tap or keypress anywhere in the kitchen panel.
export function installAudioUnlockListeners() {
  if (unlockListenersInstalled || typeof window === 'undefined') return;
  unlockListenersInstalled = true;
  const handler = () => {
    unlockAudioContext();
    window.removeEventListener('pointerdown', handler);
    window.removeEventListener('keydown', handler);
    window.removeEventListener('touchstart', handler);
  };
  window.addEventListener('pointerdown', handler);
  window.addEventListener('keydown', handler);
  window.addEventListener('touchstart', handler);
}

function playNote(
  audioCtx: AudioContext,
  freq: number,
  startAt: number,
  duration: number
) {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(0.6, startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.05);
}

// Loud two-note kitchen bell (E5 -> A5) with smooth exponential decay.
export function playNewOrderChime() {
  const audioCtx = getAudioContext();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  const now = audioCtx.currentTime;
  playNote(audioCtx, 659.25, now, 0.6); // E5
  playNote(audioCtx, 880.0, now + 0.18, 0.9); // A5
  navigator.vibrate?.([250, 100, 250]);
}

export function readSoundPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function writeSoundPreference(enabled: boolean) {
  try {
    window.localStorage.setItem(AUDIO_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}
