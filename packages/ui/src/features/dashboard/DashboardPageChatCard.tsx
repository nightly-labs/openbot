import type { DashboardPageEventAction } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { Button, LayoutDashboard } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { UiBlockCard } from "../conversation/ui-blocks/UiBlockCard";

const SUBTITLES = {
  created: "chat.dashboardPage.created",
  updated: "chat.dashboardPage.updated",
  shown: "chat.dashboardPage.shown",
} as const satisfies Record<DashboardPageEventAction, AppTextKey>;

export interface DashboardPageChatCardProps {
  title: string;
  action: DashboardPageEventAction;
  onOpen?: ((trigger: HTMLElement) => void) | undefined;
}

export function DashboardPageChatCard(props: DashboardPageChatCardProps) {
  const { t } = useText();
  return (
    <UiBlockCard
      class="marketplace-suggestion setting-link-card"
      status="pending"
      inlineActions
      icon={
        <span class="ui-block-icon setting-link-icon">
          <LayoutDashboard aria-hidden="true" />
        </span>
      }
      title={props.title}
      subtitle={t(SUBTITLES[props.action])}
      actions={
        <Show when={props.onOpen}>
          {(open) => (
            <Button type="button" size="sm" onClick={(event) => open()(event.currentTarget)}>
              {t("chat.actionCard.open")}
            </Button>
          )}
        </Show>
      }
    />
  );
}
