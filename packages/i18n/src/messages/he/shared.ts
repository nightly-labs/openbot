import { messages as common } from "./common";
import { messages as followUps } from "./followUps";
import { messages as format } from "./format";
import { messages as language } from "./language";

export const shared = {
  ...common,
  ...followUps,
  ...format,
  ...language,
} as const;
