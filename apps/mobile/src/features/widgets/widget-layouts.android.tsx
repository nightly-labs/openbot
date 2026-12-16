import { Box, Column, Image, LazyColumn, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  size,
  width,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget, type WidgetEnvironment, widgetsDirectory } from "expo-widgets";
import type { ReactElement } from "react";
import { customWidget } from "./custom-widget-layout.android";
import { withoutNulls } from "./model/native-widget-props";
import type { WidgetAgent, WidgetProps, WidgetRoutine } from "./model/widget-props";
import { WIDGET_NAMES, type WidgetKit } from "./widget-kit.types";

function openBotWidget(
  props: Exclude<WidgetProps, { kind: "agentActions" }>,
  environment: WidgetEnvironment,
): ReactElement {
  "widget";
  const dark = environment.colorScheme === "dark";
  const widthDp = environment.widgetSize?.width ?? 276;
  const heightDp = environment.widgetSize?.height ?? 220;
  const narrow = widthDp < 200;
  const short = heightDp < 150;
  const tall = heightDp >= 300;
  const edge = 14;
  const groupedEdge = 10;
  const surface = dark ? "#0E0E11" : "#FCFCFC";
  const tile = dark ? "#1E1E22" : "#F0F0F3";
  const primary = dark ? "#FFFFFF" : "#141414";
  const secondary = dark ? "#A1A1AA" : "#69696E";
  const orange = dark ? "#FFA04D" : "#C25E00";
  const blue = dark ? "#8AB4F8" : "#1A73E8";
  const red = dark ? "#F28B82" : "#D93025";
  const green = dark ? "#81C995" : "#188038";
  const cardInk = dark ? "#FFFFFF" : "#141416";
  const cardSoft = dark ? "#D8D8DE" : "#3C3C43";
  const cardAlert = dark ? "#FFA04D" : "#B35300";
  const open = (url: string) => ({ $type: "widgetURL", url });
  const mix = (color: string, base: string, share: number) => {
    const channels = (hex: string) => {
      const digits = /^#?([0-9a-f]{6})/i.exec(hex)?.[1] ?? "1A73E8";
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
  const cardColor = (color: string) => (dark ? mix(color, "#141416", 0.45) : mix(color, "#FFFFFF", 0.3));

  const text = (
    value: string,
    sizeSp: number,
    color: string,
    lines = 1,
    weight: "normal" | "500" | "bold" = "normal",
  ) => (
    <Text color={color} maxLines={lines} style={{ fontSize: sizeSp, fontWeight: weight }}>
      {value}
    </Text>
  );
  const dot = (color: string, dp: number) => (
    <Box modifiers={[size(dp, dp), background(color), cornerRadius(dp / 2)]}>{null}</Box>
  );
  const gap = (dp: number) => <Spacer modifiers={[height(dp), width(dp)]} />;
  const avatar = (item: { avatar: string; photo: boolean }, dp: number, fallback: string) =>
    item.avatar ? (
      <Image
        source={{ uri: props.dir + item.avatar }}
        contentScale="crop"
        modifiers={item.photo ? [size(dp, dp), cornerRadius(dp / 2)] : [size(dp, dp)]}
      />
    ) : (
      dot(fallback, dp)
    );
  const root = (url: string, children: (ReactElement | null)[], inset = edge) => (
    <Box
      contentAlignment="topStart"
      modifiers={[fillMaxSize(), background(surface), cornerRadius(24), paddingAll(inset), open(url)]}
    >
      {children}
    </Box>
  );
  const bottom = (children: (ReactElement | null)[]) => (
    <Column key="bottom" verticalAlignment="bottom" modifiers={[fillMaxSize()]}>
      {children}
    </Column>
  );
  const picture = (item: { avatar: string; photo: boolean; corner: string }, dp: number) => (
    <Box key="picture" contentAlignment="bottomEnd" modifiers={[fillMaxSize()]}>
      {item.corner ? (
        <Image source={{ uri: props.dir + item.corner }} contentScale="crop" modifiers={[size(dp, dp)]} />
      ) : item.avatar ? (
        avatar(item, Math.round(dp * 0.8), cardSoft)
      ) : null}
    </Box>
  );
  const card = (
    key: string,
    url: string,
    color: string,
    item: { avatar: string; photo: boolean; corner: string },
    pictureDp: number,
    content: (ReactElement | null)[],
    shape: ReturnType<typeof fillMaxWidth>[],
  ) => (
    <Box
      key={key}
      contentAlignment="topStart"
      modifiers={[...shape, background(cardColor(color)), cornerRadius(16), open(url)]}
    >
      {picture(item, pictureDp)}
      <Column key="content" modifiers={[fillMaxSize(), paddingAll(12)]}>
        {content}
      </Column>
    </Box>
  );
  const solo = (
    url: string,
    color: string,
    item: { avatar: string; photo: boolean; corner: string },
    content: (ReactElement | null)[],
  ) => (
    <Box
      contentAlignment="topStart"
      modifiers={[fillMaxSize(), background(cardColor(color)), cornerRadius(24), open(url)]}
    >
      {picture(item, 96)}
      <Column key="content" modifiers={[fillMaxSize(), paddingAll(edge)]}>
        {content}
      </Column>
    </Box>
  );
  const heroHeight = tall ? 120 : 100;
  const heroPicture = tall ? 88 : 76;
  const stacked = (
    url: string,
    hero: (shape: ReturnType<typeof fillMaxWidth>[]) => ReactElement,
    rest: (ReactElement | null)[],
  ) =>
    short || rest.length === 0
      ? root(url, [hero([fillMaxSize()])], groupedEdge)
      : root(
          url,
          [
            <Column key="stack" modifiers={[fillMaxSize()]}>
              {hero([fillMaxWidth(), height(heroHeight)])}
              {gap(12)}
              <LazyColumn modifiers={[fillMaxSize(), padding(4, 0, 4, 0)]}>{rest}</LazyColumn>
            </Column>,
          ],
          groupedEdge,
        );
  const stateColor = (agent: WidgetAgent) =>
    agent.state === "waiting" ? orange : agent.state === "working" ? blue : secondary;
  const row = (agent: WidgetAgent, options: { label: boolean; lines: number; time: boolean }) => (
    <Column key={agent.key} modifiers={[fillMaxWidth(), padding(0, 0, 0, 12)]}>
      <Row verticalAlignment="top" modifiers={[fillMaxWidth(), open(agent.url)]}>
        <Column modifiers={[padding(0, 2, 0, 0)]}>{avatar(agent, 28, agent.color)}</Column>
        {gap(10)}
        <Column>
          <Row verticalAlignment="center">
            {text(agent.name, 14, primary, 1, "500")}
            {agent.server ? text(` · ${agent.server}`, 12, secondary) : null}
          </Row>
          {options.label || options.time ? (
            <Row verticalAlignment="center">
              {options.label ? text(agent.label, 12, stateColor(agent), 1, "bold") : null}
              {options.time && agent.time ? text(options.label ? ` · ${agent.time}` : agent.time, 12, secondary) : null}
            </Row>
          ) : null}
          {options.lines > 0 && agent.text
            ? text(agent.text, 13, agent.state === "working" ? blue : secondary, options.lines)
            : null}
        </Column>
      </Row>
    </Column>
  );
  if (!props?.kind) return root("openbot://widget", [dot(secondary, 24)]);
  if (props.notice) {
    return root(props.homeUrl, [
      <Column key="notice">
        {text(props.notice.title, 14, primary, 2, "500")}
        {gap(4)}
        {narrow ? null : text(props.notice.detail, 13, secondary, 3)}
      </Column>,
    ]);
  }

  if (props.kind === "needsYou") {
    const agents = props.agents;
    const first = agents[0];
    if (!first) {
      return root(props.homeUrl, [
        <Column key="clear">
          <Row verticalAlignment="center">
            {dot(green, 10)}
            {gap(8)}
            {text(props.clear, 16, primary, 1, "500")}
          </Row>
          {gap(8)}
          {text(props.clearDetail, 13, secondary, 3)}
          {gap(8)}
          {text(props.updated, 12, secondary)}
        </Column>,
      ]);
    }
    const content = (lines: number, trailing: number) => [
      <Row key="title" verticalAlignment="center">
        {dot(cardAlert, 8)}
        {gap(6)}
        {text(agents.length > 1 ? `${props.title} · ${agents.length}` : props.title, 12, cardAlert, 1, "500")}
      </Row>,
      gap(6),
      text(first.name, 18, cardInk, 1, "bold"),
      <Row key="state" verticalAlignment="center">
        {text(first.label, 12, cardAlert, 1, "500")}
        {first.server ? text(` · ${first.server}`, 12, cardSoft) : null}
      </Row>,
      lines > 0 ? (
        <Column key="text" modifiers={[padding(0, 2, trailing, 0)]}>
          {text(first.text, 13, cardSoft, lines)}
        </Column>
      ) : null,
    ];
    if (narrow) return solo(first.url, first.color, first, content(2, 0));
    return stacked(
      first.url,
      (shape) => card("first", first.url, first.color, first, heroPicture, content(tall || short ? 2 : 1, 68), shape),
      agents.slice(1).map((agent) => row(agent, { label: true, lines: tall ? 1 : 0, time: true })),
    );
  }

  if (props.kind === "favoriteAgents") {
    const agents = props.agents;
    if (agents.length === 0) return root(props.homeUrl, [text(props.empty, 13, secondary, 4)]);
    const perRow = Math.min(5, Math.max(3, Math.floor((widthDp - 28) / 80)));
    const header = short ? 0 : 52;
    const rows = Math.min(2, Math.max(1, Math.floor((heightDp - 28 - header + 12) / 82)));
    const cellWidth = Math.floor((widthDp - 28) / perRow);
    const cell = (agent: WidgetAgent) => (
      <Column
        key={agent.key}
        horizontalAlignment="center"
        modifiers={[width(cellWidth), padding(4, 0, 4, 0), open(agent.url)]}
      >
        {avatar(agent, 44, agent.color)}
        {gap(6)}
        <Row verticalAlignment="center">
          {agent.state === "idle" ? null : dot(stateColor(agent), 7)}
          {agent.state === "idle" ? null : gap(4)}
          {text(agent.name, 12, primary)}
        </Row>
      </Column>
    );
    const grid = Array.from({ length: rows }, (_, index) => agents.slice(index * perRow, (index + 1) * perRow))
      .filter((chunk) => chunk.length > 0)
      .map((chunk, index) => (
        <Column key={chunk[0]?.key ?? "row"}>
          {index > 0 ? gap(12) : null}
          <Row verticalAlignment="top">{chunk.map(cell)}</Row>
        </Column>
      ));
    if (short) {
      return root(props.homeUrl, [
        <Column key="grid" verticalAlignment="center" modifiers={[fillMaxSize()]}>
          {grid}
        </Column>,
      ]);
    }
    return root(props.homeUrl, [
      <Column key="grid">
        {text(props.title, 14, primary, 1, "500")}
        {text(props.updated, 12, secondary)}
        {gap(12)}
        {grid}
      </Column>,
    ]);
  }

  if (props.kind === "recentChats") {
    const agents = props.agents;
    return root(props.homeUrl, [
      <Column key="chats" modifiers={[fillMaxSize()]}>
        {text(props.title, 14, primary, 1, "500")}
        {text(props.updated, 12, secondary)}
        {gap(10)}
        {agents.length === 0 ? (
          text(props.empty, 13, secondary, 3)
        ) : (
          <LazyColumn modifiers={[fillMaxSize()]}>
            {agents.map((agent) => row(agent, { label: true, lines: agent.state === "working" ? 1 : 2, time: true }))}
          </LazyColumn>
        )}
      </Column>,
    ]);
  }

  const routines = props.routines;
  const next: WidgetRoutine | undefined = routines[0];
  const failed = props.failed ? (
    <Row
      key="failed"
      verticalAlignment="center"
      modifiers={[fillMaxWidth(), background(tile), cornerRadius(12), paddingAll(8), open(props.failedUrl)]}
    >
      {dot(red, 10)}
      {gap(8)}
      {text(props.failed, 12, primary, 2)}
    </Row>
  ) : null;
  if (!next) {
    return root(props.homeUrl, [
      <Column key="none">
        {text(props.title, 14, primary, 1, "500")}
        {gap(8)}
        {text(props.empty, 13, secondary, 3)}
      </Column>,
      bottom([failed]),
    ]);
  }
  const content = (trailing: number) => [
    text(next.day ? `${props.next} · ${next.day}` : props.next, 12, cardSoft),
    gap(2),
    text(next.time, 30, cardInk, 1, "bold"),
    gap(2),
    <Column key="name" modifiers={[padding(0, 0, trailing, 0)]}>
      {text(next.name, 14, cardInk, 2, "500")}
      {text(next.owner, 12, cardSoft)}
    </Column>,
  ];
  if (narrow) return solo(next.url, next.color, next, content(0));
  const later = (routine: WidgetRoutine) => (
    <Column key={routine.key} modifiers={[fillMaxWidth(), padding(0, 0, 0, 10)]}>
      <Row verticalAlignment="center" modifiers={[fillMaxWidth(), open(routine.url)]}>
        {avatar(routine, 26, routine.color)}
        {gap(10)}
        <Column>
          {text(routine.day ? `${routine.day} ${routine.time}` : routine.time, 14, primary, 1, "500")}
          {text(routine.name, 12, secondary)}
        </Column>
      </Row>
    </Column>
  );
  const rest = routines.slice(1).map(later);
  if (failed) rest.push(failed);
  return stacked(next.url, (shape) => card("next", next.url, next.color, next, heroPicture, content(68), shape), rest);
}

const needsYou = createWidget(WIDGET_NAMES.needsYou, openBotWidget);
const favoriteAgents = createWidget(WIDGET_NAMES.favoriteAgents, openBotWidget);
const recentChats = createWidget(WIDGET_NAMES.recentChats, openBotWidget);
const routines = createWidget(WIDGET_NAMES.routines, openBotWidget);

export const nativeWidgets: WidgetKit = {
  dir: widgetsDirectory ?? "",
  update(set) {
    if (set.needsYou) needsYou.updateSnapshot(set.needsYou);
    if (set.favoriteAgents) favoriteAgents.updateSnapshot(set.favoriteAgents);
    if (set.recentChats) recentChats.updateSnapshot(set.recentChats);
    if (set.routines) routines.updateSnapshot(set.routines);
  },
  configure() {},
  updateCustom(props) {
    customWidget.updateSnapshot(withoutNulls(props));
  },
  configureCustom() {},
};
