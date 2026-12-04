import { requireOptionalNativeModule } from "expo";
import type { ExpoSpeechRecognitionModule } from "expo-speech-recognition";

export const speechRecognition =
  requireOptionalNativeModule<typeof ExpoSpeechRecognitionModule>("ExpoSpeechRecognition");

type Recognizer = NonNullable<typeof speechRecognition>;

export type SupportedLocales = { locales: string[]; installedLocales: string[] };

const DEFAULT_SERVICE_WAIT_MS = 2000;

function defaultServicePackage(module: Recognizer): string {
  try {
    return module.getDefaultRecognitionService().packageName;
  } catch {
    return "";
  }
}

function defaultServiceLocales(module: Recognizer): Promise<string[]> {
  const androidRecognitionServicePackage = defaultServicePackage(module);
  if (!androidRecognitionServicePackage) return Promise.resolve([]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<string[]>((resolve) => {
    timer = setTimeout(() => resolve([]), DEFAULT_SERVICE_WAIT_MS);
  });
  const listed = module.getSupportedLocales({ androidRecognitionServicePackage }).then(
    ({ locales }) => locales,
    (): string[] => [],
  );
  return Promise.race([listed, late]).finally(() => clearTimeout(timer));
}

export async function recognitionLocales(module: Recognizer): Promise<SupportedLocales> {
  let onDevice: SupportedLocales | null = null;
  let failure: unknown;
  try {
    onDevice = await module.getSupportedLocales({});
  } catch (error) {
    failure = error;
  }
  if (onDevice && onDevice.locales.length > 0) return onDevice;
  const locales = await defaultServiceLocales(module);
  if (!onDevice && locales.length === 0) throw failure;
  return { locales, installedLocales: onDevice?.installedLocales ?? [] };
}
