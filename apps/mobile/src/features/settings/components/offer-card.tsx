import { type BillingPlanId, siteLimitForPlan } from "@openbot/contracts/billing";
import { GlassView } from "expo-glass-effect";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import { type PropsWithChildren, type ReactNode, useMemo, useState } from "react";
import { type LayoutChangeEvent, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { GlowFrame, type GlowTiers } from "@/features/settings/components/glow-frame";
import { withAlpha } from "@/features/settings/model/credit-pack-look";
import { useText } from "@/shared/lib/text";
import { useLiquidGlass } from "@/shared/lib/use-liquid-glass";

const OFFER_RADIUS = 16;

export function useOfferHighlight() {
  const color = String(useCSSVariable("--openbot-credit-basic"));
  const light = String(useCSSVariable("--openbot-credit-card-light"));
  return useMemo(() => {
    const tiers: GlowTiers = [color, color, color];
    return { color, light, tiers };
  }, [color, light]);
}

export function OfferCard({
  tag,
  highlighted,
  glass,
  children,
}: PropsWithChildren<{ tag?: string; highlighted?: boolean; glass?: boolean }>) {
  const highlight = useOfferHighlight();
  const liquidGlass = useLiquidGlass();
  const glassSurface = glass === true && liquidGlass;
  const surface = String(useCSSVariable("--openbot-bg-grouped"));
  const [size, setSize] = useState({ width: 0, height: 0 });
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  return (
    <View onLayout={highlighted ? measure : undefined}>
      {highlighted ? (
        <GlowFrame
          tiers={highlight.tiers}
          light={highlight.light}
          width={size.width}
          height={size.height}
          radius={OFFER_RADIUS}
        />
      ) : null}
      <GlassView
        glassEffectStyle={glassSurface ? "regular" : "none"}
        style={{
          borderRadius: OFFER_RADIUS,
          overflow: "hidden",
          backgroundColor: glassSurface ? "transparent" : surface,
        }}
      >
        {tag ? (
          <View className="self-start rounded-br-xl bg-control px-3 py-1.5">
            <Typography type="body-xs" weight="semibold">
              {tag}
            </Typography>
          </View>
        ) : null}
        <View className={tag ? "gap-3 px-4 pt-3 pb-4" : "gap-3 p-4"}>{children}</View>
      </GlassView>
    </View>
  );
}

export function OfferBadge({ label }: { label: string }) {
  const highlight = useOfferHighlight();
  return (
    <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: withAlpha(highlight.color, 0.18) }}>
      <Typography type="body-xs" weight="semibold" style={{ color: highlight.color }}>
        {label}
      </Typography>
    </View>
  );
}

export function useOfferHighlightColor() {
  return useOfferHighlight().color;
}

export function OfferTitle({ caption, title, trailing }: { caption?: string; title: string; trailing?: ReactNode }) {
  return (
    <View className="flex-row items-start gap-3">
      <View className="min-w-0 flex-1 gap-0.5">
        {caption ? (
          <Typography type="body-xs" numberOfLines={2} className="text-grouped-secondary">
            {caption}
          </Typography>
        ) : null}
        <Typography.Heading type="h2">{title}</Typography.Heading>
      </View>
      {trailing}
    </View>
  );
}

export function OfferDivider() {
  return <View className="h-px bg-grouped-border" />;
}

export interface PlanFacts {
  plan: BillingPlanId;
  memberLimit: number;
  storageGb: number;
  relativeSpeed: number;
}

export function PlanFactList({ facts }: { facts: PlanFacts }) {
  const { t } = useText();
  const mark = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const lines = [
    t("mobile.server.hosted.members", { count: facts.memberLimit }),
    t("mobile.server.hosted.storage", { count: facts.storageGb }),
    t("mobile.server.hosted.sites", { count: siteLimitForPlan(facts.plan) }),
    facts.relativeSpeed === 1
      ? t("mobile.server.hosted.speedBase")
      : t("mobile.server.hosted.speedFaster", { factor: facts.relativeSpeed }),
  ];
  return (
    <View accessibilityRole="list" className="gap-2.5">
      {lines.map((line) => (
        <View key={line} accessible className="flex-row items-center gap-3">
          <Check size={18} color={mark} strokeWidth={2.2} />
          <Typography.Paragraph className="min-w-0 flex-1">{line}</Typography.Paragraph>
        </View>
      ))}
    </View>
  );
}

export function NoStoreOffersNote() {
  const { t } = useText();
  return (
    <Typography.Paragraph className="px-1 text-grouped-secondary">
      {t("mobile.settings.billing.noChangesInApp")}
    </Typography.Paragraph>
  );
}
