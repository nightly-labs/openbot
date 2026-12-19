/**
 * The two Alexa-style cues are short Web Audio tones: the command cue rises, the end cue falls,
 * and neither needs a network or an asset. These tests drive the exact oscillator schedule through
 * an injected audio context, and prove a missing or broken audio context stays silent instead of
 * breaking the dictation.
 */

import { describe, expect, it, vi } from "vitest";
import { playSpeechCue } from "./speech-cues";

interface FakeParam {
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
}

interface FakeOscillator {
  type: string;
  frequency: FakeParam;
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

class FakeAudioContext {
  state = "running";
  currentTime = 5;
  destination = {};
  oscillators: FakeOscillator[] = [];
  gains: { gain: FakeParam; connect: ReturnType<typeof vi.fn> }[] = [];
  resume = vi.fn();

  createOscillator(): FakeOscillator {
    const oscillator: FakeOscillator = {
      type: "",
      frequency: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    this.oscillators.push(oscillator);
    return oscillator;
  }

  createGain() {
    const gain = { gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, connect: vi.fn() };
    this.gains.push(gain);
    return gain;
  }
}

function audio(): FakeAudioContext {
  return new FakeAudioContext();
}

describe("speech cues", () => {
  it("plays a rising two-note command cue", () => {
    const context = audio();
    playSpeechCue("received", () => context as unknown as AudioContext);
    expect(context.oscillators).toHaveLength(2);
    expect(context.oscillators[0]!.frequency.setValueAtTime).toHaveBeenCalledWith(783.99, expect.any(Number));
    expect(context.oscillators[1]!.frequency.setValueAtTime).toHaveBeenCalledWith(1046.5, expect.any(Number));
    for (const oscillator of context.oscillators) {
      expect(oscillator.start).toHaveBeenCalledTimes(1);
      expect(oscillator.stop).toHaveBeenCalledTimes(1);
    }
  });

  it("plays a falling two-note end cue, distinct from the command cue", () => {
    const context = audio();
    playSpeechCue("finished", () => context as unknown as AudioContext);
    expect(context.oscillators).toHaveLength(2);
    expect(context.oscillators[0]!.frequency.setValueAtTime).toHaveBeenCalledWith(987.77, expect.any(Number));
    expect(context.oscillators[1]!.frequency.setValueAtTime).toHaveBeenCalledWith(659.25, expect.any(Number));
  });

  it("quietly does nothing when the platform has no audio context", () => {
    expect(() => playSpeechCue("received", () => undefined)).not.toThrow();
  });

  it("never throws when the audio call fails", () => {
    const context = audio();
    context.createOscillator = () => {
      throw new Error("audio device gone");
    };
    expect(() => playSpeechCue("finished", () => context as unknown as AudioContext)).not.toThrow();
  });
});
