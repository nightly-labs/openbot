export interface CreditAmountSliderProps {
  value: number;
  maximum: number;
  color: string;
  label: string;
  onChange: (value: number) => void;
}
