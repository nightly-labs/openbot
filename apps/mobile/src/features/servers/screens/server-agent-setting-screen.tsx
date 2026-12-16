import type { MobileTextKey } from "@openbot/i18n/mobile";
import { Stack, useLocalSearchParams } from "expo-router";
import type { ComponentType } from "react";
import { BackgroundProcessesSection } from "@/features/servers/components/background-processes";
import type { ServerAgentSetting } from "@/features/servers/components/host-setting-pages";
import { ServerCommitCoAuthorPage } from "@/features/servers/components/server-agent-defaults-sections";
import {
  ServerBrowsingMemoryPage,
  ServerMediaApprovalCreditsPage,
  ServerMemoryLimitPage,
  ServerMemoryReviewPage,
  ServerPersonalityPage,
  ServerRemoteChatContentPage,
  ServerSkillLearningPage,
} from "@/features/servers/components/server-learning-rows";
import { ServerSharedInstructionsPage } from "@/features/servers/components/server-shared-instructions";
import {
  ServerAgentLimitPage,
  ServerAgentTaskLimitPage,
  ServerTurnLimitPage,
} from "@/features/servers/components/server-turn-limits-rows";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { SettingsContent } from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { showsOnline } from "@/features/workspace/model/server-status";
import type { ServerChecks } from "@/features/workspace/model/workspace-types";
import { useText } from "@/shared/lib/text";

function BackgroundProcessesPage({ serverId }: { serverId: string }) {
  const online = useMobileWorkspaceSelector((workspace) =>
    showsOnline(workspace.servers.find((server) => server.id === serverId)),
  );
  return (
    <SettingsContent>
      <BackgroundProcessesSection serverId={serverId} online={online} />
    </SettingsContent>
  );
}

interface SettingPage {
  title: MobileTextKey;
  permits: (checks: ServerChecks, serverId: string) => boolean;
  Page: ComponentType<{ serverId: string }>;
}

const SETTING_PAGES = {
  turnLimit: {
    title: "mobile.server.settings.turnLimit",
    permits: (checks, serverId) => checks.canManageServerTurnLimits(serverId),
    Page: ServerTurnLimitPage,
  },
  agentTaskLimit: {
    title: "mobile.server.settings.agentTaskLimit",
    permits: (checks, serverId) => checks.canManageServerTurnLimits(serverId),
    Page: ServerAgentTaskLimitPage,
  },
  agentLimit: {
    title: "mobile.server.settings.agentLimit",
    permits: (checks, serverId) => checks.canManageServerAgentLimit(serverId),
    Page: ServerAgentLimitPage,
  },
  personality: {
    title: "mobile.server.route.personality",
    permits: (checks, serverId) => checks.canManageServerPersonality(serverId),
    Page: ServerPersonalityPage,
  },
  sharedInstructions: {
    title: "mobile.server.settings.sharedInstructions",
    permits: (checks, serverId) => checks.canManageServerSharedInstructions(serverId),
    Page: ServerSharedInstructionsPage,
  },
  memoryLimit: {
    title: "mobile.server.settings.memoryLimit",
    permits: (checks, serverId) => checks.canManageAgentMemoryLimit(serverId),
    Page: ServerMemoryLimitPage,
  },
  memoryReview: {
    title: "mobile.server.settings.memoryReview",
    permits: (checks, serverId) => checks.canManageMemoryReview(serverId),
    Page: ServerMemoryReviewPage,
  },
  skillLearning: {
    title: "mobile.server.settings.skillLearning",
    permits: (checks, serverId) => checks.canManageSkillLearning(serverId),
    Page: ServerSkillLearningPage,
  },
  browsingMemory: {
    title: "mobile.server.settings.browsingMemory",
    permits: (checks, serverId) => checks.canManageBrowsingMemory(serverId),
    Page: ServerBrowsingMemoryPage,
  },
  remoteChatContent: {
    title: "mobile.server.settings.remoteChatContent",
    permits: (checks, serverId) => checks.canManageRemoteChatContent(serverId),
    Page: ServerRemoteChatContentPage,
  },
  credits: {
    title: "mobile.settings.credits.title",
    permits: (checks, serverId) => checks.canManageMediaApprovalCredits(serverId),
    Page: ServerMediaApprovalCreditsPage,
  },
  commitCoAuthor: {
    title: "mobile.settings.agents.commitSection",
    permits: (checks, serverId) => checks.canManageAgentDefaults(serverId),
    Page: ServerCommitCoAuthorPage,
  },
  backgroundProcesses: {
    title: "mobile.settings.agents.processes.title",
    permits: (checks, serverId) => checks.canManageBackgroundProcesses(serverId),
    Page: BackgroundProcessesPage,
  },
} as const satisfies Record<ServerAgentSetting, SettingPage>;

function isServerAgentSetting(value: string | undefined): value is ServerAgentSetting {
  return value !== undefined && Object.hasOwn(SETTING_PAGES, value);
}

export function ServerAgentSettingScreen() {
  const { serverId, setting } = useLocalSearchParams<{ serverId: string; setting: string }>();
  if (!isServerAgentSetting(setting)) return null;
  return <SettingRoute serverId={serverId} page={SETTING_PAGES[setting]} />;
}

function SettingRoute({ serverId, page }: { serverId: string; page: SettingPage }) {
  const { t } = useText();
  const permitted = useMobileWorkspaceSelector((workspace) => page.permits(workspace, serverId));
  const { Page } = page;
  return (
    <>
      <Stack.Screen options={{ title: t(page.title) }} />
      {permitted ? (
        <Page serverId={serverId} />
      ) : (
        <ServerUnavailablePage serverId={serverId} permits={(checks) => page.permits(checks, serverId)} />
      )}
    </>
  );
}
