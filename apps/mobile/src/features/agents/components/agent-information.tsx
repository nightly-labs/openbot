import { analyticsRange, canAdministerServer } from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { withRoutineEndTimes } from "@openbot/team-client/team-api-requests";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { type PropsWithChildren, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { agentSkillsQuery } from "@/features/agents/model/agent-skills-query";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { SettingsNote, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import {
  type MobileAgent,
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { LoadFailedView, RetryLine } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";
import { AgentFiles } from "./agent-files";
import { ArchivedMemoryView, MemoryEditor, RoutineEditor } from "./agent-record-editor";
import { AgentRoutines } from "./agent-routines";
import { AgentSkills, CreateSkillAction } from "./agent-skills";
import { AgentUsageReport } from "./agent-usage-report";
import { UsageLoading } from "./usage-motion";
import { UsageRangePicker } from "./usage-range-picker";
import { useEventRoutines } from "./use-event-routines";

type ListKind = "usage" | "memories" | "archived-memories" | "routines" | "skills" | "files";
type RecordKind = "memory" | "archived-memory" | "routine";

const LIST_SECTION_TEXT = {
  usage: {
    title: "mobile.agent.info.usage.title",
    loading: "mobile.agent.info.usage.loading",
    reconnect: "mobile.agent.info.usage.reconnect",
    failed: "mobile.agent.info.usage.failed",
  },
  memories: {
    title: "mobile.agent.info.memories.title",
    loading: "mobile.agent.info.memories.loading",
    reconnect: "mobile.agent.info.memories.reconnect",
    failed: "mobile.agent.info.memories.failed",
  },
  "archived-memories": {
    title: "mobile.agent.info.archivedMemories.title",
    loading: "mobile.agent.info.archivedMemories.loading",
    reconnect: "mobile.agent.info.archivedMemories.reconnect",
    failed: "mobile.agent.info.archivedMemories.failed",
  },
  routines: {
    title: "mobile.agent.info.routines.title",
    loading: "mobile.agent.info.routines.loading",
    reconnect: "mobile.agent.info.routines.reconnect",
    failed: "mobile.agent.info.routines.failed",
  },
  skills: {
    title: "mobile.agent.info.skills.title",
    loading: "mobile.agent.info.skills.loading",
    reconnect: "mobile.agent.info.skills.reconnect",
    failed: "mobile.agent.info.skills.failed",
  },
  files: {
    title: "mobile.agent.info.files.title",
    loading: "mobile.agent.info.files.loading",
    reconnect: "mobile.agent.info.files.reconnect",
    failed: "mobile.agent.info.files.failed",
  },
} as const satisfies Record<
  ListKind,
  {
    title: MobileTextKey;
    loading: MobileTextKey;
    reconnect: MobileTextKey;
    failed: MobileTextKey;
  }
>;

const RECORD_SECTION_TEXT = {
  memory: {
    loading: "mobile.agent.info.memory.loading",
    failed: "mobile.agent.info.memory.failed",
  },
  "archived-memory": {
    loading: "mobile.agent.info.memory.loading",
    failed: "mobile.agent.info.archivedMemories.failed",
  },
  routine: {
    loading: "mobile.agent.info.routine.loading",
    failed: "mobile.agent.info.routine.failed",
  },
} as const satisfies Record<RecordKind, { loading: MobileTextKey; failed: MobileTextKey }>;

export function AgentInformation({
  agent,
  available,
  section,
}: {
  agent: MobileAgent;
  available: boolean;
  section:
    | "usage"
    | "memories"
    | "archived-memories"
    | "routines"
    | "memory"
    | "archived-memory"
    | "routine"
    | "skills"
    | "files";
}) {
  useEffect(() => {
    if (section === "usage") mobileAnalytics.track("usage_viewed", { scope: "agent" });
  }, [section]);
  const { t, format } = useText();
  const { recordId, startDate, endDate, timeZone } = useLocalSearchParams<{
    recordId?: string;
    startDate?: string;
    endDate?: string;
    timeZone?: string;
  }>();
  const workspace = useMobileWorkspaceActions();
  const role = useMobileWorkspaceSelector(
    (current) => current.servers.find((server) => server.id === agent.serverId)?.role,
  );
  const queryScope = useQueryScope();
  const [range, setRange] = useState(() =>
    startDate && endDate && timeZone ? { agentId: agent.id, startDate, endDate, timeZone } : analyticsRange(agent.id),
  );
  const options = { enabled: available, retry: false, staleTime: 0, gcTime: 0 };
  const memories = useQuery({
    ...options,
    enabled: available && (section === "memories" || section === "memory"),
    queryKey: queryKeys.agentRecord(queryScope, agent.serverId, agent.id, "memories"),
    queryFn: () => workspace.loadAgentMemories(agent.id, agent.serverId),
  });
  const memorySelection = useQuery({
    ...options,
    enabled: available && (section === "memories" || section === "memory"),
    queryKey: queryKeys.agentRecord(queryScope, agent.serverId, agent.id, "memory-selection"),
    queryFn: () => workspace.loadAgentMemorySelection(agent.id, agent.serverId),
  });
  const canArchive = useMobileWorkspaceSelector((current) => current.canArchiveAgentMemories(agent.serverId));
  const archivedMemories = useQuery({
    ...options,
    enabled:
      available &&
      canArchive &&
      (section === "memories" || section === "archived-memories" || section === "archived-memory"),
    queryKey: queryKeys.agentRecord(queryScope, agent.serverId, agent.id, "archived-memories"),
    queryFn: () => workspace.loadArchivedAgentMemories(agent.id, agent.serverId),
  });
  const archivedMemory = archivedMemories.data?.find((item) => item.id === recordId);
  const archivedLoad = {
    pending: archivedMemories.isPending,
    failed: archivedMemories.isError,
    error: archivedMemories.error,
    retrying: archivedMemories.isFetching,
    retry: () => void archivedMemories.refetch(),
  };
  const selectionById = new Map(memorySelection.data?.selections.map((entry) => [entry.memoryId, entry]));
  const memoryLoad = {
    pending: memories.isPending || memorySelection.isPending,
    failed: memories.isError || memorySelection.isError,
    error: memories.error ?? memorySelection.error,
    retrying: memories.isFetching || memorySelection.isFetching,
    retry: () => {
      void memories.refetch();
      void memorySelection.refetch();
    },
  };
  const showsRoutines = available && (section === "routines" || section === "routine");
  const { syncCollections } = workspace;
  useEffect(
    () => (showsRoutines ? syncCollections.routines.retain(agent.serverId, agent.id) : undefined),
    [showsRoutines, syncCollections, agent.serverId, agent.id],
  );
  const routines = useQuery({
    ...options,
    enabled: showsRoutines,
    queryKey: queryKeys.agentRecord(queryScope, agent.serverId, agent.id, "routines"),
    queryFn: () => workspace.loadAgentRoutines(agent.id, agent.serverId),
  });
  const { eventsEnabled, eventRoutines, webhookRoutines } = useEventRoutines(
    { kind: "agent", id: agent.id },
    agent.serverId,
    available && (section === "routines" || section === "routine"),
    queryKeys.agentEventRoutines(queryScope, agent.serverId, agent.id),
  );
  const onceRoutinesEnabled = available && section === "routine" && Boolean(recordId);
  const onceRoutines = useQuery({
    ...options,
    enabled: onceRoutinesEnabled,
    queryKey: queryKeys.agentOnceRoutines(queryScope, agent.serverId, agent.id),
    queryFn: () => workspace.loadOnceAgentRoutines(agent.id, agent.serverId),
  });
  const endTimesSupported = useMobileWorkspaceSelector((current) => current.canUseRoutineEndTimes(agent.serverId));
  const endTimes = useQuery({
    ...options,
    enabled: showsRoutines && endTimesSupported,
    queryKey: queryKeys.agentRoutineEndTimes(queryScope, agent.serverId, agent.id),
    queryFn: () => workspace.loadRoutineEndTimes(agent.id, agent.serverId),
  });
  const endTimeEntries = endTimesSupported ? (endTimes.data ?? []) : [];
  const allRoutines = withRoutineEndTimes([...(routines.data ?? []), ...webhookRoutines], endTimeEntries);
  const shownRoutines = [
    ...allRoutines,
    ...withRoutineEndTimes(onceRoutinesEnabled ? (onceRoutines.data ?? []) : [], endTimeEntries),
  ];
  const onceNeeded =
    onceRoutinesEnabled &&
    !allRoutines.some((item) => item.id === recordId) &&
    !eventRoutines.data?.some((item) => item.id === recordId);
  const routineLoad = {
    pending: routines.isPending || (eventsEnabled && eventRoutines.isPending) || (onceNeeded && onceRoutines.isPending),
    failed: routines.isError || (eventsEnabled && eventRoutines.isError) || (onceNeeded && onceRoutines.isError),
    error: routines.error ?? eventRoutines.error ?? onceRoutines.error,
    retrying: routines.isFetching || eventRoutines.isFetching || onceRoutines.isFetching,
    retry: () => {
      void routines.refetch();
      if (eventsEnabled) void eventRoutines.refetch();
      if (onceNeeded) void onceRoutines.refetch();
    },
  };
  const manageSkills = useMobileWorkspaceSelector((current) => current.canManageAgentSkills(agent.serverId));
  const skillsQuery = agentSkillsQuery(queryScope, agent.serverId, agent.id, manageSkills, workspace.loadAgentSkills);
  const skillsKey = skillsQuery.queryKey;
  const skills = useQuery({ ...options, ...skillsQuery, enabled: available && section === "skills" });
  const forceStorageScan = useRef(false);
  const storage = useQuery({
    ...options,
    enabled: available && section === "files",
    queryKey: queryKeys.agentRecord(queryScope, agent.serverId, agent.id, "storage"),
    queryFn: () => {
      const force = forceStorageScan.current;
      forceStorageScan.current = false;
      return workspace.loadAgentStorage(agent.id, agent.serverId, force);
    },
  });
  function rescanStorage() {
    forceStorageScan.current = true;
    void storage.refetch();
  }
  const usage = useQuery({
    ...options,
    enabled: available && section === "usage",
    queryKey: queryKeys.agentUsage(queryScope, agent.serverId, agent.id, available, range),
    placeholderData: keepPreviousData,
    queryFn: async () =>
      (await workspace.loadHostAnalytics(range, agent.serverId)) ?? workspace.loadAgentAnalytics(range, agent.serverId),
  });
  return (
    <>
      {section === "usage" ? (
        <View className="gap-4">
          <UsageRangePicker range={range} onChange={(selected) => setRange({ ...selected, agentId: agent.id })} />
          <InformationSection
            kind="usage"
            list
            available={available}
            pending={usage.isPending}
            failed={usage.isError}
            error={usage.error}
            retrying={usage.isFetching}
            retry={() => void usage.refetch()}
          >
            {usage.data ? (
              <UsageLoading loading={usage.isPlaceholderData}>
                <AgentUsageReport result={usage.data} />
              </UsageLoading>
            ) : (
              <Typography.Paragraph>{t("mobile.agent.usage.unsupported")}</Typography.Paragraph>
            )}
          </InformationSection>
        </View>
      ) : null}
      {section === "memories" && memorySelection.data ? (
        <SettingsNote>
          {t("mobile.agent.info.memory.inclusion.explanation")}{" "}
          {t("mobile.agent.info.memory.inclusion.capacity", {
            used: format.fileSize(memorySelection.data.usedBytes),
            total: format.fileSize(memorySelection.data.budgetBytes),
          })}
        </SettingsNote>
      ) : null}
      {section === "memories" ? (
        <InformationSection kind="memories" list available={available} {...memoryLoad}>
          {memories.data?.map((memory) => (
            <SettingsRow
              key={memory.id}
              supportingText={
                selectionById.has(memory.id)
                  ? t(
                      selectionById.get(memory.id)?.inclusion === "essential"
                        ? "mobile.agent.info.memory.inclusion.essential"
                        : "mobile.agent.info.memory.inclusion.searchable",
                    )
                  : undefined
              }
              onPress={() =>
                router.push({
                  pathname: "/agent-info/[agentId]/memory",
                  params: { agentId: agent.id, serverId: agent.serverId, recordId: memory.id },
                })
              }
            >
              <Typography.Paragraph numberOfLines={2}>{memory.text}</Typography.Paragraph>
            </SettingsRow>
          ))}
          {!memories.data?.length ? (
            <SettingsRow>
              <Typography.Paragraph className="text-grouped-secondary">
                {t("mobile.agent.info.noMemories")}
              </Typography.Paragraph>
            </SettingsRow>
          ) : null}
          <SettingsRow
            onPress={() =>
              router.push({
                pathname: "/agent-info/[agentId]/memory",
                params: { agentId: agent.id, serverId: agent.serverId },
              })
            }
          >
            <Typography.Paragraph>{t("mobile.agent.info.addMemory")}</Typography.Paragraph>
          </SettingsRow>
        </InformationSection>
      ) : null}
      {section === "memories" && canArchive && available ? (
        <SettingsSection footer={t("mobile.agent.info.memory.archiveFooter")}>
          <SettingsRow
            value={archivedMemories.data ? format.number(archivedMemories.data.length) : undefined}
            onPress={() =>
              router.push({
                pathname: "/agent-info/[agentId]/archived-memories",
                params: { agentId: agent.id, serverId: agent.serverId },
              })
            }
          >
            <Typography.Paragraph>{t("mobile.agent.info.archivedMemories.title")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {section === "archived-memories" ? (
        <InformationSection kind="archived-memories" list available={available} {...archivedLoad}>
          {archivedMemories.data?.map((memory) => (
            <SettingsRow
              key={memory.id}
              supportingText={t("mobile.agent.info.memory.archivedAt", {
                date: format.date(new Date(memory.archivedAt), { dateStyle: "medium" }),
              })}
              onPress={() =>
                router.push({
                  pathname: "/agent-info/[agentId]/archived-memory",
                  params: { agentId: agent.id, serverId: agent.serverId, recordId: memory.id },
                })
              }
            >
              <Typography.Paragraph numberOfLines={2}>{memory.text}</Typography.Paragraph>
            </SettingsRow>
          ))}
          {!archivedMemories.data?.length ? (
            <SettingsRow>
              <Typography.Paragraph className="text-grouped-secondary">
                {t("mobile.agent.info.noArchivedMemories")}
              </Typography.Paragraph>
            </SettingsRow>
          ) : null}
        </InformationSection>
      ) : null}
      {section === "routines" ? (
        <InformationSection kind="routines" list available={available} {...routineLoad}>
          <AgentRoutines
            agent={agent}
            routines={allRoutines}
            queryKey={queryKeys.agentRecord(queryScope, agent.serverId, agent.id, "routines")}
          />
        </InformationSection>
      ) : null}
      {section === "skills" ? (
        <>
          {available && manageSkills ? <CreateSkillAction agent={agent} /> : null}
          <InformationSection
            kind="skills"
            list
            available={available}
            pending={skills.isPending}
            failed={skills.isError}
            error={skills.error}
            retrying={skills.isFetching}
            retry={() => void skills.refetch()}
          >
            {skills.data === null ? (
              <SettingsSection>
                <SettingsRow>
                  <Typography.Paragraph>{t("mobile.agent.info.skillsUnsupported")}</Typography.Paragraph>
                </SettingsRow>
              </SettingsSection>
            ) : skills.data ? (
              <AgentSkills agent={agent} skills={skills.data} manage={manageSkills} queryKey={skillsKey} />
            ) : null}
          </InformationSection>
          <SettingsNote>
            {t(manageSkills ? "mobile.agent.info.skillsAddOnComputer" : "mobile.agent.info.skillsManaged")}
          </SettingsNote>
        </>
      ) : null}
      {section === "files" ? (
        <InformationSection
          kind="files"
          list
          available={available}
          pending={storage.isPending}
          failed={storage.isError}
          error={storage.error}
          retrying={storage.isFetching}
          retry={rescanStorage}
        >
          {storage.data ? (
            <AgentFiles
              agent={agent}
              usage={storage.data}
              canDelete={canAdministerServer(role)}
              onChanged={rescanStorage}
            />
          ) : (
            <SettingsSection>
              <SettingsRow>
                <Typography.Paragraph>{t("mobile.agent.info.filesUnsupported")}</Typography.Paragraph>
              </SettingsRow>
            </SettingsSection>
          )}
        </InformationSection>
      ) : null}
      {section === "memory" ? (
        !recordId ? (
          <MemoryEditor agent={agent} available={available} selection={memorySelection.data} />
        ) : (
          <RecordSection kind="memory" available={available} {...memoryLoad}>
            {memories.data?.some((item) => item.id === recordId) ? (
              <MemoryEditor
                key={recordId}
                agent={agent}
                available={available && !memories.isError}
                memory={memories.data.find((item) => item.id === recordId)}
                selection={memorySelection.data}
                selectionAvailable={!memorySelection.isError}
              />
            ) : (
              <SettingsRow>
                <Typography.Paragraph>{t("mobile.agent.info.memoryGone")}</Typography.Paragraph>
              </SettingsRow>
            )}
          </RecordSection>
        )
      ) : null}
      {section === "archived-memory" ? (
        <RecordSection kind="archived-memory" available={available} {...archivedLoad}>
          {archivedMemory ? (
            <ArchivedMemoryView
              key={archivedMemory.id}
              agent={agent}
              available={available && !archivedMemories.isError}
              memory={archivedMemory}
            />
          ) : (
            <SettingsRow>
              <Typography.Paragraph>{t("mobile.agent.info.memoryGone")}</Typography.Paragraph>
            </SettingsRow>
          )}
        </RecordSection>
      ) : null}
      {section === "routine" ? (
        !recordId ? (
          <RoutineEditor agent={agent} available={available} />
        ) : (
          <RecordSection kind="routine" available={available} {...routineLoad}>
            {shownRoutines.some((item) => item.id === recordId) ? (
              <RoutineEditor
                key={recordId}
                agent={agent}
                available={available && !routines.isError && !(eventsEnabled && eventRoutines.isError)}
                routine={
                  withRoutineEndTimes(eventRoutines.data ?? [], endTimeEntries).find((item) => item.id === recordId) ??
                  shownRoutines.find((item) => item.id === recordId)
                }
              />
            ) : (
              <SettingsRow>
                <Typography.Paragraph>{t("mobile.agent.info.routineGone")}</Typography.Paragraph>
              </SettingsRow>
            )}
          </RecordSection>
        )
      ) : null}
    </>
  );
}

interface LoadState {
  pending: boolean;
  failed: boolean;
  error?: unknown;
  retrying?: boolean;
  retry: () => void;
}

function RecordSection({
  kind,
  available,
  pending,
  failed,
  retrying,
  retry,
  children,
}: PropsWithChildren<LoadState & { kind: RecordKind; available: boolean }>) {
  const { t } = useText();
  const text = RECORD_SECTION_TEXT[kind];
  return (
    <View className="gap-4">
      {!pending ? children : null}
      {!available ? (
        <Typography.Paragraph>{t("mobile.agent.info.reconnectToSave")}</Typography.Paragraph>
      ) : pending ? (
        <Typography.Paragraph>{t(text.loading)}</Typography.Paragraph>
      ) : failed ? (
        <RetryLine message={t(text.failed)} retrying={retrying} onRetry={retry} />
      ) : null}
    </View>
  );
}

function InformationSection({
  kind,
  list = false,
  available,
  pending,
  failed,
  error,
  retrying,
  retry,
  children,
}: PropsWithChildren<LoadState & { kind: ListKind; list?: boolean; available: boolean }>) {
  const { t } = useText();
  const text = LIST_SECTION_TEXT[kind];
  if (list && available && !pending && !failed)
    return kind === "memories" || kind === "archived-memories" ? (
      <SettingsSection>{children}</SettingsSection>
    ) : (
      children
    );
  if (available && !pending && failed)
    return <LoadFailedView title={t(text.failed)} error={error} retrying={retrying} onRetry={retry} />;
  return (
    <SettingsSection title={t(text.title)}>
      <SettingsRow>
        <View className="gap-2">
          {!available ? (
            <Typography.Paragraph>{t(text.reconnect)}</Typography.Paragraph>
          ) : pending ? (
            <Typography.Paragraph>{t(text.loading)}</Typography.Paragraph>
          ) : (
            children
          )}
        </View>
      </SettingsRow>
    </SettingsSection>
  );
}
