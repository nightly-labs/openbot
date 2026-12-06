import { redactText } from "@openbot/logging";
import { describe, expect, it } from "vitest";
import { weChatCredentials } from "./wechat-driver";

describe("WeChat credential redaction", () => {
  it("registers the bot token for log and send-path redaction", () => {
    const token = "wx-secret-bot-token-9f8e7d6c5b4a";
    const parsed = weChatCredentials({
      wechatBotToken: token,
      wechatBaseUrl: "https://ilinkai.weixin.qq.com",
      wechatBotId: "bot42@im.bot",
    });

    expect(parsed.botToken).toBe(token);
    expect(redactText(`Bearer ${token}`)).not.toContain(token);
    expect(redactText(`leak=${token}`)).not.toContain(token);
  });
});
