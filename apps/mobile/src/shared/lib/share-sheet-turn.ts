import { Platform } from "react-native";
import { untilActive } from "./until-foreground";

let shareSheetTurn: Promise<void> = Promise.resolve();

export function inShareSheetTurn(open: () => Promise<void>): Promise<void> {
  if (Platform.OS !== "android") return untilActive().then(open);
  const turn = shareSheetTurn.then(async () => {
    await untilActive();
    await open();
  });
  shareSheetTurn = turn.catch(() => undefined);
  return turn;
}
