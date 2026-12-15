import { randomUUID } from "node:crypto";
import { open, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Message, type MessageBus, MessageFlag, MessageType, sessionBus, Variant } from "@particle/dbus-next";
import { Effect, Schema } from "effect";

const logger = createOpenBotLogger("linux-screenshot-portal");

const PORTAL = "org.freedesktop.portal.Desktop";
const PORTAL_PATH = "/org/freedesktop/portal/desktop";
const REQUEST = "org.freedesktop.portal.Request";
const DBUS = "org.freedesktop.DBus";
const CALL_TIMEOUT = "5 seconds";
const RESPONSE_TIMEOUT = "2 minutes";
const MAX_SCREENSHOT_BYTES = 256 * 1024 * 1024;
const RESPONSE_SUCCESS = 0;
const RESPONSE_CANCELLED = 1;

export class PortalScreenshotUnavailable extends Schema.TaggedError<PortalScreenshotUnavailable>()(
  "PortalScreenshotUnavailable",
  { operation: Schema.String },
) {}

export class PortalScreenshotRefused extends Schema.TaggedError<PortalScreenshotRefused>()("PortalScreenshotRefused", {
  cancelled: Schema.Boolean,
}) {}

const decodeName = Schema.decodeUnknownEffect(Schema.Tuple([Schema.String]));
const decodeResponse = Schema.decodeUnknownEffect(
  Schema.Tuple([Schema.Number, Schema.Record(Schema.String, Schema.Unknown)]),
);
const decodeUri = Schema.decodeUnknownEffect(Schema.Struct({ value: Schema.String }));

function unavailable(operation: string) {
  return (cause: unknown) => {
    logger.warn("The screenshot portal could not take a screenshot.", { operation, cause: toLogValue(cause) });
    return new PortalScreenshotUnavailable({ operation });
  };
}

function quietCall(bus: MessageBus, message: ConstructorParameters<typeof Message>[0]) {
  return Effect.tryPromise(() => bus.call(new Message(message))).pipe(
    Effect.timeoutOrElse({ duration: CALL_TIMEOUT, orElse: () => Effect.void }),
    Effect.ignore,
  );
}

function call(bus: MessageBus, message: ConstructorParameters<typeof Message>[0], operation: string) {
  return Effect.tryPromise({
    try: () => bus.call(new Message(message)),
    catch: unavailable(operation),
  }).pipe(
    Effect.timeoutOrElse({ duration: CALL_TIMEOUT, orElse: () => Effect.fail(unavailable(operation)("timeout")) }),
    Effect.flatMap((reply) => (reply ? Effect.succeed(reply) : Effect.fail(unavailable(operation)("no reply")))),
  );
}

const readScreenshot = Effect.fn("LinuxScreenshotPortal.read")(function* (uri: string) {
  const path = yield* Effect.try({ try: () => fileURLToPath(uri), catch: unavailable("file") });
  const read = Effect.tryPromise({
    try: async () => {
      const file = await open(path, "r");
      try {
        const stats = await file.stat();
        if (!stats.isFile() || stats.size > MAX_SCREENSHOT_BYTES)
          throw new Error("The screenshot is not a usable file.");
        return new Uint8Array(await file.readFile());
      } finally {
        await file.close();
      }
    },
    catch: unavailable("file"),
  });
  return yield* read.pipe(Effect.ensuring(Effect.promise(() => rm(path, { force: true }).catch(() => undefined))));
});

function awaitResponse(bus: MessageBus, sender: string, handle: () => string) {
  const pending = new Map<string, unknown>();
  let deliver: ((body: unknown) => void) | undefined;
  const listener = (message: Message) => {
    if (message.type !== MessageType.SIGNAL || message.sender !== sender) return;
    if (message.interface !== REQUEST || message.member !== "Response") return;
    if (deliver && message.path === handle()) deliver(message.body);
    else if (pending.size < 8) pending.set(message.path, message.body);
  };
  bus.on("message", listener);
  const response = Effect.callback<unknown>((resume) => {
    deliver = (body) => resume(Effect.succeed(body));
    if (pending.has(handle())) deliver(pending.get(handle()));
  });
  return { response, stop: () => bus.removeListener("message", listener) };
}

const screenshot = Effect.fn("LinuxScreenshotPortal.screenshot")(function* (bus: MessageBus, appId: string) {
  yield* quietCall(bus, {
    destination: DBUS,
    path: "/org/freedesktop/DBus",
    interface: DBUS,
    member: "StartServiceByName",
    signature: "su",
    body: [PORTAL, 0],
  });
  const owner = yield* call(
    bus,
    {
      destination: DBUS,
      path: "/org/freedesktop/DBus",
      interface: DBUS,
      member: "GetNameOwner",
      signature: "s",
      body: [PORTAL],
    },
    "owner",
  );
  const [sender] = yield* decodeName(owner.body).pipe(Effect.mapError(unavailable("owner")));
  yield* quietCall(bus, {
    destination: sender,
    path: PORTAL_PATH,
    interface: "org.freedesktop.host.portal.Registry",
    member: "Register",
    signature: "sa{sv}",
    body: [appId, {}],
  });
  const token = `openbot_${randomUUID().replaceAll("-", "")}`;
  const namespace = `${PORTAL_PATH}/request/${owner.destination.slice(1).replaceAll(".", "_")}`;
  let handle = `${namespace}/${token}`;
  yield* call(
    bus,
    {
      destination: DBUS,
      path: "/org/freedesktop/DBus",
      interface: DBUS,
      member: "AddMatch",
      signature: "s",
      body: [`type='signal',sender='${sender}',interface='${REQUEST}',member='Response',path_namespace='${namespace}'`],
    },
    "match",
  );
  const waiting = awaitResponse(bus, sender, () => handle);
  let answered = false;
  const closeRequest = Effect.sync(() => {
    waiting.stop();
    if (answered) return;
    bus.send(
      new Message({
        destination: sender,
        path: handle,
        interface: REQUEST,
        member: "Close",
        flags: MessageFlag.NO_REPLY_EXPECTED,
      }),
    );
  });
  const [status, results] = yield* Effect.gen(function* () {
    const reply = yield* call(
      bus,
      {
        destination: sender,
        path: PORTAL_PATH,
        interface: "org.freedesktop.portal.Screenshot",
        member: "Screenshot",
        signature: "sa{sv}",
        body: [
          "",
          {
            handle_token: new Variant("s", token),
            interactive: new Variant("b", false),
            modal: new Variant("b", false),
          },
        ],
      },
      "screenshot",
    );
    [handle] = yield* decodeName(reply.body).pipe(Effect.mapError(unavailable("screenshot")));
    const body = yield* waiting.response.pipe(
      Effect.timeoutOrElse({
        duration: RESPONSE_TIMEOUT,
        orElse: () => Effect.fail(unavailable("response")("timeout")),
      }),
    );
    answered = true;
    return yield* decodeResponse(body).pipe(Effect.mapError(unavailable("response")));
  }).pipe(Effect.ensuring(closeRequest));
  if (status !== RESPONSE_SUCCESS) {
    logger.info("The desktop did not allow a screenshot.", { status });
    return yield* new PortalScreenshotRefused({ cancelled: status === RESPONSE_CANCELLED });
  }
  const uri = yield* decodeUri(results.uri).pipe(Effect.mapError(unavailable("response")));
  return yield* readScreenshot(uri.value);
});

export const takePortalScreenshot = Effect.fn("LinuxScreenshotPortal.take")(function* (appId: string) {
  const bus = yield* Effect.acquireRelease(
    Effect.try({
      try: () => sessionBus().on("error", () => undefined),
      catch: unavailable("connect"),
    }),
    (opened) => Effect.sync(() => opened.disconnect()),
  );
  const failed = Effect.callback<never, PortalScreenshotUnavailable>((resume) => {
    const onError = (cause: unknown) => resume(Effect.fail(unavailable("connection")(cause)));
    bus.on("error", onError);
    return Effect.sync(() => bus.removeListener("error", onError));
  });
  return yield* Effect.raceFirst(screenshot(bus, appId), failed);
}, Effect.scoped);
