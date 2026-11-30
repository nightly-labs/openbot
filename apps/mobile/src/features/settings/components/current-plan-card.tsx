import { BILLING_PLANS, type BillingServerPlan } from "@openbot/contracts/billing";
import { Canvas, RadialGradient, Rect } from "@shopify/react-native-skia";
import { Image } from "expo-image";
import { Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import Cloud from "lucide-react-native/icons/cloud";
import Gauge from "lucide-react-native/icons/gauge";
import HardDrive from "lucide-react-native/icons/hard-drive";
import Users from "lucide-react-native/icons/users";
import { type ReactNode, useState } from "react";
import { type LayoutChangeEvent, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { ServerAvatar } from "@/features/servers/components/server-avatar";
import { HOSTED_PLAN_TEXT } from "@/features/servers/model/hosted-server-plans";
import { useServerPlush } from "@/features/servers/model/server-plush";
import { BillingStatusChip, usePlanPrice } from "@/features/settings/components/billing-status";
import { OfferDivider, useOfferHighlightColor } from "@/features/settings/components/offer-card";
import { withAlpha } from "@/features/settings/model/credit-pack-look";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";

const CARD_RADIUS = 16;
const CLOUD_SIZE = 150;
const CLOUD_OFFSET = 30;
const CLOUD_PLUSH_ID = "current-plan-cloud";
const AVATAR_SIZE = 18;
const FACT_ICON = 13;

function hexColor(value: string): `#${string}` | null {
  return value.startsWith("#") ? `#${value.slice(1)}` : null;
}

function FactPill({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  return (
    <View className="flex-row items-center gap-1.5 rounded-full bg-control px-2.5 py-1">
      <Icon size={FACT_ICON} color={muted} strokeWidth={2} />
      <Typography type="body-xs" className="text-grouped-secondary">
        {label}
      </Typography>
    </View>
  );
}

function ServerLine({ plan }: { plan: BillingServerPlan }) {
  const { t } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const server = useMobileWorkspaceSelector((current) =>
    plan.serverId === null ? undefined : current.servers.find((item) => item.id === plan.serverId),
  );
  return (
    <View className="flex-row items-center gap-2">
      {server ? (
        <ServerAvatar server={server} size={AVATAR_SIZE} showStatus={false} />
      ) : (
        <Cloud size={16} color={muted} strokeWidth={2} />
      )}
      <Typography.Paragraph type="body-sm" numberOfLines={1} className="min-w-0 flex-1 text-grouped-secondary">
        {plan.serverName ?? t("mobile.server.hosted.defaultName")}
      </Typography.Paragraph>
    </View>
  );
}

export function CurrentPlanCard({
  plan,
  label,
  footer,
}: {
  plan: BillingServerPlan;
  label: string;
  footer: ReactNode;
}) {
  const { t } = useText();
  const planPrice = usePlanPrice();
  const highlight = useOfferHighlightColor();
  const surface = String(useCSSVariable("--openbot-bg-grouped"));
  const cloud = useServerPlush(CLOUD_PLUSH_ID, { shape: "nuage", color: hexColor(highlight) }, CLOUD_SIZE, 1).uri;
  const [size, setSize] = useState({ width: 0, height: 0 });
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const facts = BILLING_PLANS.find((entry) => entry.id === plan.plan);
  return (
    <View
      onLayout={measure}
      style={{ borderRadius: CARD_RADIUS, overflow: "hidden", backgroundColor: surface, borderCurve: "continuous" }}
    >
      {size.width > 0 ? (
        <Canvas pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, ...size }}>
          <Rect x={0} y={0} width={size.width} height={size.height}>
            <RadialGradient
              c={{ x: size.width, y: 0 }}
              r={size.width * 0.85}
              colors={[withAlpha(highlight, 0.32), withAlpha(highlight, 0.1), withAlpha(highlight, 0)]}
              positions={[0, 0.5, 1]}
            />
          </Rect>
        </Canvas>
      ) : null}
      {cloud ? (
        <Image
          accessible={false}
          source={{ uri: cloud }}
          transition={300}
          style={{
            position: "absolute",
            width: CLOUD_SIZE,
            height: CLOUD_SIZE,
            top: -CLOUD_OFFSET,
            right: -CLOUD_OFFSET,
          }}
        />
      ) : null}
      <View className="gap-4 p-4">
        <View className="gap-3 pr-24">
          <ServerLine plan={plan} />
          <View className="gap-1">
            <Typography type="body-xs" weight="semibold" style={{ color: highlight }}>
              {label}
            </Typography>
            <View className="flex-row flex-wrap items-center gap-2">
              <Typography.Heading type="h2">{t(HOSTED_PLAN_TEXT[plan.plan].name)}</Typography.Heading>
              <BillingStatusChip plan={plan} />
            </View>
            {plan.amount !== null ? (
              <Typography.Paragraph weight="medium">
                {planPrice(plan.amount, plan.currency, plan.interval)}
              </Typography.Paragraph>
            ) : null}
          </View>
        </View>
        {facts ? (
          <View className="flex-row flex-wrap gap-2">
            <FactPill icon={Users} label={t("mobile.server.hosted.members", { count: facts.memberLimit })} />
            <FactPill
              icon={HardDrive}
              label={t("mobile.server.hosted.storage", { count: plan.storageGb ?? facts.storageGb })}
            />
            <FactPill
              icon={Gauge}
              label={
                facts.relativeSpeed === 1
                  ? t("mobile.server.hosted.speedBase")
                  : t("mobile.server.hosted.speedFaster", { factor: facts.relativeSpeed })
              }
            />
          </View>
        ) : null}
        {footer ? (
          <>
            <OfferDivider />
            {footer}
          </>
        ) : null}
      </View>
    </View>
  );
}
