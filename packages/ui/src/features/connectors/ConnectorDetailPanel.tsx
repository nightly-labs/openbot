import { Match, Switch } from "solid-js";
import type { TextValue } from "../../text";
import {
  BitwardenConnectorPanel,
  type BitwardenConnectorPanelProps,
  bitwardenStatus,
} from "../settings/BitwardenConnectorPanel";
import { GITHUB_STATUS, GitHubConnectorPanel, type GitHubConnectorPanelProps } from "../settings/GitHubConnectorPanel";
import {
  type IntegrationAgent,
  type IntegrationPageSlots,
  type IntegrationStatus,
  UNKNOWN_STATUS,
} from "../settings/IntegrationLayout";
import {
  ONEPASSWORD_STATUS,
  OnePasswordConnectorPanel,
  type OnePasswordConnectorPanelProps,
} from "../settings/OnePasswordConnectorPanel";
import {
  ProtonPassConnectorPanel,
  type ProtonPassConnectorPanelProps,
  protonPassStatus,
} from "../settings/ProtonPassConnectorPanel";
import {
  messagingPlatformText,
  messagingStateUnknown,
  SlackIntegrationPanel,
  type SlackIntegrationPanelProps,
  slackIntegrationState,
  slackOrchestrator,
} from "../settings/SlackIntegrationPanel";
import {
  TelegramIntegrationPanel,
  type TelegramIntegrationPanelProps,
  telegramIntegrationState,
  telegramOrchestrator,
} from "../settings/TelegramIntegrationPanel";
import {
  WeChatIntegrationPanel,
  type WeChatIntegrationPanelProps,
  wechatIntegrationState,
  wechatOrchestrator,
} from "../settings/WeChatIntegrationPanel";
import {
  WhatsAppConnectorPanel,
  type WhatsAppConnectorPanelProps,
  whatsappAgentAnswerers,
  whatsappAgentState,
} from "../settings/WhatsAppAgentPanel";
import { whatsappIntegrationState, whatsappOrchestrator } from "../settings/WhatsAppIntegrationPanel";

export type ConnectorDetail =
  | { id: "github"; props: GitHubConnectorPanelProps }
  | { id: "onepassword"; props: OnePasswordConnectorPanelProps }
  | { id: "bitwarden"; props: BitwardenConnectorPanelProps }
  | { id: "protonpass"; props: ProtonPassConnectorPanelProps }
  | { id: "slack" | "discord"; props: SlackIntegrationPanelProps }
  | { id: "telegram"; props: TelegramIntegrationPanelProps }
  | { id: "whatsapp"; props: WhatsAppConnectorPanelProps }
  | { id: "wechat"; props: WeChatIntegrationPanelProps };

export interface ConnectorSummary {
  status: IntegrationStatus;
  statusLabel: string;
  summary: string;
  agents?: IntegrationAgent[] | undefined;
}

function unknownSummary(t: TextValue["t"]): ConnectorSummary {
  return { status: UNKNOWN_STATUS.status, statusLabel: t(UNKNOWN_STATUS.label), summary: t("connector.readFailed") };
}

export function connectorSummary(detail: ConnectorDetail, t: TextValue["t"]): ConnectorSummary {
  switch (detail.id) {
    case "github": {
      const status = detail.props.status;
      const header = GITHUB_STATUS[status.state];
      const host = detail.props.hostName;
      return {
        status: header.status,
        statusLabel: t(header.label),
        summary:
          status.state === "connected"
            ? `@${status.login ?? ""}`
            : status.state === "expired"
              ? t("connector.github.expiredTitle")
              : host
                ? t("connector.github.descriptionHost", { host })
                : t("connector.github.description"),
      };
    }
    case "onepassword": {
      if (detail.props.statusError) return unknownSummary(t);
      const status = detail.props.status;
      const header = ONEPASSWORD_STATUS[status.state];
      const host = detail.props.hostName;
      return {
        status: header.status,
        statusLabel: t(header.label),
        summary:
          status.state === "connected" && status.loginCount !== null
            ? t("connector.onePassword.loginCount", { count: status.loginCount })
            : host
              ? t("connector.onePassword.descriptionHost", { host })
              : t("connector.onePassword.description"),
      };
    }
    case "bitwarden": {
      if (detail.props.statusError) return unknownSummary(t);
      const header = bitwardenStatus(detail.props);
      const host = detail.props.hostName;
      return {
        status: header.status,
        statusLabel: t(header.label),
        summary: host ? t("connector.bitwarden.descriptionHost", { host }) : t("connector.bitwarden.description"),
      };
    }
    case "protonpass": {
      if (detail.props.statusError) return unknownSummary(t);
      const status = detail.props.status;
      const header = protonPassStatus(detail.props);
      const host = detail.props.hostName;
      return {
        status: header.status,
        statusLabel: t(header.label),
        summary:
          header.status === "attention"
            ? t("connector.protonPass.expiredTitle")
            : status.state === "connected" && status.loginCount !== null
              ? t("connector.protonPass.loginCount", { count: status.loginCount })
              : host
                ? t("connector.protonPass.descriptionHost", { host })
                : t("connector.protonPass.description"),
      };
    }
    case "slack":
    case "discord": {
      if (messagingStateUnknown(detail.props)) return unknownSummary(t);
      const { connections, agents } = detail.props;
      const text = messagingPlatformText(detail.id);
      const state = slackIntegrationState(connections, agents, detail.id);
      if (connections.length > 1) {
        const orchestrators = connections.flatMap((connection) => slackOrchestrator(connection, agents) ?? []);
        return {
          status: state.status,
          statusLabel: t(state.label),
          summary:
            state.attention > 0
              ? t(text.attentionTitle, { count: state.attention })
              : t(text.summaryMany, { count: connections.length }),
          agents: orchestrators.filter(
            (agent, index) => orchestrators.findIndex((other) => other.id === agent.id) === index,
          ),
        };
      }
      const [connection] = connections;
      const orchestrator = connection ? slackOrchestrator(connection, agents) : null;
      const workspace = connection?.workspaceName;
      return {
        status: state.status,
        statusLabel: t(state.label),
        summary:
          state.attention > 0
            ? t(text.attentionTitle, { count: state.attention })
            : workspace === undefined
              ? t(text.description)
              : orchestrator
                ? t(text.summaryConnected, { workspace })
                : t(text.summaryNoAgent, { workspace }),
        agents: orchestrator ? [orchestrator] : [],
      };
    }
    case "telegram": {
      if (messagingStateUnknown(detail.props)) return unknownSummary(t);
      const { connections, agents } = detail.props;
      const state = telegramIntegrationState(connections, agents);
      const orchestrator = telegramOrchestrator(connections, agents);
      const count = connections.length;
      return {
        status: state.status,
        statusLabel: t(state.label),
        summary:
          state.attention > 0
            ? t("connector.telegram.attentionTitle", { count: state.attention })
            : count === 0
              ? t("connector.telegram.description")
              : orchestrator
                ? t("connector.telegram.summaryConnected", { count })
                : t("connector.telegram.summaryNoAgent", { count }),
        agents: orchestrator ? [orchestrator] : [],
      };
    }
    case "whatsapp": {
      const setup = detail.props.agentSetup;
      if (setup && (setup.connections.length > 0 || detail.props.connections.length === 0)) {
        if (messagingStateUnknown(setup)) return unknownSummary(t);
        const state = whatsappAgentState(setup.connections, setup.loadError);
        const count = setup.connections.length;
        return {
          status: state.status,
          statusLabel: t(state.label),
          summary:
            state.attention > 0
              ? t("connector.whatsappAgent.attentionTitle", { count: state.attention })
              : count === 0
                ? t("connector.whatsappAgent.description")
                : t("connector.whatsappAgent.summary", { count }),
          agents: whatsappAgentAnswerers(setup.connections, setup.agents),
        };
      }
      if (messagingStateUnknown(detail.props)) return unknownSummary(t);
      const { connections, agents } = detail.props;
      const state = whatsappIntegrationState(connections, agents);
      const orchestrator = whatsappOrchestrator(connections, agents);
      const count = connections.length;
      return {
        status: state.status,
        statusLabel: t(state.label),
        summary:
          state.attention > 0
            ? t("connector.whatsapp.attentionTitle", { count: state.attention })
            : count === 0
              ? t("connector.whatsapp.description")
              : orchestrator
                ? t("connector.whatsapp.summaryConnected", { count })
                : t("connector.whatsapp.summaryNoAgent", { count }),
        agents: orchestrator ? [orchestrator] : [],
      };
    }
    case "wechat": {
      if (messagingStateUnknown(detail.props)) return unknownSummary(t);
      const { connections, agents } = detail.props;
      const state = wechatIntegrationState(connections, agents);
      const orchestrator = wechatOrchestrator(connections, agents);
      const count = connections.length;
      return {
        status: state.status,
        statusLabel: t(state.label),
        summary:
          state.attention > 0
            ? t("connector.wechat.attentionTitle", { count: state.attention })
            : count === 0
              ? t("connector.wechat.description")
              : orchestrator
                ? t("connector.wechat.summaryConnected", { count })
                : t("connector.wechat.summaryNoAgent", { count }),
        agents: orchestrator ? [orchestrator] : [],
      };
    }
  }
}

export function connectorDescription(detail: ConnectorDetail, t: TextValue["t"]): string {
  switch (detail.id) {
    case "github": {
      const host = detail.props.hostName;
      return host ? t("connector.github.descriptionHost", { host }) : t("connector.github.description");
    }
    case "onepassword": {
      const host = detail.props.hostName;
      return host ? t("connector.onePassword.descriptionHost", { host }) : t("connector.onePassword.description");
    }
    case "bitwarden": {
      const host = detail.props.hostName;
      return host ? t("connector.bitwarden.descriptionHost", { host }) : t("connector.bitwarden.description");
    }
    case "protonpass": {
      const host = detail.props.hostName;
      return host ? t("connector.protonPass.descriptionHost", { host }) : t("connector.protonPass.description");
    }
    case "slack":
    case "discord":
      return t(messagingPlatformText(detail.id).description);
    case "telegram":
      return t("connector.telegram.description");
    case "whatsapp":
      return detail.props.agentSetup ? t("connector.whatsappAgent.description") : t("connector.whatsapp.description");
    case "wechat":
      return t("connector.wechat.description");
  }
}

export function ConnectorDetailPanel(
  props: { detail: ConnectorDetail; setup?: boolean | undefined } & IntegrationPageSlots,
) {
  const github = () => (props.detail.id === "github" ? props.detail : undefined);
  const onePassword = () => (props.detail.id === "onepassword" ? props.detail : undefined);
  const bitwarden = () => (props.detail.id === "bitwarden" ? props.detail : undefined);
  const protonPass = () => (props.detail.id === "protonpass" ? props.detail : undefined);
  const workspace = () => (props.detail.id === "slack" || props.detail.id === "discord" ? props.detail : undefined);
  const telegram = () => (props.detail.id === "telegram" ? props.detail : undefined);
  const whatsapp = () => (props.detail.id === "whatsapp" ? props.detail : undefined);
  const wechat = () => (props.detail.id === "wechat" ? props.detail : undefined);
  return (
    <Switch>
      <Match when={github()}>
        {(detail) => (
          <GitHubConnectorPanel
            {...detail().props}
            tagline={props.tagline}
            intro={props.intro}
            details={props.details}
          />
        )}
      </Match>
      <Match when={onePassword()}>
        {(detail) => (
          <OnePasswordConnectorPanel
            {...detail().props}
            tagline={props.tagline}
            intro={props.intro}
            details={props.details}
          />
        )}
      </Match>
      <Match when={bitwarden()}>
        {(detail) => (
          <BitwardenConnectorPanel
            {...detail().props}
            tagline={props.tagline}
            intro={props.intro}
            details={props.details}
          />
        )}
      </Match>
      <Match when={protonPass()}>
        {(detail) => (
          <ProtonPassConnectorPanel
            {...detail().props}
            tagline={props.tagline}
            intro={props.intro}
            details={props.details}
          />
        )}
      </Match>
      <Match when={workspace()}>
        {(detail) => (
          <SlackIntegrationPanel
            {...detail().props}
            platform={detail().id}
            setup={props.setup}
            tagline={props.tagline}
            intro={props.intro}
            details={props.details}
          />
        )}
      </Match>
      <Match when={telegram()}>
        {(detail) => (
          <TelegramIntegrationPanel
            {...detail().props}
            tagline={props.tagline}
            intro={props.intro}
            details={props.details}
          />
        )}
      </Match>
      <Match when={whatsapp()}>
        {(detail) => (
          <WhatsAppConnectorPanel
            {...detail().props}
            tagline={props.tagline}
            intro={props.intro}
            details={props.details}
          />
        )}
      </Match>
      <Match when={wechat()}>
        {(detail) => (
          <WeChatIntegrationPanel
            {...detail().props}
            tagline={props.tagline}
            intro={props.intro}
            details={props.details}
          />
        )}
      </Match>
    </Switch>
  );
}
