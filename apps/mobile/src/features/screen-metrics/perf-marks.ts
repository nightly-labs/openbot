export type PerfChatKind = "agent" | "channel";

export interface PerfMarkSink {
  historyShown: () => void;
  stage: (name: string) => void;
  fresh: (kind: PerfChatKind, id: string) => void;
  replyVisible: (id: string, visible: number, total: number) => void;
}

let sink: PerfMarkSink | null = null;

export function setPerfMarkSink(next: PerfMarkSink) {
  sink = next;
}

export const perfMarks = {
  historyShown: () => sink?.historyShown(),
  stage: (name: string) => sink?.stage(name),
  fresh: (kind: PerfChatKind, id: string) => sink?.fresh(kind, id),
  replyVisible: (id: string, visible: number, total: number) => sink?.replyVisible(id, visible, total),
};

export type RoutinePerfState = "shown" | "complete" | "failed";

export interface RoutinePerfSink {
  request: () => Promise<void> | null;
  routines: (state: RoutinePerfState) => void;
}

let routineSink: RoutinePerfSink | null = null;

export function setRoutinePerfSink(next: RoutinePerfSink) {
  routineSink = next;
}

export const routinePerfMarks = {
  request: () => routineSink?.request() ?? null,
  routines: (state: RoutinePerfState) => routineSink?.routines(state),
};
