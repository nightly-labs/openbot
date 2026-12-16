import { untilActive } from "./until-foreground";

let shareSheetTurn: Promise<void> = Promise.resolve();

export function inShareSheetTurn(open: () => Promise<void>): Promise<void> {
  const turn = shareSheetTurn.then(async () => {
    await untilActive();
    await open();
  });
  shareSheetTurn = turn.catch(() => undefined);
  return turn;
}
