import { encodedModelId, isAgentModel } from "@openbot/contracts/ipc";

export { encodedModelId };

const ENCODED_MODEL = "b64:";

export function providerModelValue(model: string): string {
  return model.startsWith(ENCODED_MODEL)
    ? Buffer.from(model.slice(ENCODED_MODEL.length), "base64url").toString("utf8")
    : model;
}

export function encodedAfterProvider(id: string): string {
  if (id.startsWith(ENCODED_MODEL)) return encodedModelId("", id);
  const start = id.indexOf("/") + 1;
  const encoded = encodedModelId(id.slice(0, start), id.slice(start));
  return isAgentModel(encoded) ? encoded : encodedModelId("", id);
}

export function providerModelValueAfterProvider(model: string): string {
  if (model.startsWith(ENCODED_MODEL)) return providerModelValue(model);
  const start = model.indexOf("/") + 1;
  return `${model.slice(0, start)}${providerModelValue(model.slice(start))}`;
}

export function listedModelValue(id: string): string {
  const model = providerModelValueAfterProvider(id);
  return model !== id && encodedAfterProvider(model) === id ? model : id;
}

export function isEncodedModelOf(id: string, value: string): boolean {
  const start = id.lastIndexOf("/") + 1;
  if (!id.startsWith(ENCODED_MODEL, start)) return false;
  const prefix = id.slice(0, start);
  return value.startsWith(prefix) && encodedModelId(prefix, value.slice(prefix.length)) === id;
}
