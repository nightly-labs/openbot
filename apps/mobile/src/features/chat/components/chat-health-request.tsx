import {
  HEALTH_UNITS,
  type HealthType,
  type HealthUnit,
  type HealthWorkoutActivity,
  type HealthWriteEntry,
  type UiBlockHealthRequest,
} from "@openbot/contracts/health";
import type { ConversationQuestionPrompt } from "@openbot/contracts/ipc";
import { type ConversationUiBlock, UI_HEALTH_FIELD_ID } from "@openbot/contracts/ui-blocks";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { Image } from "expo-image";
import { Button, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Check from "lucide-react-native/icons/check";
import HeartPulse from "lucide-react-native/icons/heart-pulse";
import { useEffect, useRef, useState } from "react";
import { Alert, Linking, View } from "react-native";
import { useChatCardSurface } from "@/features/chat/components/chat-bubble-fill";
import type { QuestionPromptController } from "@/features/chat/components/use-question-prompt";
import { appleHealthIcon } from "@/features/chat/model/apple-health-icon";
import { setHealthAlwaysAllowed, useHealthAlwaysAllowed } from "@/features/chat/model/health-always-allowed";
import { answerHealthRequest, healthAvailable, writtenHealthAnswer } from "@/features/chat/model/health-request";
import { haptics } from "@/shared/lib/haptics";
import { currentText, useText } from "@/shared/lib/text";
import { useAppActive } from "@/shared/lib/use-app-active";

type AnswerMode = "once" | "always" | "automatic";

const TYPE_LABEL = {
  steps: "mobile.chat.healthRequest.type.steps",
  distance: "mobile.chat.healthRequest.type.distance",
  activeEnergy: "mobile.chat.healthRequest.type.activeEnergy",
  heartRate: "mobile.chat.healthRequest.type.heartRate",
  restingHeartRate: "mobile.chat.healthRequest.type.restingHeartRate",
  heartRateVariability: "mobile.chat.healthRequest.type.heartRateVariability",
  sleep: "mobile.chat.healthRequest.type.sleep",
  workouts: "mobile.chat.healthRequest.type.workouts",
  weight: "mobile.chat.healthRequest.type.weight",
  bodyFat: "mobile.chat.healthRequest.type.bodyFat",
  water: "mobile.chat.healthRequest.type.water",
  caffeine: "mobile.chat.healthRequest.type.caffeine",
  dietaryEnergy: "mobile.chat.healthRequest.type.dietaryEnergy",
  protein: "mobile.chat.healthRequest.type.protein",
  carbohydrates: "mobile.chat.healthRequest.type.carbohydrates",
  fat: "mobile.chat.healthRequest.type.fat",
  mindfulMinutes: "mobile.chat.healthRequest.type.mindfulMinutes",
} as const satisfies Record<HealthType, MobileTextKey>;

const ACTIVITY_LABEL = {
  running: "mobile.chat.healthRequest.activity.running",
  walking: "mobile.chat.healthRequest.activity.walking",
  cycling: "mobile.chat.healthRequest.activity.cycling",
  swimming: "mobile.chat.healthRequest.activity.swimming",
  hiking: "mobile.chat.healthRequest.activity.hiking",
  yoga: "mobile.chat.healthRequest.activity.yoga",
  strengthTraining: "mobile.chat.healthRequest.activity.strengthTraining",
  hiit: "mobile.chat.healthRequest.activity.hiit",
  elliptical: "mobile.chat.healthRequest.activity.elliptical",
  rowing: "mobile.chat.healthRequest.activity.rowing",
  dance: "mobile.chat.healthRequest.activity.dance",
  pilates: "mobile.chat.healthRequest.activity.pilates",
  tennis: "mobile.chat.healthRequest.activity.tennis",
  soccer: "mobile.chat.healthRequest.activity.soccer",
  basketball: "mobile.chat.healthRequest.activity.basketball",
  climbing: "mobile.chat.healthRequest.activity.climbing",
  crossTraining: "mobile.chat.healthRequest.activity.crossTraining",
  stairs: "mobile.chat.healthRequest.activity.stairs",
  coreTraining: "mobile.chat.healthRequest.activity.coreTraining",
  mindAndBody: "mobile.chat.healthRequest.activity.mindAndBody",
  other: "mobile.chat.healthRequest.activity.other",
} as const satisfies Record<HealthWorkoutActivity, MobileTextKey>;

const UNIT_LABEL = {
  count: "mobile.chat.healthRequest.unit.count",
  m: "mobile.chat.healthRequest.unit.m",
  kcal: "mobile.chat.healthRequest.unit.kcal",
  bpm: "mobile.chat.healthRequest.unit.bpm",
  ms: "mobile.chat.healthRequest.unit.ms",
  kg: "mobile.chat.healthRequest.unit.kg",
  "%": "mobile.chat.healthRequest.unit.percent",
  mL: "mobile.chat.healthRequest.unit.mL",
  mg: "mobile.chat.healthRequest.unit.mg",
  g: "mobile.chat.healthRequest.unit.g",
  min: "mobile.chat.healthRequest.unit.min",
} as const satisfies Record<HealthUnit, string>;

const DAY = { month: "short", day: "numeric" } as const;
const MOMENT = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } as const;

function minutesBetween(start: string, end: string): number {
  return Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 60_000));
}

function useEntryValue(): (entry: HealthWriteEntry) => string {
  const { t, format } = useText();
  const minutes = (value: number) => t(UNIT_LABEL.min, { value: format.number(value) });
  return (entry) => {
    if (entry.type === "workouts")
      return t("mobile.chat.healthRequest.workout", {
        activity: t(ACTIVITY_LABEL[entry.activity]),
        duration: minutes(minutesBetween(entry.start, entry.end)),
      });
    if ("value" in entry)
      return t(UNIT_LABEL[HEALTH_UNITS[entry.type]], {
        value: format.number(entry.value, { maximumFractionDigits: 1 }),
      });
    return minutes(minutesBetween(entry.start, entry.end));
  };
}

function HealthRequestSummary({ request }: { request: UiBlockHealthRequest }) {
  const { t, format } = useText();
  const entryValue = useEntryValue();
  if (request.action === "read")
    return (
      <Typography type="body-xs" className="text-text-secondary" numberOfLines={4}>
        {t("mobile.chat.healthRequest.readSummary", {
          types: format.list(request.types.map((type) => t(TYPE_LABEL[type]))),
          range: t("mobile.chat.healthRequest.range", {
            start: format.date(Date.parse(request.start), DAY),
            end: format.date(Date.parse(request.end), DAY),
          }),
        })}
      </Typography>
    );
  return (
    <Typography type="body-xs" className="text-text-secondary">
      {request.entries
        .map((entry) =>
          t("mobile.chat.healthRequest.entry", {
            type: t(TYPE_LABEL[entry.type]),
            value: entryValue(entry),
            time: format.date(Date.parse(entry.start), MOMENT),
          }),
        )
        .join("\n")}
    </Typography>
  );
}

function HealthRequestIcon({ answered, color }: { answered: boolean; color: string }) {
  if (appleHealthIcon !== null)
    return <Image source={appleHealthIcon} style={{ width: 40, height: 40 }} contentFit="contain" />;
  return (
    <View className="h-10 w-10 items-center justify-center rounded-xl bg-control" style={{ borderCurve: "continuous" }}>
      {answered ? <Check color={color} size={18} /> : <HeartPulse color={color} size={18} />}
    </View>
  );
}

function showDenied(): void {
  const { t } = currentText();
  Alert.alert(t("mobile.chat.healthRequest.deniedTitle"), t("mobile.chat.healthRequest.denied"), [
    { text: t("common.cancel"), style: "cancel" },
    { text: t("mobile.chat.healthRequest.openSettings"), onPress: () => void Linking.openSettings() },
  ]);
}

export function ChatHealthRequest({
  serverId,
  prompt,
  uiBlock,
  request,
  controller,
  canSend,
  onActivate,
}: {
  serverId: string;
  prompt: ConversationQuestionPrompt;
  uiBlock: ConversationUiBlock;
  request: UiBlockHealthRequest;
  controller?: QuestionPromptController | undefined;
  canSend: boolean;
  onActivate?: (() => void) | undefined;
}) {
  const { t } = useText();
  const card = useChatCardSurface();
  const muted = useThemeColor("muted");
  const agentId = controller?.agentId;
  const access = request.action;
  const reads = access === "read";
  const alwaysAllowed = useHealthAlwaysAllowed(serverId, agentId, access);
  const appActive = useAppActive();
  const [available] = useState(healthAvailable);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const automaticTried = useRef(false);
  const resolution =
    prompt.resolution ?? controller?.resolution ?? (controller || onActivate ? null : { status: "expired" as const });
  const open = !resolution && Boolean(controller?.question);
  const busy = working || Boolean(controller?.disabled);
  const savedAny = writtenHealthAnswer(serverId, controller?.messageId)?.saved ?? Boolean(uiBlock.state.outcome);
  const detail = resolution
    ? resolution.status === "answered"
      ? t(
          reads
            ? "mobile.chat.healthRequest.shared"
            : savedAny
              ? "mobile.chat.healthRequest.saved"
              : "mobile.chat.healthRequest.notSaved",
        )
      : resolution.status === "cancelled"
        ? t(reads ? "mobile.chat.healthRequest.declined" : "mobile.chat.healthRequest.notSaved")
        : t("mobile.chat.question.formExpired")
    : working
      ? t(reads ? "mobile.chat.healthRequest.reading" : "mobile.chat.healthRequest.saving")
      : t(reads ? "mobile.chat.healthRequest.readPrivate" : "mobile.chat.healthRequest.writePrivate");

  const controllerRef = useRef(controller);
  controllerRef.current = controller;

  async function answer(mode: AnswerMode): Promise<void> {
    if (!controller || !agentId || working || controller.disabled) return;
    const messageId = controller.messageId;
    if (mode !== "automatic") void haptics.selection();
    setFailed(false);
    setWorking(true);
    const outcome = await answerHealthRequest(serverId, messageId, request, mode !== "automatic");
    setWorking(false);
    const current = controllerRef.current;
    if (!current || current.messageId !== messageId || current.disabled) return;
    if (outcome.status === "answered") {
      const sent = await current.submit({ [UI_HEALTH_FIELD_ID]: [outcome.text] });
      if (sent && mode === "always") setHealthAlwaysAllowed(serverId, agentId, access, true);
      if (sent && outcome.denied && mode !== "automatic") showDenied();
      return;
    }
    if (mode === "automatic") return;
    void haptics.notification("warning");
    setFailed(true);
  }

  const answerRef = useRef(answer);
  answerRef.current = answer;
  const canAnswerAutomatically =
    open &&
    available &&
    alwaysAllowed &&
    appActive &&
    canSend &&
    Boolean(controller?.automaticAnswer) &&
    !controller?.disabled;
  useEffect(() => {
    if (!canAnswerAutomatically || automaticTried.current) return;
    automaticTried.current = true;
    void answerRef.current("automatic");
  }, [canAnswerAutomatically]);

  return (
    <View className="w-full gap-2.5" accessibilityLabel={t("mobile.chat.question.form")}>
      <View
        className={`max-w-[92%] flex-row items-start gap-3 self-start rounded-[20px] ${card.fillClass} px-4 py-3`}
        style={card.style}
      >
        <HealthRequestIcon answered={resolution?.status === "answered"} color={String(muted)} />
        <View className="min-w-0 flex-1 gap-1">
          <Typography type="body-xs" className="text-text-secondary">
            {t("mobile.chat.healthRequest.appName")}
          </Typography>
          <Typography weight="medium" numberOfLines={3}>
            {uiBlock.spec.title ?? ""}
          </Typography>
          <HealthRequestSummary request={request} />
          <Typography type="body-xs" className="text-text-secondary" accessibilityLiveRegion="polite">
            {detail}
          </Typography>
        </View>
      </View>
      {open && controller && available ? (
        <View className="flex-row flex-wrap gap-2">
          <Button size="sm" className="rounded-full" isDisabled={busy} onPress={() => void answer("once")}>
            <Button.Label className="font-sans font-semibold">
              {t(reads ? "mobile.chat.healthRequest.share" : "mobile.chat.healthRequest.save")}
            </Button.Label>
          </Button>
          {agentId ? (
            <Button
              size="sm"
              variant="tertiary"
              className="rounded-full"
              isDisabled={busy}
              onPress={() => void answer("always")}
            >
              <Button.Label className="font-sans font-semibold">
                {t("mobile.chat.healthRequest.alwaysAllow")}
              </Button.Label>
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="tertiary"
            className="rounded-full"
            isDisabled={busy}
            onPress={() => void controller.submit({})}
          >
            <Button.Label className="font-sans font-semibold">
              {t(reads ? "mobile.chat.healthRequest.decline" : "mobile.chat.healthRequest.declineSave")}
            </Button.Label>
          </Button>
        </View>
      ) : open && controller ? (
        <View className="gap-2">
          <Typography type="body-xs" accessibilityRole="alert">
            {t("mobile.chat.healthRequest.unavailable")}
          </Typography>
          <View className="flex-row">
            <Button
              size="sm"
              variant="tertiary"
              className="rounded-full"
              isDisabled={busy}
              onPress={() => void controller.submit({})}
            >
              <Button.Label className="font-sans font-semibold">
                {t(reads ? "mobile.chat.healthRequest.decline" : "mobile.chat.healthRequest.declineSave")}
              </Button.Label>
            </Button>
          </View>
        </View>
      ) : !resolution && onActivate ? (
        <View className="flex-row">
          <Button size="sm" variant="ghost" className="rounded-full" onPress={onActivate}>
            <Button.Label>{t("mobile.chat.question.answerForm")}</Button.Label>
          </Button>
        </View>
      ) : null}
      {alwaysAllowed && agentId && controller?.resolution ? (
        <View className="flex-row flex-wrap items-center gap-2">
          <Typography type="body-xs" className="text-text-secondary">
            {t(reads ? "mobile.chat.healthRequest.alwaysAllowedRead" : "mobile.chat.healthRequest.alwaysAllowedWrite")}
          </Typography>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full"
            onPress={() => {
              void haptics.selection();
              setHealthAlwaysAllowed(serverId, agentId, access, false);
            }}
          >
            <Button.Label>{t("mobile.chat.healthRequest.askEveryTime")}</Button.Label>
          </Button>
        </View>
      ) : null}
      {open && failed ? (
        <Typography type="body-xs" accessibilityRole="alert">
          {t("mobile.chat.healthRequest.failed")}
        </Typography>
      ) : null}
      {open && controller?.pending ? (
        <Typography type="body-xs" accessibilityLiveRegion="polite">
          {t("mobile.chat.question.sending")}
        </Typography>
      ) : null}
      {open && !canSend ? (
        <Typography type="body-xs" className="text-text-secondary">
          {t("mobile.chat.question.reconnect")}
        </Typography>
      ) : null}
      {open && controller?.failedAnswers ? (
        <Typography type="body-xs" accessibilityRole="alert">
          {t("mobile.chat.question.sendFailed")}
        </Typography>
      ) : null}
    </View>
  );
}
