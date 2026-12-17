import { SERVER_APPEARANCE_SHAPES, type ServerAppearance } from "@openbot/contracts/team-protocol/host-appearance-v1";
import { type ServerLinkNode, type ServerLinkState, ServerLinks } from "@openbot/ui/features/servers/ServerLinks";
import { createStore } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";

const NAMES = [
  "Local",
  "OpenBot team",
  "Research server",
  "Studio Mac mini",
  "Hetzner VPS",
  "Home NAS",
  "Berlin office",
  "Sales box",
  "Support desk",
  "Design laptop",
  "Render farm",
  "Finance vault",
  "Lisbon VPS",
  "Ops runner",
  "Marketing iMac",
  "Lab GPU",
  "Backup node",
  "Client: Acme",
  "Client: Northwind",
  "Warsaw office",
  "Edge Tokyo",
  "Edge Frankfurt",
  "Night shift",
  "Data pipeline",
  "Recruiting",
  "Legal desk",
  "QA bench",
  "Archive",
  "Podcast studio",
  "Mobile CI",
  "Sandbox",
  "Partner hub",
];

const COLORS: `#${string}`[] = ["#ff8a3d", "#4f8cff", "#2fbf8a", "#c86bff", "#ff5c7a", "#f4c430", "#33c3d6", "#8a7dff"];

function servers(count: number): ServerLinkNode[] {
  return NAMES.slice(0, count).map((name, index) => {
    const appearance: ServerAppearance = {
      shape: SERVER_APPEARANCE_SHAPES[(index * 3 + 7) % SERVER_APPEARANCE_SHAPES.length] ?? "squircle",
      color: COLORS[index % COLORS.length] ?? null,
    };
    return { id: `server-${index}`, name, logoUrl: null, appearance, asleep: index > 0 && index % 5 === 2 };
  });
}

function pairKey(first: string, second: string) {
  return [first, second].sort().join("|");
}

function StoryLinks(props: { count: number; linked?: boolean }) {
  const nodes = servers(props.count);
  const initial: Record<string, ServerLinkState> = {};
  if (props.linked)
    nodes.forEach((server, index) => {
      if (index === 0) return;
      const self = nodes[0];
      if (self && index % 3 !== 0) initial[pairKey(self.id, server.id)] = server.asleep ? "waiting" : "linked";
      const next = nodes[index + 1];
      if (index % 4 === 1 && next)
        initial[pairKey(server.id, next.id)] = server.asleep || next.asleep ? "waiting" : "linked";
    });
  const [links, setLinks] = createStore<Record<string, ServerLinkState>>(initial);
  const set = (first: string, second: string, on: boolean) => {
    const asleep = nodes.some((server) => (server.id === first || server.id === second) && server.asleep);
    setLinks((draft) => {
      draft[pairKey(first, second)] = on ? (asleep ? "waiting" : "linked") : "off";
    });
  };
  return (
    <ServerLinks
      servers={nodes}
      state={(first, second) => links[pairKey(first, second)] ?? "off"}
      busy={false}
      onToggle={set}
      onLinkAll={(on) => {
        const self = nodes[0];
        if (self) for (const server of nodes.slice(1)) set(self.id, server.id, on);
      }}
    />
  );
}

const meta = {
  title: "Settings/ServerLinks",
  parameters: { layout: "padded", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Two: Story = { name: "2 servers", render: () => <StoryLinks count={2} /> };
export const Three: Story = { name: "3 servers, linked", render: () => <StoryLinks count={3} linked /> };
export const Four: Story = { name: "4 servers", render: () => <StoryLinks count={4} /> };
export const Six: Story = { name: "6 servers, linked", render: () => <StoryLinks count={6} linked /> };
export const Eight: Story = { name: "8 servers, linked", render: () => <StoryLinks count={8} linked /> };
export const Sixteen: Story = { name: "16 servers, linked", render: () => <StoryLinks count={16} linked /> };
export const ThirtyTwo: Story = { name: "32 servers, linked", render: () => <StoryLinks count={32} linked /> };
