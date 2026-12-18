import { type MeetModelId, meetModelChoices, VOICE_MODELS } from "@openbot/contracts/ipc";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Typography } from "heroui-native";
import { useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { SettingsSection } from "@/features/settings/components/settings-content";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { type MenuAction, MenuView } from "@/shared/components/menu-view";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { ChevronsUpDown } from "@/shared/ui/icons";

interface MeetModelMenuProps {
  serverId: string;
  callId: string | null;
  modelId?: MeetModelId | undefined;
  disabled?: boolean;
}

export function MeetModelMenu(props: MeetModelMenuProps) {
  const available = useMobileWorkspaceSelector((workspace) => workspace.canManageMeetModel(props.serverId));
  return available ? <ModelSelector {...props} /> : null;
}

function ModelSelector({ serverId, callId, modelId, disabled }: MeetModelMenuProps) {
  const { t, errorMessage } = useText();
  const { theme } = useUniwind();
  const { meetModelSettings } = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const queryKey = queryKeys.meetModel(useQueryScope(), serverId, callId, modelId);
  const query = useQuery({
    queryKey,
    queryFn: () => meetModelSettings({ callId }, serverId),
    staleTime: 0,
    retry: false,
  });
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const snapshot = query.data;
  const live = callId !== null;
  const models = snapshot ? meetModelChoices(snapshot) : [];
  const selected =
    models.find((model) => model.id === snapshot?.modelId) ??
    VOICE_MODELS.find((model) => model.id === (snapshot?.modelId ?? modelId));
  const missing = snapshot && !snapshot.available.includes(snapshot.modelId);
  const name = selected?.name ?? (missing ? t("mobile.chat.meet.model") : t("common.loading"));
  const pending = disabled || saving;
  const actions: MenuAction[] = [];
  for (const kind of ["local", "cloud"] as const) {
    const choices = models.filter((model) => model.kind === kind);
    if (!choices.length) continue;
    const label = kind === "local" ? t("mobile.chat.meet.modelLocal") : t("mobile.chat.meet.modelCloud");
    actions.push({
      id: kind,
      title: "",
      displayInline: true,
      subactions: [
        { id: `${kind}-title`, title: label, attributes: { disabled: true } },
        ...choices.map<MenuAction>((model) => ({
          id: model.id,
          title:
            live && snapshot?.defaultModelId === model.id
              ? t("mobile.chat.meet.modelDefault", { name: model.name })
              : model.name,
          state: selected?.id === model.id ? "on" : "off",
          attributes: { disabled: pending },
        })),
      ],
    });
  }
  async function change(next: MeetModelId) {
    if (pending || next === selected?.id) return;
    void haptics.selection();
    setSaving(true);
    setFailure(null);
    try {
      const updated = await meetModelSettings({ callId, modelId: next }, serverId);
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, updated);
    } catch (error) {
      setFailure(errorMessage(error, t("mobile.chat.meet.modelFailed")));
    } finally {
      setSaving(false);
    }
  }

  const content = (
    <View className={live ? "gap-1" : "gap-1 px-4 py-3"}>
      {query.isError && !snapshot ? (
        <Button size="sm" variant="tertiary" onPress={() => void query.refetch()}>
          <Button.Label>{t("common.retry")}</Button.Label>
        </Button>
      ) : (
        <MenuView
          colorScheme={theme === "dark" ? "dark" : "light"}
          actions={actions}
          onOpenMenu={() => {
            if (!saving) void query.refetch();
          }}
          onPressAction={({ nativeEvent }) => {
            const choice = models.find((model) => model.id === nativeEvent.event);
            if (choice) void change(choice.id);
          }}
        >
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={live ? t("mobile.chat.meet.modelActive", { name }) : t("mobile.chat.meet.model")}
            accessibilityValue={{ text: name }}
            accessibilityState={{ busy: saving, disabled: !!pending }}
            className="min-h-10 flex-row items-center gap-2"
          >
            <View className="flex-1 gap-0.5">
              <Typography.Paragraph type={live ? "body-xs" : "body-sm"} className="text-muted">
                {live ? t("mobile.chat.meet.modelCall") : t("mobile.chat.meet.model")}
              </Typography.Paragraph>
              <Typography.Paragraph type="body-sm" weight="medium">
                {name}
              </Typography.Paragraph>
            </View>
            <ChevronsUpDown size={16} />
          </View>
        </MenuView>
      )}
      {failure || query.isError || missing ? (
        <Typography.Paragraph type="body-xs" accessibilityRole="alert" className="text-danger-text">
          {failure ?? (query.isError ? t("mobile.chat.meet.modelFailed") : t("mobile.chat.meet.modelMissing"))}
        </Typography.Paragraph>
      ) : null}
    </View>
  );
  return live ? (
    content
  ) : (
    <SettingsSection title={t("mobile.chat.meet.modelSection")} footer={t("mobile.chat.meet.modelDetails")}>
      {content}
    </SettingsSection>
  );
}
