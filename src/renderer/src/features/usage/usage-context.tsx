import type { JevonianNavigationRequest } from "@openbot/contracts/jevonian";
import { CRM_CAPABILITY } from "@openbot/contracts/team-protocol/crm-v1";
import { createEffect, createMemo, createSignal, createStore, untrack } from "solid-js";
import { usePlatform } from "../../platform";
import { createSimpleContext } from "../../simple-context";
import { createCrmEnabled } from "../crm/crm-enabled";
import { desktopCrmHost } from "../crm/crm-port";
import { serverHasEmail } from "../email/email-access";
import { createEmailEnabled } from "../email/email-enabled";
import { desktopEmailHost } from "../email/email-port";
import { serverCanAdminister } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";

type HostPaneView = "usage" | "schedule" | "tasks" | "workflows" | "library" | "crm" | "email" | "jevonian";

const context = createSimpleContext({
  name: "UsageProvider",
  init: () => {
    const emailWindow = usePlatform().emailWindow;
    const [state, setState] = createStore<{
      serverId: string | null;
      agentId?: string | undefined;
      view: HostPaneView;
    }>({
      serverId: emailWindow?.serverId ?? null,
      view: emailWindow ? "email" : "usage",
    });
    const [workflowRequest, setWorkflowRequest] = createSignal<{ serverId: string; workflowId: string }>();
    const [crmConnectorsRequest, setCrmConnectorsRequest] = createSignal<string>();
    const [jevonianRequest, setJevonianRequest] = createSignal<JevonianNavigationRequest>();
    const { activeServer, activeServerId } = useServers();
    const crmServerId = createMemo(() => {
      const server = activeServer();
      return serverCanAdminister(server, CRM_CAPABILITY) ? server.id : undefined;
    });
    const crm = createCrmEnabled(
      createMemo(() => {
        const serverId = crmServerId();
        return serverId === undefined ? undefined : desktopCrmHost(serverId);
      }),
    );
    const emailServerId = createMemo(() => {
      const server = activeServer();
      return serverHasEmail(server) ? server.id : undefined;
    });
    const email = createEmailEnabled(
      createMemo(() => {
        const serverId = emailServerId();
        return serverId === undefined ? undefined : desktopEmailHost(serverId);
      }),
    );
    let trigger: HTMLElement | null = null;

    function open(view: HostPaneView, serverId: string, source: HTMLElement | null, agentId?: string) {
      if (emailWindow) return;
      trigger = source;
      setState((draft) => {
        draft.serverId = serverId;
        if (agentId === undefined) delete draft.agentId;
        else draft.agentId = agentId;
        draft.view = view;
      });
    }

    function openUsage(serverId: string, source: HTMLElement | null, agentId?: string) {
      open("usage", serverId, source, agentId);
    }

    function openSchedule(serverId: string, source: HTMLElement | null) {
      open("schedule", serverId, source);
    }

    function openTasks(serverId: string, source: HTMLElement | null) {
      open("tasks", serverId, source);
    }

    function openWorkflows(serverId: string, source: HTMLElement | null, workflowId?: string) {
      setWorkflowRequest(workflowId === undefined ? undefined : { serverId, workflowId });
      open("workflows", serverId, source);
    }

    function openLibrary(serverId: string, source: HTMLElement | null) {
      open("library", serverId, source);
    }

    function openCrm(serverId: string, source: HTMLElement | null, connectors = false) {
      setCrmConnectorsRequest(connectors ? serverId : undefined);
      open("crm", serverId, source);
    }

    function openEmail(serverId: string, source: HTMLElement | null) {
      open("email", serverId, source);
    }

    function openJevonian(
      serverId: string,
      source: HTMLElement | null,
      request?: JevonianNavigationRequest,
    ) {
      setJevonianRequest(request ? { ...request, nonce: Date.now() } : undefined);
      open("jevonian", serverId, source);
    }

    let previousServer = untrack(activeServerId);
    createEffect(activeServerId, (serverId) => {
      if (serverId !== previousServer && untrack(() => state.serverId))
        open(
          untrack(() => state.view),
          serverId,
          null,
        );
      previousServer = serverId;
    });

    function clear() {
      if (emailWindow) return;
      setWorkflowRequest(undefined);
      setCrmConnectorsRequest(undefined);
      setJevonianRequest(undefined);
      setState((draft) => {
        draft.serverId = null;
        delete draft.agentId;
      });
    }

    return {
      state,
      openUsage,
      openSchedule,
      openTasks,
      openWorkflows,
      workflowRequest,
      takeWorkflowRequest: () => setWorkflowRequest(undefined),
      openLibrary,
      openCrm,
      openEmail,
      openJevonian,
      jevonianRequest,
      crmEnabled: crm.enabled,
      emailEnabled: email.enabled,
      crmConnectorsRequest,
      takeCrmConnectorsRequest: () => setCrmConnectorsRequest(undefined),
      closeUsage() {
        clear();
        queueMicrotask(() => {
          if (trigger?.isConnected) trigger.focus({ preventScroll: true });
        });
      },
      dismissUsage: clear,
    };
  },
});
export const UsageProvider = context.provider;
export const useUsage = context.use;
