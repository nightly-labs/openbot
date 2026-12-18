import {
  DISCONNECTED_GITHUB_CONNECTOR,
  type GitHubConnectorDesktopApi,
  type GitHubConnectorStatus,
} from "@openbot/contracts/ipc";
import type { GitHubConnectorPort } from "../features/connectors/github-connector-port";

const MOCK_CODE_MS = 800;
const MOCK_SIGN_IN_MS = 4_000;

const MOCK_LOGINS = ["octocat", "hubot", "monalisa"];

const DISCONNECTED: GitHubConnectorStatus = { ...DISCONNECTED_GITHUB_CONNECTOR, available: true, accounts: [] };

function connectedStatus(logins: readonly string[]): GitHubConnectorStatus {
  if (logins.length === 0) return DISCONNECTED;
  return {
    ...DISCONNECTED,
    state: "connected",
    login: logins[0] ?? null,
    accounts: logins.map((login) => ({ login, avatarUrl: null, state: "connected" })),
  };
}

function nextLogin(logins: readonly string[]): string {
  return MOCK_LOGINS.find((login) => !logins.includes(login)) ?? `octo-${logins.length + 1}`;
}

export function createMockGitHubConnector(): GitHubConnectorDesktopApi {
  let status = DISCONNECTED;
  let logins: readonly string[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  const listeners = new Set<(status: GitHubConnectorStatus) => void>();
  const set = (next: GitHubConnectorStatus): GitHubConnectorStatus => {
    status = next;
    for (const listener of listeners) listener({ ...status });
    return { ...status };
  };
  const stopTimer = () => {
    attempt += 1;
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const api: GitHubConnectorPort = {
    status: async () => ({ ...status }),
    connect: async () => {
      stopTimer();
      const current = attempt;
      const waiting = set({ ...status, state: "pending", userCode: null, verificationUri: null });
      await new Promise<void>((resolve) => setTimeout(resolve, MOCK_CODE_MS));
      if (current !== attempt) return { ...status };
      timer = setTimeout(() => {
        timer = null;
        logins = [...logins, nextLogin(logins)];
        set(connectedStatus(logins));
      }, MOCK_SIGN_IN_MS);
      return set({ ...waiting, userCode: "WDJB-MJHT", verificationUri: "https://github.com/login/device" });
    },
    cancel: async () => {
      stopTimer();
      return set(connectedStatus(logins));
    },
    disconnect: async () => {
      stopTimer();
      logins = [];
      return set(DISCONNECTED);
    },
    disconnectAccount: async (login) => {
      stopTimer();
      logins = logins.filter((known) => known !== login);
      return set(connectedStatus(logins));
    },
    repositories: async () =>
      status.state === "connected"
        ? {
            repositories: logins.flatMap((login) => [
              { fullName: `${login}/hello-world`, private: false },
              { fullName: `${login}/private-notes`, private: true },
            ]),
            total: logins.length * 2,
          }
        : { repositories: [], total: 0 },
    openVerification: async () => undefined,
    openInstall: async () => undefined,
    onChanged: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    ...api,
    hostStatus: api.status,
    hostConnect: api.connect,
    hostCancel: api.cancel,
    hostDisconnect: api.disconnect,
    hostDisconnectAccount: api.disconnectAccount,
    hostRepositories: api.repositories,
    hostOpenVerification: api.openVerification,
    hostOpenInstall: api.openInstall,
  };
}
