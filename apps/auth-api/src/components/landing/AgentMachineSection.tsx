import { createSignal, For, onSettled, Show } from "solid-js";
import {
  type Box,
  type Cable,
  clockValue,
  type MachineCopy,
  type MachineLayout,
  type MachineState,
  machineJob,
  type Provider,
  providers,
  smallMachine,
  wideMachine,
} from "./agent-machine";
import { machineControls } from "./agent-machine-controls";
import { LandingIcon } from "./LandingIcon";
import { useLandingText } from "./LandingText";

function position(layout: MachineLayout, box: Box, x = 0, y = 0, w = 1, h = 1) {
  return {
    left: `${((box.x + x * box.width) / layout.width) * 100}%`,
    top: `${((box.y + y * box.height) / layout.height) * 100}%`,
    width: `${((w * box.width) / layout.width) * 100}%`,
    height: `${((h * box.height) / layout.height) * 100}%`,
  };
}

export function AgentMachineSection() {
  const landing = useLandingText();
  return (
    <Show keyed when={landing().machine}>
      {(text) => <Machine text={text} />}
    </Show>
  );
}

function Machine(props: { text: MachineCopy }) {
  const copy = () => props.text;
  const [layout, setLayout] = createSignal<MachineLayout>(wideMachine);
  const [playing, setPlaying] = createSignal(true);
  const [sound, setSound] = createSignal(true);
  const [unavailable, setUnavailable] = createSignal(false);
  const [ready, setReady] = createSignal(false);
  const cables: Cable[] = providers.map((_, top) => ({ top, bottom: (top + 1) % 3, path: [] }));
  const connection = (provider: Provider) => {
    const cable = cables.find((item) => providers[item.top] === provider);
    if (!cable) throw new RangeError("Missing connection");
    return cable;
  };
  const state: MachineState = {
    seconds: 0,
    level: 0.61,
    cables,
    drag: null,
    hover: null,
    dialing: false,
    dialFocus: false,
    held: null,
    keyAt: -0.33,
    gaze: null,
    pressedAt: -0.33,
    smileAt: -10,
    partyAt: -10,
    tasks: providers
      .toReversed()
      .map((name) => ({ ...machineJob(copy(), connection(name)), checked: true, changedAt: -1 })),
    pull: null,
    feed: 0,
    feedAt: -1,
    printAt: 0.77,
    routine: true,
    switchedAt: -1,
    switchFrom: 1,
    switchDrag: null,
    minutes: 478,
    before: 478,
    flipAt: -1,
    advanceAt: 2.12,
    adjusting: null,
    current: machineJob(copy(), connection("Claude")),
  };
  const [rows, setRows] = createSignal(state.tasks.slice());
  const [minutes, setMinutes] = createSignal(state.minutes);
  const [routine, setRoutine] = createSignal(state.routine);
  const [job, setJob] = createSignal(state.current);
  const routes = () => providers.map((provider) => machineJob(copy(), connection(provider)));
  const [links, setLinks] = createSignal(routes());
  let canvasRef: HTMLCanvasElement | undefined;
  let audio: AudioContext | undefined;
  let lastClick = -1;
  let loading = false;
  let taskFocused = false;
  let pending = 0;
  let nextPress = 2.67;
  let paint: ((layout: MachineLayout, animated: boolean) => void) | undefined;
  let refresh = () => {};
  const draw = () => {
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    paint?.(layout(), playing());
  };
  const redraw = () => {
    if (!pending) pending = requestAnimationFrame(draw);
  };
  const click = (pitch: number) => {
    if (!window.AudioContext || !sound()) return;
    try {
      audio ??= new AudioContext();
      const now = audio.currentTime;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(pitch, now);
      oscillator.frequency.exponentialRampToValueAtTime(70, now + 0.041);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.06);
    } catch {
      setSound(false);
    }
  };
  const select = (provider: Provider, reroute = false, automatic = false) => {
    state.smileAt = -10;
    state.partyAt = -10;
    state.current = machineJob(copy(), connection(provider));
    setJob(state.current);
    state.pressedAt = state.seconds - (playing() ? 0.085 : 2.4);
    state.keyAt = reroute ? -1 : state.pressedAt;
    state.printAt = state.seconds + 1.02;
    if (!playing()) controls.print();
    nextPress = state.seconds + (automatic ? 3 : 9);
    if (!automatic) {
      click(reroute ? 480 : 830);
      draw();
    }
  };
  const defer = () => {
    nextPress = state.seconds + 9;
  };
  const controls = machineControls({
    state,
    draw: redraw,
    click,
    playing,
    defer,
    syncTasks: () => setRows(state.tasks.slice()),
    syncTime: () => {
      setMinutes(state.minutes);
      setRoutine(state.routine);
    },
    connect: (cable) => {
      const jobs = routes();
      setLinks(jobs);
      state.tasks = state.tasks.map((task) => ({ ...task, ...jobs.find((item) => item.agent === task.agent) }));
      setRows(state.tasks.slice());
      select(machineJob(copy(), cable).provider, true);
    },
  });
  const hold = (provider: Provider | null) => {
    if (state.held === provider) return;
    state.held = provider;
    redraw();
  };
  const playback = (active: boolean) => {
    if (!active) {
      controls.cancel();
      for (const cable of cables) cable.settling = undefined;
      state.keyAt = -1;
      state.feed = 0;
      state.flipAt = -1;
      state.switchedAt = -1;
      for (const task of state.tasks) task.changedAt = -1;
    }
    setPlaying(active);
    refresh();
  };
  const smile = () => {
    const now = performance.now();
    if (now - lastClick < 550 && lastClick >= 0) state.partyAt = state.seconds;
    else {
      state.partyAt = -10;
      state.smileAt = state.seconds;
    }
    lastClick = now;
    defer();
    click(1300);
    draw();
  };

  onSettled(() => {
    const canvas = canvasRef;
    if (!canvas) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let disposed = false;
    let frame = 0;
    let last = 0;
    const tick = (stamp: number) => {
      frame = 0;
      if (!visible || document.hidden || !paint) return;
      if (!playing()) {
        draw();
        return;
      }
      if (!last || controls.busy() || pending || stamp - last >= 32) {
        state.seconds += last ? Math.min(0.1, (stamp - last) / 1000) : 0;
        last = stamp;
        controls.tick(taskFocused);
        if (state.seconds >= nextPress && !controls.busy() && !state.held) {
          const current = providers.indexOf(state.current.provider);
          select(providers[(current + 1) % 3] ?? "Claude", false, true);
        }
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    refresh = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !document.hidden && paint) frame = requestAnimationFrame(tick);
    };
    const motionChanged = () => playback(!motion.matches);
    motionChanged();
    const resize = () => {
      const width = canvas.clientWidth;
      const view = width < 690 ? smallMachine : wideMachine;
      const pixels = Math.min(view.width, Math.round(width * window.devicePixelRatio));
      if (view !== layout()) controls.cancel();
      setLayout(view);
      canvas.width = pixels;
      canvas.height = Math.round((pixels * view.height) / view.width);
      paint?.(view, playing());
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      if (visible && !loading) {
        loading = true;
        void import("./agent-machine-painter")
          .then(({ createMachinePainter }) => {
            if (disposed) return;
            paint = createMachinePainter(canvas, state, copy());
            resize();
            setReady(true);
            refresh();
          })
          .catch(() => {
            setUnavailable(true);
          });
      }
      refresh();
    });
    visibility.observe(canvas);
    const blur = () => {
      controls.cancel();
      controls.leave();
      hold(null);
    };
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", controls.cancelOnEscape);
    motion.addEventListener("change", motionChanged);
    document.addEventListener("visibilitychange", refresh);
    const gaze = (event: PointerEvent) => {
      if (!playing() || event.pointerType !== "mouse") return;
      const bounds = canvas.getBoundingClientRect();
      const view = layout();
      const screen = view.screen;
      const x = ((event.clientX - bounds.left) / bounds.width) * view.width;
      const y = ((event.clientY - bounds.top) / bounds.height) * view.height;
      const direction = (distance: number) => Math.max(-1, Math.min(1, distance));
      state.gaze = {
        x: direction(((x - screen.x) / screen.width) * 2 - 1),
        y: direction(((y - screen.y) / screen.height) * 2 - 1),
      };
    };
    const leave = () => {
      state.gaze = null;
    };
    const stage = canvas.parentElement;
    stage?.addEventListener("pointermove", gaze);
    stage?.addEventListener("pointerleave", leave);
    return () => {
      disposed = true;
      observer.disconnect();
      visibility.disconnect();
      window.removeEventListener("blur", blur);
      window.removeEventListener("keydown", controls.cancelOnEscape);
      cancelAnimationFrame(pending);
      motion.removeEventListener("change", motionChanged);
      document.removeEventListener("visibilitychange", refresh);
      stage?.removeEventListener("pointermove", gaze);
      stage?.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frame);
      void audio?.close();
    };
  });

  return (
    <section
      class="landing-section landing-machine"
      aria-labelledby="machine-title"
      id="machine"
      hidden={unavailable()}
    >
      <div class="landing-section-inner">
        <header class="landing-section-heading machine-heading">
          <h2 id="machine-title">{copy().title}</h2>
          <p id="machine-guide">{copy().description}</p>
        </header>
        <div class="machine-case" data-ready={ready() ? "true" : "false"}>
          <div class="machine-stage">
            <canvas ref={canvasRef} role="img" aria-labelledby="machine-title" aria-describedby="machine-guide" />
            <Show when={ready()}>
              <For each={providers}>
                {(provider, i) => (
                  <button
                    type="button"
                    class="machine-hit machine-key"
                    aria-label={provider}
                    aria-pressed={job().provider === provider ? "true" : "false"}
                    style={position(layout(), layout().keys, (32 + 272 * i()) / 868, 25 / 332, 260 / 868, 262 / 332)}
                    onPointerDown={(event) => {
                      if (event.button === 0 && event.isPrimary) hold(provider);
                    }}
                    onPointerLeave={() => hold(null)}
                    onPointerCancel={() => hold(null)}
                    onPointerUp={() => hold(null)}
                    onClick={() => select(provider)}
                  />
                )}
              </For>
              <button
                type="button"
                class="machine-hit"
                aria-label={copy().face}
                style={position(layout(), layout().screen)}
                onClick={smile}
              />
              <div
                class="machine-dial"
                style={position(layout(), layout().speaker, 51 / 362, 356 / 634, 260 / 362, 260 / 634)}
                onPointerDown={controls.dial}
                onPointerMove={controls.move}
                onPointerUp={controls.release}
                onPointerCancel={controls.cancel}
                onLostPointerCapture={controls.cancel}
              >
                <input
                  type="range"
                  min="0"
                  max="100"
                  value="61"
                  aria-label={copy().voice}
                  onFocus={() => {
                    state.dialFocus = true;
                    redraw();
                  }}
                  onBlur={() => {
                    state.dialFocus = false;
                    redraw();
                  }}
                  onInput={(event) => {
                    controls.setLevel(event.currentTarget.valueAsNumber);
                    defer();
                  }}
                />
              </div>
              <For each={[0, 1, 2]}>
                {(row) => (
                  <button
                    type="button"
                    class="machine-hit machine-task"
                    data-row={row}
                    style={position(layout(), layout().printer, 72 / 660, (123 + row * 70) / 414, 516 / 660, 70 / 414)}
                    aria-label={`${rows()[row]?.provider} · ${rows()[row]?.task}`}
                    aria-pressed={rows()[row]?.checked ? "true" : "false"}
                    onFocus={() => {
                      taskFocused = true;
                    }}
                    onBlur={() => {
                      taskFocused = false;
                    }}
                    onPointerDown={(event) => controls.paper(event, row)}
                    onPointerMove={controls.move}
                    onPointerUp={controls.release}
                    onPointerCancel={controls.cancel}
                    onLostPointerCapture={controls.cancel}
                    onClick={(event) => {
                      if (event.detail === 0) controls.toggleTask(row);
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                      event.preventDefault();
                      controls.roll(event.key === "ArrowUp" ? -1 : 1);
                    }}
                  />
                )}
              </For>
              <div
                class="machine-patch"
                style={position(layout(), layout().patch)}
                onPointerDown={controls.patch}
                onPointerMove={(event) => {
                  controls.move(event);
                  controls.hoverPatch(event);
                }}
                onPointerLeave={controls.leave}
                onPointerUp={controls.release}
                onPointerCancel={controls.cancel}
                onLostPointerCapture={controls.cancel}
              >
                <For each={providers}>
                  {(provider, i) => (
                    <button
                      type="button"
                      class="machine-hit machine-plug"
                      style={{ left: `${((102 + 216.5 * i()) / 637) * 100}%` }}
                      aria-label={`${copy().patch} · ${provider} → ${links()[i()]?.agent}`}
                      onClick={(event) => {
                        if (event.detail === 0) controls.cycle(connection(provider));
                      }}
                      onKeyDown={(event) => {
                        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                        event.preventDefault();
                        controls.cycle(connection(provider), event.key === "ArrowLeft" ? -1 : 1);
                      }}
                    />
                  )}
                </For>
              </div>
              <button
                type="button"
                class="machine-hit machine-routine"
                aria-label={copy().morning}
                aria-pressed={routine() ? "true" : "false"}
                style={
                  layout().header
                    ? position(layout(), layout().clock, 0, 0, 1, 98 / 414)
                    : position(layout(), layout().clock, 0, 0, 445 / 1012, 1)
                }
                onPointerEnter={(event) => controls.hoverClock(event, "routine")}
                onPointerLeave={controls.leave}
                onPointerDown={(event) => controls.slideRoutine(event, layout().header ? 40 / 571 : 44 / 445)}
                onPointerMove={controls.move}
                onPointerUp={controls.release}
                onPointerCancel={controls.cancel}
                onLostPointerCapture={controls.cancel}
                onClick={(event) => {
                  if (event.detail === 0) controls.toggleRoutine();
                }}
              />
              <For each={["hour", "minute"] as const}>
                {(field) => (
                  <div
                    class="machine-time"
                    style={position(
                      layout(),
                      layout().clock,
                      ((layout().header ? 0 : 430) + (field === "hour" ? 27 : 286)) / layout().clock.width,
                      (layout().header ? 98 : 53) / layout().clock.height,
                      258 / layout().clock.width,
                      210 / layout().clock.height,
                    )}
                    onPointerEnter={(event) => controls.hoverClock(event, field)}
                    onPointerLeave={controls.leave}
                    onPointerDown={(event) => controls.clock(event, field)}
                    onPointerMove={controls.move}
                    onPointerUp={controls.release}
                    onPointerCancel={controls.cancel}
                    onLostPointerCapture={controls.cancel}
                  >
                    <input
                      type="range"
                      min="0"
                      max={field === "hour" ? 23 : 59}
                      value={clockValue(minutes(), field)}
                      aria-label={copy()[field]}
                      aria-orientation="vertical"
                      onInput={(event) => controls.setField(field, event.currentTarget.valueAsNumber)}
                    />
                  </div>
                )}
              </For>
            </Show>
          </div>
          <Show when={ready()}>
            <div class="machine-toolbar">
              <div class="machine-status" dir="ltr" aria-live={playing() ? "off" : "polite"}>
                <span class="machine-led" />
                <span>Atlas · {job().provider}</span>
                <LandingIcon name="arrow-right" class="machine-icon" />
                <span>
                  {job().agent} · <bdi>{job().task}</bdi>
                </span>
              </div>
              <div class="machine-controls">
                <button
                  type="button"
                  aria-label={copy().sound}
                  aria-pressed={sound() ? "true" : "false"}
                  title={copy().sound}
                  onClick={() => {
                    setSound(!sound());
                  }}
                >
                  <svg
                    class="machine-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 9h4l5-4v14l-5-4H3Z" />
                    <path d={sound() ? "M16 8q3 4 0 8M19 5q6 7 0 14" : "M16 10l5 5m0-5-5 5"} />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label={playing() ? copy().pause : copy().play}
                  title={playing() ? copy().pause : copy().play}
                  onClick={() => playback(!playing())}
                >
                  <svg class="machine-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d={playing() ? "M6 5h4v14H6zm8 0h4v14h-4z" : "M6 4v16l14-8z"} />
                  </svg>
                </button>
              </div>
            </div>
          </Show>
        </div>
      </div>
    </section>
  );
}
