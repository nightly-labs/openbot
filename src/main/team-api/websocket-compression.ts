import type { PerMessageDeflateOptions } from "ws";

export const TEAM_API_WEBSOCKET_COMPRESSION: PerMessageDeflateOptions = {
  threshold: 1024,
  zlibDeflateOptions: { level: 3 },
  concurrencyLimit: 10,
};

export const UNCOMPRESSED_EVENT_SEND = { compress: false } as const;
