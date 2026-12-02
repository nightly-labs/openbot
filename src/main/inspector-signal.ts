export function ignoreInspectorSignal(packaged: boolean, platform: NodeJS.Platform): void {
  if (!packaged || platform === "win32") return;
  process.on("SIGUSR1", () => undefined);
}
