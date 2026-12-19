import { isIP } from "node:net";
import type { ConnectionOptions } from "node:tls";
import type { EmailServer } from "@openbot/contracts/ipc";
import { type Cause, Effect } from "effect";
import { ImapFlow, type ImapFlowOptions, type MailboxObject } from "imapflow";
import type { StoredEmailAccount } from "./email-account-store";
import { emailError, imapReplyLogger, type MailFailureContext, mailFailure, requestRefused } from "./email-errors";
import type { EmailError } from "./email-operations";
import { isLoopbackHost, isMicrosoftHost, presetById, presetForHost } from "./email-presets";
import type { EmailThrottle } from "./email-throttle";

export const CONNECT_TIMEOUT_MS = 20_000;
export const OPERATION_TIMEOUT_MS = 60_000;
const LOGOUT_TIMEOUT_MS = 5_000;

export interface MailAccess {
  account: StoredEmailAccount;
  password: string;
}

export function failureContext(account: StoredEmailAccount, throttle?: EmailThrottle): MailFailureContext {
  const preset = presetById(account.providerId) ?? presetForHost(account.imap.host);
  return {
    auth: preset?.auth ?? "password",
    microsoft: account.providerId === "outlook" || isMicrosoftHost(account.imap.host),
    ...(throttle ? { throttled: (hintMs: number) => throttle.hit(account.id, hintMs) } : {}),
  };
}

export function tlsOptions(server: EmailServer): ConnectionOptions {
  return {
    rejectUnauthorized: !isLoopbackHost(server.host),
    minVersion: "TLSv1.2",
    ...(isIP(server.host) === 0 ? { servername: server.host } : {}),
  };
}

function imapOptions(access: MailAccess, watcher: boolean, context: MailFailureContext): ImapFlowOptions {
  const { imap } = access.account;
  return {
    host: imap.host,
    port: imap.port,
    secure: imap.security === "tls",
    ...(imap.security === "starttls" ? { doSTARTTLS: true } : {}),
    auth: { user: access.account.username, pass: access.password },
    logger: context.accountCheck ? false : imapReplyLogger(context),
    emitLogs: false,
    tls: tlsOptions(imap),
    connectionTimeout: CONNECT_TIMEOUT_MS,
    greetingTimeout: CONNECT_TIMEOUT_MS,
    disableAutoIdle: !watcher,
    ...(watcher ? { missingIdleCommand: "NOOP" as const, maxIdleTime: 5 * 60_000 } : {}),
  };
}

export const connectImap = Effect.fn("EmailImap.connect")(function* (
  access: MailAccess,
  mode: "check" | "watch" | "pool",
  throttle?: EmailThrottle,
) {
  const context = { ...failureContext(access.account, throttle), accountCheck: mode === "check" };
  const client = yield* Effect.try({
    try: () => new ImapFlow(imapOptions(access, mode === "watch", context)),
    catch: (cause) => mailFailure(cause, context),
  });
  client.on("error", () => undefined);
  yield* Effect.tryPromise({ try: () => client.connect(), catch: (cause) => mailFailure(cause, context) }).pipe(
    Effect.timeoutOrElse({ duration: CONNECT_TIMEOUT_MS + 5_000, orElse: () => Effect.fail(emailError("timeout")) }),
    Effect.onError(() => Effect.sync(() => client.close())),
  );
  return client;
});

export function closeImap(client: ImapFlow): Effect.Effect<void> {
  if (client.isClosed) return Effect.void;
  return Effect.tryPromise(() => client.logout()).pipe(
    Effect.timeoutOrElse({ duration: LOGOUT_TIMEOUT_MS, orElse: () => Effect.void }),
    Effect.ignore,
    Effect.ensuring(Effect.sync(() => client.close())),
  );
}

export interface ImapSession {
  readonly client: ImapFlow;
  readonly context: MailFailureContext;
  call<A>(run: (client: ImapFlow) => Promise<A>): Effect.Effect<A, EmailError>;
  withMailbox<A, E>(
    path: string,
    use: (mailbox: MailboxObject) => Effect.Effect<A, E>,
  ): Effect.Effect<A, E | EmailError>;
}

export function imapSession(client: ImapFlow, context: MailFailureContext): ImapSession {
  const call = <A>(run: (client: ImapFlow) => Promise<A>) =>
    Effect.tryPromise({ try: () => run(client), catch: (cause) => mailFailure(cause, context) });
  return {
    client,
    context,
    call,
    withMailbox<A, E>(path: string, use: (mailbox: MailboxObject) => Effect.Effect<A, E>) {
      return Effect.acquireUseRelease(
        call((current) => current.getMailboxLock(path, { acquireTimeout: OPERATION_TIMEOUT_MS })),
        (): Effect.Effect<A, E | EmailError> => {
          const mailbox = client.mailbox;
          return mailbox ? use(mailbox) : Effect.fail(emailError("missing"));
        },
        (lock) => Effect.sync(() => lock.release()),
      );
    },
  };
}

const CLIENTS_PER_ACCOUNT = 3;

function selectedPath(client: ImapFlow): string | null {
  return client.mailbox ? client.mailbox.path : null;
}
const SPARE_CLIENT_IDLE_MS = 90_000;
const GROWTH_PAUSE_MS = 120_000;

interface PooledClient {
  readonly client: ImapFlow;
  active: boolean;
  idleTimer: ReturnType<typeof setTimeout> | undefined;
}

type Waiter = (outcome: Effect.Effect<PooledClient, EmailError>) => void;

interface AccountClients {
  readonly pooled: PooledClient[];
  readonly waiters: Waiter[];
  access: MailAccess;
  connecting: number;
  growthPausedUntil: number;
}

export class ImapPool {
  readonly #accounts = new Map<string, AccountClients>();
  readonly #throttle: EmailThrottle;

  constructor(throttle: EmailThrottle) {
    this.#throttle = throttle;
  }

  use<A>(
    access: MailAccess,
    operation: (session: ImapSession) => Effect.Effect<A, EmailError>,
    mailbox: string | null = null,
  ) {
    const context = failureContext(access.account, this.#throttle);
    return Effect.suspend(() => {
      const clients = this.#clients(access);
      return Effect.acquireUseRelease(
        this.#take(clients, mailbox),
        (pooled) => {
          const client = pooled.client;
          const expire = Effect.sleep(OPERATION_TIMEOUT_MS).pipe(
            Effect.andThen(Effect.sync(() => this.#drop(clients, pooled))),
            Effect.andThen(Effect.fail(emailError("timeout"))),
          );
          return Effect.raceFirst(operation(imapSession(client, context)), expire).pipe(
            Effect.tap(() => Effect.sync(() => this.#throttle.passed(access.account.id))),
            Effect.tapError((error) =>
              error.code === "network" || error.code === "timeout" || !client.usable
                ? Effect.sync(() => this.#drop(clients, pooled))
                : Effect.void,
            ),
          );
        },
        (pooled) => Effect.sync(() => this.#release(clients, pooled)),
      );
    });
  }

  close(accountId: string): Effect.Effect<void> {
    return Effect.suspend(() => {
      const clients = this.#accounts.get(accountId);
      this.#accounts.delete(accountId);
      if (!clients) return Effect.void;
      for (const waiter of clients.waiters.splice(0)) waiter(Effect.fail(emailError("missing")));
      const pooled = clients.pooled.splice(0);
      for (const entry of pooled) clearTimeout(entry.idleTimer);
      return Effect.forEach(pooled, (entry) => closeImap(entry.client), {
        concurrency: "unbounded",
        discard: true,
      });
    });
  }

  closeAll(): Effect.Effect<void> {
    return Effect.suspend(() =>
      Effect.forEach([...this.#accounts.keys()], (accountId) => this.close(accountId), {
        concurrency: "unbounded",
        discard: true,
      }),
    );
  }

  #clients(access: MailAccess): AccountClients {
    const existing = this.#accounts.get(access.account.id);
    if (existing) {
      existing.access = access;
      return existing;
    }
    const created: AccountClients = { pooled: [], waiters: [], access, connecting: 0, growthPausedUntil: 0 };
    this.#accounts.set(access.account.id, created);
    return created;
  }

  #take(clients: AccountClients, mailbox: string | null): Effect.Effect<PooledClient, EmailError> {
    return Effect.suspend(() => {
      const free = this.#free(clients, mailbox);
      if (free) return Effect.succeed(this.#claim(free));
      return Effect.callback<PooledClient, EmailError>((resume) => {
        clients.waiters.push(resume);
        this.#grow(clients);
        return Effect.sync(() => {
          const index = clients.waiters.indexOf(resume);
          if (index >= 0) clients.waiters.splice(index, 1);
        });
      });
    });
  }

  #grow(clients: AccountClients): void {
    const size = clients.pooled.length + clients.connecting;
    if (size >= CLIENTS_PER_ACCOUNT || clients.waiters.length <= clients.connecting) return;
    if (clients.pooled.length > 0 && Date.now() < clients.growthPausedUntil) return;
    if (this.#throttle.cooling(clients.access.account.id)) {
      if (clients.pooled.length === 0 && clients.connecting === 0) {
        const cooling = requestRefused("throttle-cooldown");
        for (const waiter of clients.waiters.splice(0)) waiter(Effect.fail(cooling));
      }
      return;
    }
    clients.connecting += 1;
    Effect.runFork(
      connectImap(clients.access, "pool", this.#throttle).pipe(
        Effect.exit,
        Effect.flatMap((exit) => {
          clients.connecting -= 1;
          if (exit._tag === "Failure") {
            this.#connectFailed(clients, exit.cause);
            return Effect.void;
          }
          const client = exit.value;
          if (this.#accounts.get(clients.access.account.id) !== clients) return closeImap(client);
          const pooled: PooledClient = { client, active: false, idleTimer: undefined };
          clients.pooled.push(pooled);
          client.on("close", () => {
            if (this.#forget(clients, pooled)) this.#grow(clients);
          });
          this.#hand(clients, pooled);
          return Effect.void;
        }),
      ),
    );
  }

  #connectFailed(clients: AccountClients, cause: Cause.Cause<EmailError>): void {
    if (clients.pooled.length > 0) {
      clients.growthPausedUntil = Date.now() + GROWTH_PAUSE_MS;
      return;
    }
    if (clients.connecting > 0) return;
    for (const waiter of clients.waiters.splice(0)) waiter(Effect.failCause(cause));
  }

  #free(clients: AccountClients, mailbox: string | null): PooledClient | undefined {
    let first: PooledClient | undefined;
    for (const pooled of [...clients.pooled]) {
      if (!pooled.client.usable) this.#drop(clients, pooled);
      else if (!pooled.active) {
        if (mailbox === null || selectedPath(pooled.client) === mailbox) return pooled;
        first ??= pooled;
      }
    }
    return first;
  }

  #claim(pooled: PooledClient): PooledClient {
    clearTimeout(pooled.idleTimer);
    pooled.idleTimer = undefined;
    pooled.active = true;
    return pooled;
  }

  #hand(clients: AccountClients, pooled: PooledClient): void {
    const waiter = clients.waiters.shift();
    if (waiter) {
      waiter(Effect.succeed(this.#claim(pooled)));
      return;
    }
    pooled.active = false;
    if (clients.pooled[0] === pooled) return;
    const timer = setTimeout(() => {
      if (pooled.active || clients.pooled[0] === pooled) return;
      this.#forget(clients, pooled);
      Effect.runFork(closeImap(pooled.client));
    }, SPARE_CLIENT_IDLE_MS);
    timer.unref();
    pooled.idleTimer = timer;
  }

  #release(clients: AccountClients, pooled: PooledClient): void {
    pooled.active = false;
    if (!clients.pooled.includes(pooled)) return;
    if (pooled.client.usable) this.#hand(clients, pooled);
    else this.#drop(clients, pooled);
  }

  #forget(clients: AccountClients, pooled: PooledClient): boolean {
    clearTimeout(pooled.idleTimer);
    const index = clients.pooled.indexOf(pooled);
    if (index < 0) return false;
    clients.pooled.splice(index, 1);
    return true;
  }

  #drop(clients: AccountClients, pooled: PooledClient): void {
    const known = this.#forget(clients, pooled);
    pooled.client.close();
    if (known) this.#grow(clients);
  }
}
