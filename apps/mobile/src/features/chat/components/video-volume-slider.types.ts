export interface VideoVolumeSliderProps {
  value: number;
  length: number;
  color: string;
  label: string;
  onChange: (value: number) => void;
  onSlideStart: () => void;
  onSlideEnd: () => void;
}
