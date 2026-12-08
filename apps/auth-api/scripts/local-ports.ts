import { createServer } from "node:net";

const PORTS_BELOW_EPHEMERAL = { first: 20_000, count: 10_000, tries: 50 };

async function canListen(port: number): Promise<boolean> {
  return await new Promise((resolveFree) => {
    const server = createServer();
    server.once("error", () => resolveFree(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolveFree(true)));
  });
}

export async function freePort(taken: readonly number[] = []): Promise<number> {
  for (let attempt = 0; attempt < PORTS_BELOW_EPHEMERAL.tries; attempt += 1) {
    const port = PORTS_BELOW_EPHEMERAL.first + Math.floor(Math.random() * PORTS_BELOW_EPHEMERAL.count);
    if (!taken.includes(port) && (await canListen(port))) return port;
  }
  throw new Error("No free port below the ephemeral port range.");
}
