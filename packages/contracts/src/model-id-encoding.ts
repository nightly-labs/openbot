export const ENCODED_MODEL_PREFIX = "b64:";

export function decodedModelId(model: string): string {
  if (!model.startsWith(ENCODED_MODEL_PREFIX)) return model;
  try {
    const binary = atob(model.slice(ENCODED_MODEL_PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  } catch {
    return model;
  }
}
