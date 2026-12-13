const APPIMAGE_LAUNCH_VARIABLES = ["ARGV0", "OWD"] as const;

export function removeAppImageLaunchEnvironment(environment: NodeJS.ProcessEnv, platform: NodeJS.Platform): void {
  if (platform !== "linux" || (environment.APPIMAGE === undefined && environment.APPDIR === undefined)) return;
  for (const name of APPIMAGE_LAUNCH_VARIABLES) delete environment[name];
}
