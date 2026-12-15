import type { LicenseState } from "@openbot/contracts/license";
import { createSignal, Show } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { LicenseReminderFlow } from "../src/features/settings/LicenseReminder";
import { createMockBilling } from "../src/preview/mock-billing";
import { createMockLicense, previewLicenseUsers } from "../src/preview/mock-license";
import { createAppDom, PrototypeApp } from "./prototype-support";

const meta = {
  title: "Account/Billing/License reminder",
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function ReminderStory() {
  const app = createAppDom();
  const state: LicenseState = {
    available: true,
    used: 1,
    currency: "eur",
    license: null,
    coveredBy: [],
    users: previewLicenseUsers().slice(0, 1),
  };
  const license = createMockLicense(state);
  const billing = createMockBilling();
  const [open, setOpen] = createSignal(true);
  return (
    <div ref={app.attach} style={{ height: "100%" }}>
      <PrototypeApp />
      <Show when={app.dom.sidebar && open()}>
        <LicenseReminderFlow
          state={state}
          license={license}
          billing={billing}
          onContactUs={() => setOpen(false)}
          onClose={() => setOpen(false)}
        />
      </Show>
    </div>
  );
}

export const CommercialUse: Story = { render: () => <ReminderStory /> };
