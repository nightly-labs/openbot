import type { SignInRegion } from "./kimi-region";

export type McodeRegion = "cn" | "global";

export function mcodeRegion(region: SignInRegion): McodeRegion {
  return region === "mainland-cn" ? "cn" : "global";
}

export function mcodeLoginArgs(region: SignInRegion, code: boolean): readonly string[] {
  const args = ["login", "--region", mcodeRegion(region)];
  return code ? [...args, "--no-browser"] : args;
}
