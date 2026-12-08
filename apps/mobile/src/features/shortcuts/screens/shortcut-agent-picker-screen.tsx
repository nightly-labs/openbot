import { router, Stack } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import AudioWaveform from "lucide-react-native/icons/audio-waveform";
import Check from "lucide-react-native/icons/check";
import { useState } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { BloubAvatarThumbnail } from "@/features/agents/components/bloub-avatar";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { haptics } from "@/shared/lib/haptics";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { saveShortcutAgent, useShortcutAgent } from "../model/shortcut-agent";
import type { ShortcutTarget } from "../model/shortcut-target";

const ROW_PICTURE = 32;

export function ShortcutAgentPickerScreen() {
  const { t } = useText();
  const { session } = useMobileSession();
  const ink = String(useThemeColor("foreground"));
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const servers = useMobileWorkspaceSelector((current) => current.servers);
  const agents = useMobileWorkspaceSelector((current) => current.agents);
  const target = useShortcutAgent((state) => state.target);
  const ready = useShortcutAgent((state) => state.account !== null);
  const saving = useShortcutAgent((state) => state.saving);
  const [search, setSearch] = useState("");
  const apiUrl = session?.apiUrl;
  const userId = session?.user.id;

  const words = search.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  const groups = servers
    .map((server) => ({
      server,
      agents: agents.filter(
        (agent) =>
          agent.serverId === server.id &&
          words.every((word) => `${agent.name} ${server.name}`.toLocaleLowerCase().includes(word)),
      ),
    }))
    .filter((group) => group.agents.length > 0);

  const choose = (next: ShortcutTarget | null) => {
    if (!apiUrl || !userId || !ready || saving) return;
    if (next?.serverId !== target?.serverId || next?.agentId !== target?.agentId) {
      void haptics.selection();
      void saveShortcutAgent(apiUrl, userId, next).catch((error: unknown) => {
        showFailureAlert(error, "settings", t("mobile.settings.saveFailed"));
      });
    }
    if (router.canGoBack()) router.back();
  };
  const mark = <Check size={18} color={ink} />;
  const placeholder = t("mobile.settings.shortcuts.search");

  return (
    <SettingsContent>
      {isIOS ? (
        <Stack.SearchBar
          placeholder={placeholder}
          autoCapitalize="none"
          hideWhenScrolling={false}
          hideNavigationBar={false}
          onChangeText={(event) => setSearch(event.nativeEvent.text)}
          onCancelButtonPress={() => setSearch("")}
        />
      ) : (
        <SheetFormField
          label={placeholder}
          hideLabel
          appearance="soft"
          placeholder={placeholder}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          value={search}
          onChangeText={setSearch}
        />
      )}
      {words.length === 0 ? (
        <SettingsSection>
          <SettingsRow
            checked={target === null}
            disclosure={false}
            disabled={!ready || saving}
            leading={
              <View
                className="items-center justify-center rounded-full bg-grouped-border"
                style={{ width: ROW_PICTURE, height: ROW_PICTURE }}
              >
                <AudioWaveform size={16} color={muted} />
              </View>
            }
            trailing={target === null ? mark : null}
            onPress={() => choose(null)}
          >
            <Typography.Paragraph>{t("mobile.settings.shortcuts.none")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {agents.length === 0 ? (
        <SettingsNote>{t("mobile.settings.shortcuts.card.noAgents")}</SettingsNote>
      ) : groups.length === 0 ? (
        <SettingsNote>{t("mobile.settings.shortcuts.noMatches")}</SettingsNote>
      ) : (
        groups.map((group) => (
          <SettingsSection key={group.server.id} title={group.server.name}>
            {group.agents.map((agent) => {
              const checked = target?.serverId === agent.serverId && target.agentId === agent.id;
              return (
                <SettingsRow
                  key={agent.id}
                  checked={checked}
                  disclosure={false}
                  disabled={!ready || saving}
                  leading={
                    <BloubAvatarThumbnail
                      agentId={agent.id}
                      serverId={agent.serverId}
                      hue={agent.avatarHue}
                      color={agent.avatarColor}
                      seed={agent.avatarSeed}
                      size={ROW_PICTURE}
                    />
                  }
                  trailing={checked ? mark : null}
                  onPress={() => choose({ serverId: agent.serverId, agentId: agent.id })}
                >
                  <Typography.Paragraph numberOfLines={2}>{agent.name}</Typography.Paragraph>
                </SettingsRow>
              );
            })}
          </SettingsSection>
        ))
      )}
    </SettingsContent>
  );
}
