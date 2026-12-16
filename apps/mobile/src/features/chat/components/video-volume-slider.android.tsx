import { Slider } from "heroui-native";
import { View } from "react-native";
import { useVolumeDraft } from "./use-volume-draft";
import type { VideoVolumeSliderProps } from "./video-volume-slider.types";

const STEPS = 100;

function fraction(next: number | number[]) {
  return ((Array.isArray(next) ? next[0] : next) ?? 0) / STEPS;
}

export function VideoVolumeSlider({ length, label, ...props }: VideoVolumeSliderProps) {
  const draft = useVolumeDraft(props);
  return (
    <View className="items-center" style={{ height: length }}>
      <Slider
        orientation="vertical"
        value={Math.round(draft.shown * STEPS)}
        minValue={0}
        maxValue={STEPS}
        step={1}
        onChange={(next) => draft.change(fraction(next))}
        onChangeEnd={(next) => {
          draft.change(fraction(next));
          draft.end();
        }}
      >
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb accessibilityLabel={label} />
        </Slider.Track>
      </Slider>
    </View>
  );
}
