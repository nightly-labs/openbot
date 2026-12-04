import { Effect, Schema } from "effect";
import type { BoatFetch } from "./boat-client";

const CONTABO_API_URL = "https://api.contabo.com/v1";
const CONTABO_TOKEN_URL = "https://auth.contabo.com/auth/realms/contabo/protocol/openid-connect/token";
const REQUEST_TIMEOUT_MS = 30_000;
const PAGE_SIZE = 100;
const IMAGE_NAMES = ["ubuntu-26.04", "ubuntu-24.04"];
const OPERATOR_KEY_SECRET_PREFIX = "openbot-operator-";

export const CONTABO_REGION = "EU";
const CONTABO_PERIOD_MONTHS = 12;

export class ContaboApiError extends Schema.TaggedError<ContaboApiError>()("ContaboApiError", {
  status: Schema.Number,
  message: Schema.String,
}) {
  constructor(status: number, operation: string, reason?: string) {
    super({ status, message: `Contabo ${operation} failed: ${status}${reason ? ` · ${reason}` : ""}` });
  }
}

const REASON_MAX_LENGTH = 300;
const ErrorBody = Schema.Struct({ message: Schema.Union([Schema.String, Schema.Array(Schema.String)]) });

function refusalReason(response: Response) {
  return Effect.tryPromise((): Promise<unknown> => response.json()).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(ErrorBody)),
    Effect.map(({ message }) =>
      (typeof message === "string" ? message : message.join("; ")).replace(/\s+/gu, " ").slice(0, REASON_MAX_LENGTH),
    ),
    Effect.orElseSucceed(() => undefined),
  );
}

const Token = Schema.Struct({ access_token: Schema.String, expires_in: Schema.Number });
const Instance = Schema.Struct({
  instanceId: Schema.Number,
  displayName: Schema.optional(Schema.NullOr(Schema.String)),
  region: Schema.String,
  productId: Schema.String,
  status: Schema.String,
});
export type ContaboInstance = typeof Instance.Type;
const Page = <Item extends Schema.Top>(item: Item) =>
  Schema.Struct({ data: Schema.Array(item), _pagination: Schema.Struct({ totalPages: Schema.Number }) });
const Data = <Item extends Schema.Top>(item: Item) => Schema.Struct({ data: Schema.NonEmptyArray(item) });
const Secret = Schema.Struct({ secretId: Schema.Number, name: Schema.String });
const SecretValue = Schema.Struct({ secretId: Schema.Number, value: Schema.String });
const Image = Schema.Struct({ imageId: Schema.String, name: Schema.String });
const Created = Schema.Struct({ instanceId: Schema.Number });

export interface ContaboCredentials {
  clientId: string;
  clientSecret: string;
  user: string;
  password: string;
}

export interface ContaboOperatorKeys {
  secretIds: number[];
  keys: string[];
}

export class ContaboClient {
  readonly #credentials: ContaboCredentials;
  readonly #fetch: BoatFetch;
  #token: { value: string; expiresAt: number } | null = null;

  constructor(credentials: ContaboCredentials, fetch: BoatFetch) {
    this.#credentials = credentials;
    this.#fetch = fetch;
  }

  #send(url: string, init: RequestInit, operation: string) {
    const send = this.#fetch;
    return Effect.tryPromise({
      try: (signal) =>
        send(url, { ...init, signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]) }),
      catch: () => new ContaboApiError(503, operation),
    });
  }

  #accessToken() {
    const client = this;
    return Effect.gen(function* () {
      if (client.#token && client.#token.expiresAt > Date.now()) return client.#token.value;
      const response = yield* client.#send(
        CONTABO_TOKEN_URL,
        {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: client.#credentials.clientId,
            client_secret: client.#credentials.clientSecret,
            username: client.#credentials.user,
            password: client.#credentials.password,
            grant_type: "password",
          }).toString(),
        },
        "sign-in",
      );
      if (!response.ok) return yield* new ContaboApiError(response.status, "sign-in");
      const token = yield* decodeJson(response, Token, "sign-in");
      client.#token = { value: token.access_token, expiresAt: Date.now() + (token.expires_in - 30) * 1000 };
      return token.access_token;
    });
  }

  #request<S extends Schema.Top>(
    method: string,
    path: string,
    schema: S,
    operation: string,
    body?: unknown,
    showsRefusalReason = false,
  ) {
    const client = this;
    return Effect.gen(function* () {
      const token = yield* client.#accessToken();
      const response = yield* client.#send(
        `${CONTABO_API_URL}${path}`,
        {
          method,
          headers: {
            authorization: `Bearer ${token}`,
            "x-request-id": crypto.randomUUID(),
            ...(body === undefined ? {} : { "content-type": "application/json" }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        },
        operation,
      );
      if (!response.ok) {
        const reason = showsRefusalReason ? yield* refusalReason(response) : undefined;
        return yield* new ContaboApiError(response.status, operation, reason);
      }
      return yield* decodeJson(response, schema, operation);
    });
  }

  #pages<Item extends Schema.Top>(path: string, item: Item, operation: string) {
    const client = this;
    return Effect.gen(function* () {
      const items: Item["Type"][] = [];
      const separator = path.includes("?") ? "&" : "?";
      for (let page = 1; ; page += 1) {
        const body = yield* client.#request(
          "GET",
          `${path}${separator}page=${page}&size=${PAGE_SIZE}`,
          Page(item),
          operation,
        );
        items.push(...body.data);
        if (page >= body._pagination.totalPages) return items;
      }
    });
  }

  instances() {
    return this.#pages("/compute/instances", Instance, "instance list");
  }

  ubuntuImage() {
    return this.#pages("/compute/images?standardImage=true", Image, "image list").pipe(
      Effect.flatMap((images) => {
        for (const name of IMAGE_NAMES) {
          const image = images.find((item) => item.name === name);
          if (image) return Effect.succeed(image.imageId);
        }
        return Effect.fail(new ContaboApiError(404, "image lookup"));
      }),
    );
  }

  operatorKeys() {
    const client = this;
    return Effect.gen(function* () {
      const secrets = (yield* client.#pages("/secrets?type=ssh", Secret, "secret list")).filter((secret) =>
        secret.name.startsWith(OPERATOR_KEY_SECRET_PREFIX),
      );
      const keys: string[] = [];
      for (const secret of secrets) {
        const [value] = (yield* client.#request("GET", `/secrets/${secret.secretId}`, Data(SecretValue), "secret read"))
          .data;
        keys.push(value.value.trim());
      }
      return { secretIds: secrets.map((secret) => secret.secretId), keys } satisfies ContaboOperatorKeys;
    });
  }

  create(input: { productId: string; imageId: string; sshKeys: number[]; displayName: string }) {
    return this.#request(
      "POST",
      "/compute/instances",
      Data(Created),
      "order",
      {
        productId: input.productId,
        region: CONTABO_REGION,
        imageId: input.imageId,
        sshKeys: input.sshKeys,
        defaultUser: "root",
        period: CONTABO_PERIOD_MONTHS,
        displayName: input.displayName,
      },
      true,
    ).pipe(Effect.map((body) => body.data[0].instanceId));
  }

  reinstall(instanceId: number, input: { imageId: string; sshKeys: number[]; userData: string }) {
    return this.#request("PUT", `/compute/instances/${instanceId}`, Schema.Unknown, "reinstall", {
      imageId: input.imageId,
      sshKeys: input.sshKeys,
      defaultUser: "root",
      userData: input.userData,
    }).pipe(Effect.asVoid);
  }
}

function decodeJson<S extends Schema.Top>(response: Response, schema: S, operation: string) {
  return Effect.tryPromise({
    try: (): Promise<unknown> => response.json(),
    catch: () => new ContaboApiError(502, operation),
  }).pipe(
    Effect.flatMap((value) => Schema.decodeUnknownEffect(schema)(value)),
    Effect.mapError(() => new ContaboApiError(502, operation)),
  );
}
