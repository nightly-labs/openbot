import type { AgentProviderRef } from "@openbot/contracts/ipc";
import type { VoicePhase } from "../conversation/VoiceRecordingMorph";

export interface EmailVoiceTarget {
  text: () => string;
  setText: (text: string) => void;
  focus: () => void;
}

export interface EmailCleanupModel {
  readonly provider: AgentProviderRef;
  readonly id: string;
  readonly name: string;
}

export interface EmailCleanupProvider {
  readonly name: string;
  readonly models: readonly EmailCleanupModel[];
}

export interface EmailDictationCleanup {
  readonly enabled: boolean;
  readonly model: EmailCleanupModel | null;
  readonly providers: readonly EmailCleanupProvider[];
  setEnabled: (enabled: boolean) => void;
  setModel: (model: EmailCleanupModel | null) => void;
}

export interface EmailVoice {
  readonly phase: VoicePhase;
  readonly enhancing: boolean;
  readonly cleanup?: EmailDictationCleanup | undefined;
  readonly levels: readonly number[];
  readonly liveText: string;
  readonly modelProgress: number | null;
  readonly target: EmailVoiceTarget | undefined;
  start: (target: EmailVoiceTarget) => void;
  finish: () => void;
  cancel: () => void;
}

export type DictationPhase = "listening" | "settling";

export function dictationPhase(voice: EmailVoice | undefined): DictationPhase | undefined {
  if (voice?.phase === "recording") return "listening";
  if (voice?.phase === "transcribing" || voice?.enhancing) return "settling";
  return undefined;
}

function voiceLevel(levels: readonly number[]): number {
  if (levels.length === 0) return 0;
  let sum = 0;
  for (const level of levels) sum += level;
  return Math.min(1, sum / levels.length);
}

export function DictationGlow(props: { voice: EmailVoice | undefined; hue: number }) {
  return (
    <span
      class="email-dictation-glow"
      aria-hidden="true"
      data-phase={dictationPhase(props.voice)}
      style={{
        "--email-glow-level": String(voiceLevel(props.voice?.levels ?? [])),
        "--email-glow-hue": String(props.hue),
      }}
    >
      <i />
      <i />
    </span>
  );
}
