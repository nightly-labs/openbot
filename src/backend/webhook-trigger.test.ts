import { describe, expect, it } from "vitest";
import { extractWebhookThreadRouting, webhookRunInstruction } from "./webhook-trigger";

describe("extractWebhookThreadRouting", () => {
  it("extracts trimmed threadKey and threadTitle from a webhook instruction envelope", () => {
    const instruction = webhookRunInstruction("Handle incoming reply", {
      version: 1,
      id: "delivery-1",
      routineId: "routine-1",
      type: "whatsapp.ticket.reply",
      occurredAt: "2026-11-30T00:00:00.000Z",
      receivedAt: "2026-11-30T00:00:01.000Z",
      data: {
        threadKey: "  wa:9970:971501234567@s.whatsapp.net  ",
        threadTitle: "  WhatsApp · 971501234567  ",
      },
    });

    expect(extractWebhookThreadRouting(instruction)).toEqual({
      threadKey: "wa:9970:971501234567@s.whatsapp.net",
      threadTitle: "WhatsApp · 971501234567",
    });
  });

  it("omits threadTitle when absent or blank", () => {
    const instruction = webhookRunInstruction("Handle incoming reply", {
      version: 1,
      id: "delivery-2",
      routineId: "routine-1",
      type: "ticket.reply",
      occurredAt: "2026-11-30T00:00:00.000Z",
      receivedAt: "2026-11-30T00:00:01.000Z",
      data: {
        threadKey: "ticket-42",
        threadTitle: "   ",
      },
    });

    expect(extractWebhookThreadRouting(instruction)).toEqual({
      threadKey: "ticket-42",
    });
  });

  it("returns null when threadKey is missing, empty, too long, or instruction has no envelope", () => {
    expect(extractWebhookThreadRouting("Plain scheduled instruction")).toBeNull();

    const noKey = webhookRunInstruction("Handle event", {
      version: 1,
      id: "delivery-3",
      routineId: "routine-1",
      type: "ticket.reply",
      occurredAt: "2026-11-30T00:00:00.000Z",
      receivedAt: "2026-11-30T00:00:01.000Z",
      data: { ticketId: 42 },
    });
    expect(extractWebhookThreadRouting(noKey)).toBeNull();

    const tooLong = webhookRunInstruction("Handle event", {
      version: 1,
      id: "delivery-4",
      routineId: "routine-1",
      type: "ticket.reply",
      occurredAt: "2026-11-30T00:00:00.000Z",
      receivedAt: "2026-11-30T00:00:01.000Z",
      data: { threadKey: "x".repeat(161) },
    });
    expect(extractWebhookThreadRouting(tooLong)).toBeNull();
  });
});
