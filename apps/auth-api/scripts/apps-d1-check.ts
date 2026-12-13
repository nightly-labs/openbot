import { APPS_D1 } from "../src/server/apps-d1-tables";
import { checkD1Split, type D1SplitCheckTarget, runD1SplitCheck } from "./d1-split-check";

export async function checkAppsD1(target: D1SplitCheckTarget) {
  const { splitState, differences, ...report } = await checkD1Split(
    { name: "apps-d1-check", split: APPS_D1, binding: "APPS_DB" },
    target,
  );
  return {
    ...report,
    differences: differences.map((difference) => ({
      table: difference.table,
      main: difference.main,
      apps: difference.split,
    })),
    appsState: splitState,
  };
}

if (import.meta.main) await runD1SplitCheck("apps-d1-check", checkAppsD1);
