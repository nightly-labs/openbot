import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { EmptyWorkspace, RestoreServerButton } from "../src/features/servers/EmptyWorkspace";

const meta = {
  title: "Team/Empty Workspace",
  parameters: { layout: "fullscreen" },
  render: (args: { hostedAvailable: boolean; canRestore: boolean }) => (
    <div style={{ height: "100dvh" }}>
      <EmptyWorkspace
        hostedAvailable={args.hostedAvailable}
        onCreate={() => {}}
        onJoin={() => {}}
        onHosted={() => {}}
        onSettings={() => {}}
        recovery={args.canRestore && <RestoreServerButton onRestore={() => {}} />}
      />
    </div>
  ),
} satisfies Meta<{ hostedAvailable: boolean; canRestore: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LastServerDeleted = { args: { hostedAvailable: true, canRestore: true } } satisfies Story;
export const NoRecovery = { args: { hostedAvailable: true, canRestore: false } } satisfies Story;
export const HostingUnavailable = { args: { hostedAvailable: false, canRestore: false } } satisfies Story;
