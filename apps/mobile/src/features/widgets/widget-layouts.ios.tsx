import {
  AccessoryWidgetBackground,
  Button,
  HStack,
  Image,
  Link,
  Spacer,
  Text,
  VStack,
  ZStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  background,
  clipShape,
  containerBackground,
  dynamicTypeSize,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  monospacedDigit,
  offset,
  padding,
  privacySensitive,
  resizable,
  shapes,
  widgetAccentedRenderingMode,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment, widgetsDirectory } from "expo-widgets";
import type { ReactElement } from "react";
import { customWidget } from "./custom-widget-layout.ios";
import { withoutNulls } from "./model/native-widget-props";
import type { WidgetAgent, WidgetProps, WidgetRoutine } from "./model/widget-props";
import { routineTimeline } from "./model/widget-props";
import type { WidgetKit, WidgetKitConfiguration } from "./widget-kit.types";
import { WIDGET_NAMES } from "./widget-kit.types";

type AgentChoice = { agent?: string };

function openBotWidget(props: WidgetProps, environment: WidgetEnvironment<AgentChoice>): ReactElement {
  "widget";
  const family = environment.widgetFamily ?? "systemMedium";
  const full = (environment.widgetRenderingMode ?? "fullColor") === "fullColor";
  const dark = environment.colorScheme === "dark";
  const primary = { type: "hierarchical", style: "primary" } as const;
  const secondary = { type: "hierarchical", style: "secondary" } as const;
  const orange = full ? (dark ? "#FF9F0A" : "#C25E00") : primary;
  const blue = full ? (dark ? "#0A84FF" : "#007AFF") : primary;
  const red = full ? (dark ? "#FF453A" : "#FF3B30") : primary;
  const green = full ? (dark ? "#30D158" : "#34C759") : primary;
  const tile = dark ? "#1C1C1E" : "#F0F0F3";
  const surface = dark ? "#0B0B0D" : "#FFFFFF";
  const cardBase = dark ? "#141416" : "#FFFFFF";
  const cardInk = full ? (dark ? "#FFFFFF" : "#141416") : primary;
  const cardSoft = full ? (dark ? "#D8D8DE" : "#3C3C43") : secondary;
  const cardAlert = full ? (dark ? "#FFA04D" : "#B35300") : primary;
  const accessory = family.indexOf("accessory") === 0;
  const big = family === "systemLarge" || family === "systemExtraLarge";
  const wide = family !== "systemSmall";
  const edge = 16;
  const groupedEdge = 11;
  const cardRadius = 14;
  const fill = frame({ maxWidth: 10_000, maxHeight: 10_000, alignment: "topLeading" });
  const bare = containerBackground("#00000000", "widget");
  const accessoryInset = padding({ ...environment.widgetContentMargins });
  const mix = (color: string, base: string, share: number) => {
    const channels = (hex: string) => {
      const digits = /^#?([0-9a-f]{6})/i.exec(hex)?.[1] ?? "0A84FF";
      return [0, 2, 4].map((index) => Number.parseInt(digits.slice(index, index + 2), 16));
    };
    const under = channels(base);
    return `#${channels(color)
      .map((value, index) =>
        Math.round(value * share + (under[index] ?? 0) * (1 - share))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
  };
  const wash = (color: string) => ({
    type: "linearGradient" as const,
    colors: dark
      ? [mix(color, cardBase, 0.6), mix(color, cardBase, 0.22)]
      : [mix(color, cardBase, 0.42), mix(color, cardBase, 0.18)],
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 1, y: 1 },
  });
  const root = (url: string, children: ReactElement | (ReactElement | null)[], inset = edge) => (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[
        fill,
        padding({ all: inset }),
        dynamicTypeSize({ max: "xxLarge" }),
        containerBackground(surface, "widget"),
        widgetURL(url),
      ]}
    >
      {children}
    </VStack>
  );
  const line = (
    value: string,
    style: "title2" | "title3" | "headline" | "subheadline" | "footnote" | "caption" | "caption2",
    color: typeof primary | typeof secondary | string,
    lines = 1,
    hidden = false,
  ) => (
    <Text
      modifiers={[
        font({
          textStyle: style,
          weight: style === "title2" || style === "title3" ? "bold" : style === "headline" ? "semibold" : undefined,
        }),
        foregroundStyle(color),
        lineLimit(lines),
        ...(hidden ? [privacySensitive()] : []),
      ]}
    >
      {value}
    </Text>
  );
  const ago = (at: number, color: typeof secondary | string) =>
    at <= 0 ? null : (
      <Text
        date={new Date(at)}
        dateStyle="relative"
        modifiers={[font({ textStyle: "caption2" }), foregroundStyle(color), lineLimit(1)]}
      />
    );
  const avatar = (item: { avatar: string; photo: boolean }, size: number) =>
    item.avatar ? (
      <Image
        uiImage={props.dir + item.avatar}
        modifiers={[
          resizable(),
          frame({ width: size, height: size }),
          widgetAccentedRenderingMode("desaturated"),
          ...(item.photo ? [clipShape("circle")] : []),
        ]}
      />
    ) : (
      <Image systemName="person.crop.circle.fill" size={size * 0.9} color={dark ? "#98989F" : "#8E8E93"} />
    );
  const peek = (item: { avatar: string; photo: boolean }, size: number, push: number) =>
    item.avatar ? (
      <Image
        uiImage={props.dir + item.avatar}
        modifiers={[
          resizable(),
          frame({ width: size, height: size }),
          widgetAccentedRenderingMode("desaturated"),
          ...(item.photo ? [clipShape("circle")] : []),
          offset({ x: Math.round(push * 0.7), y: push }),
        ]}
      />
    ) : (
      <Image
        systemName="person.crop.circle.fill"
        size={size * 0.9}
        color="#8E8E93"
        modifiers={[offset({ x: Math.round(push * 0.7), y: push })]}
      />
    );
  const symbol = (
    name:
      | "exclamationmark.circle.fill"
      | "checkmark.circle.fill"
      | "circle.fill"
      | "clock"
      | "xmark.octagon.fill"
      | "bubble.left.fill"
      | "lock.fill"
      | "person.crop.circle",
    color: typeof primary | typeof secondary | string,
    size: number,
  ) => <Image systemName={name} size={size} modifiers={[foregroundStyle(color)]} />;
  const card = (
    key: string,
    color: string,
    picture: ReactElement,
    content: (ReactElement | null)[],
    shape: ReturnType<typeof frame>,
  ) => (
    <ZStack
      key={key}
      alignment="bottomTrailing"
      modifiers={[
        shape,
        background(full ? wash(color) : "#8080802E", shapes.roundedRectangle({ cornerRadius: cardRadius })),
        clipShape("roundedRectangle", cardRadius),
      ]}
    >
      {picture}
      <VStack alignment="leading" spacing={2} modifiers={[fill, padding({ all: 12 })]}>
        {content}
      </VStack>
    </ZStack>
  );
  const soloCard = (url: string, color: string, picture: ReactElement, content: (ReactElement | null)[]) => (
    <ZStack
      alignment="bottomTrailing"
      modifiers={[
        fill,
        dynamicTypeSize({ max: "xxLarge" }),
        containerBackground(wash(color), "widget"),
        widgetURL(url),
      ]}
    >
      {picture}
      <VStack alignment="leading" spacing={2} modifiers={[fill, padding({ all: edge })]}>
        {content}
      </VStack>
    </ZStack>
  );
  const halfCard = frame({ maxWidth: 10_000, maxHeight: 10_000, alignment: "topLeading" });
  const topCard = (height: number) =>
    frame({ maxWidth: 10_000, minHeight: height, maxHeight: height, alignment: "topLeading" });
  const spread = (items: ReactElement[], gap: number, prefix: string) =>
    items.flatMap((item, index) =>
      index === 0 ? [item] : [<Spacer key={`${prefix}-${String(item.key)}`} minLength={gap} />, item],
    );
  const stateTint = (agent: WidgetAgent) =>
    agent.state === "waiting" ? orange : agent.state === "working" ? blue : secondary;
  const name = (agent: WidgetAgent, server: boolean) =>
    server && agent.server ? `${agent.name} · ${agent.server}` : agent.name;
  const row = (
    agent: WidgetAgent,
    options: { label?: boolean; text?: number; server?: boolean; time?: boolean; size?: number },
  ) => (
    <Link key={agent.key} destination={agent.url}>
      <HStack alignment="top" spacing={10}>
        {avatar(agent, options.size ?? 30)}
        <VStack alignment="leading" spacing={1}>
          <HStack spacing={6}>
            {line(name(agent, options.server ?? true), "subheadline", primary)}
            <Spacer />
            {options.time ? ago(agent.at, secondary) : null}
          </HStack>
          {options.label ? line(agent.label, "caption", stateTint(agent)) : null}
          {options.text
            ? agent.state === "working" && !options.label
              ? line(agent.text ? `${agent.label} · ${agent.text}` : agent.label, "footnote", blue, 1, true)
              : line(agent.text, "footnote", secondary, options.text, true)
            : null}
        </VStack>
        <Spacer />
      </HStack>
    </Link>
  );
  const updated = () => line(props.updated, "caption2", secondary);
  const notice = () =>
    props.notice ? (
      <VStack alignment="leading" spacing={4} modifiers={[fill]}>
        {symbol(props.status === "locked" ? "lock.fill" : "person.crop.circle", secondary, accessory ? 14 : 22)}
        {line(props.notice.title, "headline", primary, 2)}
        {accessory || family === "systemSmall" ? null : line(props.notice.detail, "footnote", secondary, 3)}
      </VStack>
    ) : null;

  if (!props?.kind) return root("openbot://widget", [symbol("bubble.left.fill", secondary, 28)]);
  if (props.notice) {
    if (family === "accessoryInline") return <Text modifiers={[bare]}>{props.notice.title}</Text>;
    if (family === "accessoryCircular") {
      return (
        <ZStack modifiers={[accessoryInset, bare, widgetURL(props.homeUrl)]}>
          <AccessoryWidgetBackground />
          {symbol("lock.fill", primary, 20)}
        </ZStack>
      );
    }
    return root(props.homeUrl, [notice()], accessory ? 0 : edge);
  }

  if (props.kind === "agentActions") {
    const agent = props.agent;
    if (!agent) {
      return root(props.chooseUrl, [
        <VStack key="choose" alignment="leading" spacing={4} modifiers={[fill]}>
          {symbol("person.crop.circle", secondary, 22)}
          <Spacer />
          {line(props.choose.title, "headline", primary, 2)}
          {props.choose.detail ? line(props.choose.detail, "footnote", secondary, 2) : null}
        </VStack>,
      ]);
    }
    const glass = full ? (dark ? "#FFFFFF26" : "#FFFFFFA6") : "#8080802E";
    const grow = (limit: number) => frame({ maxWidth: limit, maxHeight: limit });
    const control = wide ? 56 : 62;
    const circle = (name: "camera" | "photo" | "mic" | "waveform", label: string, size: number) => (
      <ZStack modifiers={[grow(size), background(glass, shapes.circle()), accessibilityLabel(label)]}>
        <Image systemName={name} size={21} modifiers={[foregroundStyle(cardInk)]} />
      </ZStack>
    );
    const link = (key: string, url: string, name: "camera" | "photo" | "mic", label: string) => (
      <Link key={key} destination={url}>
        {circle(name, label, control)}
      </Link>
    );
    const tap = (key: string, url: string, name: "mic" | "waveform", label: string) => (
      <Button key={key} target={url}>
        {circle(name, label, control)}
      </Button>
    );
    const talk = tap("voice", agent.voiceUrl, "waveform", props.voice);
    if (!wide) {
      return soloCard(agent.askUrl, agent.color, peek(agent, 112, 26), [
        <HStack key="buttons" spacing={14} modifiers={[frame({ maxWidth: 10_000, maxHeight: control })]}>
          {tap("dictate", agent.dictateUrl, "mic", props.dictate)}
          {talk}
        </HStack>,
        <Spacer key="push" />,
        <VStack key="name" alignment="leading" spacing={0} modifiers={[padding({ trailing: 70 })]}>
          {line(agent.name, "headline", cardInk, 2)}
        </VStack>,
      ]);
    }
    return soloCard(agent.askUrl, agent.color, peek(agent, 120, 26), [
      <VStack key="actions" alignment="leading" spacing={0} modifiers={[fill]}>
        <Link destination={agent.askUrl}>
          <HStack
            modifiers={[
              padding({ horizontal: 18 }),
              frame({ maxWidth: 10_000, maxHeight: 64, alignment: "leading" }),
              background(glass, shapes.capsule()),
            ]}
          >
            <Text modifiers={[font({ textStyle: "title3" }), foregroundStyle(cardSoft), lineLimit(1)]}>
              {agent.ask}
            </Text>
            <Spacer />
          </HStack>
        </Link>
        <Spacer minLength={10} />
        <HStack
          spacing={8}
          modifiers={[frame({ maxWidth: 10_000, maxHeight: control, alignment: "leading" }), padding({ trailing: 90 })]}
        >
          {link("camera", agent.cameraUrl, "camera", props.camera)}
          {link("photos", agent.photosUrl, "photo", props.photos)}
          {link("dictate", agent.dictateUrl, "mic", props.dictate)}
          {talk}
        </HStack>
      </VStack>,
    ]);
  }

  if (props.kind === "needsYou") {
    const agents = props.agents;
    const first = agents[0];
    if (family === "accessoryInline") {
      return (
        <HStack modifiers={[accessoryInset, bare, widgetURL(first?.url ?? props.homeUrl)]}>
          <Image systemName={first ? "exclamationmark.circle.fill" : "checkmark.circle.fill"} />
          <Text>{first ? props.inline : props.clear}</Text>
        </HStack>
      );
    }
    if (family === "accessoryCircular") {
      return (
        <ZStack modifiers={[accessoryInset, bare, widgetURL(first?.url ?? props.homeUrl)]}>
          <AccessoryWidgetBackground />
          <VStack spacing={1}>
            {symbol(first ? "exclamationmark.circle.fill" : "checkmark.circle.fill", primary, 16)}
            <Text modifiers={[font({ size: 20, weight: "bold", design: "rounded" }), monospacedDigit()]}>
              {String(agents.length)}
            </Text>
          </VStack>
        </ZStack>
      );
    }
    if (family === "accessoryRectangular") {
      return (
        <VStack
          alignment="leading"
          spacing={1}
          modifiers={[fill, accessoryInset, bare, widgetURL(first?.url ?? props.homeUrl)]}
        >
          <HStack spacing={4}>
            {symbol(first ? "exclamationmark.circle.fill" : "checkmark.circle.fill", primary, 13)}
            {line(first ? props.inline : props.clear, "headline", primary)}
          </HStack>
          {first
            ? agents.slice(0, 2).map((agent) => (
                <Text key={agent.key} modifiers={[font({ textStyle: "footnote" }), lineLimit(1)]}>
                  {`${agent.name}: ${agent.label}`}
                </Text>
              ))
            : line(props.clearDetail, "footnote", primary, 2)}
        </VStack>
      );
    }
    if (!first) {
      return root(props.homeUrl, [
        <VStack key="clear" alignment="leading" spacing={4} modifiers={[fill]}>
          <HStack spacing={6}>
            {symbol("checkmark.circle.fill", green, 16)}
            {line(props.clear, "headline", primary)}
            <Spacer />
            {wide ? updated() : null}
          </HStack>
          <Spacer />
          {line(props.clearDetail, wide ? "title3" : "subheadline", primary, 3)}
          {wide ? null : updated()}
        </VStack>,
      ]);
    }
    const title = agents.length > 1 ? `${props.title} · ${agents.length}` : props.title;
    const heading = (
      <HStack key="heading" spacing={4} modifiers={[padding({ bottom: 6 })]}>
        {symbol("exclamationmark.circle.fill", cardAlert, 13)}
        {line(title, "caption", cardAlert)}
      </HStack>
    );
    const state = (
      <HStack key="state" spacing={0}>
        {line(first.label, "caption", cardAlert)}
        {first.server ? line(` · ${first.server}`, "caption", cardSoft) : null}
      </HStack>
    );
    if (!wide) {
      return soloCard(first.url, first.color, peek(first, 100, 30), [
        heading,
        line(first.name, "title3", cardInk),
        state,
        line(first.text, "caption", cardSoft, 2, true),
        <Spacer key="end" />,
      ]);
    }
    const others = agents.slice(1, 3);
    if (big) {
      return root(
        first.url,
        [
          card(
            "first",
            first.color,
            peek(first, 120, 26),
            [
              heading,
              line(first.name, "title2", cardInk),
              state,
              <VStack key="text" alignment="leading" modifiers={[padding({ top: 4, trailing: 96 })]}>
                {line(first.text, "footnote", cardSoft, 3, true)}
              </VStack>,
            ],
            topCard(158),
          ),
          <VStack key="others" alignment="leading" spacing={0} modifiers={[fill, padding({ top: 12, horizontal: 5 })]}>
            {spread(
              agents.slice(1, 5).map((agent) => row(agent, { label: true, text: 1, time: false })),
              10,
              "gap",
            )}
            <Spacer />
          </VStack>,
        ],
        groupedEdge,
      );
    }
    const hero = card(
      "first",
      first.color,
      peek(first, 84, 24),
      [
        heading,
        line(first.name, "title3", cardInk),
        state,
        <VStack key="text" alignment="leading" modifiers={[padding({ top: 2, trailing: others.length ? 30 : 76 })]}>
          {line(first.text, "footnote", cardSoft, 2, true)}
        </VStack>,
      ],
      halfCard,
    );
    if (others.length === 0) return root(first.url, [hero], groupedEdge);
    return root(
      first.url,
      [
        <HStack key="split" alignment="top" spacing={12} modifiers={[fill]}>
          {hero}
          <VStack alignment="leading" spacing={0} modifiers={[halfCard, padding({ vertical: 4 })]}>
            {spread(
              others.map((agent) => row(agent, { label: true, server: false, size: 28 })),
              10,
              "gap",
            )}
            <Spacer />
            {props.more ? line(props.more, "caption", secondary) : null}
          </VStack>
        </HStack>,
      ],
      groupedEdge,
    );
  }

  if (props.kind === "favoriteAgents") {
    const agents = props.agents;
    const first = agents[0];
    if (!first) return root(props.homeUrl, [line(props.empty, "footnote", secondary, 4)]);
    const chosen = agents.find((agent) => agent.key === environment.configuration?.agent) ?? first;
    const tint = (agent: WidgetAgent) =>
      agent.state === "waiting" ? orange : agent.state === "working" ? blue : secondary;
    if (family === "accessoryCircular" || family === "accessoryInline") {
      return (
        <ZStack modifiers={[bare, widgetURL(chosen.url)]}>
          <AccessoryWidgetBackground />
          {avatar(chosen, 50)}
        </ZStack>
      );
    }
    if (!wide) {
      return root(chosen.url, [
        <VStack key="one" alignment="leading" spacing={2} modifiers={[fill]}>
          {avatar(chosen, 46)}
          <Spacer />
          {line(chosen.name, "title3", primary)}
          <HStack spacing={5}>
            {symbol("circle.fill", tint(chosen), 8)}
            {line(chosen.label, "caption", tint(chosen))}
          </HStack>
          {line(chosen.text, "caption", secondary, 2, true)}
        </VStack>,
      ]);
    }
    const perRow = 2;
    const rows = big ? 4 : 2;
    const cell = (agent: WidgetAgent) => (
      <Link key={agent.key} destination={agent.url}>
        <HStack spacing={8}>
          {avatar(agent, 30)}
          <VStack alignment="leading" spacing={0}>
            {line(agent.name, "subheadline", primary)}
            <HStack spacing={4}>
              {agent.state === "idle" ? null : symbol("circle.fill", tint(agent), 7)}
              {line(agent.label, "caption", tint(agent))}
            </HStack>
          </VStack>
          <Spacer />
        </HStack>
      </Link>
    );
    return root(props.homeUrl, [
      <VStack key="grid" alignment="leading" spacing={big ? 14 : 10} modifiers={[fill]}>
        <HStack>
          {line(props.title, "headline", primary)}
          <Spacer />
          {updated()}
        </HStack>
        <Spacer />
        {Array.from({ length: rows }, (_, index) => agents.slice(index * perRow, (index + 1) * perRow))
          .filter((chunk) => chunk.length > 0)
          .map((chunk) => (
            <HStack key={chunk[0]?.key ?? "row"} spacing={12}>
              {chunk.map(cell)}
              {chunk.length < perRow ? <Spacer /> : null}
            </HStack>
          ))}
        <Spacer />
      </VStack>,
    ]);
  }

  if (props.kind === "recentChats") {
    const agents = props.agents;
    const header = (
      <HStack spacing={6}>
        {symbol("bubble.left.fill", secondary, 14)}
        {line(props.title, "headline", primary)}
        <Spacer />
        {updated()}
      </HStack>
    );
    if (agents.length === 0) {
      return root(props.homeUrl, [
        <VStack key="empty" alignment="leading" spacing={6} modifiers={[fill]}>
          {header}
          <Spacer />
          {line(props.empty, "footnote", secondary, 3)}
        </VStack>,
      ]);
    }
    const rows = big ? 5 : 2;
    const chat = (agent: WidgetAgent) => (
      <Link key={agent.key} destination={agent.url}>
        <HStack alignment="top" spacing={10}>
          {avatar(agent, 30)}
          <VStack alignment="leading" spacing={1}>
            <HStack spacing={6}>
              {line(agent.server ? `${agent.name} · ${agent.server}` : agent.name, "subheadline", primary)}
              <Spacer />
              {agent.at <= 0 ? null : (
                <Text
                  date={new Date(agent.at)}
                  dateStyle="relative"
                  modifiers={[font({ textStyle: "caption2" }), foregroundStyle(secondary), lineLimit(1)]}
                />
              )}
            </HStack>
            {agent.state === "working"
              ? line(agent.text ? `${agent.label} · ${agent.text}` : agent.label, "footnote", blue, 1, true)
              : line(agent.text, "footnote", secondary, 2, true)}
          </VStack>
        </HStack>
      </Link>
    );
    const gapLength = big ? 8 : 6;
    return root(props.homeUrl, [
      <VStack key="chats" alignment="leading" spacing={0} modifiers={[fill]}>
        {header}
        {agents
          .slice(0, rows)
          .flatMap((agent) => [<Spacer key={`gap-${agent.key}`} minLength={gapLength} />, chat(agent)])}
      </VStack>,
    ]);
  }

  const routines = props.routines;
  const next: WidgetRoutine | undefined = routines[0];
  if (family === "accessoryRectangular" || family === "accessoryInline" || family === "accessoryCircular") {
    return (
      <VStack
        alignment="leading"
        spacing={1}
        modifiers={[fill, accessoryInset, bare, widgetURL(next?.url ?? props.homeUrl)]}
      >
        <HStack spacing={4}>
          {symbol("clock", primary, 12)}
          {line(props.next, "caption", primary)}
        </HStack>
        {next ? line(next.name, "headline", primary) : line(props.empty, "footnote", primary, 2)}
        {next ? line(`${next.day ? `${next.day} ` : ""}${next.time} · ${next.owner}`, "footnote", primary) : null}
      </VStack>
    );
  }
  const failed = props.failed ? (
    <Link key="failed" destination={props.failedUrl}>
      <HStack
        spacing={8}
        modifiers={[
          padding({ all: 8 }),
          frame({ maxWidth: 10_000, alignment: "leading" }),
          background(tile, shapes.roundedRectangle({ cornerRadius: 10 })),
        ]}
      >
        {symbol("xmark.octagon.fill", red, 14)}
        {line(props.failed, "caption", primary)}
      </HStack>
    </Link>
  ) : null;
  if (!next) {
    return root(props.homeUrl, [
      <VStack key="none" alignment="leading" spacing={6} modifiers={[fill]}>
        <HStack spacing={6}>
          {symbol("clock", blue, 15)}
          {line(props.title, "headline", primary)}
        </HStack>
        <Spacer />
        {line(props.empty, "footnote", secondary, 3)}
        <Spacer />
        {wide ? failed : null}
      </VStack>,
    ]);
  }
  const clock = (size: number) => (
    <Text
      key="time"
      modifiers={[
        font({ size, weight: "bold", design: "rounded" }),
        foregroundStyle(cardInk),
        monospacedDigit(),
        lineLimit(1),
      ]}
    >
      {next.time}
    </Text>
  );
  const nextContent = (trailing: number) => [
    line(next.day ? `${props.next} · ${next.day}` : props.next, "caption", cardSoft),
    clock(34),
    <Text
      key="in"
      date={new Date(next.at)}
      dateStyle="relative"
      modifiers={[font({ textStyle: "caption" }), foregroundStyle(cardAlert), lineLimit(1)]}
    />,
    <Spacer key="push" />,
    <VStack key="name" alignment="leading" spacing={0} modifiers={[padding({ trailing })]}>
      {line(next.name, "subheadline", cardInk, 2)}
      {line(next.owner, "caption", cardSoft)}
    </VStack>,
  ];
  if (!wide) return soloCard(next.url, next.color, peek(next, 88, 26), nextContent(40));
  const later = (routine: WidgetRoutine) => (
    <Link key={routine.key} destination={routine.url}>
      <HStack spacing={8}>
        {avatar(routine, 26)}
        <VStack alignment="leading" spacing={0}>
          <Text modifiers={[font({ textStyle: "subheadline", weight: "semibold" }), monospacedDigit(), lineLimit(1)]}>
            {routine.day ? `${routine.day} ${routine.time}` : routine.time}
          </Text>
          {line(routine.name, "caption", secondary)}
        </VStack>
        <Spacer />
      </HStack>
    </Link>
  );
  if (big) {
    return root(
      next.url,
      [
        card("next", next.color, peek(next, 112, 26), nextContent(96), topCard(156)),
        <VStack key="later" alignment="leading" spacing={0} modifiers={[fill, padding({ top: 12, horizontal: 5 })]}>
          {spread(routines.slice(1, failed ? 4 : 5).map(later), 10, "gap")}
          <Spacer />
          {failed}
        </VStack>,
      ],
      groupedEdge,
    );
  }
  const side = routines.slice(1, failed ? 2 : 3).map(later);
  return root(
    next.url,
    [
      <HStack key="split" alignment="top" spacing={12} modifiers={[fill]}>
        {card("next", next.color, peek(next, 80, 22), nextContent(30), halfCard)}
        <VStack alignment="leading" spacing={0} modifiers={[halfCard, padding({ vertical: 4 })]}>
          {spread(side, 10, "gap")}
          <Spacer />
          {failed}
        </VStack>
      </HStack>,
    ],
    groupedEdge,
  );
}

const needsYou = createWidget(WIDGET_NAMES.needsYou, openBotWidget);
const favoriteAgents = createWidget(WIDGET_NAMES.favoriteAgents, openBotWidget);
const recentChats = createWidget(WIDGET_NAMES.recentChats, openBotWidget);
const routines = createWidget(WIDGET_NAMES.routines, openBotWidget);
const agentActions = createWidget(WIDGET_NAMES.agentActions, openBotWidget);

export const nativeWidgets: WidgetKit = {
  dir: widgetsDirectory ?? "",
  update(set, now) {
    if (set.needsYou) needsYou.updateSnapshot(set.needsYou);
    if (set.favoriteAgents) favoriteAgents.updateSnapshot(set.favoriteAgents);
    if (set.recentChats) recentChats.updateSnapshot(set.recentChats);
    if (set.routines) routines.updateTimeline(routineTimeline(set.routines, now));
    if (set.agentActions) agentActions.updateSnapshot(set.agentActions);
  },
  configure(options: WidgetKitConfiguration) {
    favoriteAgents.setConfigurationParameterEnum("agent", options.agents);
  },
  updateCustom(props) {
    customWidget.updateSnapshot(withoutNulls(props));
  },
  configureCustom(options) {
    customWidget.setConfigurationParameterEnum("widget", options);
  },
};
