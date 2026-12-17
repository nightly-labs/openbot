export function withoutNulls<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, (_key, entry: unknown) => (entry === null ? undefined : entry)));
}
