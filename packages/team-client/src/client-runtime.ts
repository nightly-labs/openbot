export const clientRuntime = globalThis;
export type ClientTimer = ReturnType<typeof clientRuntime.setTimeout>;
