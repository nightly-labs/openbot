import type { Server } from "node:net";

export async function listenLoopback(server: Server, noPort: () => Error, preferredPort?: number): Promise<number> {
  if (preferredPort !== undefined) {
    try {
      return await listenOnAddress(server, noPort, "127.0.0.1", preferredPort);
    } catch {}
  }
  return listenOnAddress(server, noPort, "127.0.0.1", 0);
}

export function listenLoopbackExact(server: Server, noPort: () => Error, port: number): Promise<number> {
  return listenOnAddress(server, noPort, "127.0.0.1", port);
}

export function listenOnAddress(server: Server, noPort: () => Error, address: string, port: number): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, address, () => {
      server.removeListener("error", reject);
      const bound = server.address();
      if (bound === null || typeof bound === "string") {
        reject(noPort());
        return;
      }
      resolve(bound.port);
    });
  });
}
