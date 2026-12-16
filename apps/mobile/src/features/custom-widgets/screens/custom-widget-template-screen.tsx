import { Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { BloubAvatarThumbnail } from "@/features/agents/components/bloub-avatar";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import {
  customWidgetRequestText,
  isCustomWidgetRequest,
  startCustomWidgetTemplate,
} from "../model/custom-widget-templates";
import { useTemplateAgents } from "../model/use-template-agents";

const ROW_PICTURE = 32;

export function CustomWidgetTemplateScreen() {
  const { t } = useText();
  const params = useLocalSearchParams<{ template?: string }>();
  const template = isCustomWidgetRequest(params.template) ? params.template : "own";
  const servers = useMobileWorkspaceSelector((workspace) => workspace.servers);
  const agents = useTemplateAgents();
  const [search, setSearch] = useState("");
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
  const placeholder = t("mobile.settings.shortcuts.search");

  return (
    <SettingsContent>
      <Stack.Screen options={{ title: t(customWidgetRequestText(template).title) }} />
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
      {agents.length === 0 ? (
        <SettingsNote>{t("mobile.widget.custom.settings.templatesOffline")}</SettingsNote>
      ) : groups.length === 0 ? (
        <SettingsNote>{t("mobile.settings.shortcuts.noMatches")}</SettingsNote>
      ) : (
        <>
          <SettingsNote>{t("mobile.widget.custom.settings.chooseAgent")}</SettingsNote>
          {groups.map((group) => (
            <SettingsSection key={group.server.id} title={group.server.name}>
              {group.agents.map((agent) => (
                <SettingsRow
                  key={agent.id}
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
                  onPress={() => startCustomWidgetTemplate(template, agent.serverId, agent.id)}
                >
                  <Typography.Paragraph numberOfLines={2}>{agent.name}</Typography.Paragraph>
                </SettingsRow>
              ))}
            </SettingsSection>
          ))}
        </>
      )}
    </SettingsContent>
  );
}
