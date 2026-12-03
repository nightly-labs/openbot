import type { AgentVoiceChange } from "@openbot/contracts/ipc";
import { AgentVoicesList, type AgentVoicesListAgent } from "@openbot/ui/features/settings/AgentVoiceSelect";
import { createStore } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";

const meta = {
  title: "Settings/Agent voices",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const AGENT_NAMES = [
  ["Ada", "Research lead"],
  ["Bruno", "Sales outreach"],
  ["Chloe", "Support inbox"],
  ["Dmitri", "Release notes"],
  ["Elif", "Code review"],
  ["Farah", "Hiring pipeline"],
  ["Goran", "Infrastructure"],
  ["Hana", "Design critique"],
  ["Ivo", "Finance reports"],
  ["Jun", "Social posts"],
  ["Kemal", "Data cleanup"],
  ["Lena", "Customer calls"],
  ["Mateo", "QA runs"],
  ["Nia", "Docs writer"],
  ["Oskar", "Security watch"],
  ["Priya", "Product specs"],
  ["Quinn", "Partner deals"],
  ["Rafael", "Ad campaigns"],
  ["Sana", "Translation"],
  ["Tomasz", "Ops on-call"],
  ["Uma", "Legal review"],
] as const;

function storyAgents(voiced: boolean): AgentVoicesListAgent[] {
  return AGENT_NAMES.map(([name, title], index) => ({
    id: `agent-${name.toLowerCase()}`,
    name,
    title,
    ...(voiced && index === 0 ? { liveVoice: "juniper" as const, spokenVoice: "F2" as const } : {}),
    ...(voiced && index === 1 ? { liveVoice: "cove" as const } : {}),
  }));
}

function VoicesStage(props: { voiced: boolean; disabled?: boolean }) {
  const [agents, setAgents] = createStore({ list: storyAgents(props.voiced) });
  const change = (changes: AgentVoiceChange[]) =>
    setAgents((draft) => {
      for (const entry of changes) {
        const agent = draft.list.find((item) => item.id === entry.agentId);
        if (!agent) continue;
        if (entry.live) agent.liveVoice = entry.live;
        else if (entry.live === null) delete agent.liveVoice;
        if (entry.spoken) agent.spokenVoice = entry.spoken;
        else if (entry.spoken === null) delete agent.spokenVoice;
      }
    });
  return (
    <main class="foundation-story">
      <div class="settings-story-panel server-settings-modal-shell">
        <AgentVoicesList agents={agents.list} onChange={change} disabled={props.disabled} />
      </div>
    </main>
  );
}

export const TwentyOneAgents: Story = { render: () => <VoicesStage voiced /> };
export const NoVoicesYet: Story = { render: () => <VoicesStage voiced={false} /> };
export const Disabled: Story = { render: () => <VoicesStage voiced disabled /> };
