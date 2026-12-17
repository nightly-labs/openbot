import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { InboundMessage, MessagingIngress, MessagingTransport } from "../src/backend/messaging/messaging-types";
import { telegramDriver } from "../src/backend/messaging/telegram/telegram-driver";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-telegram-albums-e2e");
const BOT = "7000000001";
const BOT_USERNAME = "openbot_e2e_bot";
const GROUP = "-1001234567890";
const USER = { id: 424242424, is_bot: false, first_name: "Ana" };

interface TelegramDocument {
  file_id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
}

interface TelegramItem {
  message_id: number;
  media_group_id?: string;
  caption?: string;
  caption_entities?: { type: "mention"; offset: number; length: number }[];
  document: TelegramDocument;
}

interface Report {
  steps: { name: string; passed: boolean; detail?: unknown; error?: string }[];
  passed: boolean;
}

const report: Report = { steps: [], passed: false };

const unused = (): never => {
  throw new Error("The Telegram transport used a relay call that this check does not give.");
};

const ingress: MessagingIngress = {
  acquire: () => () => {},
  state: () => "online",
  onState: () => () => {},
  handle: () => {},
  reconnect: () => {},
  discord: unused,
  onDiscordRoutes: () => () => {},
  onLinkedRoutes: () => () => {},
  telegram: { available: () => true, call: unused, download: unused, upload: unused },
};

const driver = telegramDriver({ ingress });

interface Listener {
  transport: MessagingTransport;
  received: InboundMessage[];
  next(): Promise<InboundMessage>;
}

function listen(chatId: string): Listener {
  const transport = driver.createTransport(
    { botId: BOT, chatId, botUsername: BOT_USERNAME, chatTitle: "E2E" },
    { workspaceId: chatId, workspaceName: "E2E", botUserId: BOT, appId: BOT, missingScopes: [] },
  );
  const received: InboundMessage[] = [];
  const waiting: ((message: InboundMessage) => void)[] = [];
  transport.start({
    state: () => {},
    action: () => {},
    message: (message) => {
      received.push(message);
      waiting.shift()?.(message);
    },
  });
  return {
    transport,
    received,
    next: () => new Promise((resolve) => waiting.push(resolve)),
  };
}

let updateId = 1;

async function deliver(listener: Listener, chatId: string, message: TelegramItem): Promise<void> {
  const transport = listener.transport;
  assert.ok(transport.deliver, "The Telegram transport takes no deliveries.");
  const body = new TextEncoder().encode(
    JSON.stringify({
      update_id: updateId++,
      message: {
        from: USER,
        chat: chatId === GROUP ? { id: Number(GROUP), type: "supergroup", title: "E2E" } : { ...USER, type: "private" },
        date: 1_766_000_000,
        ...message,
      },
    }),
  );
  const answer = await runCauseEffect(transport.deliver({ platform: "telegram", botId: BOT, body, linked: false }));
  assert.equal(answer.status, 200);
}

function documentOf(id: string, name: string): TelegramDocument {
  return { file_id: id, file_name: name, mime_type: "application/octet-stream", file_size: 10 };
}

async function step(name: string, run: () => Promise<unknown>): Promise<void> {
  const entry: Report["steps"][number] = { name, passed: false };
  report.steps.push(entry);
  try {
    entry.detail = await run();
    entry.passed = true;
  } catch (error) {
    entry.error = error instanceof Error ? error.message : String(error);
    throw error;
  }
}

try {
  await step("a group album that mentions the bot reaches the agent as one message with all files", async () => {
    const group = listen(GROUP);
    const caption = `@${BOT_USERNAME} Gere o certificado`;
    const arrived = group.next();
    await deliver(group, GROUP, {
      message_id: 900,
      media_group_id: "album-1",
      caption,
      caption_entities: [{ type: "mention", offset: 0, length: BOT_USERNAME.length + 1 }],
      document: documentOf("file-nf", "nf.pdf"),
    });
    await deliver(group, GROUP, {
      message_id: 901,
      media_group_id: "album-1",
      document: documentOf("file-xlsx", "mae.xlsx"),
    });
    const message = await arrived;
    await runCauseEffect(group.transport.stop());
    assert.equal(group.received.length, 1, "The album reached the agent as more than one message.");
    assert.deepEqual(
      message.files.map((file) => file.name),
      ["nf.pdf", "mae.xlsx"],
    );
    assert.equal(message.text, "Gere o certificado");
    assert.equal(message.threadKey, "900");
    return { threadKey: message.threadKey, files: message.files.map((file) => file.name), text: message.text };
  });

  await step("a direct album with the caption on a later file keeps the caption and all files", async () => {
    const direct = listen(String(USER.id));
    const arrived = direct.next();
    await deliver(direct, String(USER.id), {
      message_id: 31,
      media_group_id: "album-2",
      document: documentOf("file-a", "a.xlsx"),
    });
    await deliver(direct, String(USER.id), {
      message_id: 30,
      media_group_id: "album-2",
      caption: "Processe os dois",
      document: documentOf("file-b", "b.pdf"),
    });
    const message = await arrived;
    await runCauseEffect(direct.transport.stop());
    assert.equal(direct.received.length, 1);
    assert.equal(message.text, "Processe os dois");
    assert.equal(message.platformMessageId, "30");
    assert.deepEqual(
      message.files.map((file) => file.name),
      ["b.pdf", "a.xlsx"],
    );
    return { files: message.files.map((file) => file.name), text: message.text };
  });

  await step("a group album that does not address the bot stays ignored", async () => {
    const group = listen(GROUP);
    await deliver(group, GROUP, {
      message_id: 950,
      media_group_id: "album-3",
      caption: "Fotos da obra",
      document: documentOf("file-c", "c.pdf"),
    });
    await runCauseEffect(group.transport.stop());
    assert.equal(group.received.length, 0, "An album that did not address the bot reached the agent.");
    return { received: group.received.length };
  });

  await step("a message without an album reaches the agent at once", async () => {
    const group = listen(GROUP);
    await deliver(group, GROUP, {
      message_id: 960,
      caption: `@${BOT_USERNAME} um arquivo`,
      caption_entities: [{ type: "mention", offset: 0, length: BOT_USERNAME.length + 1 }],
      document: documentOf("file-d", "d.pdf"),
    });
    assert.equal(group.received.length, 1, "A single file waited for an album.");
    await runCauseEffect(group.transport.stop());
    return { files: group.received[0]?.files.map((file) => file.name) };
  });

  report.passed = true;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`Telegram album check passed. Report: ${join(OUT, "report.json")}\n`);
