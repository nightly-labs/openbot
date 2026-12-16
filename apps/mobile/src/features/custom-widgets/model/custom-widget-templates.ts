import type { CustomWidget, CustomWidgetAccent, CustomWidgetBody } from "@openbot/contracts/custom-widgets";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { router } from "expo-router";
import { appendComposerDraft } from "@/features/chat/model/composer-drafts";
import { openWidgetTarget, type WidgetTarget } from "@/features/widgets/model/widget-links";
import { currentText, type MobileText } from "@/shared/lib/text";

export const CUSTOM_WIDGET_TEMPLATES = ["count", "goal", "list", "status"] as const;

export type CustomWidgetTemplate = (typeof CUSTOM_WIDGET_TEMPLATES)[number];

export const CUSTOM_WIDGET_TEMPLATE_TEXT = {
  count: {
    title: "mobile.widget.custom.template.count.title",
    detail: "mobile.widget.custom.template.count.detail",
    prompt: "mobile.widget.custom.template.count.prompt",
  },
  goal: {
    title: "mobile.widget.custom.template.goal.title",
    detail: "mobile.widget.custom.template.goal.detail",
    prompt: "mobile.widget.custom.template.goal.prompt",
  },
  list: {
    title: "mobile.widget.custom.template.list.title",
    detail: "mobile.widget.custom.template.list.detail",
    prompt: "mobile.widget.custom.template.list.prompt",
  },
  status: {
    title: "mobile.widget.custom.template.status.title",
    detail: "mobile.widget.custom.template.status.detail",
    prompt: "mobile.widget.custom.template.status.prompt",
  },
} as const satisfies Record<CustomWidgetTemplate, Record<"title" | "detail" | "prompt", MobileTextKey>>;

export type CustomWidgetRequest = CustomWidgetTemplate | "own";

export const CUSTOM_WIDGET_OWN_TEXT = {
  title: "mobile.widget.custom.template.own.title",
  prompt: "mobile.widget.custom.template.own.prompt",
} as const satisfies Record<"title" | "prompt", MobileTextKey>;

export function customWidgetRequestText(request: CustomWidgetRequest): Record<"title" | "prompt", MobileTextKey> {
  return request === "own" ? CUSTOM_WIDGET_OWN_TEXT : CUSTOM_WIDGET_TEMPLATE_TEXT[request];
}

export function isCustomWidgetRequest(value: string | undefined): value is CustomWidgetRequest {
  return value === "own" || CUSTOM_WIDGET_TEMPLATES.some((template) => template === value);
}

export function startCustomWidgetTemplate(request: CustomWidgetRequest, serverId: string, agentId: string): void {
  appendComposerDraft(
    { kind: "agent", serverId, id: agentId },
    currentText().t(customWidgetRequestText(request).prompt),
  );
  openCustomWidgetChat({ type: "chat", serverId, agentId });
}

export function openCustomWidgetChat(target: Extract<WidgetTarget, { type: "chat" }>): void {
  router.dismissTo("/connected");
  if (target.threadId) openWidgetTarget(target);
  else router.push({ pathname: "/chat/[agentId]", params: { agentId: target.agentId, serverId: target.serverId } });
}

const DAY_MS = 86_400_000;
const SAMPLE_COUNTS = [3, 5, 2, 6, 4, 7, 9];
const SAMPLE_LIST = [12, 8, 5, 3];

const TEMPLATE_ACCENTS: Record<CustomWidgetTemplate, CustomWidgetAccent> = {
  count: "blue",
  goal: "green",
  list: "orange",
  status: "purple",
};

function daysBack(count: number, now: number): Date[] {
  return Array.from({ length: count }, (_, index) => new Date(now - (count - 1 - index) * DAY_MS));
}

function sampleBody(template: CustomWidgetTemplate, text: MobileText, now: number): CustomWidgetBody {
  const { t, format } = text;
  switch (template) {
    case "count":
      return {
        layout: "number",
        value: format.number(SAMPLE_COUNTS.at(-1) ?? 0),
        trend: {
          points: SAMPLE_COUNTS,
          labels: daysBack(SAMPLE_COUNTS.length, now).map((day) => format.date(day, { weekday: "narrow" })),
        },
      };
    case "goal":
      return { layout: "progress", value: 6, max: 10 };
    case "list":
      return {
        layout: "list",
        items: daysBack(SAMPLE_LIST.length, now)
          .reverse()
          .map((day, index) => ({
            label: format.date(day, { month: "short", day: "numeric" }),
            value: format.number(SAMPLE_LIST[index] ?? 0),
          })),
      };
    case "status":
      return { layout: "text", text: t(CUSTOM_WIDGET_TEMPLATE_TEXT.status.detail) };
  }
}

export function customWidgetTemplateSample(template: CustomWidgetTemplate, text: MobileText): CustomWidget {
  const now = Date.now();
  const time = new Date(now).toISOString();
  return {
    id: `template-${template}`,
    agentId: "template",
    name: text.t(CUSTOM_WIDGET_TEMPLATE_TEXT[template].title),
    accent: TEMPLATE_ACCENTS[template],
    body: sampleBody(template, text, now),
    createdAt: time,
    updatedAt: time,
  };
}
