import type { BillingCurrency } from "@openbot/contracts/billing";
import {
  CREDIT_CLIP_SECONDS,
  type CreditEstimate,
  type CreditStop,
  creditRegularPrice,
  creditStopPrice,
  creditTenths,
} from "@openbot/contracts/credits";
import {
  BlurMask,
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  RoundedRect,
  type SkFont,
  Skia,
  Text as SkiaText,
  vec,
} from "@shopify/react-native-skia";
import { Button, Spinner, Typography } from "heroui-native";
import Film from "lucide-react-native/icons/film";
import ImageIcon from "lucide-react-native/icons/image";
import { useEffect, useMemo, useState } from "react";
import { type LayoutChangeEvent, Pressable, View } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { type CreditPackPalette, formatMinorMoney, withAlpha } from "@/features/settings/model/credit-pack-look";
import { useReducedMotion } from "@/shared/lib/motion";
import { useText } from "@/shared/lib/text";

const STAR =
  "M12 2.5c.9 0 1.3.8 1.6 1.9.8 3.1 2.9 5.2 6 6 1.1.3 1.9.7 1.9 1.6s-.8 1.3-1.9 1.6c-3.1.8-5.2 2.9-6 6-.3 1.1-.7 1.9-1.6 1.9s-1.3-.8-1.6-1.9c-.8-3.1-2.9-5.2-6-6C3.3 13.3 2.5 12.9 2.5 12s.8-1.3 1.9-1.6c3.1-.8 5.2-2.9 6-6 .3-1.1.7-1.9 1.6-1.9Z";
const STAR_PATH = Skia.Path.MakeFromSVGString(STAR);
const GLOW = 32;
const GLOW_BLUR = 8;
const RADIUS = 20;
const STRIPE_GAP = 22;
const TILE_RATIO = 1.5;
const ART_SHARE = 0.74;
const EMBLEM_SHARE = 0.26;
const EMBLEM_CENTER = 0.24;
const NUMBER_GAP = 24;
const UNIT_GAP = 13;
const ESTIMATE_ICON = 13;
const PANEL_INSET = 8;
const ENTER_STAGGER_MS = 60;
const PULSE_MS = 1400;
const PRESSED_SCALE = 0.96;

export interface CreditPackFonts {
  number: SkFont | null;
  unit: SkFont | null;
}

function stripesPath(width: number, height: number) {
  const builder = Skia.PathBuilder.Make();
  for (let x = -height; x < width + height; x += STRIPE_GAP) {
    builder.moveTo(x, height).lineTo(x + height * 0.7, 0);
  }
  return builder.build();
}

function StickerText({
  text,
  x,
  y,
  font,
  palette,
}: {
  text: string;
  x: number;
  y: number;
  font: SkFont;
  palette: CreditPackPalette;
}) {
  return (
    <>
      <SkiaText
        x={x}
        y={y}
        text={text}
        font={font}
        color={palette.ink}
        style="stroke"
        strokeWidth={8}
        strokeJoin="round"
      />
      <SkiaText
        x={x}
        y={y}
        text={text}
        font={font}
        color={palette.light}
        style="stroke"
        strokeWidth={5}
        strokeJoin="round"
      />
      <SkiaText x={x} y={y} text={text} font={font} color={palette.ink} />
    </>
  );
}

function TileArt({
  width,
  height,
  palette,
  popular,
  sticker,
  unit,
  fonts,
}: {
  width: number;
  height: number;
  palette: CreditPackPalette;
  popular: boolean;
  sticker: string;
  unit: string;
  fonts: CreditPackFonts;
}) {
  const pulseOn = !useReducedMotion();
  const glow = useSharedValue(popular ? 0.9 : 0.4);
  useEffect(() => {
    if (!popular || !pulseOn) {
      glow.value = popular ? 0.9 : 0.4;
      return;
    }
    glow.value = withRepeat(
      withSequence(withTiming(1, { duration: PULSE_MS }), withTiming(0.55, { duration: PULSE_MS })),
      -1,
      true,
    );
  }, [glow, popular, pulseOn]);
  const stripes = useMemo(() => stripesPath(width, height), [width, height]);
  const clip = useMemo(() => Skia.RRectXY(Skia.XYWHRect(GLOW, GLOW, width, height), RADIUS, RADIUS), [width, height]);
  const emblem = width * EMBLEM_SHARE;
  const centerX = GLOW + width / 2;
  const centerY = GLOW + width * EMBLEM_CENTER;
  const numberY = centerY + emblem / 2 + NUMBER_GAP;
  const unitY = numberY + UNIT_GAP;
  const numberWidth = fonts.number?.measureText(sticker).width ?? 0;
  const unitWidth = fonts.unit?.measureText(unit).width ?? 0;
  return (
    <Canvas
      pointerEvents="none"
      style={{ position: "absolute", left: -GLOW, top: -GLOW, width: width + GLOW * 2, height: height + GLOW * 2 }}
    >
      <RoundedRect x={GLOW} y={GLOW} width={width} height={height} r={RADIUS} color={palette.glow} opacity={glow}>
        <BlurMask blur={GLOW_BLUR} style="outer" />
      </RoundedRect>
      <RoundedRect x={GLOW} y={GLOW} width={width} height={height} r={RADIUS}>
        <LinearGradient
          start={vec(0, GLOW)}
          end={vec(0, GLOW + height)}
          colors={[palette.top, palette.tier, palette.bottom, palette.deep]}
          positions={[0, 0.42, 0.74, 1]}
        />
      </RoundedRect>
      <Group clip={clip}>
        <Group transform={[{ translateX: GLOW }, { translateY: GLOW }]}>
          <Path path={stripes} style="stroke" strokeWidth={11} color={withAlpha(palette.light, 0.07)} />
        </Group>
        <Circle cx={centerX} cy={centerY} r={emblem * 0.6} color={withAlpha(palette.top, 0.75)}>
          <BlurMask blur={14} style="normal" />
        </Circle>
      </Group>
      <RoundedRect
        x={GLOW + 0.75}
        y={GLOW + 0.75}
        width={width - 1.5}
        height={height - 1.5}
        r={RADIUS}
        style="stroke"
        strokeWidth={1.5}
        color={withAlpha(palette.light, 0.45)}
      />
      {STAR_PATH ? (
        <>
          <Group
            transform={[
              { translateX: centerX - emblem / 2 },
              { translateY: centerY - emblem / 2 },
              { scale: emblem / 24 },
            ]}
          >
            <Path path={STAR_PATH}>
              <LinearGradient
                start={vec(12, 2)}
                end={vec(12, 22)}
                colors={[palette.light, withAlpha(palette.light, 0.85), palette.top]}
              />
            </Path>
          </Group>
          <Group
            transform={[
              { translateX: centerX + emblem * 0.45 },
              { translateY: centerY - emblem * 0.55 },
              { scale: emblem / 24 / 3.2 },
            ]}
          >
            <Path path={STAR_PATH} color={palette.light} opacity={0.95} />
          </Group>
          <Group
            transform={[
              { translateX: centerX - emblem * 0.75 },
              { translateY: centerY + emblem * 0.18 },
              { scale: emblem / 24 / 4.5 },
            ]}
          >
            <Path path={STAR_PATH} color={palette.light} opacity={0.7} />
          </Group>
        </>
      ) : null}
      {fonts.number && fonts.unit ? (
        <>
          <StickerText text={sticker} x={centerX - numberWidth / 2} y={numberY} font={fonts.number} palette={palette} />
          <StickerText text={unit} x={centerX - unitWidth / 2} y={unitY} font={fonts.unit} palette={palette} />
        </>
      ) : null}
    </Canvas>
  );
}

export function CreditPackCard({
  stop,
  currency,
  palette,
  width,
  order,
  popular,
  offers,
  pending,
  disabled,
  estimates,
  fonts,
  onBuy,
}: {
  stop: CreditStop;
  currency: BillingCurrency;
  palette: CreditPackPalette;
  width: number;
  order: number;
  popular: boolean;
  offers: boolean;
  pending: boolean;
  disabled: boolean;
  estimates: readonly CreditEstimate[];
  fonts: CreditPackFonts;
  onBuy: (stop: CreditStop) => void;
}) {
  const { t, format } = useText();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const [height, setHeight] = useState(Math.round(width * TILE_RATIO));
  const measure = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (next !== height) setHeight(next);
  };
  const price = formatMinorMoney(format, creditStopPrice(stop, currency), currency);
  const regular = formatMinorMoney(format, creditRegularPrice(stop, currency), currency);
  const amount = format.number(stop.credits);
  const label = t("mobile.settings.credits.amount", { count: stop.credits, amount });
  const press = (pressed: boolean) => {
    if (reduced) return;
    scale.value = withSpring(pressed ? PRESSED_SCALE : 1, { damping: 18, stiffness: 320 });
  };
  const tile = (
    <View style={{ width, minHeight: Math.round(width * TILE_RATIO) }} onLayout={measure}>
      <TileArt
        width={width}
        height={height}
        palette={palette}
        popular={popular}
        sticker={amount}
        unit={t("mobile.settings.offers.creditsUnit").toUpperCase()}
        fonts={fonts}
      />
      {stop.discount > 0 ? (
        <View
          className="absolute rounded-full px-2 py-0.5"
          style={{ top: 10, right: 10, backgroundColor: palette.light }}
        >
          <Typography type="body-xs" weight="bold" style={{ color: palette.ink }}>
            {format.number(-stop.discount / 100, { style: "percent" })}
          </Typography>
        </View>
      ) : null}
      <View style={{ height: Math.round(width * ART_SHARE) }} />
      <View
        className="flex-1 gap-2 px-3 py-2"
        style={{
          marginHorizontal: PANEL_INSET,
          marginBottom: PANEL_INSET,
          borderRadius: RADIUS - PANEL_INSET,
          backgroundColor: palette.panel,
        }}
      >
        <View>
          {stop.discount > 0 ? (
            <Typography
              type="body-xs"
              accessibilityLabel={t("mobile.settings.offers.regularPrice", { price: regular })}
              style={{ color: withAlpha(palette.light, 0.68), textDecorationLine: "line-through" }}
            >
              {regular}
            </Typography>
          ) : null}
          <Typography.Heading type="h4" numberOfLines={1} style={{ color: palette.light }}>
            {price}
          </Typography.Heading>
        </View>
        {estimates.length > 0 ? (
          <>
            <View className="h-px" style={{ backgroundColor: withAlpha(palette.light, 0.2) }} />
            <View className="gap-1">
              {estimates.map((estimate) => (
                <PackEstimate
                  key={estimate.model.modelId}
                  credits={stop.credits}
                  estimate={estimate}
                  palette={palette}
                />
              ))}
            </View>
          </>
        ) : null}
      </View>
      {popular ? (
        <View className="absolute items-center" style={{ top: -10, left: 0, right: 0 }}>
          <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: palette.light }}>
            <Typography
              type="body-xs"
              weight="bold"
              numberOfLines={1}
              style={{ color: palette.ink, letterSpacing: 0.8, textTransform: "uppercase", fontSize: 10 }}
            >
              {t("mobile.settings.offers.popular")}
            </Typography>
          </View>
        </View>
      ) : null}
    </View>
  );
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.delay(order * ENTER_STAGGER_MS).duration(380)}
      className="gap-2.5"
      style={{ width }}
      accessible={!offers}
      accessibilityLabel={offers ? undefined : t("mobile.settings.offers.packLabel", { credits: label, price })}
    >
      {offers ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            pending
              ? t("mobile.settings.offers.opening")
              : t("mobile.settings.offers.buyCredits", { credits: label, price })
          }
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPressIn={() => press(true)}
          onPressOut={() => press(false)}
          onPress={() => onBuy(stop)}
        >
          <Animated.View style={pressStyle}>{tile}</Animated.View>
        </Pressable>
      ) : (
        tile
      )}
      {offers ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Button
            size="sm"
            variant={popular ? "primary" : "secondary"}
            isDisabled={disabled}
            accessibilityLabel={t("mobile.settings.offers.buyCredits", { credits: label, price })}
            onPress={() => onBuy(stop)}
          >
            {pending ? <Spinner size="sm" /> : null}
            <Button.Label className="font-sans font-semibold">
              {pending ? t("mobile.settings.offers.opening") : t("mobile.settings.offers.pay", { price })}
            </Button.Label>
          </Button>
        </View>
      ) : null}
    </Animated.View>
  );
}

function PackEstimate({
  credits,
  estimate,
  palette,
}: {
  credits: number;
  estimate: CreditEstimate;
  palette: CreditPackPalette;
}) {
  const { t, format } = useText();
  const { model, resolution, charge } = estimate;
  const count = Math.floor(creditTenths(credits) / creditTenths(charge));
  const params = { count, amount: format.number(count), model: model.name, resolution };
  const label =
    model.kind === "image"
      ? t("mobile.settings.offers.packImages", params)
      : t("mobile.settings.offers.packVideos", { ...params, seconds: format.number(CREDIT_CLIP_SECONDS) });
  const Icon = model.kind === "image" ? ImageIcon : Film;
  return (
    <View accessible accessibilityLabel={label} className="flex-row items-center gap-1.5">
      <Icon size={ESTIMATE_ICON} color={withAlpha(palette.light, 0.8)} strokeWidth={2.2} />
      <Typography type="body-xs" weight="bold" style={{ color: palette.light, fontVariant: ["tabular-nums"] }}>
        {params.amount}
      </Typography>
      <Typography
        type="body-xs"
        numberOfLines={1}
        className="min-w-0 flex-1"
        style={{ color: withAlpha(palette.light, 0.72) }}
      >
        {model.name}
      </Typography>
    </View>
  );
}
