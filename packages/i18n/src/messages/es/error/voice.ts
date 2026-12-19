import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "No se pudo descargar el modelo de voz. Inténtalo de nuevo.",
  "error.voice.downloadUnreachable":
    "OpenBot no pudo conectarse a huggingface.co para descargar el modelo de voz. Comprueba la conexión a internet y la configuración del proxy, y vuelve a intentarlo.",
  "error.voice.downloadDiskSpace":
    "No hay suficiente espacio libre en disco para el modelo de voz. Libera espacio y vuelve a intentarlo.",
  "error.voice.downloadDamaged": "La descarga del modelo de voz está dañada. Inténtalo de nuevo.",
  "error.voice.downloadUnavailable": "huggingface.co no puede enviar el modelo de voz ahora. Inténtalo más tarde.",
  "error.voice.downloadStopped": "Se detuvo la descarga del modelo de voz.",
  "error.voice.removeBusy": "Espera a que termine la transcripción de voz y luego quita el modelo.",
  "error.voice.removeFailed": "No se pudo quitar el modelo de voz. Inténtalo de nuevo.",
  "error.voice.runtimeUnavailable": "La transcripción de voz local no está disponible en esta plataforma.",
  "error.voice.modelUnavailable": "El modelo de voz no está disponible.",
  "error.voice.transcriptionTimedOut": "Se agotó el tiempo de la transcripción de voz.",
  "error.voice.prepareRequired":
    "La transcripción de voz local no está disponible. Ejecuta `bun run voice:prepare` y reinicia OpenBot.",
  "error.voice.runtimeLoadFailed":
    "La transcripción de voz local no pudo iniciarse. Actualiza OpenBot, o elige un modelo de dictado en la nube o un servidor de voz en Ajustes → Voz.",
  "error.voice.transcriptionFailed": "OpenBot no pudo transcribir esta grabación.",
  "error.voice.notUnderstood":
    "OpenBot no pudo entender esta grabación. Habla de nuevo o revisa el idioma y el modelo de reconocimiento de voz en Ajustes → Voz.",
  "error.voice.videoModelMissing":
    "No hay ningún modelo de reconocimiento de voz para grabaciones configurado en Ajustes → Voz.",
  "error.voice.videoModelMissingServer":
    "No hay ningún modelo de reconocimiento de voz configurado en este servidor. Un propietario o un administrador puede configurar un modelo en los ajustes del servidor, en Reconocimiento de voz.",
  "error.voice.videoModelLiveOnly":
    "ElevenLabs solo funciona para el dictado en directo, así que no puede transcribir vídeos. En Ajustes → Voz → Reconocimiento de voz, elige un modelo en este equipo o un modelo de Groq con tu clave de API de Groq.",
  "error.voice.videoModelLiveOnlyServer":
    "Este servidor usa ElevenLabs para el reconocimiento de voz. ElevenLabs solo funciona para el dictado en directo, así que no puede transcribir vídeos. Un propietario o un administrador puede elegir un modelo en los ajustes del servidor, en Reconocimiento de voz.",
  "error.voice.cloud.keyRequired": "Añade tu clave de API de {provider} en Ajustes → Voz.",
  "error.voice.cloud.keyRejected": "{provider} no aceptó la clave de API. Revisa la clave en Ajustes → Voz.",
  "error.voice.cloud.quotaExceeded": "Tu cuota de {provider} se ha agotado.",
  "error.voice.cloud.rateLimited": "{provider} está ocupado. Inténtalo de nuevo en un momento.",
  "error.voice.cloud.termsRequired":
    "Acepta los términos de ElevenLabs en tu cuenta de ElevenLabs y vuelve a intentarlo.",
  "error.voice.cloud.streamEnded": "La transmisión del dictado terminó. Graba de nuevo.",
  "error.voice.cloud.tooLong": "La grabación es demasiado larga.",
  "error.voice.cloud.keySaveFailed": "No se pudo guardar la clave de API de {provider}.",
  "error.voice.speech.runtimeUnavailable": "La voz local no está disponible en esta plataforma.",
  "error.voice.speech.modelRequired": "Descarga el modelo de voz en Ajustes → Voz.",
  "error.voice.speech.timedOut": "Se agotó el tiempo al leer la respuesta en voz alta.",
  "error.voice.speech.failed": "OpenBot no pudo leer la respuesta en voz alta.",
  "error.voice.speech.providerRefused": "{provider} se negó a crear el audio: {reason}",
  "error.voice.recordingNotKept": "OpenBot no pudo guardar la grabación de voz.",
  "error.voice.live.timedOut": "La voz en directo de Codex no se inició a tiempo. Inténtalo de nuevo.",
  "error.voice.live.failed": "La voz en directo se detuvo: {reason}",
  "error.voice.live.disconnected": "La voz en directo se desconectó.",
  "error.voice.live.connectionLost":
    "La voz en directo perdió la conexión. Activa el micrófono para iniciarla de nuevo.",
  "error.voice.live.startFailed":
    "La voz en directo no pudo iniciarse. Inténtalo de nuevo más tarde o desactiva la voz en directo en Ajustes para hablar por voz. Motivo: {reason}",
  "error.voice.live.hostFailed":
    "El servidor no pudo iniciar la voz en directo. Si usa una versión antigua de OpenBot, pide a su propietario que actualice OpenBot en ese ordenador y vuelve a intentarlo. O desactiva la voz en directo en Ajustes para hablar por voz.",
  "error.voice.live.signIn": "Inicia sesión en Codex con tu cuenta de ChatGPT para usar la voz en directo.",
  "error.voice.live.chooseAccount":
    "Esta cuenta de ChatGPT no puede usar la voz en directo. En Ajustes → Voz, elige una cuenta cuyo plan incluya voz.",
  "error.voice.live.unavailable":
    "OpenAI no pudo iniciar la voz en directo. El problema es de OpenAI. Inténtalo de nuevo más tarde.",
  "error.voice.live.refused":
    "OpenAI rechazó iniciar la voz en directo. Inténtalo de nuevo más tarde o desactiva la voz en directo en Ajustes para hablar por voz.",
  "error.voice.live.off": "La voz en directo de Codex está desactivada. Actívala en Ajustes → Voz.",
  "error.voice.geminiLive.off": "La voz en directo de Gemini está desactivada. Actívala en Ajustes → Voz.",
  "error.voice.geminiLive.serverKeyRequired":
    "Este servidor no tiene una clave de API de Gemini. Su propietario o un administrador la añade en Ajustes del servidor → Predeterminados de agentes.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google no aceptó la clave de API de Gemini de este servidor. Su propietario o un administrador la cambia en Ajustes del servidor → Predeterminados de agentes.",
  "error.voice.geminiLive.unavailable": "Esta clave de API de Gemini no puede usar Gemini 4 Live.",
  "error.voice.geminiLive.failed": "La voz en directo de Gemini no pudo iniciarse: {reason}",
  "error.voice.geminiLive.badAnswer": "Google envió una respuesta que OpenBot no puede leer. Inténtalo de nuevo.",
  "error.voice.geminiLive.connectionLost":
    "La voz en directo de Gemini perdió la conexión. Activa el micrófono para iniciarla de nuevo.",
  "error.voice.server.modelUnsupported":
    "{host} no puede transcribir con {model}. En Ajustes → Voz, elige otro modelo de dictado para el servidor de voz.",
} as const satisfies PartialTranslation<typeof source>;
