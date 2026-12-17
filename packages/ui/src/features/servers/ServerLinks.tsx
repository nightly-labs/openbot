import { serverPlushHex } from "@openbot/brand/bloub-avatar";
import type { ServerAppearance } from "@openbot/contracts/team-protocol/host-appearance-v1";
import { createSignal, For, Show } from "solid-js";
import { Button } from "../../button";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "../../item";
import { SettingsSection } from "../../settings";
import { Switch } from "../../switch";
import { useText } from "../../text";
import { ServerLogo } from "./ServerLogo";

export type ServerLinkNode = {
  id: string;
  name: string;
  logoUrl: string | null;
  appearance?: ServerAppearance | null | undefined;
  asleep: boolean;
};

export type ServerLinkState = "off" | "linking" | "linked" | "waiting";

export interface ServerLinksProps {
  servers: readonly ServerLinkNode[];
  state: (first: string, second: string) => ServerLinkState;
  busy: boolean;
  onToggle: (first: string, second: string, on: boolean) => void;
  onLinkAll: (on: boolean) => void;
}

type Point = { x: number; y: number };
type Density = "roomy" | "ring" | "hub" | "orbits";
type Layout = { width: number; height: number; points: Point[]; density: Density; node: number };
type Pair = { a: ServerLinkNode; b: ServerLinkNode; from: Point; to: Point; key: string };

const MAP_WIDTH = 640;

function pairKey(first: string, second: string) {
  return [first, second].sort().join("|");
}

function ellipse(center: Point, rx: number, ry: number, count: number, offset: number): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + offset + (index / count) * Math.PI * 2;
    return { x: center.x + Math.cos(angle) * rx, y: center.y + Math.sin(angle) * ry };
  });
}

function layoutFor(count: number): Layout {
  const width = MAP_WIDTH;
  if (count <= 2) {
    return {
      width,
      height: 200,
      density: "roomy",
      node: 64,
      points: [
        { x: width * 0.3, y: 84 },
        { x: width * 0.7, y: 84 },
      ],
    };
  }
  if (count <= 6) {
    const height = count <= 4 ? 320 : 380;
    const offset = count <= 4 && count % 2 === 0 ? Math.PI / count : 0;
    return {
      width,
      height,
      density: count <= 4 ? "roomy" : "ring",
      node: count <= 4 ? 64 : 52,
      points: ellipse({ x: width / 2, y: height / 2 - 16 }, 230, count <= 4 ? 110 : 130, count, offset),
    };
  }
  if (count <= 16) {
    const height = 480;
    const center = { x: width / 2, y: height / 2 - 10 };
    return { width, height, density: "hub", node: 38, points: [center, ...ellipse(center, 270, 180, count - 1, 0)] };
  }
  const height = 580;
  const center = { x: width / 2, y: height / 2 - 6 };
  const inner = Math.min(12, count - 1);
  return {
    width,
    height,
    density: "orbits",
    node: 30,
    points: [
      center,
      ...ellipse(center, 165, 115, inner, Math.PI / inner),
      ...ellipse(center, 290, 235, count - 1 - inner, 0),
    ],
  };
}

function orbits(layout: Layout) {
  if (layout.density === "hub") return [{ rx: 270, ry: 180 }];
  if (layout.density === "orbits")
    return [
      { rx: 165, ry: 115 },
      { rx: 290, ry: 235 },
    ];
  return [];
}

function centroid(points: readonly Point[]): Point {
  const sum = points.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), { x: 0, y: 0 });
  return { x: sum.x / Math.max(1, points.length), y: sum.y / Math.max(1, points.length) };
}

function curve(from: Point, to: Point, center: Point, bend: number) {
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const away = { x: mid.x - center.x, y: mid.y - center.y };
  const length = Math.hypot(away.x, away.y);
  if (length < 1 || bend === 0) return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  const control = { x: mid.x + (away.x / length) * bend, y: mid.y + (away.y / length) * bend };
  return `M ${from.x} ${from.y} Q ${control.x} ${control.y} ${to.x} ${to.y}`;
}

function color(server: ServerLinkNode) {
  return serverPlushHex(server.id, server.appearance?.color);
}

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Thread(props: {
  pair: Pair;
  state: ServerLinkState;
  hovered: boolean;
  center: Point;
  sparks: boolean;
  bend: number;
}) {
  const d = () => curve(props.pair.from, props.pair.to, props.center, props.bend);
  const gradient = () => `server-links-gradient-${props.pair.key.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <g class="server-links-thread" data-state={props.state} data-hovered={props.hovered ? "" : undefined}>
      <defs>
        <linearGradient
          id={gradient()}
          gradientUnits="userSpaceOnUse"
          x1={props.pair.from.x}
          y1={props.pair.from.y}
          x2={props.pair.to.x}
          y2={props.pair.to.y}
        >
          <stop offset="0%" stop-color={color(props.pair.a)} />
          <stop offset="100%" stop-color={color(props.pair.b)} />
        </linearGradient>
      </defs>
      <path class="server-links-thread-line" d={d()} stroke={`url(#${gradient()})`} />
      <Show when={props.sparks && props.state === "linked" && !reducedMotion()}>
        <circle r="3.5" fill={color(props.pair.a)}>
          <animateMotion dur="2.8s" repeatCount="indefinite" path={d()} />
        </circle>
        <circle r="3.5" fill={color(props.pair.b)}>
          <animateMotion
            dur="2.8s"
            begin="1.4s"
            repeatCount="indefinite"
            path={d()}
            keyPoints="1;0"
            keyTimes="0;1"
            calcMode="linear"
          />
        </circle>
      </Show>
    </g>
  );
}

function Node(props: {
  server: ServerLinkNode;
  here: boolean;
  point: Point;
  layout: Layout;
  link: ServerLinkState;
  hovered: boolean;
}) {
  const { t } = useText();
  const roomy = () => props.layout.density === "roomy" || props.layout.density === "ring";
  return (
    <div
      class="server-links-node"
      data-density={props.layout.density}
      data-asleep={props.server.asleep ? "" : undefined}
      data-here={props.here ? "" : undefined}
      data-link={props.here ? undefined : props.link}
      data-hovered={props.hovered ? "" : undefined}
      title={props.server.name}
      style={{
        left: `${(props.point.x / props.layout.width) * 100}%`,
        top: `${(props.point.y / props.layout.height) * 100}%`,
        "--server-links-color": color(props.server),
        "--server-links-node": `${props.layout.node}px`,
      }}
    >
      <span class="server-links-plush">
        <ServerLogo serverId={props.server.id} url={props.server.logoUrl} appearance={props.server.appearance} />
      </span>
      <span class="server-links-node-name">{props.server.name}</span>
      <Show when={roomy() && props.server.asleep}>
        <span class="server-links-node-meta">{t("server.links.asleep")}</span>
      </Show>
      <Show when={roomy() && props.here}>
        <span class="server-links-node-here">{t("server.links.thisServer")}</span>
      </Show>
    </div>
  );
}

function PairFaces(props: { servers: readonly ServerLinkNode[] }) {
  return (
    <span class="server-links-pair-faces" aria-hidden="true">
      <For each={props.servers}>
        {(server) => (
          <span class="server-links-pair-face">
            <ServerLogo serverId={server.id} url={server.logoUrl} appearance={server.appearance} />
          </span>
        )}
      </For>
    </span>
  );
}

export function ServerLinks(props: ServerLinksProps) {
  const { t } = useText();
  const [hovered, setHovered] = createSignal("");
  const layout = () => layoutFor(props.servers.length);
  const here = () => props.servers[0];
  const point = (index: number) => layout().points[index] ?? { x: 0, y: 0 };
  const hub = () => layout().density === "hub" || layout().density === "orbits";
  const center = () => (hub() ? point(0) : centroid(layout().points));
  const pairs = (): Pair[] =>
    props.servers.flatMap((a, i) =>
      props.servers.slice(i + 1).map((b, j) => ({
        a,
        b,
        from: point(i),
        to: point(i + j + 1),
        key: pairKey(a.id, b.id),
      })),
    );
  const touchesHere = (pair: Pair) => pair.a.id === here()?.id || pair.b.id === here()?.id;
  const drawn = () =>
    pairs().filter((pair) => {
      if (props.servers.length <= 4) return true;
      const linked = props.state(pair.a.id, pair.b.id) !== "off";
      if (layout().density === "orbits" && touchesHere(pair)) return hovered() === pair.key;
      if (linked || hovered() === pair.key) return true;
      return layout().density === "ring" && touchesHere(pair);
    });
  const others = () => props.servers.slice(1);
  const pairRows = () => props.servers.length <= 4;
  const allLinked = () => {
    const self = here();
    return Boolean(self) && others().every((server) => props.state(self?.id ?? "", server.id) !== "off");
  };
  const bend = () => (layout().density === "roomy" ? 26 : layout().density === "ring" ? 18 : 0);
  const status = (a: ServerLinkNode, b: ServerLinkNode) => {
    const state = props.state(a.id, b.id);
    const asleep = a.asleep ? a : b.asleep ? b : null;
    if (state === "linking") return t("server.links.linking");
    if (state === "linked") return t("server.links.linked");
    if (state === "waiting") return t("server.links.waiting", { name: asleep?.name ?? b.name });
    return asleep ? t("server.links.isAsleep", { name: asleep.name }) : t("server.links.notLinked");
  };
  const hereStatus = (server: ServerLinkNode) => {
    const self = here();
    return self ? status(self, server) : "";
  };
  return (
    <SettingsSection
      title={t("server.links.title")}
      actions={
        <Show when={!pairRows()}>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={props.busy}
            onClick={() => props.onLinkAll(!allLinked())}
          >
            {allLinked() ? t("server.links.unlinkAll") : t("server.links.linkAll")}
          </Button>
        </Show>
      }
    >
      <div class="settings-modal-card server-links-map-card" data-density={layout().density}>
        <div class="server-links-map" style={{ "aspect-ratio": `${layout().width} / ${layout().height}` }}>
          <svg
            class="server-links-lines"
            viewBox={`0 0 ${layout().width} ${layout().height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <For each={orbits(layout())}>
              {(ring) => (
                <ellipse class="server-links-orbit" cx={center().x} cy={center().y} rx={ring.rx} ry={ring.ry} />
              )}
            </For>
            <For each={drawn()}>
              {(pair) => (
                <Thread
                  pair={pair}
                  state={props.state(pair.a.id, pair.b.id)}
                  hovered={hovered() === pair.key}
                  center={center()}
                  sparks={props.servers.length <= 6}
                  bend={bend()}
                />
              )}
            </For>
          </svg>
          <For each={props.servers}>
            {(server, index) => (
              <Node
                server={server}
                here={index() === 0}
                point={point(index())}
                layout={layout()}
                link={props.state(here()?.id ?? "", server.id)}
                hovered={hovered() === pairKey(here()?.id ?? "", server.id)}
              />
            )}
          </For>
        </div>
      </div>
      <ItemGroup class="settings-modal-card">
        <Show
          when={pairRows()}
          fallback={
            <For each={others()}>
              {(server) => {
                const self = () => here()?.id ?? "";
                const key = () => pairKey(self(), server.id);
                const linked = () => props.state(self(), server.id) !== "off";
                return (
                  <Item
                    class="server-links-row"
                    data-hovered={hovered() === key() ? "" : undefined}
                    onPointerEnter={() => setHovered(key())}
                    onPointerLeave={() => setHovered("")}
                  >
                    <ItemMedia>
                      <PairFaces servers={[server]} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{server.name}</ItemTitle>
                      <ItemDescription>{hereStatus(server)}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Switch
                        aria-label={t("server.links.switchServer", { name: server.name })}
                        checked={linked()}
                        disabled={props.busy}
                        onChange={(on: boolean) => props.onToggle(self(), server.id, on)}
                      />
                    </ItemActions>
                  </Item>
                );
              }}
            </For>
          }
        >
          <For each={pairs()}>
            {(pair) => (
              <Item
                class="server-links-row"
                data-hovered={hovered() === pair.key ? "" : undefined}
                onPointerEnter={() => setHovered(pair.key)}
                onPointerLeave={() => setHovered("")}
              >
                <ItemMedia>
                  <PairFaces servers={[pair.a, pair.b]} />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{t("server.links.pair", { first: pair.a.name, second: pair.b.name })}</ItemTitle>
                  <ItemDescription>{status(pair.a, pair.b)}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Switch
                    aria-label={t("server.links.switchPair", { first: pair.a.name, second: pair.b.name })}
                    checked={props.state(pair.a.id, pair.b.id) !== "off"}
                    disabled={props.busy}
                    onChange={(on: boolean) => props.onToggle(pair.a.id, pair.b.id, on)}
                  />
                </ItemActions>
              </Item>
            )}
          </For>
        </Show>
      </ItemGroup>
    </SettingsSection>
  );
}
