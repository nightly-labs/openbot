import type { HealthType, HealthWorkoutActivity } from "@openbot/contracts/health";
import { type NativeModule, requireOptionalNativeModule } from "expo";

export interface NativeHealthReadOptions {
  types: HealthType[];
  start: number;
  end: number;
  interval: string;
}

export interface NativeHealthWriteEntry {
  type: HealthType;
  value?: number;
  start: number;
  end?: number;
  activity?: HealthWorkoutActivity;
  energyKcal?: number;
  distanceMeters?: number;
}

declare class HealthModule extends NativeModule {
  isAvailable(): boolean;
  needsAuthorization(read: HealthType[], write: HealthType[]): Promise<boolean>;
  requestAuthorization(read: HealthType[], write: HealthType[]): Promise<void>;
  read(options: NativeHealthReadOptions): Promise<string>;
  write(entries: NativeHealthWriteEntry[]): Promise<string[]>;
}

export const nativeHealth = requireOptionalNativeModule<HealthModule>("OpenBotHealth");
