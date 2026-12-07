import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { BillingPlanId } from "@openbot/contracts/billing";
import { z } from "zod";

const CONTABO_API = "https://api.contabo.com/v1";
const CONTABO_TOKEN_URL = "https://auth.contabo.com/auth/realms/contabo/protocol/openid-connect/token";
const PAGE_SIZE = 100;
const TOKEN_MARGIN_MS = 30_000;
export const CONTABO_SECRET_VALUE_MAX = 500;
const IMAGE_NAMES = ["ubuntu-26.04", "ubuntu-24.04"];

export const CONTABO_REGION = "EU";
export const CONTABO_POOL_NAME = /^pool-[0-9a-f]{12}$/u;
export const contaboPoolName = () => `pool-${randomBytes(6).toString("hex")}`;
export const CONTABO_OWNER_NAME = /^[A-Za-z0-9-]+ [0-9a-f]{8}$/u;
export const contaboDisplayName = (reference: string) => reference.replace(/[^A-Za-z0-9 -]/gu, "-");
export const CONTABO_PERIOD_MONTHS = 12;
export const CONTABO_LOCATION_OF_REGION: Readonly<Record<string, string>> = { EU: "CEU-01" };
export const CONTABO_PRODUCT_OF_PLAN: Readonly<Record<BillingPlanId, string>> = {
  starter: "V153",
  standard: "V154",
  pro: "V155",
};

const instanceSchema = z.object({
  instanceId: z.number().int().nonnegative(),
  displayName: z.string().nullish(),
  region: z.string(),
  productId: z.string(),
  status: z.string(),
  ipConfig: z.object({ v4: z.object({ ip: z.string().nullish() }).nullish() }).nullish(),
});
export type ContaboInstance = z.infer<typeof instanceSchema>;

const pageSchema = <Item extends z.ZodTypeAny>(item: Item) =>
  z.object({ data: z.array(item), _pagination: z.object({ totalPages: z.number() }) });
const dataSchema = <Item extends z.ZodTypeAny>(item: Item) => z.object({ data: z.array(item).min(1) });
const secretSchema = z.object({ secretId: z.number().int(), name: z.string() });
const imageSchema = z.object({ imageId: z.string(), name: z.string() });
const tokenSchema = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() });
const refusalSchema = z.object({ message: z.union([z.string(), z.array(z.string())]) });
const REFUSAL_REASON_MAX = 300;

export interface ContaboCredentials {
  clientId: string;
  clientSecret: string;
  user: string;
  password: string;
}

export function contaboCredentials(environment: NodeJS.ProcessEnv): ContaboCredentials | undefined {
  const clientId = environment.CONTABO_CLIENT_ID;
  const clientSecret = environment.CONTABO_CLIENT_SECRET;
  const user = environment.CONTABO_API_USER;
  const password = environment.CONTABO_API_PASSWORD;
  return clientId && clientSecret && user && password ? { clientId, clientSecret, user, password } : undefined;
}

export function contaboAddress(instance: ContaboInstance) {
  return instance.ipConfig?.v4?.ip || null;
}

export class ContaboApi {
  readonly #credentials: ContaboCredentials;
  #token: { value: string; expiresAt: number } | undefined;

  constructor(credentials: ContaboCredentials) {
    this.#credentials = credentials;
  }

  async #accessToken() {
    if (this.#token && this.#token.expiresAt > Date.now()) return this.#token.value;
    const response = await fetch(CONTABO_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.#credentials.clientId,
        client_secret: this.#credentials.clientSecret,
        username: this.#credentials.user,
        password: this.#credentials.password,
        grant_type: "password",
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`Contabo refused the API sign-in: ${response.status}.`);
    const token = tokenSchema.parse(await response.json());
    this.#token = { value: token.access_token, expiresAt: Date.now() + token.expires_in * 1000 - TOKEN_MARGIN_MS };
    return token.access_token;
  }

  async #call(method: string, path: string, body?: unknown, timeoutMs = 60_000) {
    const response = await fetch(`${CONTABO_API}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${await this.#accessToken()}`,
        "x-request-id": randomUUID(),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? null : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return response;
  }

  async #json(method: string, path: string, body?: unknown): Promise<unknown> {
    const response = await this.#call(method, path, body);
    if (!response.ok) throw new Error(`Contabo answered ${response.status} for ${method} ${path.split("?")[0]}.`);
    return response.json();
  }

  async #pages<Item extends z.ZodTypeAny>(path: string, item: Item): Promise<z.infer<Item>[]> {
    const items: z.infer<Item>[] = [];
    const separator = path.includes("?") ? "&" : "?";
    for (let page = 1; ; page += 1) {
      const body = pageSchema(item).parse(await this.#json("GET", `${path}${separator}page=${page}&size=${PAGE_SIZE}`));
      items.push(...body.data);
      if (page >= body._pagination.totalPages) return items;
    }
  }

  async instance(id: string): Promise<ContaboInstance | null> {
    const response = await this.#call("GET", `/compute/instances/${id}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Contabo answered ${response.status} for instance ${id}.`);
    const [instance] = dataSchema(instanceSchema).parse(await response.json()).data;
    return instance ?? null;
  }

  instances() {
    return this.#pages("/compute/instances", instanceSchema);
  }

  async setDisplayName(id: string, displayName: string) {
    const response = await this.#call("PATCH", `/compute/instances/${id}`, { displayName });
    if (response.ok) return;
    const refusal = refusalSchema.safeParse(await response.json().catch(() => null));
    const reason = refusal.success ? [refusal.data.message].flat().join("; ").slice(0, REFUSAL_REASON_MAX) : "";
    throw new Error(
      `Contabo refused the display name of instance ${id}: ${response.status}${reason ? ` · ${reason}` : ""}`,
    );
  }

  async reinstall(id: string, imageId: string, sshKeys: number[]) {
    await this.#json("PUT", `/compute/instances/${id}`, { imageId, sshKeys, defaultUser: "root" });
  }

  async create(productId: string, imageId: string, sshKeys: number[], displayName: string) {
    const body = dataSchema(z.object({ instanceId: z.number().int().nonnegative() })).parse(
      await this.#json("POST", "/compute/instances", {
        productId,
        region: CONTABO_REGION,
        imageId,
        sshKeys,
        defaultUser: "root",
        period: CONTABO_PERIOD_MONTHS,
        displayName,
      }),
    );
    return String(body.data[0]?.instanceId);
  }

  async ubuntuImage() {
    const images = await this.#pages("/compute/images?standardImage=true", imageSchema);
    for (const name of IMAGE_NAMES) {
      const image = images.find((item) => item.name === name);
      if (image) return image;
    }
    const ubuntu = images.map((item) => item.name).filter((name) => name.startsWith("ubuntu"));
    throw new Error(`Contabo has no image ${IMAGE_NAMES.join(" or ")}. Its Ubuntu images: ${ubuntu.join(", ")}.`);
  }

  async sshKeySecrets(keyLines: string[]) {
    const existing = new Map(
      (await this.#pages("/secrets?type=ssh", secretSchema)).map((secret) => [secret.name, secret.secretId]),
    );
    const ids: number[] = [];
    for (const line of keyLines.filter((item) => item.length <= CONTABO_SECRET_VALUE_MAX)) {
      const name = `openbot-operator-${createHash("sha256")
        .update(line.split(/\s+/u)[1] ?? "")
        .digest("hex")
        .slice(0, 16)}`;
      const known = existing.get(name);
      if (known !== undefined) {
        ids.push(known);
        continue;
      }
      const created = dataSchema(secretSchema).parse(
        await this.#json("POST", "/secrets", { name, value: line, type: "ssh" }),
      );
      const secretId = created.data[0]?.secretId;
      if (secretId !== undefined) ids.push(secretId);
    }
    return ids;
  }
}
