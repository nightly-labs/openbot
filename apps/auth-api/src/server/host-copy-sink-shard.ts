export const HOST_COPY_SINK_SHARDS = 4;
export const HOST_COPY_WINDOW_MS = 2_000;

function shardOf(hostId: string): number {
  let hash = 2166136261;
  for (let index = 0; index < hostId.length; index += 1) {
    hash ^= hostId.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % HOST_COPY_SINK_SHARDS;
}

export function hostCopySinkName(hostId: string): string {
  return `host-copy-${shardOf(hostId)}`;
}
