import { requireOptionalNativeModule } from "expo";
import type { ExpoSpeechRecognitionModule } from "expo-speech-recognition";

export const speechRecognition =
  requireOptionalNativeModule<typeof ExpoSpeechRecognitionModule>("ExpoSpeechRecognition");

type Recognizer = NonNullable<typeof speechRecognition>;

export type SupportedLocales = { locales: string[]; installedLocales: string[] };

const LOCALE_WAIT_MS = 2000;

const NO_LOCALES: SupportedLocales = { locales: [], installedLocales: [] };

function withinLocaleWait<T>(lookup: Promise<T>, late: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const waited = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(late), LOCALE_WAIT_MS);
  });
  return Promise.race([lookup, waited]).finally(() => clearTimeout(timer));
}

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
  const listed = module.getSupportedLocales({ androidRecognitionServicePackage }).then(
    ({ locales }) => locales,
    (): string[] => [],
  );
  return withinLocaleWait(listed, []);
}

export async function recognitionLocales(module: Recognizer): Promise<SupportedLocales> {
  let onDevice: SupportedLocales | null = null;
  let failure: unknown;
  try {
    onDevice = await withinLocaleWait(module.getSupportedLocales({}), NO_LOCALES);
  } catch (error) {
    failure = error;
  }
  if (onDevice && onDevice.locales.length > 0) return onDevice;
  const locales = await defaultServiceLocales(module);
  if (!onDevice && locales.length === 0) throw failure;
  return { locales, installedLocales: onDevice?.installedLocales ?? [] };
}
