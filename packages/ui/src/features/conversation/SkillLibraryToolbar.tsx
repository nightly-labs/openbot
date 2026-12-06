import { Button, SlidingTabs } from "@openbot/ui";
import { Show } from "solid-js";
import { useText } from "../../text";

export function SkillLibraryToolbar(props: {
  canCreate: boolean;
  onCreate: () => void;
  localTab?: boolean;
  canAddFromMarketplace?: boolean;
  onAddFromMarketplace?: () => void;
}) {
  const { t } = useText();
  return (
    <div class="agent-skills-toolbar">
      <SlidingTabs.List aria-label={t("skill.toolbar.source")}>
        <SlidingTabs.Trigger value="all">{t("skill.toolbar.all")}</SlidingTabs.Trigger>
        <Show when={props.localTab !== false}>
          <SlidingTabs.Trigger value="local">{t("skill.toolbar.local")}</SlidingTabs.Trigger>
        </Show>
        <SlidingTabs.Trigger value="enabled">{t("skill.toolbar.enabled")}</SlidingTabs.Trigger>
      </SlidingTabs.List>
      <div class="agent-skills-toolbar-actions">
        <Show when={props.onAddFromMarketplace}>
          {(addFromMarketplace) => (
            <Button size="sm" disabled={props.canAddFromMarketplace === false} onClick={() => addFromMarketplace()()}>
              {t("skill.addFromMarketplace")}
            </Button>
          )}
        </Show>
        <Button size="sm" disabled={!props.canCreate} onClick={props.onCreate}>
          {t("skill.toolbar.create")}
        </Button>
      </div>
    </div>
  );
}
