import type { GitHubConnectorStatus, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";

export type GitHubConnectorPort = Pick<
  OpenBotDesktopApi["githubConnector"],
  | "status"
  | "connect"
  | "cancel"
  | "disconnect"
  | "disconnectAccount"
  | "repositories"
  | "openVerification"
  | "openInstall"
  | "onChanged"
>;

export function githubConnectorPort(): GitHubConnectorPort {
  return window.openbot.githubConnector;
}

const HOST_POLL_MS = 2_000;
const HOST_POLL_FAILURE_LIMIT = 450;

export function polledGitHubConnectorPort(actions: Omit<GitHubConnectorPort, "onChanged">): GitHubConnectorPort {
  const listeners = new Set<(status: GitHubConnectorStatus) => void>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending = false;
  let failures = 0;
  let generation = 0;
  const stop = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const schedule = () => {
    if (!pending || timer !== null || listeners.size === 0 || failures >= HOST_POLL_FAILURE_LIMIT) return;
    const read = generation;
    timer = setTimeout(() => {
      timer = null;
      void actions.status().then(
        (status) => {
          if (read === generation) seen(status);
        },
        () => {
          if (read !== generation) return;
          failures += 1;
          schedule();
        },
      );
    }, HOST_POLL_MS);
  };
  const seen = (status: GitHubConnectorStatus) => {
    for (const listener of listeners) listener(status);
    pending = status.state === "pending";
    failures = 0;
    if (pending) schedule();
    else stop();
    return status;
  };
  const tracked =
    <Input extends unknown[]>(action: (...input: Input) => Promise<GitHubConnectorStatus>) =>
    async (...input: Input) => {
      generation += 1;
      stop();
      try {
        return seen(await action(...input));
      } catch (error) {
        schedule();
        throw error;
      }
    };
  return {
    ...actions,
    status: tracked(actions.status),
    connect: tracked(actions.connect),
    cancel: tracked(actions.cancel),
    disconnect: tracked(actions.disconnect),
    disconnectAccount: tracked(actions.disconnectAccount),
    onChanged: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) stop();
      };
    },
  };
}

export function unavailableGitHubConnectorPort(): GitHubConnectorPort {
  return hostGitHubConnectorPort(() => undefined);
}

export function hostGitHubConnectorPort(serverId: () => string | undefined): GitHubConnectorPort {
  const call =
    <T, Input extends unknown[] = []>(
      method: (api: OpenBotDesktopApi["githubConnector"], serverId: string, ...input: Input) => Promise<T>,
    ) =>
    (...input: Input) => {
      const id = serverId();
      if (!id) return Promise.reject(new Error(sourceText("error.team.connectorsUnsupported")));
      return method(window.openbot.githubConnector, id, ...input);
    };
  return polledGitHubConnectorPort({
    status: call((api, id) => api.hostStatus(id)),
    connect: call((api, id) => api.hostConnect(id)),
    cancel: call((api, id) => api.hostCancel(id)),
    disconnect: call((api, id) => api.hostDisconnect(id)),
    disconnectAccount: call((api, id, login: string) => api.hostDisconnectAccount(login, id)),
    repositories: call((api, id) => api.hostRepositories(id)),
    openVerification: call((api, id) => api.hostOpenVerification(id)),
    openInstall: call((api, id) => api.hostOpenInstall(id)),
  });
}
