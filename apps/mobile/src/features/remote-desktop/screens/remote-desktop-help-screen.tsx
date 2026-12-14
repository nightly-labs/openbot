import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { useText } from "@/shared/lib/text";
import {
  ArrowDownUp,
  ClipboardList,
  Command,
  Hand,
  Keyboard,
  List,
  Monitor,
  MousePointer2,
  Move,
  type OpenBotIcon,
  SquareMousePointer,
  ZoomIn,
} from "@/shared/ui/icons";

export function RemoteDesktopHelpScreen() {
  const { t } = useText();
  const foreground = String(useThemeColor("foreground"));
  const row = (Icon: OpenBotIcon, title: string, body: string) => (
    <SettingsRow leading={<Icon color={foreground} size={20} />} supportingText={body}>
      <Typography.Paragraph>{title}</Typography.Paragraph>
    </SettingsRow>
  );
  return (
    <SettingsContent>
      <SettingsSection title={t("mobile.server.remoteDesktop.help.pointer")}>
        {row(
          MousePointer2,
          t("mobile.server.remoteDesktop.help.move.title"),
          t("mobile.server.remoteDesktop.help.move.body"),
        )}
        {row(Hand, t("mobile.server.remoteDesktop.help.click.title"), t("mobile.server.remoteDesktop.help.click.body"))}
        {row(Move, t("mobile.server.remoteDesktop.help.drag.title"), t("mobile.server.remoteDesktop.help.drag.body"))}
        {row(
          List,
          t("mobile.server.remoteDesktop.help.rightClick.title"),
          t("mobile.server.remoteDesktop.help.rightClick.body"),
        )}
        {row(
          ArrowDownUp,
          t("mobile.server.remoteDesktop.help.scroll.title"),
          t("mobile.server.remoteDesktop.help.scroll.body"),
        )}
        {row(
          SquareMousePointer,
          t("mobile.server.remoteDesktop.help.trackpad.title"),
          t("mobile.server.remoteDesktop.help.trackpad.body"),
        )}
      </SettingsSection>
      <SettingsSection title={t("mobile.server.remoteDesktop.help.view")}>
        {row(ZoomIn, t("mobile.server.remoteDesktop.help.zoom.title"), t("mobile.server.remoteDesktop.help.zoom.body"))}
        {row(
          Monitor,
          t("mobile.server.remoteDesktop.help.display.title"),
          t("mobile.server.remoteDesktop.help.display.body"),
        )}
      </SettingsSection>
      <SettingsSection title={t("mobile.server.remoteDesktop.help.typing")}>
        {row(
          Keyboard,
          t("mobile.server.remoteDesktop.help.type.title"),
          t("mobile.server.remoteDesktop.help.type.body"),
        )}
        {row(
          Command,
          t("mobile.server.remoteDesktop.help.shortcut.title"),
          t("mobile.server.remoteDesktop.help.shortcut.body"),
        )}
        {row(
          ClipboardList,
          t("mobile.server.remoteDesktop.help.paste.title"),
          t("mobile.server.remoteDesktop.help.paste.body"),
        )}
      </SettingsSection>
    </SettingsContent>
  );
}
