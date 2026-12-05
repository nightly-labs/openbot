export const WAL_CHECKPOINT_STOP_SLOT = 0;
export const WAL_CHECKPOINT_CLOSED_SLOT = 1;
export const WAL_CHECKPOINT_CONTROL_SLOTS = 2;

export interface WalCheckpointWorkerData {
  readonly databasePath: string;
  readonly control: SharedArrayBuffer;
  readonly intervalMs: number;
}

export type WalCheckpointWorkerReply =
  | { readonly kind: "ready" }
  | { readonly kind: "failed"; readonly message: string };
