import {
  Capsule,
  Chart,
  Circle,
  Gauge,
  HStack,
  Image,
  Link,
  ProgressView,
  Rectangle,
  RoundedRectangle,
  Spacer,
  Text,
  VStack,
  ZStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityElement,
  accessibilityLabel,
  aspectRatio,
  background,
  clipped,
  clipShape,
  containerBackground,
  dynamicTypeSize,
  fixedSize,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  opacity,
  padding,
  privacySensitive,
  progressViewStyle,
  resizable,
  type ShapeStyle,
  scaleEffect,
  tint,
  widgetAccentedRenderingMode,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { ReactElement } from "react";
import type { DesignArt, DesignNode, DesignPaint, DesignStack } from "./model/custom-widget-design";
import type { CustomWidgetCard, CustomWidgetProps } from "./model/custom-widget-props";
import { withoutNulls } from "./model/native-widget-props";
import { WIDGET_NAMES } from "./widget-kit.types";

type CustomWidgetChoice = { widget?: string };
type Style =
  | "largeTitle"
  | "title"
  | "title2"
  | "title3"
  | "headline"
  | "subheadline"
  | "body"
  | "footnote"
  | "caption"
  | "caption2";
type Paint = string | { type: "hierarchical"; style: "primary" | "secondary" };

function customWidgetLayout(
  props: CustomWidgetProps,
  environment: WidgetEnvironment<CustomWidgetChoice>,
): ReactElement {
  "widget";
  const family = environment.widgetFamily ?? "systemSmall";
  const full = (environment.widgetRenderingMode ?? "fullColor") === "fullColor";
  const dark = environment.colorScheme === "dark";
  const primary = { type: "hierarchical", style: "primary" } as const;
  const secondary = { type: "hierarchical", style: "secondary" } as const;
  const small = family === "systemSmall";
  const tall = family === "systemExtraLargePortrait" || family === "systemExtraLarge";
  const large = family === "systemLarge" || tall;
  const neutral = dark ? "#1C1C1E" : "#FFFFFF";
  const fill = frame({ maxWidth: 10_000, maxHeight: 10_000, alignment: "topLeading" });
  const wide = frame({ maxWidth: 10_000, alignment: "leading" });

  const root = (url: string, background: string, children: (ReactElement | null)[]) => (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[fill, dynamicTypeSize({ max: "xxLarge" }), containerBackground(background, "widget"), widgetURL(url)]}
    >
      {children}
    </VStack>
  );
  const line = (
    value: string,
    style: Style,
    color: Paint,
    options: { lines?: number; weight?: "semibold" | "bold"; hidden?: boolean; key?: string } = {},
  ) => (
    <Text
      key={options.key}
      modifiers={[
        font({ textStyle: style, weight: options.weight }),
        foregroundStyle(color),
        lineLimit(options.lines ?? 1),
        ...(options.hidden ? [privacySensitive()] : []),
      ]}
    >
      {value}
    </Text>
  );
  const shape = (width: number, height: number, color: Paint, key: string) => (
    <RoundedRectangle
      key={key}
      cornerRadius={Math.min(4, height / 2)}
      modifiers={[frame({ width, height }), foregroundStyle(color)]}
    />
  );

  const notice = (
    url: string,
    symbol: "lock.fill" | "person.crop.circle" | "square.grid.2x2",
    title: string,
    detail: string,
  ) =>
    root(url, neutral, [
      <Image key="symbol" systemName={symbol} size={small ? 20 : 22} modifiers={[foregroundStyle(secondary)]} />,
      <Spacer key="push" />,
      line(title, "headline", primary, { lines: 2, key: "title" }),
      detail ? line(detail, "footnote", secondary, { lines: small ? 3 : 2, key: "detail" }) : null,
    ]);

  if (!props?.kind) return root("openbot://widget", neutral, []);
  if (props.notice)
    return notice(
      props.homeUrl,
      props.status === "locked" ? "lock.fill" : "person.crop.circle",
      props.notice.title,
      props.notice.detail,
    );

  if (props.preview) {
    const sample = props.widgets[0];
    const ink = sample ? (full ? (dark ? sample.inkDark : sample.ink) : primary) : primary;
    const background = sample ? (dark ? sample.fillDark : sample.fill) : neutral;
    const heights = [0.45, 0.7, 0.3, 0.6, 0.5, 0.8, 1];
    return root(props.homeUrl, background, [
      shape(small ? 64 : 96, 12, secondary, "name"),
      <Spacer key="gap" modifiers={[frame({ height: 10 })]} />,
      shape(small ? 40 : 56, 30, ink, "value"),
      <Spacer key="push" />,
      <HStack key="bars" alignment="bottom" spacing={small ? 6 : 10}>
        {heights.map((share) => shape(small ? 10 : 18, Math.round(share * (small ? 30 : 46)), ink, `bar-${share}`))}
      </HStack>,
    ]);
  }

  const choice = environment.configuration?.widget ?? "newest";
  const chosen: CustomWidgetCard | undefined = props.widgets.find(
    (widget) => widget.key === (choice === "newest" ? props.newest : choice),
  );
  if (!chosen) {
    return choice === "newest" || props.widgets.length === 0
      ? notice(props.settingsUrl, "square.grid.2x2", props.empty.title, props.empty.detail)
      : notice(props.settingsUrl, "square.grid.2x2", props.gone.title, props.gone.detail);
  }

  if (chosen.design) {
    const design = chosen.design;
    const tree =
      design.families[tall ? "extraLarge" : large ? "large" : family === "systemMedium" ? "medium" : "small"];
    const margins = environment.widgetContentMargins;
    const huge = 10_000;
    const colorsOf = (paint: DesignPaint) => (dark ? paint.dark : paint.light);
    const colorOf = (paint: DesignPaint) => colorsOf(paint)[0] ?? (dark ? "#FFFFFF" : "#141414");
    const paintOf = (paint: DesignPaint): ShapeStyle => {
      if (!full) return { type: "hierarchical", style: paint.level };
      const colors = colorsOf(paint);
      return colors.length > 1
        ? { type: "linearGradient", colors, startPoint: paint.from, endPoint: paint.to }
        : colorOf(paint);
    };
    const artOf = (art: DesignArt) => props.dir + (dark ? art.dark : art.light);
    const span = (width: number | null, height: number | null) =>
      frame({
        minWidth: width ?? 0,
        maxWidth: width ?? huge,
        minHeight: height ?? 0,
        maxHeight: height ?? huge,
      });
    const stackFrame = (node: DesignStack) => {
      if (node.axis === "v")
        return node.align === "center" ? "top" : node.align === "end" ? "topTrailing" : "topLeading";
      if (node.axis === "h")
        return node.align === "center" ? "leading" : node.align === "end" ? "bottomLeading" : "topLeading";
      return node.align === "center" ? "center" : node.align === "end" ? "bottomTrailing" : "topLeading";
    };
    const draw = (node: DesignNode): ReactElement => {
      switch (node.type) {
        case "stack": {
          const modifiers = [
            ...(node.fill ? [frame({ maxWidth: huge, maxHeight: huge, alignment: stackFrame(node) })] : []),
            ...(node.padding > 0 ? [padding({ all: node.padding })] : []),
            ...(node.background ? [background(paintOf(node.background))] : []),
            ...(node.radius > 0 ? [clipShape("roundedRectangle", node.radius)] : []),
            ...(node.pinned ? [fixedSize({ horizontal: node.axis === "h", vertical: node.axis === "v" })] : []),
          ];
          const children = node.children.map(draw);
          if (node.axis === "v")
            return (
              <VStack
                key={node.key}
                alignment={node.align === "center" ? "center" : node.align === "end" ? "trailing" : "leading"}
                spacing={node.spacing}
                modifiers={modifiers}
              >
                {children}
              </VStack>
            );
          if (node.axis === "h")
            return (
              <HStack
                key={node.key}
                alignment={node.align === "start" ? "top" : node.align === "end" ? "bottom" : "center"}
                spacing={node.spacing}
                modifiers={modifiers}
              >
                {children}
              </HStack>
            );
          return (
            <ZStack
              key={node.key}
              alignment={node.align === "start" ? "topLeading" : node.align === "end" ? "bottomTrailing" : "center"}
              modifiers={modifiers}
            >
              {children}
            </ZStack>
          );
        }
        case "text":
          return (
            <Text
              key={node.key}
              modifiers={[
                font({ textStyle: node.style, weight: node.weight, design: node.design }),
                foregroundStyle(paintOf(node.color)),
                ...(node.lines > 0 ? [lineLimit(node.lines)] : []),
                ...(node.align
                  ? [
                      multilineTextAlignment(
                        node.align === "center" ? "center" : node.align === "end" ? "trailing" : "leading",
                      ),
                      frame({
                        maxWidth: huge,
                        alignment: node.align === "center" ? "center" : node.align === "end" ? "trailing" : "leading",
                      }),
                    ]
                  : []),
                ...(node.hidden ? [privacySensitive()] : []),
              ]}
            >
              {node.text}
            </Text>
          );
        case "date":
          return (
            <Text
              key={node.key}
              date={new Date(node.at)}
              dateStyle={node.display}
              modifiers={[
                font({ textStyle: node.style, weight: node.weight }),
                foregroundStyle(paintOf(node.color)),
                lineLimit(1),
                privacySensitive(),
              ]}
            />
          );
        case "icon": {
          const icon = (
            <Image
              key={node.key}
              systemName={node.symbol}
              size={node.size}
              modifiers={[foregroundStyle(paintOf(node.color)), frame({ width: node.size, height: node.size })]}
            />
          );
          return node.url && !small ? (
            <Link key={node.key} destination={node.url}>
              {icon}
            </Link>
          ) : (
            icon
          );
        }
        case "picture":
          return node.file ? (
            <Image
              key={node.key}
              uiImage={props.dir + node.file}
              modifiers={[
                resizable(),
                aspectRatio({ contentMode: node.fit === "fill" ? "fill" : "fit" }),
                span(node.width, node.height),
                clipped(),
                ...(node.radius > 0 ? [clipShape("roundedRectangle", node.radius)] : []),
                widgetAccentedRenderingMode("desaturated"),
              ]}
            />
          ) : (
            <RoundedRectangle
              key={node.key}
              cornerRadius={node.radius}
              modifiers={[foregroundStyle(paintOf(node.placeholder)), span(node.width, node.height)]}
            />
          );
        case "shape": {
          const modifiers = [foregroundStyle(paintOf(node.paint)), span(node.width, node.height)];
          if (node.shape === "circle") return <Circle key={node.key} modifiers={modifiers} />;
          if (node.shape === "capsule") return <Capsule key={node.key} modifiers={modifiers} />;
          return <RoundedRectangle key={node.key} cornerRadius={node.radius} modifiers={modifiers} />;
        }
        case "chart": {
          const slot = node.w / Math.max(1, node.values.length);
          const bar = (value: number) => Math.max(1, value * (node.height - 2) + 1);
          const plot =
            node.values.length === 0 ? (
              <Spacer key="plot" minLength={0} modifiers={[frame({ height: node.height })]} />
            ) : node.kind === "bar" ? (
              <HStack
                key="plot"
                alignment="bottom"
                spacing={slot * 0.36}
                modifiers={[
                  padding({ horizontal: slot * 0.18 }),
                  frame({ maxWidth: huge, minHeight: node.height, maxHeight: node.height, alignment: "bottom" }),
                ]}
              >
                {node.bars.map((item) => (
                  <RoundedRectangle
                    key={item.key}
                    cornerRadius={1.5}
                    modifiers={[foregroundStyle(paintOf(node.color)), span(null, bar(item.value))]}
                  />
                ))}
              </HStack>
            ) : node.art ? (
              <Image
                key="plot"
                uiImage={artOf(node.art)}
                modifiers={[
                  resizable(),
                  frame({ minWidth: 0, maxWidth: huge, minHeight: node.height, maxHeight: node.height }),
                  widgetAccentedRenderingMode("accented"),
                ]}
              />
            ) : (
              <Chart
                key="plot"
                type={node.kind}
                data={node.values.map((value, index) => ({ x: String(index), y: value }))}
                showGrid={false}
                animate={false}
                lineStyle={{ color: colorOf(node.color), width: 2, pointSize: 0 }}
                areaStyle={{ color: colorOf(node.color) }}
                modifiers={[frame({ maxWidth: huge, minHeight: node.height, maxHeight: node.height })]}
              />
            );
          const label = (key: string, value: string, spread: boolean) => (
            <Text
              key={key}
              modifiers={[
                font({ textStyle: "caption2" }),
                foregroundStyle(paintOf(node.color)),
                lineLimit(1),
                ...(spread ? [] : [frame({ maxWidth: huge })]),
              ]}
            >
              {value}
            </Text>
          );
          return (
            <VStack
              key={node.key}
              spacing={4}
              modifiers={[
                frame({ maxWidth: huge }),
                accessibilityElement("ignore"),
                accessibilityLabel(node.summary),
                privacySensitive(),
              ]}
            >
              {plot}
              {node.labels.length > 0 ? (
                <HStack key="labels" spacing={0} modifiers={[frame({ maxWidth: huge })]}>
                  {node.kind === "bar"
                    ? node.labels.map((item) => label(item.key, item.value, false))
                    : node.labels.flatMap((item, index) =>
                        index === 0
                          ? [label(item.key, item.value, true)]
                          : [<Spacer key={`${item.key}.gap`} minLength={0} />, label(item.key, item.value, true)],
                      )}
                </HStack>
              ) : null}
            </VStack>
          );
        }
        case "progress": {
          const caption = node.label ? (
            <Text
              key="label"
              modifiers={[
                font({ textStyle: "caption", weight: "semibold" }),
                foregroundStyle(paintOf(node.color)),
                lineLimit(1),
                ...(node.shape === "ring" ? [minimumScaleFactor(0.6)] : []),
              ]}
            >
              {node.label}
            </Text>
          ) : null;
          if (node.shape === "bar")
            return (
              <VStack
                key={node.key}
                alignment="leading"
                spacing={4}
                modifiers={[frame({ maxWidth: huge, alignment: "leading" }), privacySensitive()]}
              >
                {caption}
                <ProgressView
                  key="bar"
                  value={node.share}
                  modifiers={[
                    progressViewStyle("linear"),
                    tint(full ? colorOf(node.color) : paintOf(node.color)),
                    scaleEffect({ x: 1, y: 1.5 }),
                    frame({ maxWidth: huge, minHeight: 6, maxHeight: 6 }),
                    accessibilityLabel(node.summary),
                  ]}
                />
              </VStack>
            );
          return (
            <ZStack
              key={node.key}
              modifiers={[
                frame({ width: node.size, height: node.size }),
                accessibilityElement("ignore"),
                accessibilityLabel(node.summary),
                privacySensitive(),
              ]}
            >
              {node.art ? (
                <Image
                  key="ring"
                  uiImage={artOf(node.art)}
                  modifiers={[
                    resizable(),
                    frame({ width: node.size, height: node.size }),
                    widgetAccentedRenderingMode("accented"),
                  ]}
                />
              ) : (
                <Gauge
                  key="ring"
                  value={node.share}
                  modifiers={[gaugeStyle("circularCapacity"), tint(full ? colorOf(node.color) : paintOf(node.color))]}
                />
              )}
              {caption}
            </ZStack>
          );
        }
        case "spacer":
          return <Spacer key={node.key} minLength={node.size} />;
      }
    };
    const edge = {
      top: -(margins?.top ?? 16),
      bottom: -(margins?.bottom ?? 16),
      leading: -(margins?.leading ?? 16),
      trailing: -(margins?.trailing ?? 16),
    };
    const photo = full && design.picture;
    return (
      <ZStack
        alignment="topLeading"
        modifiers={[
          ...(margins ? [] : [padding({ all: 16 })]),
          frame({ maxWidth: huge, maxHeight: huge, alignment: "topLeading" }),
          dynamicTypeSize({ min: "large", max: "large" }),
          containerBackground(full ? paintOf(design.background) : colorOf(design.background), "widget"),
          widgetURL(small && tree.refreshes && chosen.refreshUrl ? chosen.refreshUrl : chosen.url),
        ]}
      >
        {photo ? (
          <Image
            key="photo"
            uiImage={props.dir + design.picture}
            modifiers={[
              resizable(),
              aspectRatio({ contentMode: "fill" }),
              frame({ minWidth: 0, maxWidth: huge, minHeight: 0, maxHeight: huge }),
              clipped(),
              padding(edge),
            ]}
          />
        ) : null}
        {photo && design.dim > 0 ? (
          <Rectangle key="shade" modifiers={[foregroundStyle("#000000"), opacity(design.dim), padding(edge)]} />
        ) : null}
        {draw(tree.root)}
      </ZStack>
    );
  }

  const card = chosen;
  const ink = full ? (dark ? card.inkDark : card.ink) : primary;
  const cardFill = dark ? card.fillDark : card.fill;
  const name = line(card.name, small ? "subheadline" : "headline", primary, { weight: "semibold", key: "name" });
  const updated = (
    <HStack key="updated" spacing={3}>
      {line(props.updatedLabel, "caption2", secondary)}
      <Text
        date={new Date(card.at)}
        dateStyle={card.at > Date.now() - 86_400_000 ? "time" : "date"}
        modifiers={[font({ textStyle: "caption2" }), foregroundStyle(secondary), lineLimit(1)]}
      />
    </HStack>
  );
  const big = (value: string, style: Style, key = "value") => (
    <Text
      key={key}
      modifiers={[
        font({ textStyle: style, weight: "bold", design: "rounded" }),
        foregroundStyle(ink),
        monospacedDigit(),
        lineLimit(1),
        minimumScaleFactor(0.5),
        privacySensitive(),
      ]}
    >
      {value}
    </Text>
  );
  const bars = (height: number, width: number, column: number, gap: number, labels: boolean) => (
    <HStack
      key="bars"
      alignment="bottom"
      spacing={gap}
      modifiers={[accessibilityElement("ignore"), accessibilityLabel(card.trend), privacySensitive()]}
    >
      {card.bars.map((bar, index) => (
        <VStack key={bar.key} spacing={3} modifiers={[frame({ width: column })]}>
          <VStack spacing={0} modifiers={[frame({ width, height, alignment: "bottom" })]}>
            <Spacer minLength={0} />
            <RoundedRectangle
              cornerRadius={3}
              modifiers={[
                frame({ width, height: Math.max(3, Math.round(bar.share * height)) }),
                foregroundStyle(ink),
                opacity(index === card.bars.length - 1 ? 1 : 0.5),
              ]}
            />
          </VStack>
          {labels && bar.label ? (
            <Text
              modifiers={[
                font({ textStyle: "caption2" }),
                foregroundStyle(secondary),
                lineLimit(1),
                minimumScaleFactor(0.7),
              ]}
            >
              {bar.label}
            </Text>
          ) : null}
        </VStack>
      ))}
    </HStack>
  );
  const progress = (key: string) => (
    <ProgressView
      key={key}
      value={card.share}
      modifiers={[progressViewStyle("linear"), tint(ink), accessibilityLabel(card.progress), privacySensitive()]}
    />
  );
  const row = (item: { key: string; label: string; value: string }, style: Style) => (
    <HStack key={item.key} spacing={8} modifiers={[wide]}>
      {line(item.label, style, secondary, { hidden: true })}
      <Spacer minLength={6} />
      <Text
        modifiers={[
          font({ textStyle: style, weight: "semibold" }),
          foregroundStyle(ink),
          monospacedDigit(),
          lineLimit(1),
          privacySensitive(),
        ]}
      >
        {item.value}
      </Text>
    </HStack>
  );
  const gaps = (items: ReactElement[], gap: number) =>
    items.flatMap((item, index) =>
      index === 0 ? [item] : [<Spacer key={`gap-${String(item.key)}`} modifiers={[frame({ height: gap })]} />, item],
    );

  if (card.layout === "number") {
    const trend = card.bars.length > 0;
    if (small) {
      return root(card.url, cardFill, [
        name,
        big(card.value, "largeTitle"),
        trend
          ? null
          : card.caption
            ? line(card.caption, "caption", secondary, { lines: 2, key: "caption", hidden: true })
            : null,
        <Spacer key="push" />,
        trend ? bars(26, 9, 9, 5, false) : null,
        trend ? <Spacer key="after" modifiers={[frame({ height: 6 })]} /> : null,
        updated,
      ]);
    }
    const left = (
      <VStack
        key="left"
        alignment="leading"
        spacing={2}
        modifiers={[frame({ maxHeight: 10_000, alignment: "topLeading" })]}
      >
        {name}
        {big(card.value, large ? "largeTitle" : "title")}
        {card.caption
          ? line(card.caption, "footnote", secondary, { lines: trend ? 2 : 3, key: "caption", hidden: true })
          : null}
        <Spacer />
        {updated}
      </VStack>
    );
    if (!large) {
      return root(card.url, cardFill, [
        <HStack key="split" alignment="top" spacing={12} modifiers={[fill]}>
          {left}
          <Spacer minLength={0} />
          {trend ? (
            <VStack spacing={0} modifiers={[frame({ maxHeight: 10_000, alignment: "bottom" })]}>
              <Spacer minLength={0} />
              {bars(64, 12, 20, 3, true)}
            </VStack>
          ) : null}
        </HStack>,
      ]);
    }
    return root(card.url, cardFill, [
      name,
      big(card.value, "largeTitle"),
      card.caption ? line(card.caption, "body", secondary, { lines: 3, key: "caption", hidden: true }) : null,
      <Spacer key="push" />,
      trend ? bars(150, 24, 28, 12, true) : null,
      <Spacer key="after" modifiers={[frame({ height: 12 })]} />,
      updated,
    ]);
  }

  if (card.layout === "progress") {
    const caption =
      card.caption && !small ? (
        <VStack key="caption" alignment="leading" modifiers={[padding({ top: 6 })]}>
          {line(card.caption, large ? "body" : "footnote", secondary, { lines: large ? 4 : 1, hidden: true })}
        </VStack>
      ) : null;
    const amount = line(card.progress, small ? "footnote" : "subheadline", secondary, { key: "amount", hidden: true });
    const figures = small
      ? [big(card.percent, "title"), amount]
      : [
          <HStack key="figures" alignment="bottom" spacing={8}>
            {big(card.percent, large ? "largeTitle" : "title")}
            {amount}
            <Spacer minLength={0} />
          </HStack>,
        ];
    return root(card.url, cardFill, [
      name,
      <Spacer key="top" modifiers={[frame({ height: 4 })]} />,
      ...figures,
      <Spacer key="push" />,
      progress("bar"),
      caption,
      <Spacer key="after" modifiers={[frame({ height: 8 })]} />,
      updated,
    ]);
  }

  if (card.layout === "list") {
    const shown = card.rows.slice(0, small ? 3 : 4);
    return root(card.url, cardFill, [
      name,
      <Spacer key="top" modifiers={[frame({ height: 4 })]} />,
      <VStack key="rows" alignment="leading" spacing={0} modifiers={[wide]}>
        {gaps(
          shown.map((item) => row(item, large ? "body" : "footnote")),
          large ? 14 : 4,
        )}
      </VStack>,
      <Spacer key="push" />,
      updated,
    ]);
  }

  return root(card.url, cardFill, [
    name,
    <Spacer key="top" modifiers={[frame({ height: small ? 4 : 6 })]} />,
    line(card.text, large ? "title3" : small ? "subheadline" : "body", primary, {
      lines: large ? 9 : small ? 4 : 3,
      key: "text",
      hidden: true,
    }),
    <Spacer key="push" />,
    updated,
  ]);
}

const PREVIEW_PROPS: CustomWidgetProps = {
  kind: "customWidget",
  status: "ready",
  preview: true,
  dir: "",
  homeUrl: "openbot://widget",
  settingsUrl: "openbot://widget/custom-widgets",
  updatedLabel: "",
  empty: { title: "", detail: "" },
  gone: { title: "", detail: "" },
  newest: "",
  chosen: "",
  widgets: [
    {
      key: "preview",
      name: "",
      agent: "",
      server: "",
      layout: "number",
      value: "",
      caption: "",
      share: -1,
      progress: "",
      percent: "",
      bars: [],
      trend: "",
      rows: [],
      text: "",
      ink: "#5B3CC4",
      inkDark: "#B9A1FF",
      fill: "#EAE6F7",
      fillDark: "#3C364E",
      at: 0,
      created: 0,
      updated: "",
      url: "openbot://widget",
      refreshUrl: "",
      design: null,
    },
  ],
};

export const customWidget = createWidget<CustomWidgetProps, CustomWidgetChoice>(
  WIDGET_NAMES.customWidget,
  customWidgetLayout,
  withoutNulls(PREVIEW_PROPS),
);
