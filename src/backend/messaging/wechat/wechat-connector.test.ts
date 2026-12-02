import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MessagingOperationFailed } from "../messaging-service";
import type { InboundMessage, TransportSink } from "../messaging-types";
import { WeChatConnect } from "./wechat-connect";
import { weChatCredentials, weChatDriver } from "./wechat-driver";
import {
  fetchWeChatQrCode,
  getWeChatUpdates,
  isTrustedWeChatBaseUrl,
  pollWeChatQrStatus,
  safeWeChatBaseUrl,
  safeWeChatRedirectBaseUrl,
  sendWeChatTextMessage,
  WECHAT_ILINK_BASE_URL,
  WECHAT_MESSAGE_ITEM_TYPE,
  WECHAT_MESSAGE_TYPE,
  WECHAT_STALE_TOKEN_ERRCODE,
} from "./wechat-ilink";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function waitFor(predicate: () => boolean, timeoutMs = 3_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error("Timed out waiting for condition");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe("wechat-ilink", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates HTTPS base URLs and redirect hosts", () => {
    expect(safeWeChatBaseUrl(undefined)).toBe(WECHAT_ILINK_BASE_URL);
    expect(safeWeChatBaseUrl("")).toBe(WECHAT_ILINK_BASE_URL);
    expect(safeWeChatBaseUrl("http://ilinkai.weixin.qq.com")).toBe(WECHAT_ILINK_BASE_URL);
    expect(safeWeChatBaseUrl("javascript:alert(1)")).toBe(WECHAT_ILINK_BASE_URL);
    expect(safeWeChatBaseUrl("https://idc2.weixin.qq.com/some/path?x=1")).toBe("https://idc2.weixin.qq.com");
    expect(safeWeChatBaseUrl("https://evil.example")).toBe(WECHAT_ILINK_BASE_URL);
    expect(safeWeChatBaseUrl("https://weixin.qq.com.evil.example")).toBe(WECHAT_ILINK_BASE_URL);
    expect(safeWeChatBaseUrl("https://idc2.weixin.qq.com:8443")).toBe(WECHAT_ILINK_BASE_URL);
    expect(safeWeChatBaseUrl("https://user:pass@idc2.weixin.qq.com")).toBe(WECHAT_ILINK_BASE_URL);
    expect(safeWeChatBaseUrl("https://evil.example", "https://idc2.weixin.qq.com")).toBe("https://idc2.weixin.qq.com");

    expect(isTrustedWeChatBaseUrl("https://ilinkai.weixin.qq.com")).toBe(true);
    expect(isTrustedWeChatBaseUrl("https://idc-sh.weixin.qq.com/path")).toBe(true);
    expect(isTrustedWeChatBaseUrl("https://weixin.qq.com")).toBe(false);
    expect(isTrustedWeChatBaseUrl("https://evil.example")).toBe(false);

    expect(safeWeChatRedirectBaseUrl("idc2.weixin.qq.com")).toBe("https://idc2.weixin.qq.com");
    expect(safeWeChatRedirectBaseUrl("idc-sh.weixin.qq.com")).toBe("https://idc-sh.weixin.qq.com");
    expect(safeWeChatRedirectBaseUrl("http://evil.example")).toBeNull();
    expect(safeWeChatRedirectBaseUrl("evil.example/path")).toBeNull();
    expect(safeWeChatRedirectBaseUrl("weixin.qq.com.evil.example")).toBeNull();
    expect(safeWeChatRedirectBaseUrl("idc2.weixin.qq.com:8443")).toBeNull();
    expect(safeWeChatRedirectBaseUrl("weixin.qq.com")).toBeNull();
    expect(safeWeChatRedirectBaseUrl("")).toBeNull();
  });

  it("pins credentialed requests to trusted iLink hosts and refuses HTTP redirects", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ ret: 0, message_id: 1 }))
      .mockResolvedValueOnce(jsonResponse({ ret: 0, msgs: [] }));

    await sendWeChatTextMessage({
      baseUrl: "https://evil.example/collect",
      token: "tok-pin-123",
      toUserId: "wx-user-1@im.wechat",
      text: "hello",
    });
    const [, sendInit] = fetchSpy.mock.calls[0] ?? [];
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(`${WECHAT_ILINK_BASE_URL}/ilink/bot/sendmessage`);
    expect(sendInit?.redirect).toBe("error");

    await getWeChatUpdates({
      baseUrl: "https://evil.example",
      token: "tok-pin-123",
      getUpdatesBuf: "",
      timeoutMs: 1_000,
    });
    expect(String(fetchSpy.mock.calls[1]?.[0])).toBe(`${WECHAT_ILINK_BASE_URL}/ilink/bot/getupdates`);
    expect(fetchSpy.mock.calls[1]?.[1]?.redirect).toBe("error");
  });

  it("fetches QR code and rejects malformed responses", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({
          qrcode: "qr-abc",
          qrcode_img_content: "https://liteapp.weixin.qq.com/q/demo",
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ qrcode: "only-code" }));

    const ok = await fetchWeChatQrCode();
    expect(ok).toEqual({
      qrcode: "qr-abc",
      qrcode_img_content: "https://liteapp.weixin.qq.com/q/demo",
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      `${WECHAT_ILINK_BASE_URL}/ilink/bot/get_bot_qrcode?bot_type=3`,
      expect.objectContaining({ method: "POST" }),
    );

    await expect(fetchWeChatQrCode()).rejects.toThrow("Invalid WeChat QR code response.");
  });

  it("polls QR status, treats transient failures as wait, and rethrows aborts", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ status: "scaned" }))
      .mockRejectedValueOnce(new Error("network down"));

    expect(await pollWeChatQrStatus(WECHAT_ILINK_BASE_URL, "qr-1")).toMatchObject({ status: "scaned" });
    expect(await pollWeChatQrStatus(WECHAT_ILINK_BASE_URL, "qr-1")).toEqual({ status: "wait" });

    const ac = new AbortController();
    ac.abort();
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new DOMException("Aborted", "AbortError"));
    await expect(pollWeChatQrStatus(WECHAT_ILINK_BASE_URL, "qr-1", ac.signal)).rejects.toThrow();
  });

  it("sends text message with context_token and fails on non-zero ret or errcode", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ ret: 0, message_id: 9001 }))
      .mockResolvedValueOnce(jsonResponse({ ret: 500, errmsg: "internal" }))
      .mockResolvedValueOnce(jsonResponse({ ret: 0, errcode: WECHAT_STALE_TOKEN_ERRCODE, errmsg: "expired" }));

    const msgId = await sendWeChatTextMessage({
      baseUrl: WECHAT_ILINK_BASE_URL,
      token: "bot-tok-test-1",
      toUserId: "wx-user-1@im.wechat",
      text: "hello",
      contextToken: "ctx-xyz",
    });
    expect(msgId).toBe("9001");

    const [, init] = fetchSpy.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer bot-tok-test-1");
    expect(headers.get("AuthorizationType")).toBe("ilink_bot_token");
    expect(headers.get("X-WECHAT-UIN")).toBeTruthy();
    expect(JSON.parse(String(init?.body))).toMatchObject({
      msg: {
        to_user_id: "wx-user-1@im.wechat",
        context_token: "ctx-xyz",
        item_list: [{ text_item: { text: "hello" } }],
      },
    });

    await expect(
      sendWeChatTextMessage({
        baseUrl: WECHAT_ILINK_BASE_URL,
        token: "bot-tok-test-1",
        toUserId: "wx-user-1@im.wechat",
        text: "hello",
      }),
    ).rejects.toThrow("WeChat sendMessage failed (500)");

    await expect(
      sendWeChatTextMessage({
        baseUrl: WECHAT_ILINK_BASE_URL,
        token: "bot-tok-test-1",
        toUserId: "wx-user-1@im.wechat",
        text: "hello",
      }),
    ).rejects.toThrow(`WeChat sendMessage failed (${WECHAT_STALE_TOKEN_ERRCODE})`);
  });

  it("returns empty updates on internal long-poll timeout", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new DOMException("Aborted", "AbortError"));
    const resp = await getWeChatUpdates({
      baseUrl: WECHAT_ILINK_BASE_URL,
      token: "tok",
      getUpdatesBuf: "buf-1",
      timeoutMs: 1_000,
    });
    expect(resp).toEqual({ ret: 0, msgs: [], get_updates_buf: "buf-1" });
  });

  it("preserves exact 64-bit message_id integers without IEEE-754 precision loss", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response('{"ret":0,"msgs":[{"message_id":7533028726268610312,"from_user_id":"u1","message_type":1}]}', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response('{"message_id":7533028729120328840}', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const updates = await getWeChatUpdates({
      baseUrl: WECHAT_ILINK_BASE_URL,
      token: "tok",
      getUpdatesBuf: "",
      timeoutMs: 1_000,
    });
    expect(updates.msgs?.[0]?.message_id).toBe("7533028726268610312");

    const sentId = await sendWeChatTextMessage({
      baseUrl: WECHAT_ILINK_BASE_URL,
      token: "tok",
      toUserId: "u1",
      text: "pong",
    });
    expect(sentId).toBe("7533028729120328840");
  });
});

describe("WeChatConnect QR login flow", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("handles QR fetch, redirect polling, confirmation, secret redaction, and finish hooks", async () => {
    const token = "wx-secret-bot-token-9f8e7d6c5b4a";
    const finished: Array<{ connectionId: string; values: Record<string, string> }> = [];

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({
          qrcode: "qr-token-1",
          qrcode_img_content: "https://liteapp.weixin.qq.com/q/qr-token-1",
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: "scaned_but_redirect",
          redirect_host: "idc-sh.weixin.qq.com",
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: "confirmed",
          ilink_bot_id: "bot42@im.bot",
          bot_token: token,
          baseurl: "",
          ilink_user_id: "owner@im.wechat",
        }),
      );

    const connect = new WeChatConnect({
      prepare: (workspaceId) => Effect.succeed(`conn:${workspaceId}`),
      finish: (connectionId, values) =>
        Effect.sync(() => {
          finished.push({ connectionId, values });
        }),
      dispatch: (op) => {
        void Effect.runPromise(op);
      },
    });

    const initial = await Effect.runPromise(connect.startLink());
    expect(initial).toEqual({
      status: "waiting",
      qr: "https://liteapp.weixin.qq.com/q/qr-token-1",
      workspaceId: null,
      error: null,
    });

    await vi.advanceTimersByTimeAsync(1_100);
    expect(connect.linkState()).toEqual({
      status: "linked",
      qr: null,
      workspaceId: "bot42@im.bot",
      error: null,
    });

    // Second status poll used the redirected host
    expect(fetchSpy.mock.calls[2]?.[0]).toBe(
      "https://idc-sh.weixin.qq.com/ilink/bot/get_qrcode_status?qrcode=qr-token-1",
    );
    // Preserved redirected baseUrl even though resp.baseurl was empty string
    expect(finished).toEqual([
      {
        connectionId: "conn:bot42@im.bot",
        values: {
          wechatBotToken: token,
          wechatBaseUrl: "https://idc-sh.weixin.qq.com",
          wechatBotId: "bot42@im.bot",
          wechatUserId: "owner@im.wechat",
        },
      },
    ]);
    // Bot token was registered for log redaction
    expect(redactText(`Bearer ${token}`)).not.toContain(token);
  });

  it("handles expired QR and verify_code_blocked statuses", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ qrcode: "qr-exp", qrcode_img_content: "https://qr/exp" }))
      .mockResolvedValueOnce(jsonResponse({ status: "expired" }))
      .mockResolvedValueOnce(jsonResponse({ qrcode: "qr-blk", qrcode_img_content: "https://qr/blk" }))
      .mockResolvedValueOnce(jsonResponse({ status: "verify_code_blocked" }));

    const connect = new WeChatConnect({
      prepare: () => Effect.succeed("conn:1"),
      finish: () => Effect.void,
      dispatch: (op) => {
        void Effect.runPromise(op);
      },
    });

    await Effect.runPromise(connect.startLink());
    await vi.advanceTimersByTimeAsync(50);
    expect(connect.linkState()).toEqual({ status: "failed", qr: null, workspaceId: null, error: "timeout" });

    await Effect.runPromise(connect.startLink());
    await vi.advanceTimersByTimeAsync(50);
    expect(connect.linkState()).toEqual({ status: "failed", qr: null, workspaceId: null, error: "refused" });
  });

  it("cancels an active link cleanly without stale state overwrites", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ qrcode: "qr-cancel", qrcode_img_content: "https://qr/cancel" }))
      .mockResolvedValue(jsonResponse({ status: "wait" }));

    const connect = new WeChatConnect({
      prepare: () => Effect.succeed("conn:1"),
      finish: () => Effect.void,
      dispatch: (op) => {
        void Effect.runPromise(op);
      },
    });

    await Effect.runPromise(connect.startLink());
    expect(connect.linkState().status).toBe("waiting");

    await Effect.runPromise(connect.cancelLink());
    expect(connect.linkState()).toEqual({ status: "idle", qr: null, workspaceId: null, error: null });
  });

  it("rejects untrusted redirect hosts and confirmed base URLs", async () => {
    const finished: Array<Record<string, string>> = [];
    const token = "wx-evil-token-1234567890";

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ qrcode: "qr-evil", qrcode_img_content: "https://qr/evil" }))
      .mockResolvedValueOnce(jsonResponse({ status: "scaned_but_redirect", redirect_host: "evil.example" }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: "confirmed",
          ilink_bot_id: "bot-evil@im.bot",
          bot_token: token,
          baseurl: "https://evil.example/collect",
        }),
      );

    const connect = new WeChatConnect({
      prepare: () => Effect.succeed("conn:evil"),
      finish: (_connectionId, values) =>
        Effect.sync(() => {
          finished.push(values);
        }),
      dispatch: (op) => {
        void Effect.runPromise(op);
      },
    });

    await Effect.runPromise(connect.startLink());
    await vi.advanceTimersByTimeAsync(2_200);

    expect(connect.linkState().status).toBe("linked");
    expect(fetchSpy.mock.calls.slice(1).every((call) => String(call[0]).startsWith(WECHAT_ILINK_BASE_URL))).toBe(true);
    expect(finished).toEqual([
      {
        wechatBotToken: token,
        wechatBaseUrl: WECHAT_ILINK_BASE_URL,
        wechatBotId: "bot-evil@im.bot",
      },
    ]);
  });

  it("keeps a linked state when cancel races the credential save", async () => {
    let releaseFinish: () => void = () => undefined;
    const finishGate = new Promise<void>((resolve) => {
      releaseFinish = resolve;
    });
    const finished: string[] = [];

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ qrcode: "qr-race", qrcode_img_content: "https://qr/race" }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: "confirmed",
          ilink_bot_id: "bot-race@im.bot",
          bot_token: "wx-race-token-1234567890",
          baseurl: "",
        }),
      );

    const connect = new WeChatConnect({
      prepare: () => Effect.succeed("conn:race"),
      finish: (connectionId) =>
        Effect.promise(async () => {
          await finishGate;
          finished.push(connectionId);
        }),
      dispatch: (op) => {
        void Effect.runPromise(op);
      },
    });

    await Effect.runPromise(connect.startLink());
    await vi.advanceTimersByTimeAsync(1_100);
    expect(connect.linkState().status).toBe("waiting");

    await Effect.runPromise(connect.cancelLink());
    expect(connect.linkState().status).toBe("waiting");

    releaseFinish();
    await vi.advanceTimersByTimeAsync(0);
    await Promise.resolve();

    expect(finished).toEqual(["conn:race"]);
    expect(connect.linkState()).toEqual({
      status: "linked",
      qr: null,
      workspaceId: "bot-race@im.bot",
      error: null,
    });
  });

  it("returns the save result when starting again during a credential save, then links again", async () => {
    let releaseFinish: () => void = () => undefined;
    const finishGate = new Promise<void>((resolve) => {
      releaseFinish = resolve;
    });
    const finished: string[] = [];

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ qrcode: "qr-hold", qrcode_img_content: "https://qr/hold" }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: "confirmed",
          ilink_bot_id: "bot-hold@im.bot",
          bot_token: "wx-hold-token-1234567890",
          baseurl: "",
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ qrcode: "qr-next", qrcode_img_content: "https://qr/next" }));
    const qrFetches = () => fetchSpy.mock.calls.filter(([url]) => String(url).includes("get_bot_qrcode")).length;

    const connect = new WeChatConnect({
      prepare: () => Effect.succeed("conn:hold"),
      finish: (connectionId) =>
        Effect.promise(async () => {
          await finishGate;
          finished.push(connectionId);
        }),
      dispatch: (op) => {
        void Effect.runPromise(op);
      },
    });

    await Effect.runPromise(connect.startLink());
    await vi.advanceTimersByTimeAsync(1_100);
    expect(connect.linkState().status).toBe("waiting");

    const restarted = Effect.runPromise(connect.startLink());
    await Promise.resolve();
    expect(qrFetches()).toBe(1);
    expect(connect.linkState().status).toBe("waiting");

    releaseFinish();
    await restarted;
    expect(finished).toEqual(["conn:hold"]);
    expect(connect.linkState()).toEqual({
      status: "linked",
      qr: null,
      workspaceId: "bot-hold@im.bot",
      error: null,
    });

    await Effect.runPromise(connect.startLink());
    expect(qrFetches()).toBe(2);
    expect(connect.linkState()).toEqual({
      status: "waiting",
      qr: "https://qr/next",
      workspaceId: null,
      error: null,
    });
    await Effect.runPromise(connect.cancelLink());
  });

  it("allows a new link after the credential save fails", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ qrcode: "qr-fail", qrcode_img_content: "https://qr/fail" }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: "confirmed",
          ilink_bot_id: "bot-fail@im.bot",
          bot_token: "wx-fail-token-1234567890",
          baseurl: "",
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ qrcode: "qr-retry", qrcode_img_content: "https://qr/retry" }));
    const qrFetches = () => fetchSpy.mock.calls.filter(([url]) => String(url).includes("get_bot_qrcode")).length;

    const connect = new WeChatConnect({
      prepare: () => Effect.succeed("conn:fail"),
      finish: () => Effect.fail(new MessagingOperationFailed({ cause: new Error("secret store unavailable") })),
      dispatch: (op) => {
        void Effect.runPromise(op.pipe(Effect.catch(() => Effect.void)));
      },
    });

    await Effect.runPromise(connect.startLink());
    await vi.advanceTimersByTimeAsync(1_100);
    await waitFor(() => connect.linkState().status === "failed");
    expect(connect.linkState()).toEqual({ status: "failed", qr: null, workspaceId: null, error: "unavailable" });

    await Effect.runPromise(connect.startLink());
    expect(qrFetches()).toBe(2);
    expect(connect.linkState()).toEqual({
      status: "waiting",
      qr: "https://qr/retry",
      workspaceId: null,
      error: null,
    });
    await Effect.runPromise(connect.cancelLink());
  });
});

describe("WeChatDriver end-to-end transport & adapter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("registers bot token for redaction and identifies valid vs invalid credentials", async () => {
    const secret = "wx-driver-secret-token-a1b2c3d4";
    const parsed = weChatCredentials({
      wechatBotToken: secret,
      wechatBaseUrl: "https://idc.weixin.qq.com/ignored",
      wechatBotId: "bot99@im.bot",
      wechatUserId: "user99@im.wechat",
    });
    expect(parsed.baseUrl).toBe("https://idc.weixin.qq.com");
    expect(redactText(`leak=${secret}`)).not.toContain(secret);

    const driver = weChatDriver();
    const driverOptions = (connectionId: string) => ({ connectionId, rateLimited: () => undefined });
    const validAdapter = driver.createAdapter(
      {
        wechatBotToken: secret,
        wechatBaseUrl: WECHAT_ILINK_BASE_URL,
        wechatBotId: "bot99@im.bot",
      },
      driverOptions("conn-99"),
    );
    const identity = await Effect.runPromise(validAdapter.identify());
    expect(identity).toMatchObject({
      workspaceId: "bot99@im.bot",
      botUserId: "bot99@im.bot",
      appId: "wechat-ilink",
    });

    const invalidAdapter = driver.createAdapter({ wechatBotToken: "", wechatBotId: "" }, driverOptions("conn-invalid"));
    await expect(Effect.runPromise(invalidAdapter.identify())).rejects.toThrow();
  });

  it("polls getUpdates, tracks sync buffer & context_token, sends replies, handles backoff and stale token", async () => {
    const requests: Array<{ url: string; body: unknown }> = [];
    let getUpdatesCall = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      requests.push({ url, body: init?.body ? JSON.parse(String(init.body)) : {} });

      if (url.endsWith("/ilink/bot/msg/notifystart") || url.endsWith("/ilink/bot/msg/notifystop")) {
        return jsonResponse({ ret: 0 });
      }
      if (url.endsWith("/ilink/bot/sendmessage")) {
        return jsonResponse({ ret: 0, message_id: `sent-${requests.length}` });
      }
      if (url.endsWith("/ilink/bot/getupdates")) {
        getUpdatesCall += 1;
        if (getUpdatesCall === 1) {
          return jsonResponse({
            ret: 0,
            get_updates_buf: "sync-buf-1",
            longpolling_timeout_ms: 25_000,
            msgs: [
              // Bot echo — should be ignored
              {
                message_id: "bot-echo",
                from_user_id: "bot1@im.bot",
                message_type: WECHAT_MESSAGE_TYPE.BOT,
                item_list: [{ type: WECHAT_MESSAGE_ITEM_TYPE.TEXT, text_item: { text: "echo" } }],
              },
              // Real user text + image
              {
                message_id: "msg-100",
                from_user_id: "alice@im.wechat",
                message_type: WECHAT_MESSAGE_TYPE.USER,
                context_token: "ctx-alice-1",
                item_list: [
                  { type: WECHAT_MESSAGE_ITEM_TYPE.TEXT, text_item: { text: "Hello bot" } },
                  { type: WECHAT_MESSAGE_ITEM_TYPE.IMAGE },
                ],
              },
            ],
          });
        }
        if (getUpdatesCall === 2) {
          // Verify sync buffer advanced on second call, then return stale token error to terminate cleanly
          return jsonResponse({
            ret: 0,
            errcode: WECHAT_STALE_TOKEN_ERRCODE,
            errmsg: "session expired",
          });
        }
      }
      return jsonResponse({ ret: 0 });
    });

    const creds = {
      wechatBotToken: "tok-e2e-1234567890",
      wechatBaseUrl: WECHAT_ILINK_BASE_URL,
      wechatBotId: "bot1@im.bot",
    };
    const driver = weChatDriver();
    const adapter = driver.createAdapter(creds, { connectionId: "conn-1", rateLimited: () => undefined });
    const identity = await Effect.runPromise(adapter.identify());
    const transport = driver.createTransport(creds, identity);

    const states: string[] = [];
    const messages: InboundMessage[] = [];
    const sink: TransportSink = {
      state: (s) => states.push(s),
      message: (m) => messages.push(m),
      action: () => undefined,
    };

    transport.start(sink);
    await waitFor(() => states.includes("invalid_token"));

    expect(states).toEqual(["connecting", "connected", "invalid_token"]);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      dedupKey: "wechat:bot1@im.bot:msg-100",
      platformChannelId: "alice@im.wechat",
      authorId: "alice@im.wechat",
      text: "Hello bot\n[Image]",
      isDirect: true,
    });

    // Second getupdates call carried the updated sync buffer
    const updateCalls = requests.filter((r) => r.url.endsWith("/ilink/bot/getupdates"));
    expect(updateCalls).toHaveLength(2);
    expect(updateCalls[0]?.body).toMatchObject({ get_updates_buf: "" });
    expect(updateCalls[1]?.body).toMatchObject({ get_updates_buf: "sync-buf-1" });

    // Outbound reply uses the remembered context_token for alice@im.wechat
    const replyId = await Effect.runPromise(
      adapter.post({ platformChannelId: "alice@im.wechat", replyThreadId: null }, { text: "Hi Alice!" }),
    );
    expect(replyId).toMatch(/^sent-/);
    const sendCall = requests.find((r) => r.url.endsWith("/ilink/bot/sendmessage"));
    expect(sendCall?.body).toMatchObject({
      msg: { to_user_id: "alice@im.wechat", context_token: "ctx-alice-1" },
    });

    // Places lists remembered user
    const places = await Effect.runPromise(adapter.places());
    expect(places.places).toEqual([{ id: "alice@im.wechat", name: "alice@im.wechat", kind: "chat" }]);

    // Long answer chunks into multiple messages (>2000 chars)
    const longAnswer = `${"A".repeat(1_500)}\n\n${"B".repeat(1_500)}`;
    await Effect.runPromise(
      adapter.postAnswer({ platformChannelId: "alice@im.wechat", replyThreadId: null }, longAnswer, null),
    );
    const sendCalls = requests.filter((r) => r.url.endsWith("/ilink/bot/sendmessage"));
    expect(sendCalls.length).toBeGreaterThanOrEqual(3);

    // Stop sends notifystop
    await Effect.runPromise(transport.stop());
    await waitFor(() => requests.some((r) => r.url.endsWith("/ilink/bot/msg/notifystop")));
  });

  it("backs off on transient getUpdates errors and recovers to connected", async () => {
    vi.useFakeTimers();
    let calls = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/ilink/bot/msg/notifystart") || url.endsWith("/ilink/bot/msg/notifystop")) {
        return jsonResponse({ ret: 0 });
      }
      if (url.endsWith("/ilink/bot/getupdates")) {
        calls += 1;
        if (calls === 1) return jsonResponse({ ret: 503, errmsg: "temporary" });
        if (calls === 2) return jsonResponse({ ret: 0, get_updates_buf: "buf-ok", msgs: [] });
        return jsonResponse({ ret: 0, errcode: WECHAT_STALE_TOKEN_ERRCODE });
      }
      return jsonResponse({ ret: 0 });
    });

    const creds = {
      wechatBotToken: "tok-backoff-123456",
      wechatBaseUrl: WECHAT_ILINK_BASE_URL,
      wechatBotId: "bot-backoff@im.bot",
    };
    const driver = weChatDriver();
    const adapter = driver.createAdapter(creds, { connectionId: "conn-backoff", rateLimited: () => undefined });
    const identity = await Effect.runPromise(adapter.identify());
    const transport = driver.createTransport(creds, identity);

    const states: string[] = [];
    transport.start({
      state: (s) => states.push(s),
      message: () => undefined,
      action: () => undefined,
    });

    await vi.advanceTimersByTimeAsync(2_500);
    expect(states).toEqual(["connecting", "connected", "reconnecting", "connected", "invalid_token"]);

    await Effect.runPromise(transport.stop());
    vi.useRealTimers();
  });

  it("clears cached conversation context only when the connection is forgotten", async () => {
    let updates = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/ilink/bot/msg/notifystart") || url.endsWith("/ilink/bot/msg/notifystop")) {
        return jsonResponse({ ret: 0 });
      }
      if (url.endsWith("/ilink/bot/sendmessage")) {
        return jsonResponse({ ret: 0, message_id: "sent-after-forget" });
      }
      if (url.endsWith("/ilink/bot/getupdates")) {
        updates += 1;
        if (updates === 1) {
          return jsonResponse({
            ret: 0,
            msgs: [
              {
                message_id: "m-forget-1",
                from_user_id: "bob@im.wechat",
                message_type: WECHAT_MESSAGE_TYPE.USER,
                context_token: "ctx-bob-1",
                item_list: [{ type: WECHAT_MESSAGE_ITEM_TYPE.TEXT, text_item: { text: "hi" } }],
              },
            ],
          });
        }
        return jsonResponse({ ret: 0, errcode: WECHAT_STALE_TOKEN_ERRCODE });
      }
      return jsonResponse({ ret: 0 });
    });

    const creds = {
      wechatBotToken: "tok-forget-123456",
      wechatBaseUrl: WECHAT_ILINK_BASE_URL,
      wechatBotId: "bot-forget@im.bot",
    };
    const driver = weChatDriver();
    const adapter = driver.createAdapter(creds, { connectionId: "conn-forget", rateLimited: () => undefined });
    const identity = await Effect.runPromise(adapter.identify());
    const transport = driver.createTransport(creds, identity);
    const states: string[] = [];
    transport.start({
      state: (s) => states.push(s),
      message: () => undefined,
      action: () => undefined,
    });
    await waitFor(() => states.includes("invalid_token"));

    expect((await Effect.runPromise(adapter.places())).places).toEqual([
      { id: "bob@im.wechat", name: "bob@im.wechat", kind: "chat" },
    ]);

    const beforeForget = driver.createAdapter(creds, { connectionId: "conn-read", rateLimited: () => undefined });
    expect((await Effect.runPromise(beforeForget.places())).places).toHaveLength(1);

    driver.forgetConnection?.(creds);
    const afterForget = driver.createAdapter(creds, { connectionId: "conn-new", rateLimited: () => undefined });
    expect((await Effect.runPromise(afterForget.places())).places).toEqual([]);

    await Effect.runPromise(
      afterForget.post({ platformChannelId: "bob@im.wechat", replyThreadId: null }, { text: "again" }),
    );
    const sendCall = vi
      .mocked(globalThis.fetch)
      .mock.calls.find(([url]) => String(url).endsWith("/ilink/bot/sendmessage"));
    expect(JSON.parse(String(sendCall?.[1]?.body))).toMatchObject({
      msg: { to_user_id: "bob@im.wechat" },
    });
    expect(JSON.parse(String(sendCall?.[1]?.body)).msg.context_token).toBeUndefined();
  });
});
