// The Terminal pane of a local agent: a shell in the agent's folder. Main owns the shell
// (`src/main/agent-terminals.ts`), so the pane can close and open again.

import { TERMINAL_INPUT_LIMIT, type TerminalOutput, type TerminalSnapshot } from "@openbot/contracts/ipc";
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertIcon,
  Button,
  RotateCcw,
  TriangleAlert,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { FitAddon } from "@xterm/addon-fit";
import { type ITheme, Terminal } from "@xterm/xterm";
import { createSignal, onSettled, Show } from "solid-js";
import { terminalPort } from "./terminal-port";

export interface AgentTerminalPaneProps {
  agentId: string;
  onClosePanel: () => void;
}

/** Converts a CSS colour of any syntax to the `rgba()` form that xterm reads, with an optional opacity. */
function resolvedColor(context: CanvasRenderingContext2D, color: string, opacity = 1): string | undefined {
  if (!color) return undefined;
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
  return `rgba(${red}, ${green}, ${blue}, ${((alpha / 255) * opacity).toFixed(3)})`;
}

/** The first background colour that is not transparent, from the element up. */
function surfaceColor(element: HTMLElement): string {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor;
    if (color && color !== "transparent" && !/rgba\([^)]*,\s*0\)$/u.test(color)) return color;
  }
  return getComputedStyle(document.body).backgroundColor;
}

/** The xterm theme from the palette tokens of the app, so the terminal follows light and dark. */
function paletteTheme(element: HTMLElement): ITheme {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const style = getComputedStyle(element);
  const token = (name: string) => style.getPropertyValue(name).trim();
  if (!context) return {};
  const color = (name: string, opacity?: number) => resolvedColor(context, token(name), opacity);
  // The terminal is transparent, so it shows the panel surface. The cursor needs a solid colour.
  const surface = resolvedColor(context, surfaceColor(element));
  const clear = resolvedColor(context, surfaceColor(element), 0);
  const foreground = color("--openbot-text-primary");
  const muted = color("--openbot-text-muted");
  const danger = color("--openbot-danger-text");
  const success = color("--openbot-success-text");
  const accent = color("--openbot-accent-text");
  const warning = color("--openbot-warning-text");
  return {
    background: clear,
    foreground,
    cursor: foreground,
    cursorAccent: surface,
    selectionBackground: color("--openbot-bg-control-active"),
    scrollbarSliderBackground: color("--openbot-text-muted", 0.25),
    scrollbarSliderHoverBackground: color("--openbot-text-muted", 0.4),
    scrollbarSliderActiveBackground: color("--openbot-text-muted", 0.5),
    black: muted,
    brightBlack: muted,
    red: danger,
    brightRed: danger,
    green: success,
    brightGreen: success,
    yellow: warning,
    brightYellow: warning,
    blue: accent,
    brightBlue: accent,
    magenta: accent,
    brightMagenta: accent,
    cyan: accent,
    brightCyan: accent,
    white: foreground,
    brightWhite: foreground,
  };
}

export default function AgentTerminalPane(props: AgentTerminalPaneProps) {
  const { t, errorMessage } = useText();
  const [cwd, setCwd] = createSignal("");
  const [exitCode, setExitCode] = createSignal<number | null>(null);
  const [failure, setFailure] = createSignal<string | null>(null);
  let pane: HTMLElement | undefined;
  let host: HTMLDivElement | undefined;
  let terminal: Terminal | undefined;
  let fit: FitAddon | undefined;
  /** The number of the last output event that the screen shows. */
  let seq = 0;

  const fitScreen = () => {
    if (terminal?.element?.clientWidth) fit?.fit();
  };

  const show = (snapshot: TerminalSnapshot) => {
    setCwd(snapshot.cwd);
    // A pane that opens again shows the end of the output once, then the events after it.
    if (!terminal || snapshot.seq === seq) return;
    terminal.reset();
    terminal.write(snapshot.data);
    seq = snapshot.seq;
  };

  const open = () => {
    const screen = terminal;
    if (!screen) return;
    setFailure(null);
    terminalPort()
      .terminal.open({ agentId: props.agentId, cols: screen.cols, rows: screen.rows })
      .then((snapshot) => {
        if (snapshot.running) setExitCode(null);
        show(snapshot);
        screen.focus();
      })
      .catch((error: unknown) => setFailure(errorMessage(error, t("error.agent.terminalFailed"))));
  };

  const restart = () => {
    // The new shell starts with an empty screen, as a new terminal window does.
    terminal?.reset();
    open();
  };

  onSettled(() => {
    if (!pane || !host) return;
    const element = host;
    const font = getComputedStyle(pane).getPropertyValue("--openbot-font-mono").trim();
    const screen = new Terminal({
      allowProposedApi: false,
      allowTransparency: true,
      convertEol: false,
      cursorBlink: true,
      cursorInactiveStyle: "outline",
      fontFamily: font || "monospace",
      fontSize: 12,
      lineHeight: 1.2,
      scrollback: 5_000,
      theme: paletteTheme(element),
    });
    const addon = new FitAddon();
    screen.loadAddon(addon);
    screen.open(element);
    terminal = screen;
    fit = addon;
    fitScreen();

    const port = terminalPort().terminal;
    const input = screen.onData((data) => {
      if (exitCode() !== null) return;
      // A long paste goes in parts that main accepts, in order.
      for (let start = 0; start < data.length; start += TERMINAL_INPUT_LIMIT) {
        const part = data.slice(start, start + TERMINAL_INPUT_LIMIT);
        void port.write({ agentId: props.agentId, data: part }).catch(() => undefined);
      }
    });
    const resize = screen.onResize(({ cols, rows }) => {
      if (exitCode() === null) void port.resize({ agentId: props.agentId, cols, rows }).catch(() => undefined);
    });
    const stopOutput = port.onOutput((output: TerminalOutput) => {
      // An event that the snapshot already holds, or that arrives before it, is not written twice.
      if (output.agentId !== props.agentId || output.seq <= seq) return;
      seq = output.seq;
      screen.write(output.data);
    });
    const stopExit = port.onExit((exit) => {
      if (exit.agentId === props.agentId) setExitCode(exit.exitCode);
    });

    const observer = new ResizeObserver(() => fitScreen());
    observer.observe(element);

    // The palette changes with the app's light or dark scheme.
    const retheme = () => {
      screen.options.theme = paletteTheme(element);
    };
    const scheme = new MutationObserver(retheme);
    scheme.observe(document.documentElement, { attributes: true });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", retheme);

    open();

    return () => {
      media.removeEventListener("change", retheme);
      scheme.disconnect();
      observer.disconnect();
      stopOutput();
      stopExit();
      input.dispose();
      resize.dispose();
      screen.dispose();
      terminal = undefined;
      fit = undefined;
    };
  });

  return (
    <aside ref={pane} class="browser-panel agent-terminal-pane" aria-label={t("conversation.sidePanel.pane.terminal")}>
      <header class="file-preview-header">
        <span class="agent-terminal-cwd" title={cwd()}>
          {cwd()}
        </span>
        <Button
          type="button"
          variant="ghost"
          class="browser-toolbar-button side-panel-pane-close"
          aria-label={t("conversation.sidePanel.closePanel")}
          onClick={() => props.onClosePanel()}
        >
          <X class="browser-toolbar-icon" />
        </Button>
      </header>
      <Show when={failure()}>
        {(message) => (
          <Alert tone="danger" role="alert" class="agent-terminal-alert" report={false}>
            <AlertIcon>
              <TriangleAlert aria-hidden="true" />
            </AlertIcon>
            <AlertContent>
              <AlertDescription>{message()}</AlertDescription>
            </AlertContent>
            <AlertActions>
              <Button type="button" variant="secondary" size="sm" onClick={() => open()}>
                <RotateCcw aria-hidden="true" />
                {t("conversation.terminal.restart")}
              </Button>
            </AlertActions>
          </Alert>
        )}
      </Show>
      <div ref={host} class="agent-terminal-host" />
      <Show when={exitCode() !== null}>
        <div class="agent-terminal-exit" role="status">
          <span>{t("conversation.terminal.exited", { code: String(exitCode() ?? 0) })}</span>
          <Button type="button" variant="secondary" size="sm" onClick={() => restart()}>
            <RotateCcw aria-hidden="true" />
            {t("conversation.terminal.restart")}
          </Button>
        </div>
      </Show>
    </aside>
  );
}
