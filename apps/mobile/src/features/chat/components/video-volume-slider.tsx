import { Host } from "@expo/ui";
import { Slider } from "@expo/ui/swift-ui";
import { accessibilityLabel, frame, rotationEffect, tint } from "@expo/ui/swift-ui/modifiers";
import { useVolumeDraft } from "./use-volume-draft";
import type { VideoVolumeSliderProps } from "./video-volume-slider.types";

const THICKNESS = 44;

export function VideoVolumeSlider({ length, color, label, ...props }: VideoVolumeSliderProps) {
  const draft = useVolumeDraft(props);
  return (
    <Host style={{ width: THICKNESS, height: length }} colorScheme="dark">
      <Slider
        value={draft.shown}
        min={0}
        max={1}
        modifiers={[
          frame({ width: length }),
          rotationEffect(-90),
          frame({ width: THICKNESS, height: length }),
          tint(color),
          accessibilityLabel(label),
        ]}
        onValueChange={draft.change}
        onEditingChanged={(editing) => {
          if (!editing) draft.end();
        }}
      />
    </Host>
  );
}
