import {
  T3CodeAgentsDialog,
  type T3CodeFound,
  T3CodeWhereDialog,
} from "@openbot/ui/features/marketplace/T3CodeConnect";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { T3_CODE_ICON, T3_CODE_NAME } from "../src/features/settings/t3-code-app";
import { MANY_AGENTS } from "./marketplace-story-support";
import { CONNECT_GLOBALS, CONNECT_PARAMETERS } from "./mcp-connect-stage";

const STEPS = ["Where it runs", "Sign in", "Agents"];
const FOUND: T3CodeFound = { mcpUrl: "http://127.0.0.1:3773/mcp", version: "0.1.16" };

function WherePlayground(props: { found: T3CodeFound | null; finding: boolean; hostName?: string }) {
  return (
    <T3CodeWhereDialog
      open={true}
      name={T3_CODE_NAME}
      iconUrl={T3_CODE_ICON}
      steps={STEPS}
      found={props.found}
      finding={props.finding}
      hostName={props.hostName}
      onContinue={() => {}}
      onCancel={() => {}}
    />
  );
}

const meta = {
  title: "Marketplace/T3CodeConnect",
  component: WherePlayground,
  args: { found: FOUND, finding: false },
  parameters: CONNECT_PARAMETERS,
  globals: CONNECT_GLOBALS,
} satisfies Meta<typeof WherePlayground>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Found: Story = {};

export const Looking: Story = { args: { found: null, finding: true } };

export const NotRunning: Story = { args: { found: null, finding: false } };

export const JoinedServer: Story = { args: { found: FOUND, finding: false, hostName: "Studio server" } };

export const Agents: Story = {
  render: () => (
    <T3CodeAgentsDialog
      open={true}
      name={T3_CODE_NAME}
      iconUrl={T3_CODE_ICON}
      steps={STEPS}
      agents={MANY_AGENTS}
      busy={false}
      onDone={() => {}}
      onClose={() => {}}
    />
  ),
};
