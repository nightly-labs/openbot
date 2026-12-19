/**
 * Short, non-speech audible cues on the dictation and read-aloud path, Alexa-style: one cue when
 * the dictated command is received, and one when the spoken reply ends. They are built from Web
 * Audio oscillators, so there is no asset to ship, no network call, and they stay clearly distinct
 * from the spoken voice.
 *
 * A cue is a courtesy, never a gate: if the browser has no audio context, or the audio call
 * throws, the cue is dropped and the dictation and the speech carry on. The end cue fires even
 * when the reply text is empty or the read fails, so the user is never left waiting in silence.
 */
export type SpeechCue = "received" | "finished";

interface CueNote {
  frequency: number;
  startSeconds: number;
  durationSeconds: number;
}

// Two notes each, stepping in opposite directions, so the cues are easy to tell apart from speech
// and from each other: the command cue rises, the end cue falls. Pitches sit in the mid range and
// the gain is well below speech loudness, so a cue never sounds like a spoken syllable.
const CUE_NOTES: Record<SpeechCue, readonly CueNote[]> = {
  received: [
    { frequency: 783.99, startSeconds: 0, durationSeconds: 0.08 },
    { frequency: 1046.5, startSeconds: 0.09, durationSeconds: 0.1 },
  ],
  finished: [
    { frequency: 987.77, startSeconds: 0, durationSeconds: 0.08 },
    { frequency: 659.25, startSeconds: 0.09, durationSeconds: 0.12 },
  ],
};

const CUE_GAIN = 0.05;
const CUE_ATTACK_SECONDS = 0.01;
const CUE_TAIL_SECONDS = 0.01;

type AudioContextFactory = () => AudioContext | undefined;

function browserAudioContext(): AudioContext | undefined {
  const globals = globalThis as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = globals.AudioContext ?? globals.webkitAudioContext;
  if (!Ctor) return undefined;
  try {
    return new Ctor();
  } catch {
    return undefined;
  }
}

let shared: AudioContext | undefined;

function sharedContext(): AudioContext | undefined {
  if (shared && shared.state !== "closed") return shared;
  shared = browserAudioContext();
  return shared;
}

/**
 * Play one cue. `createContext` is injectable so a test can drive the exact oscillator schedule
 * without a real audio device.
 */
export function playSpeechCue(cue: SpeechCue, createContext: AudioContextFactory = sharedContext): void {
  try {
    const audio = createContext();
    if (!audio) return;
    if (audio.state === "suspended") void audio.resume();
    const base = audio.currentTime + CUE_ATTACK_SECONDS;
    for (const note of CUE_NOTES[cue]) {
      const start = base + note.startSeconds;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(note.frequency, start);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(CUE_GAIN, start + CUE_ATTACK_SECONDS);
      gain.gain.linearRampToValueAtTime(0, start + note.durationSeconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + note.durationSeconds + CUE_TAIL_SECONDS);
    }
  } catch {
    // A cue must never break dictation or speech.
  }
}
