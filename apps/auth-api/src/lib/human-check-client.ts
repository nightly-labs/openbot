import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TURNSTILE_ORIGIN } from "./human-check-csp";

const HUMAN_CHECK_API = "/v1/auth/human-check";
const TURNSTILE_SCRIPT = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`;
const TOKEN_PARAMETER = "t";

export type HumanCheckOutcome = "done" | "failed" | "expired" | "limit" | "unavailable";

export interface TurnstileWidget {
  reset(): void;
  remove(): void;
}

export interface TurnstileCallbacks {
  onResponse: (response: string) => void;
  onError: () => void;
}

export const HUMAN_CHECK_MESSAGE = "openbot-human-check";

export function reportEmbeddedStep(step: string, root: HTMLElement): void {
  if (window.parent === window) return;
  const height = Math.ceil(root.getBoundingClientRect().height);
  window.parent.postMessage({ type: HUMAN_CHECK_MESSAGE, step, height }, "*");
}

export function humanCheckTokenFromFragment(fragment: string): string | null {
  const token = new URLSearchParams(fragment).get(TOKEN_PARAMETER);
  return token && /^[A-Za-z0-9_.-]{1,200}$/u.test(token) ? token : null;
}

export async function humanCheckSiteKey(): Promise<string | null> {
  const response = await fetch(HUMAN_CHECK_API, { headers: { Accept: "application/json" } });
  if (!response.ok) return null;
  const body = await response.json();
  return isDynamicRecord(body) && isString(body.siteKey) && body.siteKey.length > 0 ? body.siteKey : null;
}

function errorCode(body: DynamicRecord | null): string {
  return isDynamicRecord(body?.error) && isString(body.error.code) ? body.error.code : "";
}

const OUTCOME_BY_CODE = new Map<string, HumanCheckOutcome>([
  ["human_check_failed", "failed"],
  ["human_check_expired", "expired"],
  ["human_check_limit", "limit"],
]);

export async function sendHumanCheck(token: string, response: string): Promise<HumanCheckOutcome> {
  const reply = await fetch(HUMAN_CHECK_API, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ token, response }),
  });
  if (reply.ok) return "done";
  const body = await reply.json().then(
    (value) => (isDynamicRecord(value) ? value : null),
    () => null,
  );
  return OUTCOME_BY_CODE.get(errorCode(body)) ?? "unavailable";
}

interface TurnstileRenderOptions {
  sitekey: string;
  theme: "auto";
  callback: (response: string) => void;
  "error-callback": () => void;
}

interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileRenderOptions): string | undefined;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileLoad: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  const ready = window.turnstile;
  if (ready) return Promise.resolve(ready);
  turnstileLoad ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.addEventListener("load", () => {
      const api = window.turnstile;
      if (api) resolve(api);
      else reject(new Error("Turnstile did not load."));
    });
    script.addEventListener("error", () => reject(new Error("Turnstile did not load.")));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    turnstileLoad = null;
    throw error;
  });
  return turnstileLoad;
}

export async function renderTurnstile(
  container: HTMLElement,
  siteKey: string,
  callbacks: TurnstileCallbacks,
): Promise<TurnstileWidget> {
  const api = await loadTurnstile();
  const widgetId = api.render(container, {
    sitekey: siteKey,
    theme: "auto",
    callback: (response) => callbacks.onResponse(response),
    "error-callback": () => callbacks.onError(),
  });
  if (!widgetId) throw new Error("Turnstile did not render.");
  return { reset: () => api.reset(widgetId), remove: () => api.remove(widgetId) };
}
