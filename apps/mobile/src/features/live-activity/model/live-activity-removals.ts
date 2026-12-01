import { isDynamicRecord } from "@openbot/contracts/runtime-values";

export const HOST_REGISTRATION_LIFETIME_MS = 12 * 60 * 60 * 1000;
const FIRST_RETRY_MS = 15_000;
const LAST_RETRY_MS = 15 * 60 * 1000;
const GONE_REFERENCES = new Set(["http/404", "http/410"]);

export interface LiveActivityHostRecord {
  serverId: string;
  registeredAt: number;
  removing: boolean;
  attempts: number;
  retryAt: number;
}

export interface LiveActivityRegistrationState {
  hosts: LiveActivityHostRecord[];
}

export interface LiveActivityRegistrationStorage {
  load(): LiveActivityRegistrationState;
  save(state: LiveActivityRegistrationState): void;
}

export interface LiveActivityHostView {
  known: ReadonlySet<string> | null;
  online: ReadonlySet<string>;
  retryNow: boolean;
}

export interface LiveActivityRemovalsOptions {
  storage: LiveActivityRegistrationStorage;
  remove(serverId: string): Promise<void>;
  now?: () => number;
}

export function emptyLiveActivityRegistrations(): LiveActivityRegistrationState {
  return { hosts: [] };
}

export function decodeLiveActivityRegistrations(value: unknown): LiveActivityRegistrationState {
  if (!isDynamicRecord(value) || !Array.isArray(value.hosts)) return emptyLiveActivityRegistrations();
  const hosts = new Map<string, LiveActivityHostRecord>();
  for (const host of value.hosts) {
    if (!isHostRecord(host)) continue;
    hosts.set(host.serverId, {
      serverId: host.serverId,
      registeredAt: host.registeredAt,
      removing: host.removing,
      attempts: host.attempts,
      retryAt: host.retryAt,
    });
  }
  return { hosts: [...hosts.values()] };
}

export function removedHostIsGone(error: unknown): boolean {
  return isDynamicRecord(error) && typeof error.reference === "string" && GONE_REFERENCES.has(error.reference);
}

export function liveActivityRetryDelay(attempts: number): number {
  return Math.min(LAST_RETRY_MS, FIRST_RETRY_MS * 2 ** Math.max(0, attempts - 1));
}

export class LiveActivityRemovals {
  readonly #storage: LiveActivityRegistrationStorage;
  readonly #remove: (serverId: string) => Promise<void>;
  readonly #now: () => number;
  readonly #hosts = new Map<string, LiveActivityHostRecord>();
  readonly #sending = new Map<string, Promise<void>>();
  #view: LiveActivityHostView = { known: null, online: new Set(), retryNow: false };
  #timer: ReturnType<typeof setTimeout> | null = null;
  #disposed = false;

  constructor(options: LiveActivityRemovalsOptions) {
    this.#storage = options.storage;
    this.#remove = options.remove;
    this.#now = options.now ?? Date.now;
    for (const host of options.storage.load().hosts) this.#hosts.set(host.serverId, host);
  }

  pending(): readonly string[] {
    return [...this.#hosts.values()].filter((host) => host.removing).map((host) => host.serverId);
  }

  register(serverId: string): void {
    const now = this.#now();
    this.#hosts.set(serverId, { serverId, registeredAt: now, removing: false, attempts: 0, retryAt: 0 });
    for (const host of this.#hosts.values()) {
      if (host.serverId !== serverId && !host.removing) this.#hosts.set(host.serverId, removingRecord(host));
    }
    this.#save();
    void this.#run(new Set());
  }

  remove(serverId: string): Promise<void> {
    const host = this.#hosts.get(serverId);
    const registeredAt = host?.registeredAt ?? this.#now();
    if (!host?.removing) this.#hosts.set(serverId, removingRecord({ serverId, registeredAt }));
    this.#save();
    return this.#run(new Set([serverId]));
  }

  removeAll(): Promise<void> {
    const registered = [...this.#hosts.values()].filter((host) => !host.removing);
    for (const host of registered) this.#hosts.set(host.serverId, removingRecord(host));
    if (registered.length > 0) this.#save();
    return this.#run(new Set(registered.map((host) => host.serverId)));
  }

  observe(view: LiveActivityHostView): Promise<void> {
    const returned = new Set([...view.online].filter((serverId) => !this.#view.online.has(serverId)));
    this.#view = view;
    if (view.known) {
      const known = view.known;
      const before = this.#hosts.size;
      for (const serverId of [...this.#hosts.keys()]) if (!known.has(serverId)) this.#hosts.delete(serverId);
      if (this.#hosts.size !== before) this.#save();
    }
    return this.#run(view.retryNow ? new Set(this.pending()) : returned);
  }

  clear(): void {
    this.dispose();
    this.#hosts.clear();
    this.#storage.save(emptyLiveActivityRegistrations());
  }

  dispose(): void {
    this.#disposed = true;
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
  }

  async #run(forced: ReadonlySet<string>): Promise<void> {
    if (this.#disposed) return;
    const now = this.#now();
    const expired = [...this.#hosts.values()].filter(
      (host) => host.removing && now >= host.registeredAt + HOST_REGISTRATION_LIFETIME_MS,
    );
    for (const host of expired) this.#hosts.delete(host.serverId);
    if (expired.length > 0) this.#save();
    const due = [...this.#hosts.values()].filter(
      (host) =>
        host.removing &&
        !this.#sending.has(host.serverId) &&
        this.#view.online.has(host.serverId) &&
        (forced.has(host.serverId) || now >= host.retryAt),
    );
    const attempts = due.map((host) => this.#attempt(host));
    this.#wake();
    await Promise.all([...attempts, ...[...forced].flatMap((serverId) => this.#sending.get(serverId) ?? [])]);
  }

  #attempt(host: LiveActivityHostRecord): Promise<void> {
    const sending = this.#remove(host.serverId)
      .then(
        () => true,
        (error: unknown) => removedHostIsGone(error),
      )
      .then((done) => {
        this.#sending.delete(host.serverId);
        if (this.#hosts.get(host.serverId) !== host || this.#disposed) return;
        if (done) this.#hosts.delete(host.serverId);
        else {
          const attempts = host.attempts + 1;
          this.#hosts.set(host.serverId, {
            ...host,
            attempts,
            retryAt: this.#now() + liveActivityRetryDelay(attempts),
          });
        }
        this.#save();
        this.#wake();
      });
    this.#sending.set(host.serverId, sending);
    return sending;
  }

  #wake(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#disposed) return;
    const waiting = [...this.#hosts.values()].filter(
      (host) => host.removing && !this.#sending.has(host.serverId) && this.#view.online.has(host.serverId),
    );
    if (waiting.length === 0) return;
    const at = Math.min(...waiting.map((host) => host.retryAt));
    this.#timer = setTimeout(
      () => {
        this.#timer = null;
        void this.#run(new Set());
      },
      Math.max(0, at - this.#now()),
    );
  }

  #save(): void {
    if (this.#disposed) return;
    this.#storage.save({ hosts: [...this.#hosts.values()] });
  }
}

function removingRecord(host: Pick<LiveActivityHostRecord, "serverId" | "registeredAt">): LiveActivityHostRecord {
  return { serverId: host.serverId, registeredAt: host.registeredAt, removing: true, attempts: 0, retryAt: 0 };
}

function isHostRecord(value: unknown): value is LiveActivityHostRecord {
  return (
    isDynamicRecord(value) &&
    typeof value.serverId === "string" &&
    value.serverId.length > 0 &&
    Number.isFinite(value.registeredAt) &&
    typeof value.removing === "boolean" &&
    Number.isInteger(value.attempts) &&
    Number.isFinite(value.retryAt)
  );
}
