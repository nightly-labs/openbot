import type { CentralAuthState } from "@openbot/contracts/ipc";
import type { JSX } from "@solidjs/web";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { AppSignInFailed, type AppSignInResult, AppSignInWaiting, type OtherSignInWays } from "../AppSignInCard";
import type { ConnectionBlock } from "../account";
import { MicrophonePage } from "../MicrophonePage";
import { SignInScreen } from "../SignInScreen";
import { PanelFrame } from "./story-frame";

const meta = {
  title: "Extension/Sign in",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function SignIn(props: { login: CentralAuthState; connectionBlock?: ConnectionBlock }) {
  return (
    <PanelFrame>
      <SignInScreen
        login={props.login}
        connectionBlock={props.connectionBlock ?? null}
        apiHost="api.openbot.run"
        onRetry={async () => undefined}
        onRequestEmailCode={async () => undefined}
        onVerifyEmailCode={async () => undefined}
        onReset={async () => undefined}
        onSignedIn={async () => undefined}
      />
    </PanelFrame>
  );
}

export const SignedOut: Story = { render: () => <SignIn login={{ status: "signed_out" }} /> };

export const CheckingSession: Story = { render: () => <SignIn login={{ status: "loading" }} /> };

export const CodeSent: Story = {
  render: () => (
    <SignIn
      login={{
        status: "code_sent",
        challengeId: "challenge-story",
        email: "person@example.com",
        expiresAt: Date.now() + 600_000,
        resendAvailableAt: Date.now() + 60_000,
        developmentCode: "4K7Q2ZPM",
      }}
    />
  ),
};

export const Cancelled: Story = {
  render: () => (
    <SignIn
      login={{
        status: "error",
        issue: { code: "sign_in_cancelled", message: "The sign-in did not finish. Try again." },
      }}
    />
  ),
};

export const AccountServiceDown: Story = {
  render: () => (
    <SignIn
      login={{
        status: "error",
        issue: { code: "auth_api_unavailable", message: "OpenBot cannot reach its sign-in service. Try again." },
      }}
    />
  ),
};

function ConnectionBlocked(props: { block: ConnectionBlock }) {
  return (
    <SignIn
      login={{
        status: "error",
        issue: {
          code: "auth_api_unavailable",
          message: "OpenBot cannot connect to api.openbot.run from this browser.",
        },
      }}
      connectionBlock={props.block}
    />
  );
}

export const AccountServiceAccessOff: Story = { render: () => <ConnectionBlocked block="access" /> };

export const AccountServiceBlockedByNetwork: Story = { render: () => <ConnectionBlocked block="network" /> };

const STORY_WAYS: OtherSignInWays = { onWeb: () => undefined, onEmailCode: () => undefined };

function AppSignInPanel(props: { children: JSX.Element }) {
  return (
    <PanelFrame>
      <div class="ext-login">
        <div class="account-login-screen ext-app-signin-compact">
          <div class="account-login-shell">{props.children}</div>
        </div>
      </div>
    </PanelFrame>
  );
}

export const AppApprovalWaiting: Story = {
  render: () => (
    <AppSignInPanel>
      <AppSignInWaiting email="person@example.com" number={47} ways={STORY_WAYS} onCancel={() => undefined} />
    </AppSignInPanel>
  ),
};

function AppResult(props: { result: AppSignInResult }) {
  return (
    <AppSignInPanel>
      <AppSignInFailed result={props.result} ways={STORY_WAYS} onRetry={() => undefined} />
    </AppSignInPanel>
  );
}

export const AppApprovalDenied: Story = { render: () => <AppResult result="denied" /> };
export const AppApprovalWrongNumber: Story = { render: () => <AppResult result="blocked" /> };
export const AppApprovalExpired: Story = { render: () => <AppResult result="expired" /> };

function Microphone(props: { answer: "asking" | "allowed" | "blocked" }) {
  const media = navigator.mediaDevices;
  if (media)
    Object.defineProperty(media, "getUserMedia", {
      configurable: true,
      value: () =>
        props.answer === "allowed"
          ? Promise.resolve(new MediaStream())
          : props.answer === "blocked"
            ? Promise.reject(new Error("Blocked"))
            : new Promise(() => undefined),
    });
  return (
    <PanelFrame>
      <MicrophonePage />
    </PanelFrame>
  );
}

export const MicrophoneAsking: Story = { render: () => <Microphone answer="asking" /> };
export const MicrophoneAllowed: Story = { render: () => <Microphone answer="allowed" /> };
export const MicrophoneBlocked: Story = { render: () => <Microphone answer="blocked" /> };
