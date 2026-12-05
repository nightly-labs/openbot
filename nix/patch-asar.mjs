import { readFileSync, writeFileSync } from "node:fs";

const target = process.argv[2];
if (!target) throw new Error("Missing path to out/main/index.js.");

let source = readFileSync(target, "utf8");
if (source.includes("hasSupportedLinuxDisplay")) process.exit(0);

function replaceExact(needle, replacement, label) {
  if (!source.includes(needle)) throw new Error(`Expected block not found in out/main/index.js: ${label}`);
  source = source.replace(needle, replacement);
}

replaceExact(
  `	return yield* Effect.forEach(Object.values(paths), (path) => desktopCall(() => access(path)), { concurrency: "unbounded" }).pipe(Effect.map(() => paths), Effect.catch(() => Effect.succeed(null)));`,
  `	const verified = yield* Effect.forEach(Object.values(paths), (path) => desktopCall(() => access(path)), { concurrency: "unbounded" }).pipe(Effect.as(true), Effect.catch(() => Effect.succeed(false)));
	if (!verified) return null;
	let capabilities = {};
	if (input.platform === "linux") {
		try {
			capabilities = JSON.parse(yield* desktopCall(() => readFile(join(root, "capabilities.json"), "utf8")));
		} catch {}
	}
	return {
		...paths,
		...(capabilities?.wayland === true ? { supportsWayland: true } : {}),
		...(capabilities?.hardwareEncoder === true ? { supportsHardwareEncoder: true } : {})
	};`,
  "resolveRemoteDesktopRuntime",
);

replaceExact(
  `this.#linuxWithoutX11 = options.platform === "linux" && !isX11Session(options.sessionEnvironment ?? process.env);`,
  `this.#linuxWithoutX11 = options.platform === "linux" && !hasSupportedLinuxDisplay(options.sessionEnvironment ?? process.env, options.runtimePaths);`,
  "RemoteScreenGateway.#linuxWithoutX11",
);

replaceExact(
  `function isX11Session(environment) {
	return Boolean(environment.DISPLAY) && !environment.WAYLAND_DISPLAY && environment.XDG_SESSION_TYPE !== "wayland";
}`,
  `function isWaylandSession(environment) {
	return Boolean(environment.WAYLAND_DISPLAY) || environment.XDG_SESSION_TYPE === "wayland";
}
function isX11Session(environment) {
	return Boolean(environment.DISPLAY) && !isWaylandSession(environment);
}
function hasSupportedLinuxDisplay(environment, runtimePaths) {
	if (environment.OPENBOT_AGENT_DISPLAY) return true;
	if (isX11Session(environment)) return true;
	return Boolean(runtimePaths?.supportsWayland) && isWaylandSession(environment);
}`,
  "isX11Session",
);

replaceExact(
  `	canSwitchToSoftwareEncoder() {
		return this.#options.platform === "win32" && !this.#softwareEncoder;
	}`,
  `	#linuxHardwareEncoderAvailable() {
		return this.#options.platform === "linux" && Boolean(this.#options.paths.supportsHardwareEncoder) && !hasSeparateAgentDisplay(this.#options.platform);
	}
	#usesWaylandCapture() {
		return this.#options.platform === "linux" && Boolean(this.#options.paths.supportsWayland) && !hasSeparateAgentDisplay(this.#options.platform) && (Boolean(process.env.WAYLAND_DISPLAY) || process.env.XDG_SESSION_TYPE === "wayland");
	}
	canSwitchToSoftwareEncoder() {
		return (this.#options.platform === "win32" || this.#linuxHardwareEncoderAvailable()) && !this.#softwareEncoder;
	}`,
  "canSwitchToSoftwareEncoder",
);

replaceExact(
  `		this.#softwareEncoder = this.#options.platform === "win32" && (yield* this.#softwareEncoderActiveEffect());
		const values = [`,
  `		this.#softwareEncoder = (this.#options.platform === "win32" || this.#linuxHardwareEncoderAvailable()) && (yield* this.#softwareEncoderActiveEffect());
		const usesWayland = this.#usesWaylandCapture();
		const waylandCapture = usesWayland ? (yield* openbotWaylandHasWlrScreencopy(process.env)) ? ["capture = wlr"] : [] : ["capture = x11"];
		const linuxOptions = this.#options.platform === "linux" ? [...waylandCapture, ...this.#linuxHardwareEncoderAvailable() ? [] : ["encoder = software"]] : [];
		const values = [`,
  "writeSunshineConfigEffect setup",
);

replaceExact(
  `...this.#options.platform === "linux" ? ["capture = x11", "encoder = software"] : [],`,
  `...linuxOptions,`,
  "writeSunshineConfigEffect linux options",
);

replaceExact(
  `| /usr/bin/curl --fail --silent --show-error --config -`,
  `| "$(command -v curl || echo /usr/bin/curl)" --fail --silent --show-error --config -`,
  "writeIceHelperEffect curl path",
);

replaceExact(
  `			env: {
				...process.env,
				...agentDisplayEnvironment(this.#options.platform),
				OPENBOT_REMOTE_SETUP: "1"
			},`,
  `			env: (() => {
				const environment = {
					...process.env,
					...agentDisplayEnvironment(this.#options.platform),
					OPENBOT_REMOTE_SETUP: "1"
				};
				if (hasSeparateAgentDisplay(this.#options.platform)) delete environment.WAYLAND_DISPLAY;
				return environment;
			})(),`,
  "startSunshineOnceEffect env",
);

source += `
const openbotWaylandHasWlrScreencopy = Effect.fn("RemoteDesktop.waylandSupportsWlrScreencopy")((environment) => Effect.callback((resume) => {
	const display = environment.WAYLAND_DISPLAY?.trim() || (environment.XDG_SESSION_TYPE === "wayland" ? "wayland-0" : "");
	const runtimeDir = environment.XDG_RUNTIME_DIR?.trim() ?? "";
	const socketPath = !display ? null : display.startsWith("/") ? display : runtimeDir.startsWith("/") ? join(runtimeDir, display) : null;
	if (!socketPath) {
		resume(Effect.succeed(false));
		return;
	}
	const le = endianness() === "LE";
	const r32 = (b, o) => le ? b.readUInt32LE(o) : b.readUInt32BE(o);
	const w32 = (b, v, o) => le ? b.writeUInt32LE(v, o) : b.writeUInt32BE(v, o);
	const msg = (id, op, nid) => {
		const b = Buffer.alloc(12);
		w32(b, id, 0);
		w32(b, 12 << 16 | op, 4);
		w32(b, nid, 8);
		return b;
	};
	let pending = Buffer.alloc(0);
	let found = false;
	let finished = false;
	const finish = (value) => {
		if (finished) return;
		finished = true;
		clearTimeout(timer);
		socket.destroy();
		resume(Effect.succeed(value));
	};
	const timer = setTimeout(() => finish(false), 1500);
	const socket = createConnection(socketPath, () => {
		socket.write(Buffer.concat([msg(1, 1, 2), msg(1, 0, 3)]));
	});
	socket.on("error", () => finish(false));
	socket.on("close", () => finish(found));
	socket.on("data", (chunk) => {
		pending = Buffer.concat([pending, chunk]);
		while (pending.length >= 8) {
			const id = r32(pending, 0);
			const word = r32(pending, 4);
			const size = word >>> 16;
			const op = word & 65535;
			if (size < 8) return finish(false);
			if (pending.length < size) return;
			const body = pending.subarray(8, size);
			pending = pending.subarray(size);
			if (id === 2 && op === 0 && body.length >= 8) {
				const len = r32(body, 4);
				if (len > 0 && body.length >= 8 + len && body.subarray(8, 8 + len - 1).toString("utf8") === "zwlr_screencopy_manager_v1") found = true;
			} else if (id === 3 && op === 0) return finish(found);
			else if (id === 1 && op === 0) return finish(false);
		}
	});
	return Effect.sync(() => {
		finished = true;
		clearTimeout(timer);
		socket.destroy();
	});
}));
`;

writeFileSync(target, source, "utf8");
