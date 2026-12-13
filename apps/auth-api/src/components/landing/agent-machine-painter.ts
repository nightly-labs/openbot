import { APP_LOGO_EYE_POINTS, APP_LOGO_SIZE } from "@openbot/brand/app-logo-shape";
import { providerLogoShape } from "@openbot/brand/provider-logo-shape";
import { LANDING_TEAM } from "../../lib/landing-content";
import {
  type Box,
  type Cable,
  cableEnd,
  cableOrder,
  type MachineCopy,
  type MachineLayout,
  type MachineState,
  type Point,
  type Provider,
  paperOffset,
  providers,
  socket,
  switchPosition,
} from "./agent-machine";

type Palette = [string, string, string];

type Paint = string | CanvasGradient | null;
type Stop = string | [number, string];
const tau = Math.PI * 2;
const { cos, sin, abs, pow, max, min } = Math;
function context(canvas: HTMLCanvasElement, willReadFrequently = false) {
  const ctx = canvas.getContext("2d", { willReadFrequently });
  if (!ctx) throw new Error("Cannot draw the agent machine");
  return ctx;
}
export function createMachinePainter(canvas: HTMLCanvasElement, state: MachineState, copy: MachineCopy) {
  const ctx = context(canvas);
  const font = getComputedStyle(canvas).fontFamily;
  const eyes = Object.values(APP_LOGO_EYE_POINTS).map((points) => new Path2D(`M${points}`));
  const paths = providers.map((name) => {
    const logo = providerLogoShape(name === "Claude" ? "claude" : name === "Codex" ? "codex" : "antigravity");
    const side = Number(logo.viewBox.split(" ")[3]);
    return { name, side, paths: logo.paths.map((part) => new Path2D(part.d)) };
  });
  let layout: MachineLayout;
  function mark(name: Provider, x: number, y: number, size: number) {
    const icon = paths.find((entry) => entry.name === name);
    if (!icon) return;
    layer(x, y, 0, size / icon.side);
    ctx.fillStyle = ink;
    for (const path of icon.paths) ctx.fill(path);
    done();
  }
  const clamp = (x: number) => max(0, min(1, x));
  const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  let t = 0;
  let lastFrame = 0;
  const highlights = new Map<NonNullable<MachineState["hover"]>, number>();
  function updateHighlights(animated: boolean) {
    const blend = animated ? 1 - Math.exp(-28 * (state.seconds - lastFrame)) : 1;
    lastFrame = state.seconds;
    if (state.hover && !highlights.has(state.hover)) highlights.set(state.hover, 0);
    for (const [target, value] of highlights) {
      const next = value + (Number(target === state.hover) - value) * blend;
      if (next < 0.005 && target !== state.hover) highlights.delete(target);
      else highlights.set(target, next);
    }
  }

  let seed = 312;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const grain = document.createElement("canvas");
  grain.width = grain.height = 240;
  const grainCtx = context(grain);
  const pixels = grainCtx.createImageData(240, 240);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = random() * 255;
    pixels.data.set([value, value, value, 255], i);
  }
  grainCtx.putImageData(pixels, 0, 0);
  const texture = ctx.createPattern(grain, "repeat");
  function ramp(gradient: CanvasGradient, colors: Stop[]) {
    colors.forEach((value, i) => {
      if (Array.isArray(value)) gradient.addColorStop(value[0], value[1]);
      else gradient.addColorStop(i / (colors.length - 1), value);
    });
    return gradient;
  }
  function line(x1: number, y1: number, x2: number, y2: number, ...colors: Stop[]) {
    return ramp(ctx.createLinearGradient(x1, y1, x2, y2), colors);
  }
  function radial(x: number, y: number, r: number, ...colors: Stop[]) {
    return ramp(ctx.createRadialGradient(x, y, 0, x, y, r), colors);
  }
  function layer(x: number, y: number, angle = 0, sx = 1, sy = sx) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(sx, sy);
  }
  function done() {
    ctx.restore();
  }
  function paint(fill?: Paint, stroke?: Paint, width = 1) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number | number[],
    fill?: Paint,
    stroke?: Paint,
    width?: number,
  ) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    paint(fill, stroke, width);
  }
  function oval(x: number, y: number, rx: number, ry: number, fill?: Paint, stroke?: Paint, width?: number) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, tau);
    paint(fill, stroke, width);
  }
  function glow(x: number, y: number, rx: number, ry: number, color: string) {
    layer(x, y, 0, rx, ry);
    ctx.fillStyle = radial(0, 0, 1, color, `${color.slice(0, 7)}00`);
    ctx.fillRect(-1, -1, 2, 2);
    done();
  }
  function shadow(blur = 0, y = 0, color = "#000000b0") {
    ctx.shadowColor = color;
    ctx.shadowOffsetY = y;
    ctx.shadowBlur = blur;
  }
  function type(
    text: string,
    x: number,
    y: number,
    size: number,
    weight = 550,
    color = "white",
    tracking = -0.035,
    align: CanvasTextAlign = "center",
    maxWidth?: number,
  ) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.letterSpacing = `${size * tracking}px`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    if (maxWidth) ctx.fillText(text, x, y, maxWidth);
    else ctx.fillText(text, x, y);
  }

  const ink = "#202023";
  const cream: Palette = ["#f8f6ed", "#e7e5db", "#d7d4ca"];
  const graphite: Palette = ["#444448", "#303033", "#212124"];
  const lavender: Palette = ["#ddcbff", "#c1a8f3", "#ab91da"];
  const orange: Palette = ["#ff8c43", "#ff652a", "#f04b12"];

  function cast(x = 0, y = 0, blur = 0, color = "#15102180") {
    ctx.shadowOffsetX = x;
    shadow(blur, y, color);
  }
  function grainLayer(amount: number) {
    layer(0, 0);
    ctx.globalAlpha = amount;
    if (texture) ctx.fillStyle = texture;
    ctx.fillRect(0, 0, layout.width, layout.height);
    done();
  }
  function screw(x: number, y: number, a: number) {
    layer(x, y, a);
    oval(0, 1.3, 11.5, 11.5, "#ffffff55");
    oval(0, 0, 11, 11, "#12111499");
    oval(0, 0, 9.3, 9.3, line(-5, -9, 4, 10, "#fbfaf1", "#a4a19b", "#747371", "#c6c3be"));
    oval(0, 0, 7.8, 7.8, null, "#44413b55");
    rect(-6, -1.7, 12, 3.8, 1.6, "#eee9df66");
    rect(-6, -2.1, 12, 3.5, 1.5, "#4c4a49");
    done();
  }
  function panel(bounds: Box, w: number, h: number, colors: Palette, content: (w: number, h: number) => void) {
    layer(bounds.x, bounds.y, 0, bounds.width / w, bounds.height / h);
    rect(0, 0, w, h, 35, "#161416");
    rect(0, 0, w, h - 3, 34, line(0, 0, w, h, colors[1], colors[2]));
    rect(0, 0, w, h - 3, 34, "#11092347");
    rect(0, 0, w, h - 10, 32, line(80, 0, w * 0.7, h, ...colors));
    rect(2, 2, w - 4, h - 14, 31, null, line(0, 0, 0, h, "#ffffffa8", "#ffffff1c", "#ffffff0d", "#1e182438"), 3);
    rect(6, 5, w - 12, h - 20, 28, null, line(0, 0, 0, h, "#ffffff45", "#ffffff00", "#ffffff00", "#17112315"), 5);
    content(w, h - 10);
    done();
  }
  function recess(x: number, y: number, w: number, h: number, r: number) {
    rect(x, y + 3, w, h, r, "#ffffff8a");
    rect(x, y, w, h, r, line(x, y, x + w, y + h, "#413c3a", "#181518", "#77736b"));
    rect(x + 3, y + 3, w - 6, h - 6, r - 3, line(x, y, x, y + h, "#07070a", "#222126", "#131215"));
  }
  function lamp(x: number, y: number, on: number, color = "#b7ff7c") {
    layer(x, y);
    oval(0, 2, 12, 12, "#ffffff56");
    oval(0, 0, 12, 12, "#212125");
    oval(0, 0, 9, 9, radial(-3, -4, 13, "#aea7a2", "#534f54", "#222028"));
    if (on) {
      ctx.globalAlpha = on;
      glow(0, 0, 30, 30, `${color}ad`);
      oval(0, 0, 9, 9, radial(-2, -4, 15, "#ffffff", color, color));
    }
    done();
  }
  function label(text: string, x: number, y: number, color = ink, size = 38, maxWidth?: number) {
    type(text, x, y, size, 650, color, -0.049, "left", maxWidth);
  }
  function header(w: number, h: number) {
    const offset = 3 * pow(max(0, cos(t * 3)), 18);
    const x = 70,
      y = 48 + offset,
      s = 141;
    cast(1, 7, 9, "#29163544");
    rect(x - 3, 48, s + 6, s + 8, 35, "#553e67");
    cast();
    rect(x, y + 7 - offset, s, s, 32, line(x, 0, x + s, 0, "#a179bf", "#835fa5", "#714b91"));
    rect(x, y, s, s, 31, line(x, y, x + s, y + s, "#e2bcff", "#d4a7f4", "#b581df"), "#f5dbfe", 2);
    layer(x, y, 0, s / APP_LOGO_SIZE);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#201626";
    ctx.lineWidth = 14;
    for (const eye of eyes) ctx.stroke(eye);
    done();
    type("OpenBot", 234, 161, 140, 690, ink, -0.057, "left");
    type(copy.tagline, 73, 250, 47, 520, ink, -0.046, "left", 717);
    screw(32, 32, -0.62);
    screw(w - 32, h - 31, 0.42);
  }
  function keyProgress(i: number) {
    return providers[i] === state.current.provider ? state.seconds - state.pressedAt : Infinity;
  }
  function push(i: number) {
    if (state.held === providers[i]) return 1;
    const p = providers[i] === state.current.provider ? state.seconds - state.keyAt : Infinity;
    return smooth(p / 0.085) * (1 - smooth((p - 0.11) / 0.16));
  }
  function key(x: number, i: number, name: Provider, color: Palette, under: string) {
    const p = push(i);
    const z = 24 * p;
    layer(x, 25);
    const w = 260,
      h = 262;
    cast(4, 8 - p * 7, 10 - p * 6, "#000000ad");
    rect(0, 6, w, h - 3, 30, "#131212");
    cast();
    rect(2, 4 + z, w - 4, h - 7 - z, 30, under);
    rect(
      2,
      4 + z,
      w - 4,
      h - 7 - z,
      30,
      line(0, 0, w, 0, "#100e1621", "#ffffff48", "#ffffff02", "#00000000", "#21131905", "#00000041"),
    );
    rect(3, 5 + z, w - 6, h - 15 - z, 29, line(0, 0, 0, h, "#ffffff14", "#ffffff00", "#00000000", "#160d1b3d"));
    rect(3, 3 + z, w - 6, h - 42, 28, line(24, 0, 230, 210, ...color));
    rect(6, 6 + z, w - 12, h - 48, 26, radial(133, 144 + z, 170, "#4e243206", "#13082008", "#fff8e427"));
    rect(
      11,
      11 + z,
      w - 22,
      h - 59,
      22,
      null,
      line(8, z, 89, 220 + z, "#ffffff31", "#ffffff00", "#ffffff03", "#ffffff0e"),
      14,
    );
    rect(
      4,
      4 + z,
      w - 8,
      h - 44,
      27,
      null,
      line(0, 4, 0, h - 40, "#ffffffbf", "#ffffff17", "#ffffff27", "#ffffff66"),
      3,
    );
    layer(0, z);
    mark(name, 31, 30, 92);
    label(name, 31, 188, ink, 41);
    rect(w - 76, 30, 45, 17, 9, "#ffffff65");
    rect(w - 76, 28, 45, 17, 9, "#211e24");
    rect(w - 73, 31, 39, 11, 6, line(0, 30, 0, 43, "#1d171e", "#595258"));
    const active = Number(name === state.current.provider);
    if (active > 0) {
      ctx.globalAlpha = active;
      glow(w - 54, 36, 64, 33, "#feffb9ab");
      cast(0, 0, 12, "#fffbbc");
      rect(w - 73, 31, 39, 11, 6, "#ffffd6");
    }
    done();
    done();
  }
  function keyboard(w: number, h: number) {
    recess(18, 18, w - 36, h - 36, 34);
    key(32, 0, "Claude", ["#ffa070", "#ff804e", "#fd6a32"], "#b33b0c");
    key(304, 1, "Codex", ["#fefdf6", "#f5f2e7", "#dedcd4"], "#a29d91");
    key(576, 2, "Gemini", ["#decbff", "#cbb4ff", "#b09adc"], "#7d64a8");
  }
  const matrix = document.createElement("canvas");
  matrix.width = 44;
  matrix.height = 42;
  const lcd = context(matrix, true);
  const pitch = 12.4;
  const grid = document.createElement("canvas");
  grid.width = Math.ceil(matrix.width * pitch);
  grid.height = Math.ceil(matrix.height * pitch);
  const dots = context(grid);
  dots.fillStyle = "#ffffff0a";
  for (let j = 0; j < matrix.height; j++) {
    for (let i = 0; i < matrix.width; i++) {
      dots.fillRect(i * pitch + 1.3, j * pitch + 1.3, 9.8, 9.8);
    }
  }
  function pixelShape(rows: string[], x: number, y: number, color: string) {
    lcd.fillStyle = color;
    for (const [j, row] of rows.entries()) {
      for (const [i, pixel] of [...row].entries()) {
        if (pixel === "X") lcd.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
      }
    }
  }
  const heart = [
    ".XXX...XXX.",
    "XXXXX.XXXXX",
    "XXXXXXXXXXX",
    "XXXXXXXXXXX",
    "XXXXXXXXXXX",
    ".XXXXXXXXX.",
    "..XXXXXXX..",
    "...XXXXX...",
    "....XXX....",
    ".....X.....",
  ];
  const spark = [
    ".....X.....",
    "....XXX....",
    "....XXX....",
    "...XXXXX...",
    ".XXXXXXXXX.",
    "XXXXXXXXXXX",
    ".XXXXXXXXX.",
    "...XXXXX...",
    "....XXX....",
    "....XXX....",
    ".....X.....",
  ];
  const smile = ["..XXXXX..", ".XXXXXXX.", "XXXXXXXXX", "XXX...XXX", "XX.....XX"];
  function drawFace() {
    lcd.clearRect(0, 0, 44, 42);
    const step = state.seconds - state.pressedAt;
    const idx = providers.indexOf(state.current.provider);
    const excited = smooth(step / 0.16) * (1 - smooth((step - 1.1) / 0.24));
    const glance = Math.round(state.gaze ? state.gaze.x * 4 : 2.35 * sin(t * 2 + 0.4) + cos(t * 4 + 0.3));
    const bob = Math.round((state.gaze ? state.gaze.y * 3 : 1.65 * sin(3 * t - 0.18)) - 1.4 * excited + 2);
    const blink = pow(max(0, cos(t * 3 + 2.6)), 138);
    const pink = "#ff8369",
      lilac = "#dfbaff";
    for (const side of [-1, 1]) {
      const x = 22 + 10 * side + glance;
      const y = 18 + bob;
      if (
        state.seconds - state.partyAt < 1.6 ||
        (state.seconds - state.smileAt >= 1.1 && step > 0.28 && step < 1.53 && idx === 2)
      )
        pixelShape(heart, x - 5, y - 5, pink);
      else if (state.seconds - state.smileAt < 1.1 || (step > 0.28 && step < 1.43 && idx === 1))
        pixelShape(smile, x - 4, y - 2, lilac);
      else if (step > 0.28 && step < 1.34 && idx === 0 && side === 1) pixelShape(spark, x - 5, y - 5, "#ffb384");
      else {
        const half = Math.round(5 - 4 * blink);
        lcd.fillStyle = lilac;
        lcd.fillRect(x - 3, y - half, 6, 2 * half);
        lcd.fillRect(x - 2, y - half - 1, 4, 2 * half + 2);
      }
      pixelShape(["XXXXXX", "XXXXXX"], x - 3 + side * 2, 25 + bob, pink);
    }
    const mouth = excited > 0.6 ? ["XX.....XX", "XX.....XX", ".XXXXXXX.", "..XXXXX.."] : ["XX....XX", ".XXXXXX."];
    pixelShape(mouth, 18 + glance, 25 + bob, lilac);
    if (step > 1.38 && step < 2.32) {
      const u = (step - 1.38) / 0.94;
      for (const side of [-1, 1]) {
        const x = 22 + side * (14 + u * 5);
        const y = 29 + 7 * u + side;
        pixelShape(u > 0.75 ? ["X"] : [".X.", "XXX", ".X."], x, y, idx === 2 ? pink : lilac);
      }
    }
    const party = state.seconds - state.partyAt;
    if (party < 1.6) {
      for (let i = 0; i < 32; i++) {
        lcd.fillStyle = i % 2 ? pink : "#ffef75";
        lcd.fillRect((i * 17) % 44, Math.floor((i * 7 + party * 27) % 42), 1, 2);
      }
    }
    if (excited > 0.15) {
      for (const side of [-1, 1]) {
        pixelShape(["..X..", "..X..", "XXXXX", "..X..", "..X.."], 20 + side * 15, 7 + side - 2 * excited, "#ffdf95");
      }
    }
  }
  function display(w: number, h: number) {
    const cx = w / 2,
      cy = h / 2;
    recess(19, 19, w - 38, h - 38, 72);
    rect(27, 27, w - 54, h - 54, 64, line(0, 30, w, h, "#414146", "#171719", "#09090b", "#29292b"));
    rect(38, 38, w - 76, h - 76, 55, radial(cx, cy, 350, "#211a2d", "#17141e", "#0c0c10", "#030305"));
    drawFace();
    const data = lcd.getImageData(0, 0, 44, 42).data;
    const x0 = cx - 21.5 * pitch,
      y0 = cy - 20.5 * pitch;
    layer(0, 0);
    rect(38, 38, w - 76, h - 76, 55);
    ctx.clip();
    ctx.drawImage(grid, x0 - pitch / 2, y0 - pitch / 2);
    for (const blur of [0, 1]) {
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = blur ? 0.59 : 0.32;
      ctx.filter = blur ? "blur(19px)" : "blur(5px)";
      ctx.drawImage(matrix, x0 - pitch / 2, y0 - pitch / 2, 44 * pitch, 42 * pitch);
    }
    ctx.filter = "none";
    ctx.globalAlpha = 1;
    for (let j = 0; j < 42; j++) {
      for (let i = 0; i < 44; i++) {
        const k = (i + j * 44) * 4;
        if (data[k + 3])
          rect(
            x0 + i * pitch - 5.3,
            y0 + j * pitch - 5.3,
            10.6,
            10.6,
            2.1,
            `rgb(${data[k]},${data[k + 1]},${data[k + 2]})`,
          );
      }
    }
    ctx.fillStyle = line(
      0,
      0,
      155,
      500,
      "#ffffff28",
      [0.25, "#ffffff11"],
      [0.38, "#ffffff08"],
      [0.381, "#ffffff01"],
      "#ffffff00",
    );
    ctx.fillRect(0, 0, w, h);
    rect(40, 40, w - 80, h - 80, 55, null, line(0, 0, 94, h, "#ffffff63", "#ffffff05", "#ffffff00", "#ffffff1d"), 4);
    done();
    for (const x of [36, w - 36])
      for (const y of [36, h - 36]) {
        oval(x, y + 1, 7, 7, "#ffffff22");
        oval(x, y, 7, 7, "#111114");
        oval(x, y, 4, 4, "#37363b");
      }
  }

  function dial(x: number, y: number, r: number, angle: number) {
    layer(x, y);
    for (let i = 0; i < 31; i++) {
      const a = -2.4 + i * 0.16;
      const major = i % 5 === 0;
      layer(0, 0, a);
      rect(
        major ? -2.8 : -1.6,
        -r - 29,
        major ? 5.6 : 3.2,
        major ? 17 : 10,
        2,
        (state.dialing || state.dialFocus) && a <= angle + 0.001 ? "#fff6ca" : "#411c12",
      );
      done();
    }
    cast(6, 16, 19, "#531c0bc4");
    oval(0, 6, r + 3, r + 3, "#1d1919");
    cast();
    oval(0, 7, r, r, line(-r, 0, r, 0, "#171619", "#47444a", "#17161a", "#0b0a0c"));
    for (let i = 0; i < 92; i++) {
      const a = (i / 92) * tau + angle;
      layer(r * 0.965 * cos(a), r * 0.965 * sin(a) + 7, a);
      rect(-5, -1.7, 9, 3.8, 1, "#07070a");
      done();
    }
    oval(0, 0, r, r, line(-r, -r, r, r, "#787779", "#363537", "#131214", "#2a292c"));
    oval(0, 0, r - 4, r - 4, line(-r, -r, r, r, "#656569", "#343438", "#18181b"));
    const brush = ctx.createConicGradient(0.2 + angle * 0.25, 0, 0);
    ramp(brush, ["#eceaff03", "#ffffff13", "#0e0e0f15", "#18161c08", "#ffffff12", "#05050817", "#eceaff03"]);
    oval(0, 0, r - 4, r - 4, brush);
    for (let i = 0; i < 27; i++) oval(0, 0, r - 7 - i * 2.7, r - 7 - i * 2.7, null, "#0000002a", 1);
    if (state.dialing || state.dialFocus) type(`${Math.round(state.level * 100)}%`, 0, 10, 28, 620, "#fff8df");
    layer(0, 0, angle);
    rect(-6, -r + 6, 12, 38, 5, "#131214");
    rect(-4, -r + 8, 8, 33, 3, "#fff8df");
    done();
    done();
  }
  const grille = document.createElement("canvas");
  grille.width = 284;
  grille.height = 266;
  const metal = context(grille);
  const holes: { x: number; y: number; phase: number; row: number }[] = [];
  for (let y = -7; y <= 7; y++) {
    for (let x = -7; x <= 7; x++) {
      const phase = x + (y % 2) * 0.5;
      if (Math.hypot(phase, y * 0.916) > 7.1) continue;
      const dx = phase * 17.8;
      const dy = y * 16.3;
      holes.push({ x: dx, y: dy, phase, row: abs(y) });
      for (const [offset, rx, ry, color] of [
        [1.6, 6.45, 6.45, "#ffa873"],
        [0, 6.5, 6.5, "#8a280e"],
        [0.5, 5.9, 5.5, "#2b1511"],
      ] as const) {
        metal.beginPath();
        metal.ellipse(grille.width / 2 + dx, grille.height / 2 + dy + offset, rx, ry, 0, 0, tau);
        metal.fillStyle = color;
        metal.fill();
      }
    }
  }
  function voice(w: number, h: number) {
    const cx = w / 2;
    label(copy.voice, 38, 69, ink, 38, 237);
    lamp(w - 52, 55, Number(state.level > 0), "#f7ff92");
    const age = state.seconds / 3;
    const level = sin(age * Math.PI) ** 2;
    ctx.drawImage(grille, cx - grille.width / 2, 223 - grille.height / 2);
    const amplitude = 6 * state.level * (0.6 + 0.86 * level);
    for (const { x, y, phase, row } of holes) {
      const height = amplitude * abs(sin(t * 9 + phase * 0.63) + 0.7 * cos(t * 6 - phase * 1.1));
      if (row >= height) continue;
      ctx.globalAlpha = clamp(height - row);
      oval(cx + x, 223 + y, 5, 5, "#fff4bf");
      glow(cx + x, 223 + y, 18, 18, "#ffe67f9c");
    }
    ctx.globalAlpha = 1;
    dial(cx, 486, 91, 4.8 * state.level - 2.4);
    label("−", 64, h - 32, ink, 34);
    label("+", w - 88, h - 32, ink, 34);
  }
  function slip(x: number, y: number, w: number, h: number) {
    const roll = paperOffset(state);
    const stretch = state.pull === null ? 0 : 13 * Math.tanh(roll);
    layer(x, y);
    h += stretch;
    cast(6, 13 + Math.abs(stretch) * 0.45, 16, "#37205190");
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    for (let i = 0; i <= 74; i++) ctx.lineTo(w - (w * i) / 74, h - (i % 2) * 6);
    ctx.closePath();
    paint(line(0, 0, 0, h, "#99938e", [0.055, "#d1cdc2"], [0.22, "#fffefa"], [0.83, "#fffdf4"], "#e9e5d8"));
    cast();
    ctx.clip();
    for (let i = -2; i < 12; i++) {
      for (const a of [15, w - 15]) oval(a, 18 + i * 27 + ((roll * 70) % 27), 4.6, 4.6, "#b7a3d8");
    }
    layer(40, 13);
    ctx.beginPath();
    ctx.rect(0, 0, w - 80, h - 32);
    ctx.clip();
    const shift = Math.round(roll);
    for (let i = -1; i <= 3; i++) {
      const row = (((i - shift) % 3) + 3) % 3;
      const job = state.tasks[row];
      if (!job) continue;
      const top = 5 + (i + roll - shift) * 70;
      layer(0, top);
      ctx.strokeStyle = "#90908a";
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 64);
      ctx.lineTo(w - 80, 64);
      ctx.stroke();
      ctx.setLineDash([]);
      mark(job.provider, 4, 9, 40);
      type(job.task, 63, 40, layout.header ? 32 : 38, 560, ink, -0.034, "left", w - 212);
      layer(w - 107, 29);
      const progress = smooth((state.seconds - job.changedAt) / 0.16);
      const check = job.checked ? progress : 1 - progress;
      rect(-16, -16, 32, 32, 6, job.checked ? "#99ddb12e" : "#ffffff75", "#1a3028", 3);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-8, -1);
      ctx.lineTo(-8 + 7 * min(1, check * 2), -1 + 8 * min(1, check * 2));
      if (check > 0.5) ctx.lineTo(-1 + (check - 0.5) * 24, 7 - (check - 0.5) * 30);
      if (check > 0) paint(null, "#1a3028", 4);
      done();
      done();
    }
    done();
    ctx.fillStyle = line(0, 0, 0, 35, "#180f2b48", "#241b3000");
    ctx.fillRect(0, 0, w, 35);
    done();
  }
  function printer(w: number) {
    label(copy.tasks, 42, 65, ink, layout.header ? 38 : 45, w - 221);
    for (let i = 0; i < 10; i++) {
      rect(w - 161 + 13 * i, 41, 6, 27, 3, "#f1dfff");
      rect(w - 161 + 13 * i, 39, 6, 27, 3, "#604d76");
    }
    recess(39, 94, w - 78, 35, 17);
    rect(50, 102, w - 100, 18, 9, "#08070a");
    slip(72, 111, w - 144, 252);
  }
  function jack(x: number, y: number) {
    layer(x, y);
    oval(0, 4, 43, 43, "#ffffffbd");
    oval(0, 0, 43, 43, "#676462");
    oval(0, 0, 40, 40, line(-20, -40, 20, 40, "#292626", "#c6c6bf", "#66635e", "#d6d3ce"));
    oval(0, 0, 36, 36, "#302e2f");
    oval(0, 0, 33, 33, line(-21, -33, 22, 32, "#bcbab2", "#fcfcfc", "#8d8786", "#353438", "#e2dfd8"));
    oval(0, 0, 28, 28, "#181717");
    done();
  }
  function plug(x: number, y: number, color: Palette) {
    layer(x, y);
    cast(2, 7, 10, "#00000073");
    oval(0, 0, 25, 25, color[2]);
    cast();
    oval(0, -5, 25, 25, line(-16, -23, 18, 20, ...color));
    oval(0, -5, 21, 21, null, "#160f2826", 3);
    oval(0, -5, 18, 18, line(0, -24, 0, 10, ...color));
    done();
  }
  function boot(points: Point[], side: boolean, color: Palette) {
    const first = side ? 100 : 0;
    const start = points[first],
      end = points[side ? 90 : 10];
    if (!start || !end) return;
    const [x, y] = start;
    const [xx, yy] = end;
    const a = Math.atan2(yy - y, xx - x);
    layer(x, y, a);
    const width = Math.hypot(xx - x, yy - y) + 5;
    const shade = line(0, -21, 0, 21, color[2], color[1], color[0], color[1], color[2]);
    rect(-15, -21, width + 15, 42, [18, 6, 6, 18], shade);
    rect(
      -12,
      -19,
      width + 12,
      38,
      [16, 6, 6, 16],
      line(0, -19, 0, 18, "#00000020", "#ffffff3b", "#ffffff00", "#150d2419"),
    );
    for (let i = 0; i < 3; i++) {
      const px = width - 5 - i * 7;
      rect(px, -20, 3, 40, 1.5, "#20102251");
      rect(px - 1.8, -19, 1.8, 38, 1, "#ffffff3c");
    }
    done();
  }
  function wire(cable: Cable, color: Palette, index: number) {
    const age = keyProgress(cable.top);
    const bend = index === 0 ? 20 : index === 1 ? -10 : 10;
    const wave = sin(t * 3 + index) * 6 + push(cable.top) * 11;
    const [from, y1] = cableEnd(state, cable, "top");
    const [to, y2] = cableEnd(state, cable, "bottom");
    const lifted = state.drag?.cable === cable;
    const light = lifted ? 1 : (highlights.get(cable) ?? 0);
    const coordinates = cable.path;
    const bow = 35 * (1 - smooth(abs(to - from) / 125));
    for (let i = 0; i <= 100; i++) {
      const u = i / 100;
      const x = from + (0.56 * smooth(u) + 0.44 * u) * (to - from) + bend * sin(u * tau) * 0.2 + bow * sin(u * Math.PI);
      const y =
        y1 - 10 - 31 * sin(Math.PI * u * 2) + u * (y2 - y1) + sin(Math.PI * u) * (bend + wave - (lifted ? 9 : 0));
      const point = coordinates[i];
      if (point) {
        point[0] = x;
        point[1] = y;
      } else coordinates.push([x, y]);
    }
    plug(from, y1, color);
    plug(to, y2, color);
    function tube(start: number, end: number, width: number, c: string, dx = 0, dy = 0) {
      ctx.beginPath();
      for (let i = start; i <= end; i++) {
        const p = coordinates[i];
        if (!p) continue;
        const [x, y] = p;
        ctx.lineTo(x + dx, y + dy);
      }
      ctx.lineCap = "round";
      paint(null, c, width);
    }
    cast(7, lifted ? 23 : 15, lifted ? 20 : 14, "#120e2199");
    tube(0, 100, 34, color[2]);
    cast();
    tube(0, 100, 30, color[1], -1, -2);
    tube(0, 100, 23, color[0], -2, -4);
    tube(0, 100, 15, "#ffffff23", -3, -6);
    tube(0, 100, 6, "#ffffff2e", -4, -9);
    if (light > 0) {
      ctx.globalAlpha = light;
      tube(0, 100, 29, "#ffffff21", -1, -2);
      tube(0, 100, 5, "#ffffff4d", -4, -9);
      ctx.globalAlpha = 1;
    }
    boot(coordinates, false, color);
    boot(coordinates, true, color);
    if (age < 1.6) {
      const u = smooth((age - 0.05) / 1.45);
      const i = Math.round(10 + u * 80);
      const p = coordinates[i];
      if (!p) return;
      const [x, y] = p;
      ctx.globalAlpha = sin(Math.PI * u) ** 0.5;
      glow(x, y, 52, 52, "#ffffd8ce");
      tube(max(0, i - 2), min(100, i + 2), 14, "#fffddd", -2, -3);
      ctx.globalAlpha = 1;
    }
  }
  function patch(w: number) {
    label(copy.channels, 40, 59, ink, layout.header ? 38 : 44, 445);
    const colors: Palette[] = [
      ["#ff8450", "#ff5726", "#9f310d"],
      ["#49484c", "#2d2c32", "#111015"],
      ["#c7a8ff", "#a785e9", "#5c4291"],
    ];
    const drag = state.drag;
    for (const [i, color] of colors.entries()) {
      const [x] = socket("top", i);
      for (const row of ["top", "bottom"] as const) {
        const [, y] = socket(row, i);
        jack(x, y);
        const target = drag && drag.row === row && drag.target === i;
        if (target) {
          oval(x, y, 48, 48, null, "#44333788", 8);
          oval(x, y, 48, 48, null, "#c4ff7b", 5);
        } else {
          const cable = state.cables.find((item) => item[row] === i);
          const light = cable && highlights.get(cable);
          if (light) {
            ctx.globalAlpha = light;
            oval(x, y, 39, 39, null, "#fff4d8c9", 5);
            ctx.globalAlpha = 1;
          }
        }
      }
      const member = LANDING_TEAM[i];
      if (member) type(member.name, x, 382, layout.header ? 28 : 34, 620, ink);
      lamp(w - 121 + i * 34, 49, Number(providers[i] === state.current.provider), i === 1 ? "#ffedbb" : color[0]);
    }
    const order = [...cableOrder];
    if (drag) order.sort((a, b) => Number(state.cables[a] === drag.cable) - Number(state.cables[b] === drag.cable));
    for (const i of order) {
      const cable = state.cables[i];
      const color = colors[i];
      if (cable && color) wire(cable, color, i);
    }
  }
  function numberHalf(value: string, x: number, y: number, upper: boolean, scale = 1) {
    layer(x, y, 0, 1, scale);
    const top = upper ? -85 : 2;
    rect(
      -53,
      top,
      106,
      83,
      10,
      upper ? line(0, -82, 0, 0, "#504f50", "#2e2e30") : line(0, 0, 0, 80, "#252526", "#39393c"),
      "#ffffff16",
      1.3,
    );
    ctx.clip();
    type(String(value), -3, 50, 139, 590, "#f7f5eb", -0.04);
    if (scale < 1) {
      ctx.globalAlpha = 1 - scale;
      rect(-53, top, 106, 83, 10, "#111115");
    }
    done();
  }
  function digit(x: number, y: number, before: string, after: string, time: number) {
    rect(x - 56, y - 89, 112, 178, 11, "#09090b");
    numberHalf(after, x, y, true);
    numberHalf(time === 1 ? after : before, x, y, false);
    if (time < 0.5) numberHalf(before, x, y, true, 1 - time * 2);
    else if (time < 1) numberHalf(after, x, y, false, (time - 0.5) * 2);
    rect(x - 52, y - 2, 104, 4, 0, "#0a0a0c");
  }
  function clockwork(w: number, h: number) {
    const wide = w > 600;
    label(copy.routines, 39, wide ? 95 : 64, "#f4f3ea", wide ? 52 : 38, wide ? 270 : 359);
    const digits = (minutes: number) =>
      String(Math.floor(minutes / 60)).padStart(2, "0") + String(minutes % 60).padStart(2, "0");
    const before = digits(state.before);
    const after = digits(state.minutes);
    const age = state.seconds - state.flipAt;
    layer(wide ? 372 : w - 80, wide ? 78 : 50, 0, wide ? 1.1 : 1);
    recess(-43, -22, 86, 44, 22);
    const position = switchPosition(state);
    rect(-38, -17, 76, 34, 17, position > 0.5 ? line(0, -17, 0, 17, "#bb4116", "#ff8349") : "#28272a");
    const knob = 40 * position - 20;
    const light = highlights.get("routine") ?? 0;
    const radius = 16 + light;
    cast(1, 3 + light, 5 + light, "#160d0cc9");
    oval(knob, 0, radius, radius, line(knob - 6, -16, knob + 5, 16, "#fffdf1", "#bcb9b3"));
    cast();
    if (light) {
      ctx.globalAlpha = light;
      oval(knob, 0, radius, radius, "#ffffff42", "#fffdf1b0", 1.5);
    }
    done();
    layer(wide ? 430 : 0, wide ? -45 : 0);
    recess(27, 98, 517, 210, 25);
    if (!state.routine && !state.adjusting) ctx.globalAlpha = 0.5;
    const mid = 285.5;
    for (const x of [-1, 1]) oval(mid, 203 + 26 * x, 8, 8, state.routine && sin(6 * t) > 0.1 ? "#ff763c" : "#784132");
    for (const [i, offset] of [-188, -73, 73, 188].entries()) {
      const x = mid + offset;
      const time = smooth((age - 0.023 * (3 - i)) / 0.21);
      digit(x, 203, before.charAt(i), after.charAt(i), before[i] === after[i] ? 1 : time);
      const field = i < 2 ? "hour" : "minute";
      const light = state.adjusting === field ? 1 : highlights.get(field);
      if (light) {
        layer(x, 203);
        ctx.globalAlpha *= light;
        rect(-53, -85, 106, 83, 10, line(0, -85, 0, 0, "#ffffff24", "#ffffff0d"), "#ffffff36", 1.5);
        rect(-53, 2, 106, 83, 10, line(0, 0, 0, 85, "#ffffff09", "#ffffff18"), "#ffffff21", 1.5);
        done();
      }
    }
    done();
    label(copy.morning, 42, wide ? 183 : h - 31, "#eceae5", wide ? 40 : 30, wide ? 359 : 303);
    type(
      state.routine ? copy.daily : copy.paused,
      wide ? 42 : w - 41,
      wide ? 238 : h - 31,
      wide ? 32 : 25,
      550,
      "#c0bdba",
      0,
      wide ? "left" : "right",
      wide ? 345 : 169,
    );
  }
  return (view: MachineLayout, animated: boolean) => {
    updateHighlights(animated);
    layout = view;
    ctx.setTransform(canvas.width / layout.width, 0, 0, canvas.height / layout.height, 0, 0);
    t = (state.seconds * tau) / 9;
    ctx.fillStyle = "#151416";
    ctx.fillRect(0, 0, layout.width, layout.height);
    if (layout.header) panel(layout.header, 868, 296, cream, header);
    panel(layout.keys, 868, 332, cream, keyboard);
    panel(layout.screen, 638, 634, graphite, display);
    panel(layout.speaker, 362, 634, orange, voice);
    panel(layout.printer, 660, 414, lavender, printer);
    panel(layout.patch, 637, 414, cream, patch);
    panel(layout.clock, layout.clock.width, layout.clock.height, graphite, clockwork);
    grainLayer(0.048);
  };
}
