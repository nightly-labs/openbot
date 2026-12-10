import { attachmentMimeTypeForName } from "@openbot/contracts/attachment-files";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import { useCSSVariable } from "uniwind";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { ChannelAvatar } from "@/features/channels/components/channel-avatar";
import { AttachmentThumbnail } from "@/features/chat/components/attachment-preview";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import type { MobileAgent } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";
import type { IncomingShare } from "../model/incoming-share";
import { type ShareTarget, sameShareTarget } from "../model/last-share-target";
import type { ShareChoice } from "../model/share-choice";

const NO_MEMBERS: ReadonlyMap<string, MobileAgent> = new Map();

export function ShareContentSection({ share, footer }: { share: IncomingShare; footer?: string }) {
  const { t, format } = useText();
  return (
    <SettingsSection title={t("mobile.share.content")} footer={footer}>
      {share.text ? (
        <SettingsRow disclosure={false}>
          <Typography.Paragraph numberOfLines={4}>{share.text}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {share.files.map((file) => (
        <SettingsRow
          key={file.uri}
          disclosure={false}
          leading={
            <AttachmentThumbnail
              name={file.name}
              uri={attachmentMimeTypeForName(file.name).startsWith("image/") ? file.uri : null}
            />
          }
          supportingText={file.size === null ? undefined : format.fileSize(file.size)}
        >
          <Typography.Paragraph numberOfLines={1}>{file.name}</Typography.Paragraph>
        </SettingsRow>
      ))}
    </SettingsSection>
  );
}

export function ShareChoiceRow({
  choice,
  members,
  selected,
  disabled,
  onSelect,
}: {
  choice: ShareChoice;
  members: ReadonlyMap<string, MobileAgent> | undefined;
  selected: ShareTarget | null;
  disabled?: boolean;
  onSelect: (target: ShareTarget) => void;
}) {
  const accent = String(useCSSVariable("--openbot-accent"));
  const checked = sameShareTarget(selected, choice.target);
  return (
    <SettingsRow
      checked={checked}
      disabled={disabled}
      disclosure={false}
      accessibilityLabel={choice.name}
      leading={
        choice.kind === "agent" ? (
          <BloubAvatar
            agentId={choice.agent.id}
            serverId={choice.agent.serverId}
            hue={choice.agent.avatarHue}
            color={choice.agent.avatarColor}
            seed={choice.agent.avatarSeed}
            size={36}
            animateIdle={false}
          />
        ) : (
          <ChannelAvatar channel={choice.channel} agents={members ?? NO_MEMBERS} size={36} serverId={choice.serverId} />
        )
      }
      trailing={checked ? <Check size={18} color={accent} /> : null}
      onPress={() => onSelect(choice.target)}
    >
      <Typography.Paragraph numberOfLines={1}>{choice.name}</Typography.Paragraph>
    </SettingsRow>
  );
}
