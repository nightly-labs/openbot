import type { AgentAccessRole } from "@openbot/contracts/ipc";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useRef, useState } from "react";
import { type LayoutChangeEvent, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { HeaderAddAction } from "@/features/servers/components/header-add-action";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { SortableServerList } from "@/features/servers/components/sortable-server-list";
import { everyoneLevel, roleLevel, useServerRoles } from "@/features/servers/model/use-server-roles";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useFontScale } from "@/shared/lib/font-scale";
import { useText } from "@/shared/lib/text";
import { ShieldCheck, UsersRound } from "@/shared/ui/icons";

const ROW_PADDING_HEIGHT = 28;
const ROW_TEXT_HEIGHT = 40;

function movedOrder(order: readonly string[], id: string, step: -1 | 1): string[] | null {
  const from = order.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= order.length) return null;
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

function shownOrder(roles: readonly AgentAccessRole[], pending: readonly string[] | undefined): string[] {
  const ids = roles.map((role) => role.id);
  if (!pending) return ids;
  const known = new Set(ids);
  const kept = pending.filter((id) => known.has(id));
  return [...kept, ...ids.filter((id) => !kept.includes(id))];
}

export function ServerRolesScreen() {
  const { t, format } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const fontScale = useFontScale();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { available, roles, action, everyone, list, agents, save } = useServerRoles(serverId);
  const [pendingOrder, setPendingOrder] = useState<string[] | undefined>();
  const [dragging, setDragging] = useState(false);
  const heights = useRef(new Map<string, number>());
  const [measuredHeight, setMeasuredHeight] = useState(0);
  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageServerRoles(serverId)} />;
  if (!everyone || !list)
    return (
      <SettingsContent>
        {roles.isError ? (
          <ServerLoadFailedView
            title={t("mobile.server.roles.loadFailed")}
            error={roles.error}
            retrying={roles.isFetching}
            onRetry={() => void roles.refetch()}
          />
        ) : (
          <SettingsNote>{t("mobile.server.roles.loading")}</SettingsNote>
        )}
      </SettingsContent>
    );

  const agentCount = (count: number) => t("mobile.server.roles.agentCount", { count });
  const open = (params: { roleId: string } | { everyone: "1" }) =>
    router.push({ pathname: "/server-settings/role", params: { serverId, ...params } });
  const byId = new Map(list.map((role) => [role.id, role]));
  const order = shownOrder(list, pendingOrder);
  const rowHeight = Math.max(measuredHeight, Math.ceil(ROW_PADDING_HEIGHT + ROW_TEXT_HEIGHT * fontScale));
  const ownLevels = agents.filter((agent) => everyoneLevel(everyone, agent.id) !== "manage").length;

  const reorder = (ids: string[]) => {
    if (action.isPending) return false;
    setPendingOrder(ids);
    void save((change) => {
      const roleById = new Map(change.roles.map((role) => [role.id, role]));
      change.roles = [
        ...ids.flatMap((id) => {
          const role = roleById.get(id);
          return role ? [role] : [];
        }),
        ...change.roles.filter((role) => !ids.includes(role.id)),
      ];
    }).then(() => setPendingOrder(undefined));
    return true;
  };
  const measure = (id: string) => (event: LayoutChangeEvent) => {
    heights.current.set(id, Math.ceil(event.nativeEvent.layout.height));
    const tallest = Math.max(0, ...order.map((roleId) => heights.current.get(roleId) ?? 0));
    if (tallest !== measuredHeight) setMeasuredHeight(tallest);
  };

  const roleRow = (id: string) => {
    const role = byId.get(id);
    if (!role) return null;
    const index = order.indexOf(id);
    const count = agents.filter((agent) => roleLevel(role, agent.id) !== "none").length;
    const members = t("mobile.server.roles.memberCount", { count: role.memberIds.length });
    const up = movedOrder(order, id, -1);
    const down = movedOrder(order, id, 1);
    return (
      <View className="bg-grouped" onLayout={measure(id)}>
        {index > 0 ? <View className="ml-4 h-px bg-grouped-border" /> : null}
        <SettingsRow
          leading={<RowIcon icon={ShieldCheck} />}
          supportingText={members}
          value={format.number(count)}
          accessibilityLabel={t("mobile.server.roles.rowLabel", {
            name: role.name,
            members,
            agents: agentCount(count),
          })}
          accessibilityActions={[
            ...(up ? [{ name: "moveUp", label: t("mobile.server.roles.moveUp") }] : []),
            ...(down ? [{ name: "moveDown", label: t("mobile.server.roles.moveDown") }] : []),
          ]}
          onAccessibilityAction={(event) => {
            const next = event.nativeEvent.actionName === "moveUp" ? up : down;
            if (next) reorder(next);
          }}
          onPress={() => open({ roleId: role.id })}
        >
          <Typography.Paragraph numberOfLines={1}>{role.name}</Typography.Paragraph>
        </SettingsRow>
      </View>
    );
  };

  return (
    <SettingsContent scrollEnabled={!dragging}>
      <HeaderAddAction
        label={t("mobile.server.roles.create")}
        onPress={() => router.push({ pathname: "/server-settings/role-name", params: { serverId } })}
      />
      <SettingsSection>
        <SettingsRow
          leading={<RowIcon icon={UsersRound} />}
          supportingText={t("mobile.server.roles.allMembers")}
          value={format.number(ownLevels)}
          accessibilityLabel={t("mobile.server.roles.rowLabel", {
            name: t("mobile.server.roles.everyone"),
            members: t("mobile.server.roles.allMembers"),
            agents: agentCount(ownLevels),
          })}
          onPress={() => open({ everyone: "1" })}
        >
          <Typography.Paragraph>{t("mobile.server.roles.everyone")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection
        title={t("mobile.server.roles.title")}
        footer={t(order.length > 1 ? "mobile.server.roles.listHint" : "mobile.server.roles.assignHint")}
      >
        {order.length === 0 ? (
          <SettingsRow disclosure={false}>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.roles.empty")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : (
          <SortableServerList
            activation="hold"
            color={muted}
            ids={order}
            rowHeight={rowHeight}
            renderRow={roleRow}
            onDragActive={setDragging}
            onReorder={reorder}
          />
        )}
      </SettingsSection>
      <SettingsNote>{t("mobile.server.roles.description")}</SettingsNote>
    </SettingsContent>
  );
}
