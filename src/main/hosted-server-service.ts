import {
  type CustomServerCheckout,
  type CustomServerCheckoutRequest,
  parseCustomServerCheckout,
} from "@openbot/contracts/custom-server-plans";
import {
  type CreateHostedServerInput,
  type DeleteHostedServerInput,
  HOSTING_DEVELOPER_KEY_HEADER,
  type HostedServerCatalog,
  type HostedServerCheckout,
  type HostedServerLifecycleInput,
  type HostedServerList,
  type HostedServerStatus,
  type HostedServerSummary,
  parseHostedServerCatalog,
  parseHostedServerCheckout,
  parseHostedServerList,
  parseHostedServerStatus,
  parseHostedServerSummary,
  parseServerClaim,
  type ServerClaim,
} from "@openbot/contracts/hosted-servers";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import {
  createHostedServerStatusCheck,
  createHostedServerWake,
  type HostedServerAvailability,
  type HostedServerWakeResponse,
  WAKE_RECONNECT_STATES,
} from "@openbot/team-client/hosted-server-wake";
import { Effect, type Layer } from "effect";
import {
  type AccountRequestClient,
  type AccountServiceFailure,
  AccountServicePlatform,
} from "./account-service-platform";

const RUNNING_REFRESH_INTERVAL_MS = 15_000;
const LIST_REUSE = "10 seconds";

interface SharedHostedServerList {
  readonly accountId: string | null;
  readonly list: Effect.Effect<HostedServerList, AccountServiceFailure>;
}

export type HostedServerAuthClient = AccountRequestClient;

export function takeHostingDeveloperKey(environment: NodeJS.ProcessEnv, isPackaged: boolean): string | null {
  const key = environment.OPENBOT_HOSTING_DEVELOPER_KEY?.trim() || null;
  delete environment.OPENBOT_HOSTING_DEVELOPER_KEY;
  return isPackaged ? null : key;
}

export function withHostingDeveloperKey(auth: HostedServerAuthClient, key: string | null): HostedServerAuthClient {
  if (!key) return auth;
  return {
    requestAuthorized(path, init, decoder, timeoutMs) {
      const headers = new Headers(init.headers);
      headers.set(HOSTING_DEVELOPER_KEY_HEADER, key);
      return auth.requestAuthorized(path, { ...init, headers }, decoder, timeoutMs);
    },
  };
}

export class HostedServerDesktopService {
  readonly #platform: Layer.Layer<AccountServicePlatform>;
  readonly #lastRunningAt = new Map<string, number>();
  #sharedList: SharedHostedServerList | null = null;
  readonly #statusCheck: {
    unavailable(serverId: string, options: { wake: boolean }): Effect.Effect<HostedServerAvailability>;
    forget(serverId: string): void;
  };

  constructor(
    auth: HostedServerAuthClient,
    openExternal: (url: string) => Promise<void>,
    private readonly now: () => number = Date.now,
    private readonly onRunning: (serverId: string) => void = () => {},
    private readonly onWake: (serverId: string, server: HostedServerSummary) => void = () => {},
    private readonly onClaim: (expiresAt: number) => void = () => {},
    private readonly accountId: () => string | null = () => null,
  ) {
    this.#platform = AccountServicePlatform.layer(auth, openExternal);
    const wake = createHostedServerWake(
      (serverId) => respond(this.#requestWakeEffect(serverId).pipe(Effect.provide(this.#platform))),
      now,
    );
    this.#statusCheck = createHostedServerStatusCheck(
      (serverId) =>
        respond(
          auth.requestAuthorized(
            `/v2/hosting/servers/${encodeURIComponent(serverId)}/status`,
            { method: "GET" },
            (value) => value,
            15_000,
          ),
        ),
      wake,
      now,
    );
  }

  list(): Effect.Effect<HostedServerList, AccountServiceFailure> {
    return Effect.suspend(() => {
      const accountId = this.accountId();
      const shared = this.#sharedList;
      if (shared?.accountId === accountId) return shared.list;
      return this.#requestList().pipe(
        Effect.cachedWithTTL(LIST_REUSE),
        Effect.flatMap((list) => {
          this.#sharedList = { accountId, list };
          return list;
        }),
      );
    });
  }

  #forgetList(): void {
    this.#sharedList = null;
  }

  #requestList(): Effect.Effect<HostedServerList, AccountServiceFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<
      HostedServerList,
      AccountServiceFailure,
      AccountServicePlatform
    > {
      const platform = yield* AccountServicePlatform;
      const list = yield* platform.request("/v2/hosting/servers/", { method: "GET" }, decodeList);
      for (const server of list.servers) {
        if (server.state !== "running") continue;
        const last = this.#lastRunningAt.get(server.serverId);
        if (last !== undefined && this.now() - last < RUNNING_REFRESH_INTERVAL_MS) continue;
        this.#lastRunningAt.set(server.serverId, this.now());
        this.onRunning(server.serverId);
      }
      return list;
    }).pipe(Effect.provide(this.#platform));
  }

  plans(): Effect.Effect<HostedServerCatalog, AccountServiceFailure> {
    return AccountServicePlatform.use((platform) =>
      platform.request("/v2/hosting/plans", { method: "GET" }, decodeCatalog),
    ).pipe(Effect.provide(this.#platform));
  }

  createServerClaim(): Effect.Effect<ServerClaim, AccountServiceFailure> {
    return AccountServicePlatform.use((platform) =>
      platform.request("/v2/server-claims", { method: "POST" }, decodeServerClaim),
    ).pipe(
      Effect.tap((claim) => Effect.sync(() => this.onClaim(claim.expiresAt))),
      Effect.provide(this.#platform),
    );
  }

  create(input: CreateHostedServerInput): Effect.Effect<HostedServerSummary, AccountServiceFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<
      HostedServerSummary,
      AccountServiceFailure,
      AccountServicePlatform
    > {
      const platform = yield* AccountServicePlatform;
      const checkout = yield* platform.request(
        "/v2/hosting/servers/",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": input.requestId },
          body: JSON.stringify({
            name: input.name,
            plan: input.configuration ? "custom" : input.plan,
            configuration: input.configuration,
            interval: input.interval,
            currency: input.currency,
            ...(input.entryPoint ? { entryPoint: input.entryPoint } : {}),
            ...(input.license ? { license: input.license } : {}),
            ...(input.earlyStart ? { earlyStart: true } : {}),
          }),
        },
        decodeCheckout,
        30_000,
      );
      return yield* this.#open(checkout);
    }).pipe(Effect.ensuring(Effect.sync(() => this.#forgetList())), Effect.provide(this.#platform));
  }

  openCheckout(serverId: string): Effect.Effect<HostedServerSummary, AccountServiceFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<
      HostedServerSummary,
      AccountServiceFailure,
      AccountServicePlatform
    > {
      const platform = yield* AccountServicePlatform;
      const checkout = yield* platform.request(
        `/v2/hosting/servers/${encodeURIComponent(serverId)}/checkout`,
        { method: "POST" },
        decodeCheckout,
        30_000,
      );
      return yield* this.#open(checkout);
    }).pipe(Effect.ensuring(Effect.sync(() => this.#forgetList())), Effect.provide(this.#platform));
  }

  readonly openCustomCheckout = Effect.fn("HostedServer.openCustomCheckout")(
    function* (input: CustomServerCheckoutRequest) {
      const platform = yield* AccountServicePlatform;
      const checkout = yield* platform.request(
        `/v2/remote/hosts/${encodeURIComponent(input.serverId)}/checkout`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input.earlyStart ? { earlyStart: true } : {}),
        },
        decodeCustomCheckout,
        30_000,
      );
      if (checkout.checkoutUrl) yield* platform.openPage(checkout.checkoutUrl);
      return { opened: checkout.checkoutUrl !== null };
    },
    (operation) => operation.pipe(Effect.provide(this.#platform)),
  );

  readonly lifecycle = Effect.fn("HostedServer.lifecycle")(
    function* (this: HostedServerDesktopService, input: HostedServerLifecycleInput) {
      const platform = yield* AccountServicePlatform;
      yield* platform.request(
        `/v2/hosting/servers/${encodeURIComponent(input.serverId)}/lifecycle`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) },
        () => undefined,
        30_000,
      );
    },
    (operation) =>
      operation.pipe(Effect.ensuring(Effect.sync(() => this.#forgetList())), Effect.provide(this.#platform)),
  ).bind(this);

  delete(input: DeleteHostedServerInput): Effect.Effect<void, AccountServiceFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<
      void,
      AccountServiceFailure,
      AccountServicePlatform
    > {
      const platform = yield* AccountServicePlatform;
      yield* platform.request(
        `/v2/hosting/servers/${encodeURIComponent(input.serverId)}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmName: input.confirmName }),
        },
        () => undefined,
        30_000,
      );
    }).pipe(Effect.ensuring(Effect.sync(() => this.#forgetList())), Effect.provide(this.#platform));
  }

  readonly wake = Effect.fn("HostedServer.wake")(
    function* (this: HostedServerDesktopService, serverId: string) {
      this.#statusCheck.forget(serverId);
      return yield* this.#requestWakeEffect(serverId);
    },
    (operation) => operation.pipe(Effect.provide(this.#platform)),
  ).bind(this);

  readonly restart = Effect.fn("HostedServer.restart")(
    function* (this: HostedServerDesktopService, serverId: string) {
      this.#statusCheck.forget(serverId);
      const platform = yield* AccountServicePlatform;
      const server = yield* platform.request(
        `/v2/hosting/servers/${encodeURIComponent(serverId)}/restart`,
        { method: "POST" },
        decodeSummary,
        30_000,
      );
      if (WAKE_RECONNECT_STATES.has(server.state)) this.onWake(serverId, server);
      return server;
    },
    (operation) =>
      operation.pipe(Effect.ensuring(Effect.sync(() => this.#forgetList())), Effect.provide(this.#platform)),
  ).bind(this);

  readonly status = Effect.fn("HostedServer.status")(
    function* (serverId: string) {
      const platform = yield* AccountServicePlatform;
      return yield* platform.request(
        `/v2/hosting/servers/${encodeURIComponent(serverId)}/status`,
        { method: "GET" },
        decodeStatus,
        15_000,
      );
    },
    (operation) => operation.pipe(Effect.provide(this.#platform)),
  );

  unavailableHost(serverId: string, wake: boolean): Effect.Effect<HostedServerAvailability> {
    return this.#statusCheck.unavailable(serverId, { wake });
  }

  readonly #requestWakeEffect = Effect.fn("HostedServer.requestWake")(
    function* (this: HostedServerDesktopService, serverId: string) {
      this.#forgetList();
      const platform = yield* AccountServicePlatform;
      const server = yield* platform.request(
        `/v2/hosting/servers/${encodeURIComponent(serverId)}/wake`,
        { method: "POST" },
        decodeSummary,
        15_000,
      );
      if (WAKE_RECONNECT_STATES.has(server.state)) this.onWake(serverId, server);
      return server;
    },
    (operation) => operation.pipe(Effect.ensuring(Effect.sync(() => this.#forgetList()))),
  );

  #open(
    checkout: HostedServerCheckout,
  ): Effect.Effect<HostedServerSummary, AccountServiceFailure, AccountServicePlatform> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<
      HostedServerSummary,
      AccountServiceFailure,
      AccountServicePlatform
    > {
      const platform = yield* AccountServicePlatform;
      if (checkout.checkoutUrl) yield* platform.openPage(checkout.checkoutUrl);
      return checkout.server;
    });
  }
}

function respond<E extends { cause: unknown }>(
  request: Effect.Effect<unknown, E>,
): Effect.Effect<HostedServerWakeResponse, E> {
  return request.pipe(
    Effect.map((value) => ({ ok: true, status: 200, json: async () => value })),
    Effect.catch((failure) => {
      const error = failure.cause;
      if (!isDynamicRecord(error) || typeof error.status !== "number") return Effect.fail(failure);
      const body = { error: { code: typeof error.code === "string" ? error.code : null } };
      return Effect.succeed({ ok: false, status: error.status, json: async () => body });
    }),
  );
}

function decodeList(value: unknown): HostedServerList {
  const list = parseHostedServerList(value);
  if (!list) throw new Error(sourceText("error.auth.invalidHostedServer"));
  return list;
}

function decodeSummary(value: unknown): HostedServerSummary {
  const summary = parseHostedServerSummary(value);
  if (!summary) throw new Error(sourceText("error.auth.invalidHostedServer"));
  return summary;
}

function decodeStatus(value: unknown): HostedServerStatus {
  const status = parseHostedServerStatus(value);
  if (!status) throw new Error(sourceText("error.auth.invalidHostedServer"));
  return status;
}

function decodeCustomCheckout(value: unknown): CustomServerCheckout {
  const checkout = parseCustomServerCheckout(value);
  if (!checkout) throw new Error(sourceText("error.billing.invalidResponse"));
  return checkout;
}

function decodeCheckout(value: unknown): HostedServerCheckout {
  const checkout = parseHostedServerCheckout(value);
  if (!checkout) throw new Error(sourceText("error.auth.invalidHostedServer"));
  return checkout;
}

function decodeCatalog(value: unknown): HostedServerCatalog {
  const catalog = parseHostedServerCatalog(value);
  if (!catalog) throw new Error(sourceText("error.auth.invalidHostedServer"));
  return catalog;
}

function decodeServerClaim(value: unknown): ServerClaim {
  const claim = parseServerClaim(value);
  if (!claim) throw new Error(sourceText("error.auth.invalidServerClaim"));
  return claim;
}
