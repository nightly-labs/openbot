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
import type { WidgetAgent, WidgetProps, WidgetRoutine } from "./model/widget-props";
import { WIDGET_NAMES, type WidgetKit } from "./widget-kit.types";

function openBotWidget(props: WidgetProps, environment: WidgetEnvironment): ReactElement {
  "widget";
  const dark = environment.colorScheme === "dark";
  const widthDp = environment.widgetSize?.width ?? 276;
  const heightDp = environment.widgetSize?.height ?? 220;
  const narrow = widthDp < 200;
  const short = heightDp < 150;
  const surface = dark ? "#141414" : "#FCFCFC";
  const tile = dark ? "#212121" : "#F2F2F2";
  const primary = dark ? "#FFFFFF" : "#141414";
  const secondary = dark ? "#96969B" : "#69696E";
  const orange = dark ? "#FFA04D" : "#C25E00";
  const blue = dark ? "#8AB4F8" : "#1A73E8";
  const red = dark ? "#F28B82" : "#D93025";
  const green = dark ? "#81C995" : "#188038";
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
  const avatar = (agent: { avatar: string; photo: boolean }, dp: number, fallback: string) =>
    agent.avatar ? (
      <Image
        source={{ uri: props.dir + agent.avatar }}
        contentScale="crop"
        modifiers={agent.photo ? [size(dp, dp), cornerRadius(dp / 2)] : [size(dp, dp)]}
      />
    ) : (
      dot(fallback, dp)
    );
  const root = (url: string, children: (ReactElement | null)[]) => (
    <Box
      contentAlignment="topStart"
      modifiers={[fillMaxSize(), background(surface), cornerRadius(24), paddingAll(14), open(url)]}
    >
      {children}
    </Box>
  );
  const bottom = (children: (ReactElement | null)[]) => (
    <Column key="bottom" verticalAlignment="bottom" modifiers={[fillMaxSize()]}>
      {children}
    </Column>
  );
  const stateColor = (agent: WidgetAgent) =>
    agent.state === "waiting" ? orange : agent.state === "working" ? blue : secondary;
  const row = (agent: WidgetAgent, detail: string, detailColor: string, lines: number, tinted: boolean) => (
    <Column key={agent.key} modifiers={[fillMaxWidth(), padding(0, 0, 0, tinted ? 8 : 14)]}>
      <Row
        verticalAlignment="top"
        modifiers={[
          fillMaxWidth(),
          ...(tinted ? [background(tile), cornerRadius(16), paddingAll(10)] : []),
          open(agent.url),
        ]}
      >
        <Column modifiers={[padding(0, 2, 0, 0)]}>{avatar(agent, 32, agent.color)}</Column>
        {gap(10)}
        <Column>
          <Row verticalAlignment="center">
            {text(agent.name, 14, primary, 1, "500")}
            {agent.server ? text(` · ${agent.server}`, 12, secondary) : null}
          </Row>
          <Row verticalAlignment="center">
            {text(agent.label, 12, stateColor(agent), 1, "bold")}
            {agent.time ? text(` · ${agent.time}`, 12, secondary) : null}
          </Row>
          {detail ? text(detail, 13, detailColor, lines) : null}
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
    if (narrow) {
      const card = mix(first.color, "#1C1C1E", 0.5);
      const alert = "#FFA04D";
      return (
        <Box
          contentAlignment="topStart"
          modifiers={[fillMaxSize(), background(card), cornerRadius(24), open(first.url)]}
        >
          <Box key="picture" contentAlignment="bottomEnd" modifiers={[fillMaxSize()]}>
            {first.avatar ? (
              <Image source={{ uri: props.dir + first.avatar }} contentScale="crop" modifiers={[size(84, 84)]} />
            ) : null}
          </Box>
          <Column key="text" modifiers={[fillMaxSize(), paddingAll(14)]}>
            <Row verticalAlignment="center">
              {dot(alert, 9)}
              {gap(6)}
              {text(agents.length > 1 ? `${props.title} · ${agents.length}` : props.title, 12, alert, 1, "500")}
            </Row>
            {gap(8)}
            {text(first.name, 18, "#FFFFFF", 1, "bold")}
            <Row verticalAlignment="center">
              {text(first.label, 12, alert, 1, "500")}
              {first.server ? text(` · ${first.server}`, 12, "#D8D8DE") : null}
            </Row>
            {text(first.text, 12, "#D8D8DE", 2)}
          </Column>
        </Box>
      );
    }
    return root(props.homeUrl, [
      <Column key="list" modifiers={[fillMaxSize()]}>
        <Row verticalAlignment="center">
          {dot(orange, 10)}
          {gap(8)}
          {text(`${props.title} · ${agents.length}`, 14, orange, 1, "500")}
        </Row>
        {text(props.updated, 12, secondary)}
        {gap(8)}
        <LazyColumn modifiers={[fillMaxSize()]}>
          {agents.map((agent) => row(agent, agent.text, secondary, 1, true))}
        </LazyColumn>
      </Column>,
    ]);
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
            {agents.map((agent) =>
              agent.state === "working"
                ? row(agent, agent.text, blue, 1, false)
                : row(agent, agent.text, secondary, 2, false),
            )}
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
  if (narrow) {
    return root(next.url, [
      <Column key="next">
        {text(props.next, 12, secondary)}
        {gap(8)}
        {text(next.time, 32, primary, 1, "500")}
        {next.day ? text(next.day, 12, secondary) : null}
      </Column>,
      bottom([
        text(next.name, 14, primary, 2, "500"),
        <Row key="owner" verticalAlignment="center">
          {avatar(next, 16, blue)}
          {gap(5)}
          {text(next.owner, 12, secondary)}
        </Row>,
        failed ? gap(8) : null,
        failed,
      ]),
    ]);
  }
  return root(props.homeUrl, [
    <Column key="list" modifiers={[fillMaxSize()]}>
      {text(props.title, 14, primary, 1, "500")}
      {text(props.updated, 12, secondary)}
      {gap(8)}
      {routines.slice(0, short ? 1 : 3).map((routine) => (
        <Row key={routine.key} verticalAlignment="center" modifiers={[fillMaxWidth(), height(44), open(routine.url)]}>
          <Column modifiers={[width(62)]}>
            {text(routine.time, 14, primary, 1, "500")}
            {routine.day ? text(routine.day, 12, secondary) : null}
          </Column>
          {avatar(routine, 22, blue)}
          {gap(10)}
          <Column>
            {text(routine.name, 14, primary, 1, "500")}
            {text(routine.owner, 12, secondary)}
          </Column>
        </Row>
      ))}
    </Column>,
    bottom([failed]),
  ]);
}

const needsYou = createWidget(WIDGET_NAMES.needsYou, openBotWidget);
const favoriteAgents = createWidget(WIDGET_NAMES.favoriteAgents, openBotWidget);
const recentChats = createWidget(WIDGET_NAMES.recentChats, openBotWidget);
const routines = createWidget(WIDGET_NAMES.routines, openBotWidget);

export const nativeWidgets: WidgetKit = {
  dir: widgetsDirectory ?? "",
  update(set) {
    needsYou.updateSnapshot(set.needsYou);
    favoriteAgents.updateSnapshot(set.favoriteAgents);
    recentChats.updateSnapshot(set.recentChats);
    routines.updateSnapshot(set.routines);
  },
  configure() {},
};
