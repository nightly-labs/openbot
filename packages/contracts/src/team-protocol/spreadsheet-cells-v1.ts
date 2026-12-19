import {
  adminRoute,
  boolean,
  count,
  empty,
  fields,
  identifier,
  type OptionalRouteCodec,
  oneOf,
  string,
  variant,
} from "./admin-wire";

export const SPREADSHEET_CELLS_CAPABILITY = "spreadsheet-cells-v1";

export const SPREADSHEET_CELLS_ROUTES = {
  read: "/v1/spreadsheet-cells/read",
  edit: "/v1/spreadsheet-cells/edit",
} as const;

const path = string(4_096);

const file = variant({
  workspace: fields({ kind: oneOf("workspace"), agentId: identifier, path }),
  shared: fields({ kind: oneOf("shared"), path }),
});

const cell = { file, sheet: string(255), row: count, column: count };
const input = string(32_767);

export const SPREADSHEET_CELLS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [SPREADSHEET_CELLS_ROUTES.read, adminRoute(fields(cell), fields({ input, formula: boolean }))],
  [SPREADSHEET_CELLS_ROUTES.edit, adminRoute(fields({ ...cell, input }), empty)],
]);
