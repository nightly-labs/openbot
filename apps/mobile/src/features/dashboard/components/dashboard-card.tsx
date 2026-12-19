import type { ChatChartSpec } from "@openbot/contracts/chat-chart";
import { type DashboardCard, dashboardCardChart } from "@openbot/contracts/ipc";
import { Button, Spinner, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { type AccessibilityActionInfo, View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { ChatMarkdown } from "@/features/chat/components/chat-markdown";
import { ChartView, chartScrolls } from "@/shared/components/chart-view";
import { type MenuAction, MenuView } from "@/shared/components/menu-view";
import { isAndroid } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";
import { Check, Ellipsis, RefreshCw, TriangleAlert } from "@/shared/ui/icons";
import { DashboardNumbers, DashboardStat } from "./dashboard-number";

const CHART_HEIGHT = 200;
const TALL_CHART_HEIGHT = 280;
const MENU_BUTTON_SIZE = 32;
const MARK_SIZE = 16;

export interface CardTitleAccessibility {
  actions: readonly AccessibilityActionInfo[];
  onAction: (actionName: string) => void;
}

export interface DashboardCardActions {
  agentName: string | undefined;
  canAct: boolean;
  onRefresh: ((card: DashboardCard) => Promise<boolean>) | undefined;
  onAskUpdate: (card: DashboardCard) => void;
  onRemove: (card: DashboardCard) => void;
}

function chartHeight(card: DashboardCard) {
  return card.rows >= 3 ? TALL_CHART_HEIGHT : CHART_HEIGHT;
}

function ChartUnavailable({ height }: { height: number }) {
  const { t } = useText();
  return (
    <View className="justify-center" style={{ height }}>
      <Typography.Paragraph className="text-muted">
        {t("mobile.server.dashboard.chartUnavailable")}
      </Typography.Paragraph>
    </View>
  );
}

function CardRefresh({ card, title, actions }: { card: DashboardCard; title: string; actions: DashboardCardActions }) {
  const { t } = useText();
  const [muted] = useThemeColor(["muted"]);
  const danger = String(useCSSVariable("--openbot-danger-text"));
  const [state, setState] = useState<"idle" | "running" | "done">("idle");
  useEffect(() => {
    if (state !== "done") return;
    const timer = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(timer);
  }, [state]);
  const failed = card.refresh?.failure !== undefined;
  const status = t(failed ? "mobile.server.dashboard.autoUpdateFailed" : "mobile.server.dashboard.autoUpdate");
  const icon = failed ? (
    <TriangleAlert color={danger} size={MARK_SIZE} />
  ) : (
    <RefreshCw color={String(muted)} size={MARK_SIZE} />
  );
  const refresh = actions.onRefresh;
  if (!actions.canAct || !refresh) {
    return card.refresh ? (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={status}
        style={{ height: MENU_BUTTON_SIZE }}
        className="justify-center"
      >
        {icon}
      </View>
    ) : null;
  }
  const press = async () => {
    if (state !== "idle") return;
    setState("running");
    setState((await refresh(card)) ? "done" : "idle");
  };
  return (
    <Button
      isIconOnly
      size="sm"
      variant="ghost"
      className="size-8"
      accessibilityLabel={`${t(state === "done" ? "common.refreshed" : "common.refresh")} · ${title}`}
      accessibilityHint={card.refresh ? status : undefined}
      accessibilityState={{ busy: state === "running" }}
      isDisabled={state !== "idle"}
      onPress={() => void press()}
    >
      {state === "running" ? (
        <Spinner size="sm" color={String(muted)} />
      ) : state === "done" ? (
        <Check color={String(muted)} size={MARK_SIZE} />
      ) : (
        icon
      )}
    </Button>
  );
}

function CardMenu({ card, actions }: { card: DashboardCard; actions: DashboardCardActions }) {
  const { t } = useText();
  const { theme } = useUniwind();
  const [muted] = useThemeColor(["muted"]);
  const menu = useMemo<MenuAction[]>(() => {
    const remove: MenuAction = {
      id: "remove",
      title: t("mobile.server.dashboard.remove"),
      image: "trash",
      attributes: { destructive: true },
    };
    if (!actions.agentName) return [remove];
    const askUpdate: MenuAction = {
      id: "askUpdate",
      title: t("mobile.server.dashboard.askUpdate", { agent: actions.agentName }),
      image: "arrow.clockwise",
    };
    return [askUpdate, remove];
  }, [actions.agentName, t]);
  return (
    <MenuView
      {...(isAndroid ? { colorScheme: theme === "dark" ? ("dark" as const) : ("light" as const) } : null)}
      actions={menu}
      onPressAction={({ nativeEvent }) => {
        if (nativeEvent.event === "askUpdate") actions.onAskUpdate(card);
        else if (nativeEvent.event === "remove") actions.onRemove(card);
      }}
      style={{ width: MENU_BUTTON_SIZE, height: MENU_BUTTON_SIZE }}
    >
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={t("mobile.server.dashboard.options", { title: card.title })}
        className="items-center justify-center"
        style={{ width: MENU_BUTTON_SIZE, height: MENU_BUTTON_SIZE }}
      >
        <Ellipsis color={String(muted)} size={20} />
      </View>
    </MenuView>
  );
}

function cardSource(
  card: DashboardCard,
  agentName: string | undefined,
  t: ReturnType<typeof useText>["t"],
): string | null {
  if (agentName && card.request)
    return t("mobile.server.dashboard.source", { agent: agentName, request: card.request });
  return agentName ?? card.request ?? null;
}

function CardHeader({
  card,
  title,
  actions,
  showSource,
  titleAccessibility,
}: {
  card: DashboardCard;
  title: string;
  actions: DashboardCardActions;
  showSource: boolean;
  titleAccessibility: CardTitleAccessibility | undefined;
}) {
  const { t } = useText();
  const source = showSource ? cardSource(card, actions.agentName, t) : null;
  const compact = actions.canAct && card.body.kind === "stat" && !card.body.trend;
  return (
    <View className={compact ? "-mr-2 flex-row items-start" : "flex-row items-start gap-2"}>
      <View className="min-w-0 flex-1">
        <Typography.Paragraph
          className="font-semibold"
          accessibilityRole="header"
          accessibilityActions={titleAccessibility?.actions}
          onAccessibilityAction={(event) => titleAccessibility?.onAction(event.nativeEvent.actionName)}
          style={typeScale.rowTitle}
        >
          {title}
        </Typography.Paragraph>
        {source ? (
          <Typography.Paragraph className="text-grouped-secondary" numberOfLines={1} style={typeScale.caption}>
            {source}
          </Typography.Paragraph>
        ) : null}
      </View>
      <CardRefresh card={card} title={title} actions={actions} />
      {actions.canAct ? <CardMenu card={card} actions={actions} /> : null}
    </View>
  );
}

function CardBody({ card, chart }: { card: DashboardCard; chart: ChatChartSpec | null }) {
  const [foreground] = useThemeColor(["foreground"]);
  const body = card.body;
  switch (body.kind) {
    case "stat":
      return <DashboardStat key={card.updatedAt} stat={body} title={card.title} />;
    case "numbers":
      return <DashboardNumbers numbers={body} />;
    case "text":
      return <ChatMarkdown body={body.text} color={foreground} compact finished selectable={false} />;
    case "chart":
      return (
        <ChartView
          source={body.source}
          title={chart?.title ?? card.title}
          height={chartHeight(card)}
          scroll={chartScrolls(chart?.type ?? null)}
          unavailable={<ChartUnavailable height={chartHeight(card)} />}
        />
      );
  }
}

function CardFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View
      className="min-w-0 flex-1 gap-2 overflow-hidden rounded-grouped bg-grouped px-4 py-3"
      accessibilityLabel={title}
    >
      {children}
    </View>
  );
}

export function DashboardCardView({
  card,
  actions,
  titleAccessibility,
}: {
  card: DashboardCard;
  actions: DashboardCardActions;
  titleAccessibility?: CardTitleAccessibility;
}) {
  const chart = useMemo(() => dashboardCardChart(card), [card]);
  const title = chart?.title ?? card.title;
  return (
    <CardFrame title={title}>
      <CardHeader
        card={card}
        title={title}
        actions={actions}
        showSource={card.body.kind !== "stat" && card.body.kind !== "numbers"}
        titleAccessibility={titleAccessibility}
      />
      <CardBody card={card} chart={chart} />
    </CardFrame>
  );
}
