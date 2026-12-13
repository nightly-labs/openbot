import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";

const READY_TIMEOUT_MS = 180_000;
const CALL_TIMEOUT_MS = 300_000;
const POLL_HOLD_MS = 10_000;

interface ControlWaiter {
  resolve: (value: DynamicRecord) => void;
  reject: (error: Error) => void;
}

export class ControlChannel {
  private nextId = 1;
  private readonly queue: { id: number; method: string; args: unknown[] }[] = [];
  private readonly waiters = new Map<number, ControlWaiter>();
  private poll: ServerResponse | null = null;
  private listed: { bootAt: number; resolve: () => void } | null = null;
  bootAt = 0;

  private constructor(private readonly server: ReturnType<typeof createServer>) {}

  static async listen(port: number): Promise<ControlChannel> {
    let channel: ControlChannel | null = null;
    const server = createServer((request, response) => channel?.receive(request, response));
    channel = new ControlChannel(server);
    await new Promise<void>((done) => server.listen(port, "0.0.0.0", done));
    return channel;
  }

  private async receive(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? "/", "http://control");
    const bootAt = Number(url.searchParams.get("bootAt") ?? "0");
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = Buffer.concat(chunks).toString("utf8");
    if (url.pathname === "/listed") {
      const info = JSON.parse(body);
      this.adopt(isDynamicRecord(info) && isNumber(info.bootAt) ? info.bootAt : 0);
      response.end();
      return;
    }
    if (url.pathname === "/result") {
      const waiter = this.waiters.get(Number(url.searchParams.get("id")));
      response.end();
      if (!waiter || bootAt !== this.bootAt) return;
      this.waiters.delete(Number(url.searchParams.get("id")));
      const parsed = JSON.parse(body);
      if (isDynamicRecord(parsed) && isString(parsed.error)) waiter.reject(new Error(parsed.error));
      else waiter.resolve(isDynamicRecord(parsed) ? parsed : {});
      return;
    }
    if (url.pathname === "/command") {
      this.adopt(bootAt);
      if (bootAt !== this.bootAt) {
        response.statusCode = 204;
        response.end();
        return;
      }
      this.poll?.writeHead(204).end();
      this.poll = response;
      setTimeout(() => {
        if (this.poll !== response) return;
        this.poll = null;
        if (!response.writableEnded) response.writeHead(204).end();
      }, POLL_HOLD_MS);
      this.flush();
      return;
    }
    response.statusCode = 404;
    response.end();
  }

  private adopt(bootAt: number) {
    if (bootAt <= this.bootAt) return;
    this.bootAt = bootAt;
    this.poll?.writeHead(204).end();
    this.poll = null;
    if (this.listed && this.bootAt > this.listed.bootAt) this.listed.resolve();
  }

  private flush() {
    const command = this.queue.shift();
    if (!command || !this.poll) {
      if (command) this.queue.unshift(command);
      return;
    }
    const poll = this.poll;
    this.poll = null;
    if (poll.writableEnded || poll.destroyed) {
      this.queue.unshift(command);
      return;
    }
    poll.setHeader("content-type", "application/json");
    poll.end(JSON.stringify(command));
  }

  waitListed(after: number): Promise<void> {
    if (this.bootAt > after) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("The app did not show its agent list.")), READY_TIMEOUT_MS);
      this.listed = {
        bootAt: after,
        resolve: () => {
          clearTimeout(timer);
          this.listed = null;
          resolve();
        },
      };
    });
  }

  call(method: string, ...args: unknown[]): Promise<DynamicRecord> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters.delete(id);
        reject(new Error(`No answer for ${method} after ${CALL_TIMEOUT_MS} ms.`));
      }, CALL_TIMEOUT_MS);
      this.waiters.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.queue.push({ id, method, args });
      this.flush();
    });
  }

  close() {
    this.poll?.writeHead(204).end();
    this.server.close();
  }
}
