import type { RemoteFileUpload } from "@openbot/team-client/remote-peer";
import type { Href } from "expo-router";
import { Button } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import ImagePlus from "lucide-react-native/icons/image-plus";
import Trash2 from "lucide-react-native/icons/trash";
import { useRef, useState } from "react";
import { SaveError } from "@/shared/components/save-error";
import { haptics } from "@/shared/lib/haptics";
import { pickAvatarPhoto } from "@/shared/lib/pick-avatar-photo";
import type { SaveFailure } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";

export interface AgentPhotoDraft extends RemoteFileUpload {
  uri: string;
}

export function AgentPhotoPicker({
  hasPhoto,
  cropRoute,
  disabled,
  onChange,
  onBusyChange,
}: {
  hasPhoto: boolean;
  cropRoute: Href;
  disabled: boolean;
  onChange: (photo: AgentPhotoDraft | null) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const { t, errorMessage } = useText();
  const foreground = useThemeColor("foreground");
  const pending = useRef(false);
  const [failure, setFailure] = useState<SaveFailure | null>(null);
  async function choose() {
    if (disabled || pending.current) return;
    pending.current = true;
    onBusyChange(true);
    setFailure(null);
    try {
      const photo = await pickAvatarPhoto(cropRoute);
      if (photo) onChange({ uri: photo.uri, name: photo.name, mimeType: photo.mimeType, base64: photo.base64 });
    } catch (cause) {
      setFailure({ message: errorMessage(cause, t("mobile.agent.photo.openFailed")), cause });
    } finally {
      pending.current = false;
      onBusyChange(false);
    }
  }
  return (
    <>
      <Button
        isIconOnly
        variant="ghost"
        accessibilityLabel={t(hasPhoto ? "mobile.agent.photo.change" : "mobile.agent.photo.add")}
        isDisabled={disabled}
        onPress={() => {
          void haptics.impact("soft");
          void choose();
        }}
      >
        <ImagePlus color={foreground} size={20} />
      </Button>
      {hasPhoto ? (
        <Button
          isIconOnly
          variant="ghost"
          accessibilityLabel={t("mobile.agent.photo.remove")}
          isDisabled={disabled}
          onPress={() => {
            void haptics.selection();
            setFailure(null);
            onChange(null);
          }}
        >
          <Trash2 color={foreground} size={20} />
        </Button>
      ) : null}
      <SaveError failure={failure} align="center" className="w-full" />
    </>
  );
}
