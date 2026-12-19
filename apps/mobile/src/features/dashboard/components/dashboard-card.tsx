import { type DashboardCard, dashboardChartType } from "@openbot/contracts/ipc";
import { useIsFocused } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { type ReactNode, useMemo } from "react";
import { type AccessibilityActionInfo, View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { ChatMarkdown } from "@/features/chat/components/chat-markdown";
import { cardAgeText, useMinuteClock } from "@/features/dashboard/model/card-age";
import { ChartView, chartScrolls } from "@/shared/components/chart-view";
import { type MenuAction, MenuView } from "@/shared/components/menu-view";
import { isAndroid } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";
import { Ellipsis, RefreshCw, TriangleAlert } from "@/shared/ui/icons";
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

function RefreshMark({ failed }: { failed: boolean }) {
  const { t } = useText();
  const [muted] = useThemeColor(["muted"]);
  const danger = String(useCSSVariable("--openbot-danger-text"));
  const label = t(failed ? "mobile.server.dashboard.autoUpdateFailed" : "mobile.server.dashboard.autoUpdate");
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      {failed ? (
        <TriangleAlert color={danger} size={MARK_SIZE} />
      ) : (
        <RefreshCw color={String(muted)} size={MARK_SIZE} />
      )}
    </View>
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

function CardAge({ updatedAt }: { updatedAt: string }) {
  const text = useText();
  const now = useMinuteClock(useIsFocused());
  const age = cardAgeText(updatedAt, now, text);
  if (!age) return null;
  return (
    <Typography.Paragraph className="text-grouped-secondary" numberOfLines={1} style={typeScale.caption}>
      {age}
    </Typography.Paragraph>
  );
}

function CardHeader({
  card,
  actions,
  showSource,
  titleAccessibility,
}: {
  card: DashboardCard;
  actions: DashboardCardActions;
  showSource: boolean;
  titleAccessibility: CardTitleAccessibility | undefined;
}) {
  const { t } = useText();
  const source = showSource ? cardSource(card, actions.agentName, t) : null;
  return (
    <View className="flex-row items-start gap-2">
      <View className="min-w-0 flex-1">
        <Typography.Paragraph
          className="font-semibold"
          accessibilityRole="header"
          accessibilityActions={titleAccessibility?.actions}
          onAccessibilityAction={(event) => titleAccessibility?.onAction(event.nativeEvent.actionName)}
          style={typeScale.rowTitle}
        >
          {card.title}
        </Typography.Paragraph>
        {source ? (
          <Typography.Paragraph className="text-grouped-secondary" numberOfLines={1} style={typeScale.caption}>
            {source}
          </Typography.Paragraph>
        ) : null}
        <CardAge updatedAt={card.updatedAt} />
      </View>
      {card.refresh ? (
        <View style={{ height: MENU_BUTTON_SIZE }} className="justify-center">
          <RefreshMark failed={card.refresh.failure !== undefined} />
        </View>
      ) : null}
      {actions.canAct ? <CardMenu card={card} actions={actions} /> : null}
    </View>
  );
}

function CardBody({ card }: { card: DashboardCard }) {
  const [foreground] = useThemeColor(["foreground"]);
  const body = card.body;
  switch (body.kind) {
    case "stat":
      return <DashboardStat stat={body} title={card.title} />;
    case "numbers":
      return <DashboardNumbers numbers={body} />;
    case "text":
      return <ChatMarkdown body={body.text} color={foreground} compact finished selectable={false} />;
    case "chart":
      return (
        <ChartView
          source={body.source}
          title={card.title}
          height={chartHeight(card)}
          scroll={chartScrolls(dashboardChartType(body))}
          unavailable={<ChartUnavailable height={chartHeight(card)} />}
        />
      );
  }
}

function CardFrame({ card, children }: { card: DashboardCard; children: ReactNode }) {
  return (
    <View
      className="min-w-0 flex-1 gap-2 overflow-hidden rounded-grouped bg-grouped px-4 py-3"
      accessibilityLabel={card.title}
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
  return (
    <CardFrame card={card}>
      <CardHeader
        card={card}
        actions={actions}
        showSource={card.body.kind !== "stat" && card.body.kind !== "numbers"}
        titleAccessibility={titleAccessibility}
      />
      <CardBody card={card} />
    </CardFrame>
  );
}
