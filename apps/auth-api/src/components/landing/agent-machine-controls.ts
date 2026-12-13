import {
  type Cable,
  type ClockField,
  cableEnd,
  cableOrder,
  clockValue,
  type MachineState,
  type Point,
  paperOffset,
  type Row,
  socket,
  switchPosition,
} from "./agent-machine";

function localPoint(event: PointerEvent, element: HTMLElement, width: number, height: number): Point {
  const bounds = element.getBoundingClientRect();
  return [
    ((event.clientX - bounds.left) * width) / bounds.width,
    ((event.clientY - bounds.top) * height) / bounds.height,
  ];
}

function distance([x, y]: Point, [a, b]: Point) {
  return Math.hypot(x - a, y - b);
}

function hitCable(state: MachineState, point: Point, touch: boolean) {
  let nearest: Cable | null = null;
  let gap = touch ? 35 : 8;
  for (const index of cableOrder.toReversed()) {
    const cable = state.cables[index];
    if (!cable) continue;
    const margin = !touch && cable === state.hover ? 3 : 0;
    let edge =
      Math.min(distance(point, cableEnd(state, cable, "top")), distance(point, cableEnd(state, cable, "bottom"))) - 43;
    for (const p of cable.path) edge = Math.min(edge, distance(point, p) - 18);
    if (edge <= margin) return cable;
    if (edge - margin < gap) {
      nearest = cable;
      gap = edge - margin;
    }
  }
  return nearest;
}

interface Controls {
  state: MachineState;
  draw: () => void;
  click: (pitch: number) => void;
  connect: (cable: Cable) => void;
  playing: () => boolean;
  defer: () => void;
  syncTasks: () => void;
  syncTime: () => void;
}

export function machineControls({ state, draw, click, connect, playing, defer, syncTasks, syncTime }: Controls) {
  interface Gesture {
    id: number;
    element: HTMLElement;
    start: Point;
    move: (event: PointerEvent, dragged: boolean) => void;
    end: (cancel: boolean, dragged: boolean) => void;
    dragged: boolean;
  }
  let gesture: Gesture | null = null;
  const begin = (element: HTMLElement, event: PointerEvent, move: Gesture["move"], end: Gesture["end"]) => {
    element.setPointerCapture(event.pointerId);
    element.style.cursor = "grabbing";
    gesture = { id: event.pointerId, element, start: [event.clientX, event.clientY], move, end, dragged: false };
    defer();
  };
  const move = (event: PointerEvent) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    if (distance(gesture.start, [event.clientX, event.clientY]) >= 4) gesture.dragged = true;
    gesture.move(event, gesture.dragged);
  };
  const finish = (cancel: boolean) => {
    const active = gesture;
    if (!active) return;
    gesture = null;
    if (active.element.hasPointerCapture(active.id)) active.element.releasePointerCapture(active.id);
    active.element.style.cursor = "";
    active.end(cancel, active.dragged);
    defer();
    draw();
  };
  const release = (event: PointerEvent) => {
    if (event.pointerId !== gesture?.id) return;
    move(event);
    finish(false);
  };
  const cancel = (event?: PointerEvent) => {
    if (!event || event.pointerId === gesture?.id) finish(true);
  };
  const cancelOnEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape") cancel();
  };
  const setLevel = (value: number) => {
    const level = Math.max(0, Math.min(100, Math.round(value))) / 100;
    if (state.level === level) return;
    if (Math.floor(level * 12) !== Math.floor(state.level * 12)) click(300 + level * 600);
    state.level = level;
    draw();
  };
  const dial = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (gesture || !event.isPrimary || event.button !== 0) return;
    const element = event.currentTarget;
    const input = element.querySelector("input");
    if (!input) return;
    const point = (e: PointerEvent) => localPoint(e, element, 260, 260);
    const [x, y] = point(event);
    const initial = state.level * 100;
    const radius = Math.hypot(x - 130, y - 130);
    const linear = radius < 48;
    const step = y > 211 && Math.abs(x - 130) > 84;
    let angle = Math.atan2(x - 130, 130 - y);
    let value = radius > 94 && !step ? Math.max(0, Math.min(100, 50 + (angle * 100) / 4.8)) : initial;
    const update = (next: number) => {
      setLevel(next);
      input.value = String(Math.round(state.level * 100));
    };
    state.dialing = true;
    begin(
      element,
      event,
      (e, dragged) => {
        if (!dragged) return;
        const [a, b] = point(e);
        if (linear) update(initial + (a - x + y - b) / 2);
        else {
          if (Math.hypot(a - 130, b - 130) < 24) return;
          const next = Math.atan2(a - 130, 130 - b);
          const delta = next - angle;
          angle = next;
          value = Math.min(100, Math.max(0, value + (Math.atan2(Math.sin(delta), Math.cos(delta)) * 100) / 4.8));
          update(value);
        }
      },
      (cancelled, dragged) => {
        state.dialing = false;
        if (cancelled) update(initial);
        else if (!dragged && !linear) {
          if (step) update(initial + (x < 130 ? -5 : 5));
          else update(50 + (angle * 100) / 4.8);
        }
      },
    );
    draw();
  };
  const settle = (cable: Cable) => {
    cable.settling = playing()
      ? { start: state.seconds, top: cableEnd(state, cable, "top"), bottom: cableEnd(state, cable, "bottom") }
      : undefined;
  };
  const swap = (cable: Cable, row: Row, target: number) => {
    const other = state.cables.find((candidate) => candidate[row] === target);
    if (!other || other === cable) return;
    settle(other);
    other[row] = cable[row];
    cable[row] = target;
    connect(cable);
  };
  const cycle = (cable: Cable, step = 1) => {
    if (gesture) return;
    settle(cable);
    swap(cable, "bottom", (cable.bottom + step + 3) % 3);
  };
  const hover = (target: MachineState["hover"]) => {
    if (state.hover === target) return;
    state.hover = target;
    draw();
  };
  const patch = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (gesture || !event.isPrimary || event.button !== 0) return;
    const element = event.currentTarget;
    const point = (e: PointerEvent) => localPoint(e, element, 637, 414);
    const start = point(event);
    const cable = hitCable(state, start, event.pointerType === "touch");
    if (!cable) return;
    const row: Row = start[1] < 222 ? "top" : "bottom";
    state.hover = null;
    state.drag = { cable, row, point: cableEnd(state, cable, row), target: null };
    begin(
      element,
      event,
      (e, dragged) => {
        const drag = state.drag;
        if (!drag || !dragged) return;
        const [x, y] = point(e);
        const column = Math.max(0, Math.min(2, Math.round((x - 102) / 216.5)));
        const near: Row = Math.abs(y - 222) < 16 ? drag.row : y < 222 ? "top" : "bottom";
        const anchor = socket(near, column);
        const d = distance([x, y], anchor);
        const target = d < 92 && x >= 0 && x <= 637 && y >= 0 && y <= 414 ? column : null;
        if (target !== null && (drag.target !== target || drag.row !== near)) click(390);
        if (target !== null) drag.row = near;
        drag.target = target;
        const snap = target === null ? 0 : Math.max(0, 1 - d / 65);
        drag.point = [
          Math.max(36, Math.min(601, x + (anchor[0] - x) * snap)),
          Math.max(90, Math.min(342, y + (anchor[1] - y) * snap)),
        ];
        draw();
      },
      (cancelled, dragged) => {
        const drag = state.drag;
        if (dragged) settle(cable);
        state.drag = null;
        if (!drag || cancelled) return;
        if (!dragged) cycle(cable);
        else if (drag.target !== null) swap(cable, drag.row, drag.target);
      },
    );
    draw();
  };
  const hoverPatch = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (gesture || event.pointerType === "touch" || event.buttons) return;
    hover(hitCable(state, localPoint(event, event.currentTarget, 637, 414), false));
    event.currentTarget.style.cursor = state.hover ? "grab" : "default";
  };
  const feed = (steps: number) => {
    const offset = paperOffset(state);
    state.pull = null;
    const start = ((-steps % state.tasks.length) + state.tasks.length) % state.tasks.length;
    state.tasks = [...state.tasks.slice(start), ...state.tasks.slice(0, start)];
    state.feedAt = state.seconds;
    state.feed = playing() ? offset - steps : 0;
    syncTasks();
    draw();
  };
  const print = () => {
    state.printAt = Infinity;
    const position = state.tasks.findIndex((task) => task.agent === state.current.agent);
    if (position < 0) return;
    const task = state.tasks[position];
    if (task?.checked) task.changedAt = state.seconds + (playing() ? 0.1 : -1);
    feed(position === 2 ? 1 : -position);
  };
  const toggleTask = (row: number) => {
    const task = state.tasks[row];
    if (!task) return;
    state.printAt = Infinity;
    state.tasks[row] = { ...task, checked: !task.checked, changedAt: state.seconds - (playing() ? 0 : 1) };
    if (!task.checked) {
      state.smileAt = state.seconds;
      if (state.tasks.every((item) => item.checked)) state.partyAt = state.seconds;
    } else {
      state.smileAt = -10;
      state.partyAt = -10;
    }
    click(task.checked ? 340 : 1040);
    syncTasks();
    defer();
    draw();
  };
  const paper = (event: PointerEvent & { currentTarget: HTMLElement }, row: number) => {
    if (gesture || !event.isPrimary || event.button !== 0) return;
    const element = event.currentTarget;
    const rowHeight = element.getBoundingClientRect().height;
    const initial = paperOffset(state);
    state.pull = initial;
    const printAt = state.printAt;
    state.printAt = Infinity;
    const y = event.clientY;
    begin(
      element,
      event,
      (e, dragged) => {
        if (!dragged) return;
        const offset = initial + (e.clientY - y) / rowHeight;
        if (Math.round(offset) !== Math.round(state.pull ?? 0)) click(610);
        state.pull = offset;
        draw();
      },
      (cancelled, dragged) => {
        const offset = state.pull ?? 0;
        if (!dragged && !cancelled) {
          const index = (row - (Math.round(offset) % 3) + 3) % 3;
          toggleTask(index);
        }
        if (cancelled) state.printAt = printAt;
        feed(cancelled ? 0 : Math.round(offset));
      },
    );
    draw();
  };
  const roll = (steps: number) => {
    if (gesture) return;
    state.printAt = Infinity;
    click(610);
    feed(steps);
    defer();
  };
  const flip = (minutes: number, instant = false) => {
    if (minutes === state.minutes) return;
    state.before = state.minutes;
    state.minutes = minutes;
    state.flipAt = state.seconds - (instant || !playing() ? 1 : 0);
    syncTime();
    draw();
  };
  const setField = (field: ClockField, value: number, instant = false) => {
    const range = field === "hour" ? 24 : 60;
    const next = ((value % range) + range) % range;
    const delta = next - clockValue(state.minutes, field);
    state.advanceAt = Infinity;
    if (!delta) return;
    flip(state.minutes + delta * (field === "hour" ? 60 : 1), instant);
    click(field === "hour" ? 420 : 570);
  };
  const clock = (event: PointerEvent & { currentTarget: HTMLElement }, field: ClockField) => {
    if (gesture || !event.isPrimary || event.button !== 0) return;
    const element = event.currentTarget;
    const bounds = element.getBoundingClientRect();
    const start = event.clientY;
    const initial = clockValue(state.minutes, field);
    const advance = state.advanceAt;
    state.advanceAt = Infinity;
    state.adjusting = field;
    begin(
      element,
      event,
      (e, dragged) => {
        if (!dragged) return;
        const steps = Math.round((start - e.clientY) / Math.max(12, bounds.height / 6));
        setField(field, initial + steps, true);
      },
      (cancelled, dragged) => {
        state.adjusting = null;
        if (cancelled) {
          setField(field, initial, true);
          state.advanceAt = advance;
        } else if (!dragged) setField(field, initial + (start < bounds.top + bounds.height * 0.55 ? 1 : -1));
      },
    );
    draw();
  };
  const setRoutine = (enabled: boolean) => {
    state.switchFrom = switchPosition(state);
    state.switchDrag = null;
    state.switchedAt = state.seconds - (playing() ? 0 : 1);
    if (enabled !== state.routine) {
      state.routine = enabled;
      state.advanceAt = Infinity;
      click(enabled ? 940 : 280);
      syncTime();
    }
    draw();
  };
  const slideRoutine = (event: PointerEvent & { currentTarget: HTMLElement }, travel: number) => {
    if (gesture || !event.isPrimary || event.button !== 0) return;
    const element = event.currentTarget;
    const width = element.getBoundingClientRect().width * travel;
    const from = switchPosition(state);
    const start = event.clientX;
    begin(
      element,
      event,
      (e, dragged) => {
        if (!dragged) return;
        state.switchDrag = Math.max(0, Math.min(1, from + (e.clientX - start) / width));
        draw();
      },
      (cancelled, dragged) => {
        if (cancelled) setRoutine(state.routine);
        else if (dragged) setRoutine((state.switchDrag ?? from) >= 0.5);
        else setRoutine(!state.routine);
      },
    );
  };
  const tick = (taskFocused: boolean) => {
    if (!taskFocused && state.seconds >= state.printAt && state.pull === null) print();
    if (state.seconds >= state.advanceAt) {
      flip(state.minutes === 480 ? 478 : state.minutes + 1);
      state.advanceAt = state.seconds + 3;
    }
  };
  return {
    paper,
    toggleTask,
    roll,
    print,
    clock,
    setField,
    slideRoutine,
    toggleRoutine: () => setRoutine(!state.routine),
    tick,
    busy: () => gesture !== null,
    dial,
    patch,
    move,
    release,
    cancel,
    cancelOnEscape,
    cycle,
    hoverPatch,
    hoverClock: (event: PointerEvent, field: ClockField | "routine") => {
      if (!gesture && event.pointerType !== "touch") hover(field);
    },
    leave: () => hover(null),
    setLevel,
  };
}
