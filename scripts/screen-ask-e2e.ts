import assert from "node:assert/strict";
import { argument, type ChannelE2e, connectChannelE2e, waitFor, writeReport } from "./channel-e2e-support";

const service = argument("service") ?? "app";
assert.ok(service === "app" || service === "test-client", "Use --service=app or --service=test-client.");
const name = service === "app" ? "screen-ask-e2e" : "screen-ask-joined-e2e";
const agentId = argument("agent");
assert.ok(agentId, "Pass --agent=<test agent id>. This sends two questions about a sample calendar.");
const host = await connectChannelE2e(name);
let client: ChannelE2e | undefined;
const attachments: number[] = [];
const report = {
  passed: false,
  service,
  mainWindowDenied: false,
  retryReleased: false,
  coveredPixels: 0,
  arrowVisible: false,
  dockPreview: false,
  rejectedUploadReleased: false,
  selection: { width: 0, height: 0 },
  attachments,
  replies: 0,
};

try {
  if (service === "test-client") client = await connectChannelE2e(name, service);
  const { page } = client ?? host;
  report.mainWindowDenied = await page.evaluate(() =>
    window.openbot.screenAsk.takeSnapshot().then(
      () => false,
      () => true,
    ),
  );
  assert.equal(report.mainWindowDenied, true);
  const target = await page.evaluate(
    async ({ id, kind }) => {
      const server = (await window.openbot.servers.list()).find((item) => item.active);
      if (server?.kind !== kind || server.state !== "online") throw new Error(`Select the ${kind} development server.`);
      if (
        server.kind === "remote" &&
        !["localhost", "127.0.0.1", "[::1]"].includes(new URL(server.apiUrl ?? "").hostname)
      )
        throw new Error("Join the development server from this worktree.");
      const agents = await window.openbot.agent.listAgents(server.id);
      if (!agents.some((item) => item.id === id)) throw new Error("The test agent does not exist.");
      return { agentId: id, serverId: server.id };
    },
    { id: agentId, kind: service === "app" ? "local" : "remote" },
  );
  const base = "/src/features/screen-ask/";
  const question = await page.evaluate(
    async ({ target, base }) => {
      const image: typeof import("../src/renderer/src/features/screen-ask/screen-image") = await import(
        `${base}screen-image.ts`
      );
      const port: typeof import("../src/renderer/src/features/screen-ask/screen-ask-port") = await import(
        `${base}screen-ask-port.ts`
      );
      const source = document.createElement("canvas");
      source.width = window.innerWidth * 2;
      source.height = window.innerHeight * 2;
      const context = source.getContext("2d");
      if (!context) throw new Error("The test needs a canvas.");
      context.scale(2, 2);
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, window.innerWidth, window.innerHeight);
      context.fillStyle = "#e6eaf0";
      context.fillRect(90, 60, 1, 150);
      context.fillRect(90, 160, 650, 1);
      context.strokeStyle = context.fillStyle;
      context.strokeRect(415.5, 90.5, 289, 56);
      context.fillStyle = "#e9e6fd";
      context.fillRect(120, 120, 280, 80);
      context.fillStyle = "#e7effd";
      context.fillRect(420, 120, 280, 80);
      context.fillStyle = "#172884";
      context.font = "16px sans-serif";
      context.fillText("Design review", 140, 150);
      context.fillText("10:00 AM – 11:00 AM", 140, 178);
      context.fillStyle = "#ff00ff";
      context.fillRect(327, 134, 53, 32);
      context.fillStyle = "#ff0000";
      context.fillRect(0, 210, window.innerWidth, 120);
      const rgba = context.getImageData(0, 0, source.width, source.height).data;
      const bgra = new Uint8Array(rgba.length);
      for (let index = 0; index < rgba.length; index += 4) {
        bgra[index] = rgba[index + 2] ?? 0;
        bgra[index + 1] = rgba[index + 1] ?? 0;
        bgra[index + 2] = rgba[index] ?? 0;
        bgra[index + 3] = rgba[index + 3] ?? 0;
      }
      const display = document.createElement("canvas");
      const { targets, view } = image.showScreenImage(display, {
        bgra,
        width: source.width,
        height: source.height,
      });
      const area = targets({ x: 180, y: 145 });
      if (!area || area.x > 140 || area.y > 140 || area.width < 250 || area.height < 70)
        throw new Error("Missing calendar card.");
      const neighbor = targets({ x: 520, y: 170 });
      if (!neighbor || neighbor.x < 418 || neighbor.x > 422 || neighbor.width < 275 || neighbor.width > 285)
        throw new Error("The calendar grid joined two events.");
      const overGrid = targets({ x: 520, y: 140 });
      if (!overGrid || overGrid.y !== neighbor.y || overGrid.height !== neighbor.height)
        throw new Error("The calendar grid covered part of the event.");
      const { blob } = await image.selectedImage(display, area, view, [
        { tool: "cover", start: { x: 762, y: 334 }, end: { x: 652, y: 266 }, weight: 5, line: [] },
        { tool: "arrow", start: { x: 612, y: 300 }, end: { x: 710, y: 300 }, weight: 5, line: [] },
        { tool: "highlight", start: { x: 690, y: 280 }, end: { x: 780, y: 310 }, weight: 5, line: [] },
      ]);
      const bounds = image.selectionPixels(display, area, view);
      display.width = 0;
      const picture = await createImageBitmap(blob);
      const { width, height } = picture;
      if (width > 570 || height > 170) throw new Error("The crop is larger than the selected area.");
      context.resetTransform();
      context.drawImage(picture, 0, 0);
      picture.close();
      const pixels = context.getImageData(0, 0, width, height).data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] === 255 && pixels[i + 1] === 0)
          throw new Error("The crop includes a pixel from outside the card.");
      }
      const input = {
        ...target,
        clientMessageId: crypto.randomUUID(),
        text: "How long is the meeting? Give a short answer.",
      };
      const agent = window.openbot.agent;
      const messageId = await port.sendScreenQuestion(agent, input, { blob, retry: false });
      const unusedDraft = async (retry: boolean) => {
        let draftId = "";
        const receipt = await port
          .sendScreenQuestion(
            {
              sendMessage: agent.sendMessage,
              discardDraftAttachment: agent.discardDraftAttachment,
              importAttachmentData: async (data, serverId) => {
                const drafts = await agent.importAttachmentData(data, serverId);
                draftId = drafts[0]?.id ?? "";
                return drafts;
              },
            },
            retry ? input : { ...input, clientMessageId: "" },
            { blob, retry },
          )
          .catch(() => null);
        if (!draftId || receipt !== (retry ? messageId : null)) throw new Error("Unexpected send result.");
        return draftId;
      };
      const retry = await unusedDraft(true);
      const rejected = await unusedDraft(false);
      return { messageId, width, height, retry, rejected, bounds };
    },
    { target, base },
  );
  report.selection = { width: question.width, height: question.height };
  const released = await host.page.evaluate(
    async ({ agentId, question }) => {
      const stored = await window.openbot.agent.readConversationPage({ agentId, limit: 32 }, "local");
      const image = stored.messages.find((item) => item.id === question.messageId)?.attachments?.[0];
      if (!image?.previewUrl) throw new Error("No saved selection on the host.");
      const readable = async (id: string) => {
        const preview = new Image();
        preview.src = `openbot-attachment://file/${encodeURIComponent(id)}`;
        return preview.decode().then(
          () => true,
          () => false,
        );
      };
      const saved = new Image();
      saved.crossOrigin = "anonymous";
      saved.src = image.previewUrl;
      await saved.decode();
      if (saved.naturalWidth !== question.width || saved.naturalHeight !== question.height)
        throw new Error("The saved crop has a different size.");
      const surface = document.createElement("canvas");
      surface.width = saved.naturalWidth;
      surface.height = saved.naturalHeight;
      const drawing = surface.getContext("2d");
      if (!drawing) throw new Error("Cannot read the saved crop.");
      drawing.drawImage(saved, 0, 0);
      const { x, y } = question.bounds;
      const cover = drawing.getImageData(652 - x, 266 - y, 110, 68).data;
      for (let i = 0; i < cover.length; i += 4) {
        if (cover[i] || cover[i + 1] || cover[i + 2] || cover[i + 3] !== 255)
          throw new Error("The saved image contains uncovered pixels.");
      }
      const [red = 0, green = 255, blue = 255] = drawing.getImageData(630 - x, 300 - y, 1, 1).data;
      return {
        coveredPixels: cover.length / 4,
        arrowVisible: red > 220 && green < 80 && blue < 100,
        retry: !(await readable(question.retry)),
        rejected: !(await readable(question.rejected)),
      };
    },
    { agentId, question },
  );
  report.coveredPixels = released.coveredPixels;
  report.arrowVisible = released.arrowVisible;
  assert.equal(report.coveredPixels, 7480);
  assert.ok(report.arrowVisible);
  report.retryReleased = released.retry;
  report.rejectedUploadReleased = released.rejected;
  assert.ok(report.retryReleased);
  assert.ok(report.rejectedUploadReleased);

  const verify = async (id: string, count: number) => {
    const result = await waitFor(
      page,
      "a completed reply after the delivery",
      () =>
        page.evaluate(
          async ({ id, target }) => {
            const chat = await window.openbot.agent.readConversationPage(
              { agentId: target.agentId, limit: 32 },
              target.serverId,
            );
            const start = chat.messages.findIndex((message) => message.id === id && message.author === "user");
            if (start < 0) return null;
            const reply = chat.messages
              .slice(start + 1)
              .find((message) => message.author === "assistant" && message.status === "completed" && message.text);
            if (!reply) return null;
            const images = chat.messages[start]?.attachments ?? [];
            const preview = new Image();
            const thumbnail = new Image();
            if (images[0]?.previewUrl) {
              const url = new URL(images[0].previewUrl);
              preview.src = url.href;
              await preview.decode();
              url.searchParams.set("preview", "1");
              thumbnail.src = url.href;
              await thumbnail.decode();
            }
            return {
              dockPreview: thumbnail.naturalWidth > 0 && thumbnail.naturalHeight > 0,
              count: images.length,
              mime: images[0]?.mimeType,
              width: preview.naturalWidth,
              height: preview.naturalHeight,
            };
          },
          { id, target },
        ),
      (result) => result !== null,
    );
    assert.ok(result);
    assert.equal(result.count, count);
    if (count > 0) {
      report.dockPreview = result.dockPreview;
      assert.ok(report.dockPreview);
      assert.equal(result.mime, "image/png");
      assert.equal(result.width, question.width);
      assert.equal(result.height, question.height);
    }
    report.attachments.push(result.count);
    report.replies++;
  };
  await verify(question.messageId, 1);
  const followup = await page.evaluate(
    async ({ target, base }) => {
      const port: typeof import("../src/renderer/src/features/screen-ask/screen-ask-port") = await import(
        `${base}screen-ask-port.ts`
      );
      return port.sendScreenQuestion(window.openbot.agent, {
        ...target,
        clientMessageId: crypto.randomUUID(),
        text: "When does it end? Give only the time.",
      });
    },
    { target, base },
  );
  await verify(followup, 0);
  report.passed = true;
} finally {
  process.stdout.write(`${writeReport(name, report)}\n`);
  await client?.close();
  await host.close();
}
