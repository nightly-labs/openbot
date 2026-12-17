import { router } from "expo-router";
import { Typography } from "heroui-native";
import { serverVoiceModels, useServerVoiceModel } from "@/features/servers/model/use-server-voice-model";
import { SettingsRow } from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useText } from "@/shared/lib/text";
import { AudioLines } from "@/shared/ui/icons";

export function ServerVoiceModelRow({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { query } = useServerVoiceModel(serverId);
  const snapshot = query.data;
  const selected = snapshot ? serverVoiceModels(snapshot).find((model) => model.id === snapshot.modelId) : undefined;
  return (
    <SettingsRow
      leading={<RowIcon icon={AudioLines} />}
      value={selected?.name}
      onPress={() => router.push({ pathname: "/server-settings/voice-model", params: { serverId } })}
    >
      <Typography.Paragraph>{t("mobile.server.route.voiceModel")}</Typography.Paragraph>
    </SettingsRow>
  );
}
