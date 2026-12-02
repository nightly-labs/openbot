import { redactText } from "@openbot/logging";
import { expect, it } from "vitest";
import { weChatCredentials } from "./wechat-driver";

it("redacts a WeChat bot token loaded from stored credentials", () => {
  const token = "synthetic-wechat-test-token-23c910b6";
  weChatCredentials({ wechatBotToken: token });
  expect(redactText(`Authorization: Bearer ${token}`)).not.toContain(token);
});
