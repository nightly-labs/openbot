import { execFile, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { win32 } from "node:path";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { SELECTION_SPEECH_LIMIT } from "@openbot/contracts/ipc";
import type { Screen } from "electron";
import type * as Koffi from "koffi";
import type { SelectionAnchor } from "./selected-text";

const execute = promisify(execFile);
const requireModule = createRequire(import.meta.url);
const UI_AUTOMATION = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
function Get-Selection {
  $element = [System.Windows.Automation.AutomationElement]::FocusedElement
  if (!$element -or $element.Current.IsPassword) { return }
  $pattern = $null
  if (!$element.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$pattern)) { return }
  return [pscustomobject]@{ Element = $element; Ranges = $pattern.GetSelection() }
}
function Get-Anchor($selection) {
  $start = [System.Windows.Automation.Text.TextPatternRangeEndpoint]::Start
  $end = [System.Windows.Automation.Text.TextPatternRangeEndpoint]::End
  foreach ($range in $selection.Ranges) {
    if ($range.CompareEndpoints($start, $range, $end) -eq 0) { continue }
    $identity = $selection.Element.GetRuntimeId() -join '.'
    $rects = $range.GetBoundingRectangles()
    if (!$rects.Count) { return "$identity,0,0,0,0" }
    $rect = $rects[-1]
    return ($identity, [int]$rect.X, [int]$rect.Y, [int]$rect.Width, [int]$rect.Height) -join ','
  }
}
`;
const WATCH_SELECTION = `${UI_AUTOMATION}
while ($null -ne [Console]::ReadLine()) {
  $key = ''
  try { $key = Get-Anchor (Get-Selection) } catch { $key = '' }
  [Console]::WriteLine([string]$key)
}
`;
const READ_SELECTION = `${UI_AUTOMATION}
$selection = Get-Selection
if (!$selection) { exit 0 }
if ($env:OPENBOT_SELECTION_ANCHOR -and (Get-Anchor $selection) -ne $env:OPENBOT_SELECTION_ANCHOR) { exit 0 }
$remaining = ${SELECTION_SPEECH_LIMIT + 1}
$separator = ''
foreach ($range in $selection.Ranges) {
  $text = $range.GetText($remaining)
  if (!$text) { continue }
  [Console]::Write($separator + $text)
  $remaining -= $text.Length + $separator.Length
  $separator = [string][char]10
  if ($remaining -le 0) { break }
}
`;

function powershell() {
  const root = process.env.SystemRoot || process.env.windir;
  if (!root || !/^[a-zA-Z]:[\\/]/u.test(root)) throw new Error("Windows system directory unavailable.");
  return win32.join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}

function windowApi() {
  const koffi: typeof Koffi = requireModule("koffi");
  const user = koffi.load("user32.dll");
  return {
    foreground: user.func("intptr_t __stdcall GetForegroundWindow()"),
    input: user.func("int __stdcall GetLastInputInfo(void *)"),
    button: user.func("int16_t __stdcall GetAsyncKeyState(int)"),
  };
}

export async function windowsSelectedText(signal: AbortSignal, expected?: string) {
  const { foreground } = windowApi();
  const window = foreground();
  if (!window || (expected && !expected.startsWith(`${window}:`))) return "";
  const { stdout } = await execute(powershell(), ["-NoProfile", "-NonInteractive", "-Command", READ_SELECTION], {
    signal,
    windowsHide: true,
    encoding: "utf8",
    env: { ...process.env, OPENBOT_SELECTION_ANCHOR: expected?.split(":")[1] ?? "" },
    maxBuffer: 4 * (SELECTION_SPEECH_LIMIT + 1),
  });
  return foreground() === window ? stdout : "";
}

export function watchWindowsSelection(
  screen: Pick<Screen, "screenToDipRect">,
  changed: (anchor: SelectionAnchor | null) => void,
): () => void {
  const { foreground, input, button } = windowApi();
  const host = spawn(powershell(), ["-NoProfile", "-NonInteractive", "-Command", WATCH_SELECTION], {
    windowsHide: true,
    stdio: ["pipe", "pipe", "ignore"],
  });
  const lines = createInterface({ input: host.stdout });
  const lastInput = Buffer.alloc(8);
  lastInput.writeUInt32LE(8);
  let pending = false;
  let closed = false;
  let target = "";
  let stamp = -1;
  const timer = setInterval(() => {
    if (pending || button(1) < 0 || !input(lastInput)) return;
    const window = String(foreground());
    const time = lastInput.readUInt32LE(4);
    if (stamp === time && target === window) return;
    stamp = time;
    target = window;
    pending = true;
    host.stdin.write("check\n");
  }, 200);
  lines.on("line", (line) => {
    pending = false;
    if (closed) return;
    if (String(foreground()) !== target || !/^[.\d-]+(?:,-?\d+){4}$/u.test(line)) {
      changed(null);
      return;
    }
    const [, x, y, width, height] = line.split(",").map(Number);
    const bounds =
      width && height && x !== undefined && y !== undefined
        ? screen.screenToDipRect(null, { x, y, width, height })
        : null;
    changed({ key: `${target}:${line}`, bounds });
  });
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    lines.close();
    host.stdin.end();
    if (host.exitCode === null) host.kill();
    changed(null);
  }
  host.once("error", close);
  host.once("exit", close);
  host.stdin.on("error", close);
  return close;
}
