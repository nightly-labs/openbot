export type PerfChatKind = "agent" | "channel";

export interface PerfMarkSink {
  historyShown: () => void;
  stage: (name: string) => void;
  fresh: (kind: PerfChatKind, id: string) => void;
  replyVisible: (id: string, visible: number, total: number) => void;
}

let sink: PerfMarkSink | null = null;
let cacheStageSink: ((name: string) => void) | null = null;

export function setPerfMarkSink(next: PerfMarkSink) {
  sink = next;
}

export function setCacheStageSink(next: (name: string) => void) {
  cacheStageSink = next;
}

export const perfMarks = {
  historyShown: () => sink?.historyShown(),
  stage: (name: string) => sink?.stage(name),
  fresh: (kind: PerfChatKind, id: string) => sink?.fresh(kind, id),
  replyVisible: (id: string, visible: number, total: number) => sink?.replyVisible(id, visible, total),
  cacheStage: (name: string) => cacheStageSink?.(name),
};
