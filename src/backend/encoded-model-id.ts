import { decodedModelId, ENCODED_MODEL_PREFIX, encodedModelId, isAgentModel } from "@openbot/contracts/ipc";

export { encodedModelId };

export const providerModelValue = decodedModelId;

export function encodedAfterProvider(id: string): string {
  if (id.startsWith(ENCODED_MODEL_PREFIX)) return encodedModelId("", id);
  const start = id.indexOf("/") + 1;
  const encoded = encodedModelId(id.slice(0, start), id.slice(start));
  return isAgentModel(encoded) ? encoded : encodedModelId("", id);
}

export function providerModelValueAfterProvider(model: string): string {
  if (model.startsWith(ENCODED_MODEL_PREFIX)) return providerModelValue(model);
  const start = model.indexOf("/") + 1;
  return `${model.slice(0, start)}${providerModelValue(model.slice(start))}`;
}

export function listedModelValue(id: string): string {
  const model = providerModelValueAfterProvider(id);
  return model !== id && encodedAfterProvider(model) === id ? model : id;
}

export function isEncodedModelOf(id: string, value: string): boolean {
  const start = id.lastIndexOf("/") + 1;
  if (!id.startsWith(ENCODED_MODEL_PREFIX, start)) return false;
  const prefix = id.slice(0, start);
  return value.startsWith(prefix) && encodedModelId(prefix, value.slice(prefix.length)) === id;
}
