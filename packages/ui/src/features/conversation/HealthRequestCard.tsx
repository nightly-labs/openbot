import { type HealthType, healthTypesOf, type UiBlockHealthRequest } from "@openbot/contracts/health";
import type { UiBlockStatus } from "@openbot/contracts/ui-blocks";
import type { AppTextKey } from "@openbot/i18n";
import { Button, HeartPulse } from "@openbot/ui";
import { UiBlockCard } from "@openbot/ui/features/conversation/ui-blocks/UiBlockCard";
import { Show } from "solid-js";
import { useText } from "../../text";

const TYPE_LABEL = {
  steps: "uiBlock.health.type.steps",
  distance: "uiBlock.health.type.distance",
  activeEnergy: "uiBlock.health.type.activeEnergy",
  heartRate: "uiBlock.health.type.heartRate",
  restingHeartRate: "uiBlock.health.type.restingHeartRate",
  heartRateVariability: "uiBlock.health.type.heartRateVariability",
  sleep: "uiBlock.health.type.sleep",
  workouts: "uiBlock.health.type.workouts",
  weight: "uiBlock.health.type.weight",
  bodyFat: "uiBlock.health.type.bodyFat",
  water: "uiBlock.health.type.water",
  caffeine: "uiBlock.health.type.caffeine",
  dietaryEnergy: "uiBlock.health.type.dietaryEnergy",
  protein: "uiBlock.health.type.protein",
  carbohydrates: "uiBlock.health.type.carbohydrates",
  fat: "uiBlock.health.type.fat",
  mindfulMinutes: "uiBlock.health.type.mindfulMinutes",
} as const satisfies Record<HealthType, AppTextKey>;

export interface HealthRequestCardProps {
  title: string;
  request: UiBlockHealthRequest;
  status: UiBlockStatus;
  outcome?: string | undefined;
  busy?: boolean | undefined;
  error?: string | undefined;
  onDecline?: (() => void) | undefined;
  elementRef?: ((element: HTMLElement) => void) | undefined;
}

export function HealthRequestCard(props: HealthRequestCardProps) {
  const { t, format } = useText();
  const reads = () => props.request.action === "read";
  return (
    <UiBlockCard
      title={props.title}
      subtitle={t("uiBlock.health.summary", {
        types: format.list(healthTypesOf(props.request).map((type) => t(TYPE_LABEL[type]))),
      })}
      icon={
        <span class="ui-block-icon integration-logo-tile" aria-hidden="true">
          <HeartPulse />
        </span>
      }
      status={props.status}
      outcome={props.outcome}
      waiting
      busy={props.busy}
      error={props.error}
      elementRef={props.elementRef}
      actions={
        props.onDecline ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={props.busy === true}
            onClick={() => props.onDecline?.()}
          >
            {t(reads() ? "uiBlock.health.decline" : "uiBlock.health.declineSave")}
          </Button>
        ) : undefined
      }
    >
      <Show when={props.status === "pending"}>
        <p class="ui-block-hint">{t(reads() ? "uiBlock.health.onPhoneRead" : "uiBlock.health.onPhoneWrite")}</p>
      </Show>
    </UiBlockCard>
  );
}
