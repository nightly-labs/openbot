import type { WeChatLinkState } from "@openbot/contracts/ipc";
import { registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import type { MessagingOperationFailed } from "../messaging-service";
import {
  fetchWeChatQrCode,
  pollWeChatQrStatus,
  safeWeChatBaseUrl,
  safeWeChatRedirectBaseUrl,
  WECHAT_ILINK_BASE_URL,
} from "./wechat-ilink";

const LINK_TIMEOUT_MS = 5 * 60_000;
const IDLE: WeChatLinkState = { status: "idle", qr: null, workspaceId: null, error: null };

export interface WeChatConnectHooks {
  prepare(workspaceId: string, workspaceName: string): Effect.Effect<string, MessagingOperationFailed>;
  finish(connectionId: string, values: Record<string, string>): Effect.Effect<void, MessagingOperationFailed>;
  dispatch(operation: Effect.Effect<void, MessagingOperationFailed>): void;
}

interface RunningLink {
  controller: AbortController;
  timer: ReturnType<typeof setTimeout>;
}

export class WeChatConnect {
  readonly #hooks: WeChatConnectHooks;
  #link: RunningLink | null = null;
  #state: WeChatLinkState = IDLE;
  #generation = 0;
  #commit: Promise<void> | null = null;

  constructor(hooks: WeChatConnectHooks) {
    this.#hooks = hooks;
  }

  linkState(): WeChatLinkState {
    return this.#state;
  }

  readonly startLink = Effect.fn("WeChatConnect.startLink")(function* (this: WeChatConnect) {
    yield* this.cancelLink();
    const pendingCommit = this.#commit;
    if (pendingCommit) {
      yield* Effect.promise(() => pendingCommit);
      return this.#state;
    }
    const generation = ++this.#generation;
    const controller = new AbortController();
    const qrResult = yield* Effect.tryPromise({
      try: () => fetchWeChatQrCode(controller.signal),
      catch: () => new Error("unavailable"),
    }).pipe(Effect.option);

    if (this.#generation !== generation) return this.#state;
    if (qrResult._tag === "None" || !qrResult.value.qrcode || !qrResult.value.qrcode_img_content) {
      this.#state = { ...IDLE, status: "failed", error: "unavailable" };
      return this.#state;
    }

    const { qrcode, qrcode_img_content: qrUrl } = qrResult.value;
    const timer = setTimeout(() => {
      if (this.#link?.controller === controller) {
        this.#stop(controller);
        this.#state = { ...IDLE, status: "failed", error: "timeout" };
      }
    }, LINK_TIMEOUT_MS);
    timer.unref?.();

    const running: RunningLink = { controller, timer };
    this.#link = running;
    this.#state = { status: "waiting", qr: qrUrl, workspaceId: null, error: null };

    void this.#pollLoop(running, qrcode, generation);
    return this.#state;
  });

  cancelLink(): Effect.Effect<void> {
    return Effect.sync(() => {
      if (this.#commit) return;
      this.#generation += 1;
      if (this.#link) {
        this.#stop(this.#link.controller);
      }
      this.#state = IDLE;
    });
  }

  #stop(controller: AbortController): void {
    if (this.#link?.controller === controller) {
      clearTimeout(this.#link.timer);
      this.#link = null;
    }
    controller.abort();
  }

  async #pollLoop(running: RunningLink, qrcode: string, generation: number): Promise<void> {
    let baseUrl = WECHAT_ILINK_BASE_URL;
    while (!running.controller.signal.aborted && this.#link === running) {
      try {
        const resp = await pollWeChatQrStatus(baseUrl, qrcode, running.controller.signal);
        if (running.controller.signal.aborted || this.#link !== running) return;

        if (resp.status === "scaned") {
          this.#state = { ...this.#state, status: "scanned" };
        } else if (resp.status === "scaned_but_redirect" || resp.status === "binded_redirect") {
          const redirected = safeWeChatRedirectBaseUrl(resp.redirect_host);
          if (redirected) baseUrl = redirected;
          this.#state = { ...this.#state, status: "scanned" };
        } else if (resp.status === "expired") {
          this.#stop(running.controller);
          this.#state = { ...IDLE, status: "failed", error: "timeout" };
          return;
        } else if (resp.status === "verify_code_blocked" || resp.status === "need_verifycode") {
          this.#stop(running.controller);
          this.#state = { ...IDLE, status: "failed", error: "refused" };
          return;
        } else if (resp.status === "confirmed") {
          const botId = resp.ilink_bot_id?.trim();
          const botToken = resp.bot_token?.trim();
          if (!botId || !botToken) {
            this.#stop(running.controller);
            this.#state = { ...IDLE, status: "failed", error: "refused" };
            return;
          }
          registerSecretValue(botToken);
          const finalBaseUrl = safeWeChatBaseUrl(resp.baseurl?.trim(), baseUrl);
          const userId = resp.ilink_user_id?.trim() ?? "";
          this.#stop(running.controller);
          let settleCommit: () => void = () => undefined;
          const commit = new Promise<void>((resolve) => {
            settleCommit = resolve;
          });
          this.#commit = commit;
          this.#hooks.dispatch(
            Effect.gen({ self: this }, function* () {
              const connectionId = yield* this.#hooks.prepare(botId, botId);
              yield* this.#hooks.finish(connectionId, {
                wechatBotToken: botToken,
                wechatBaseUrl: finalBaseUrl,
                wechatBotId: botId,
                ...(userId ? { wechatUserId: userId } : {}),
              });
              if (this.#generation === generation) {
                this.#state = { status: "linked", qr: null, workspaceId: botId, error: null };
              }
            }).pipe(
              Effect.onError(() =>
                Effect.sync(() => {
                  if (this.#generation === generation) {
                    this.#state = { ...IDLE, status: "failed", error: "unavailable" };
                  }
                }),
              ),
              Effect.ensuring(
                Effect.sync(() => {
                  if (this.#commit === commit) this.#commit = null;
                  settleCommit();
                }),
              ),
            ),
          );
          return;
        }
      } catch {
        if (running.controller.signal.aborted || this.#link !== running) return;
      }
      await sleepAbortable(1_000, running.controller.signal);
    }
  }
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    timer.unref?.();
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
