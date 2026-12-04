import { useEffect, useRef, useState } from "react";
import type { VideoVolumeSliderProps } from "./video-volume-slider.types";

export function useVolumeDraft({
  value,
  onChange,
  onSlideStart,
  onSlideEnd,
}: Pick<VideoVolumeSliderProps, "value" | "onChange" | "onSlideStart" | "onSlideEnd">) {
  const [shown, setShown] = useState(value);
  const sliding = useRef(false);

  useEffect(() => {
    if (!sliding.current) setShown(value);
  }, [value]);

  function change(next: number) {
    if (!sliding.current) {
      sliding.current = true;
      onSlideStart();
    }
    setShown(next);
    onChange(next);
  }

  function end() {
    if (!sliding.current) return;
    sliding.current = false;
    onSlideEnd();
  }

  return { shown, change, end };
}
