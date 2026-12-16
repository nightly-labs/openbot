export type ShimRouteHandler = (input: {
  request: Request;
  params: Record<string, string>;
}) => Response | Promise<Response>;

interface ShimRouteOptions {
  server?: { handlers?: Record<string, ShimRouteHandler> };
}

const handlers = new Map<string, ShimRouteHandler>();

export function createFileRoute(path: string) {
  return (options: ShimRouteOptions) => {
    for (const [method, handler] of Object.entries(options.server?.handlers ?? {})) {
      handlers.set(`${method} ${path}`, handler);
    }
    return { path, options };
  };
}

export function shimRouteHandler(method: string, path: string): ShimRouteHandler | undefined {
  return handlers.get(`${method} ${path}`);
}
