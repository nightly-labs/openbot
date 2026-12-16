import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";
import type {
  EventRoutine,
  EventRoutineOwner,
  EventRoutineRun,
  EventStatus,
  ListEventRoutineRunsInput,
  SaveEventRoutineInput,
} from "@openbot/contracts/ipc-events";
import { clone } from "./mock-support";

function sameOwner(left: EventRoutineOwner, right: EventRoutineOwner): boolean {
  return left.kind === right.kind && left.id === right.id;
}

function mockSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return `whsec_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function mockWebhookUrlToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

export function createMockEvents(
  listRuns: (input: ListEventRoutineRunsInput) => Promise<EventRoutineRun[]>,
): OpenBotDesktopApi["events"] {
  let routines: EventRoutine[] = [];
  let sequence = 0;
  const status: EventStatus = { supported: true, connected: true };
  let domain: string | null = null;
  const webhookUrl = (id: string) => `https://${domain ?? "hooks.example.test"}/v1/webhooks/${id}`;
  const nextId = (prefix: string) => `${prefix}-${++sequence}`;
  const findRoutine = (id: string, owner: EventRoutineOwner) =>
    routines.find((routine) => routine.id === id && sameOwner(routine.owner, owner));

  return {
    getStatus: async () => clone(status),
    listRoutines: async ({ owner }) => clone(routines.filter((routine) => sameOwner(routine.owner, owner))),
    saveRoutine: async (input: SaveEventRoutineInput) => {
      const now = new Date().toISOString();
      const existing = input.id ? findRoutine(input.id, input.owner) : undefined;
      const id = existing?.id ?? input.id ?? nextId("routine");
      const wasWebhook = existing?.trigger.kind === "webhook";
      const secret = input.trigger.kind === "webhook" && !wasWebhook ? mockSecret() : null;
      const routine: EventRoutine = {
        id,
        owner: clone(input.owner),
        name: input.name,
        instruction: input.instruction,
        active: input.active,
        timezone: input.timezone,
        trigger:
          input.trigger.kind === "webhook" ? { ...clone(input.trigger), url: webhookUrl(id) } : clone(input.trigger),
        ...(input.limitPolicy === undefined ? {} : { limitPolicy: input.limitPolicy }),
        ...(input.missedPolicy === undefined ? {} : { missedPolicy: input.missedPolicy }),
        ...(input.owner.kind === "agent" ? { runIn: input.runIn ?? existing?.runIn ?? "chat" } : {}),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      routines = existing ? routines.map((item) => (item.id === id ? routine : item)) : [routine, ...routines];
      return { routine: clone(routine), secret, ...(secret === null ? {} : { urlToken: mockWebhookUrlToken() }) };
    },
    deleteRoutine: async ({ id, owner }) => {
      routines = routines.filter((routine) => !(routine.id === id && sameOwner(routine.owner, owner)));
    },
    testRoutine: async () => {},
    rotateSecret: async ({ id, owner }) => {
      const routine = findRoutine(id, owner);
      if (routine?.trigger.kind !== "webhook") throw new Error("This routine has no webhook trigger.");
      return { secret: mockSecret(), urlToken: mockWebhookUrlToken() };
    },
    setSecret: async ({ id, owner }) => {
      const routine = findRoutine(id, owner);
      if (routine?.trigger.kind !== "webhook") throw new Error("This routine has no webhook trigger.");
    },
    giveSecretToAgent: async ({ id, owner }) => {
      const routine = findRoutine(id, owner);
      if (routine?.trigger.kind !== "webhook" || owner.kind !== "agent")
        throw new Error("This routine has no webhook trigger.");
      return { name: `WEBHOOK_SECRET_${id.replaceAll("-", "").toUpperCase()}` };
    },
    sendTestEvent: async ({ id, owner }) => {
      const routine = findRoutine(id, owner);
      if (routine?.trigger.kind !== "webhook") throw new Error("This routine has no webhook trigger.");
      if (!routine.active)
        return {
          eventType: routine.trigger.eventType ?? "openbot.test",
          status: "ignored",
          reason: "inactive",
          runId: null,
        };
      return {
        eventType: routine.trigger.eventType ?? "openbot.test",
        status: "started",
        reason: null,
        runId: nextId("run"),
      };
    },
    listActivity: async () => [],
    listRoutineRuns: async (input) => {
      if (!findRoutine(input.routineId, input.owner)) throw new Error("Routine not found.");
      return listRuns(input);
    },
    connectAgain: async () => {
      delete status.removed;
    },
    getWebhookDomain: async () => ({ domain }),
    setWebhookDomain: async (input) => {
      domain = input.domain;
      routines = routines.map((routine) =>
        routine.trigger.kind === "webhook"
          ? { ...routine, trigger: { ...routine.trigger, url: webhookUrl(routine.id) } }
          : routine,
      );
      return { domain };
    },
  };
}
