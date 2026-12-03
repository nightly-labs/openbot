import { AccessoryWidgetBackground, HStack, Image, Link, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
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
  const orange = full ? (dark ? "#FF9F0A" : "#FF9500") : primary;
  const blue = full ? (dark ? "#0A84FF" : "#007AFF") : primary;
  const red = full ? (dark ? "#FF453A" : "#FF3B30") : primary;
  const green = full ? (dark ? "#30D158" : "#34C759") : primary;
  const tile = dark ? "#2C2C2E" : "#ECECF0";
  const surface = dark ? "#1C1C1E" : "#FFFFFF";
  const accessory = family.indexOf("accessory") === 0;
  const big = family === "systemLarge" || family === "systemExtraLarge";
  const wide = family !== "systemSmall";
  const fill = frame({ maxWidth: 10_000, maxHeight: 10_000, alignment: "topLeading" });
  const bare = containerBackground("#00000000", "widget");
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
  const root = (url: string, children: ReactElement | (ReactElement | null)[]) => (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[fill, dynamicTypeSize({ max: "xxLarge" }), containerBackground(surface, "widget"), widgetURL(url)]}
    >
      {children}
    </VStack>
  );
  const line = (
    value: string,
    style: "title3" | "headline" | "subheadline" | "footnote" | "caption" | "caption2",
    color: typeof primary | typeof secondary | string,
    lines = 1,
    hidden = false,
  ) => (
    <Text
      modifiers={[
        font({ textStyle: style, weight: style === "headline" || style === "title3" ? "semibold" : undefined }),
        foregroundStyle(color),
        lineLimit(lines),
        ...(hidden ? [privacySensitive()] : []),
      ]}
    >
      {value}
    </Text>
  );
  const avatar = (agent: { avatar: string; photo: boolean }, size: number) =>
    agent.avatar ? (
      <Image
        uiImage={props.dir + agent.avatar}
        modifiers={[
          resizable(),
          frame({ width: size, height: size }),
          widgetAccentedRenderingMode("desaturated"),
          ...(agent.photo ? [clipShape("circle")] : []),
        ]}
      />
    ) : (
      <Image systemName="person.crop.circle.fill" size={size * 0.9} color={dark ? "#98989F" : "#8E8E93"} />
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
        <ZStack modifiers={[bare, widgetURL(props.homeUrl)]}>
          <AccessoryWidgetBackground />
          {symbol("lock.fill", primary, 20)}
        </ZStack>
      );
    }
    return root(props.homeUrl, [notice()]);
  }

  if (props.kind === "needsYou") {
    const agents = props.agents;
    const first = agents[0];
    if (family === "accessoryInline") {
      return (
        <HStack modifiers={[bare, widgetURL(first?.url ?? props.homeUrl)]}>
          <Image systemName={first ? "exclamationmark.circle.fill" : "checkmark.circle.fill"} />
          <Text>{first ? props.inline : props.clear}</Text>
        </HStack>
      );
    }
    if (family === "accessoryCircular") {
      return (
        <ZStack modifiers={[bare, widgetURL(first?.url ?? props.homeUrl)]}>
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
        <VStack alignment="leading" spacing={1} modifiers={[fill, bare, widgetURL(first?.url ?? props.homeUrl)]}>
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
    const header = (
      <HStack spacing={6}>
        {symbol(first ? "exclamationmark.circle.fill" : "checkmark.circle.fill", first ? orange : green, 16)}
        {line(first ? props.title : props.clear, "headline", first ? orange : primary)}
        {first && wide ? line(String(agents.length), "headline", secondary) : null}
        <Spacer />
        {wide ? updated() : null}
      </HStack>
    );
    if (!first) {
      return root(props.homeUrl, [
        <VStack key="clear" alignment="leading" spacing={4} modifiers={[fill]}>
          {header}
          <Spacer />
          {line(props.clearDetail, wide ? "title3" : "subheadline", primary, 3)}
          {wide ? null : updated()}
        </VStack>,
      ]);
    }
    if (!wide) {
      const base = "#1C1C1E";
      const white = full ? "#FFFFFF" : primary;
      const soft = full ? "#D8D8DE" : secondary;
      const alert = full ? "#FF9F0A" : primary;
      return (
        <ZStack
          alignment="bottomTrailing"
          modifiers={[
            fill,
            dynamicTypeSize({ max: "xxLarge" }),
            containerBackground(
              {
                type: "linearGradient",
                colors: [mix(first.color, base, 0.6), mix(first.color, base, 0.2)],
                startPoint: { x: 0, y: 0 },
                endPoint: { x: 1, y: 1 },
              },
              "widget",
            ),
            widgetURL(first.url),
          ]}
        >
          {first.avatar ? (
            <Image
              uiImage={props.dir + first.avatar}
              modifiers={[
                resizable(),
                frame({ width: 100, height: 100 }),
                widgetAccentedRenderingMode("desaturated"),
                ...(first.photo ? [clipShape("circle")] : []),
                offset({ x: 30, y: 30 }),
              ]}
            />
          ) : (
            <Image
              systemName="person.crop.circle.fill"
              size={92}
              color="#8E8E93"
              modifiers={[offset({ x: 30, y: 30 })]}
            />
          )}
          <VStack alignment="leading" spacing={2} modifiers={[fill]}>
            <HStack spacing={4} modifiers={[padding({ bottom: 6 })]}>
              {symbol("exclamationmark.circle.fill", alert, 13)}
              {line(agents.length > 1 ? `${props.title} · ${agents.length}` : props.title, "caption", alert)}
            </HStack>
            <Text modifiers={[font({ textStyle: "title3", weight: "bold" }), foregroundStyle(white), lineLimit(1)]}>
              {first.name}
            </Text>
            <HStack spacing={0}>
              {line(first.label, "caption", alert)}
              {first.server ? line(` · ${first.server}`, "caption", soft) : null}
            </HStack>
            {line(first.text, "caption", soft, 2, true)}
            <Spacer />
          </VStack>
        </ZStack>
      );
    }
    const rows = big ? 5 : agents.length > 2 ? 2 : agents.length;
    return root(props.homeUrl, [
      <VStack key="list" alignment="leading" spacing={big ? 10 : 6} modifiers={[fill]}>
        {header}
        {agents.slice(0, rows).map((agent) => (
          <Link key={agent.key} destination={agent.url}>
            <HStack spacing={8}>
              {avatar(agent, big ? 32 : 26)}
              <VStack alignment="leading" spacing={0}>
                {line(agent.server ? `${agent.name} · ${agent.server}` : agent.name, "subheadline", primary)}
                {line(agent.text, "footnote", secondary, big ? 2 : 1, true)}
              </VStack>
              <Spacer />
              {line(agent.label, "caption", orange)}
            </HStack>
          </Link>
        ))}
        {!big && agents.length > rows ? line(props.more, "caption", secondary) : null}
      </VStack>,
    ]);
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
    const attention = (
      <Link key="attention" destination={props.attentionUrl}>
        <HStack
          spacing={8}
          modifiers={[
            padding({ all: 10 }),
            frame({ maxWidth: 10_000, alignment: "leading" }),
            background(tile, shapes.roundedRectangle({ cornerRadius: 12 })),
          ]}
        >
          {agents.some((agent) => agent.state === "waiting")
            ? symbol("exclamationmark.circle.fill", orange, 16)
            : symbol("checkmark.circle.fill", green, 16)}
          {line(props.attention, "footnote", primary, 2)}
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
        {big ? attention : null}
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
              ? line(agent.text ? `${agent.label} · ${agent.text}` : agent.label, "footnote", blue)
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
      <VStack alignment="leading" spacing={1} modifiers={[fill, bare, widgetURL(next?.url ?? props.homeUrl)]}>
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
    <Link destination={props.failedUrl}>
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
  if (!wide) {
    return root(next.url, [
      <VStack key="next" alignment="leading" spacing={1} modifiers={[fill]}>
        <HStack spacing={5}>
          {symbol("clock", blue, 14)}
          {line(props.next, "caption", secondary)}
        </HStack>
        <Spacer />
        <Text modifiers={[font({ size: 34, weight: "bold", design: "rounded" }), monospacedDigit(), lineLimit(1)]}>
          {next.time}
        </Text>
        <Text
          date={new Date(next.at)}
          dateStyle="relative"
          modifiers={[font({ textStyle: "caption" }), foregroundStyle(secondary), lineLimit(1)]}
        />
        {line(next.name, "subheadline", primary, 2)}
        <HStack spacing={5}>
          {avatar(next, 16)}
          {line(next.owner, "caption", secondary)}
        </HStack>
      </VStack>,
    ]);
  }
  const shownRoutines = routines.slice(0, big ? 6 : failed ? 2 : 3);
  return root(props.homeUrl, [
    <VStack key="list" alignment="leading" spacing={8} modifiers={[fill]}>
      <HStack spacing={6}>
        {symbol("clock", blue, 15)}
        {line(props.title, "headline", primary)}
        <Spacer />
        {updated()}
      </HStack>
      {shownRoutines.map((routine) => (
        <Link key={routine.key} destination={routine.url}>
          <HStack spacing={10}>
            <VStack alignment="leading" spacing={0} modifiers={[frame({ width: 58, alignment: "leading" })]}>
              <Text
                modifiers={[font({ textStyle: "subheadline", weight: "semibold" }), monospacedDigit(), lineLimit(1)]}
              >
                {routine.time}
              </Text>
              {routine.day ? line(routine.day, "caption2", secondary) : null}
            </VStack>
            {avatar(routine, 22)}
            <VStack alignment="leading" spacing={0}>
              {line(routine.name, "subheadline", primary)}
              {line(routine.owner, "caption2", secondary)}
            </VStack>
            <Spacer />
          </HStack>
        </Link>
      ))}
      <Spacer />
      {failed}
    </VStack>,
  ]);
}

const needsYou = createWidget(WIDGET_NAMES.needsYou, openBotWidget);
const favoriteAgents = createWidget(WIDGET_NAMES.favoriteAgents, openBotWidget);
const recentChats = createWidget(WIDGET_NAMES.recentChats, openBotWidget);
const routines = createWidget(WIDGET_NAMES.routines, openBotWidget);

export const nativeWidgets: WidgetKit = {
  dir: widgetsDirectory ?? "",
  update(set, now) {
    needsYou.updateSnapshot(set.needsYou);
    favoriteAgents.updateSnapshot(set.favoriteAgents);
    recentChats.updateSnapshot(set.recentChats);
    routines.updateTimeline(routineTimeline(set.routines, now));
  },
  configure(options: WidgetKitConfiguration) {
    favoriteAgents.setConfigurationParameterEnum("agent", options.agents);
  },
};
