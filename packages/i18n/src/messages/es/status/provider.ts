import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "Descarga detenida. Inténtalo de nuevo.",
  "status.provider.downloadFailed": "La descarga falló. Inténtalo de nuevo.",
  "status.provider.updateWaiting": "La actualización empieza cuando termine el turno actual.",
  "status.provider.confirmContinue": "Continuar",
  "status.provider.confirmCancel": "Cancelar",
  "status.provider.retryUnreachable":
    "{provider} no puede conectarse a su servidor. Reintento {attempt} de {maxAttempts}.",
  "status.provider.retryServerError":
    "El servidor de {provider} está ocupado o tiene un error. Reintento {attempt} de {maxAttempts}.",
  "status.provider.retryUnreachableAgain": "{provider} no puede conectarse a su servidor y lo intenta de nuevo.",
  "status.provider.retryServerErrorAgain":
    "El servidor de {provider} está ocupado o tiene un error. {provider} lo intenta de nuevo.",
  "status.provider.retryEmptyAnswer":
    "El modelo envió a {provider} una respuesta vacía. Reintento {attempt} de {maxAttempts}.",
  "status.provider.retryEmptyAnswerAgain":
    "El modelo envió a {provider} una respuesta vacía. {provider} lo intenta de nuevo.",
  "status.provider.modelRetryUnreachable":
    "{provider} no puede conectarse al proveedor del modelo. Lo intenta de nuevo: intento {attempt}.",
  "status.provider.modelRetryServerError":
    "El proveedor del modelo está ocupado o tiene un error. {provider} lo intenta de nuevo: intento {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "El servidor del modelo se quedó sin memoria para este chat. {provider} lo intenta de nuevo: intento {attempt}. Un chat nuevo necesita menos memoria.",
  "status.provider.modelRetryRateLimited":
    "El proveedor del modelo limita el número de solicitudes. {provider} lo intenta de nuevo: intento {attempt}.",
  "status.provider.endpointRetryNotFound":
    "OpenBot no encuentra {host}, la dirección de «{provider}». Lo intenta de nuevo: intento {attempt}.",
  "status.provider.endpointRetryRefused":
    "«{provider}» en {host} no acepta la conexión. OpenBot lo intenta de nuevo: intento {attempt}.",
  "status.provider.endpointRetryCertificate":
    "El certificado de seguridad de «{provider}» en {host} no es de confianza. OpenBot lo intenta de nuevo: intento {attempt}.",
  "status.provider.endpointRetryUnreachable":
    "OpenBot no puede conectarse a «{provider}» en {host}. Lo intenta de nuevo: intento {attempt}.",
  "status.provider.modelRetryRecovered": "El proveedor del modelo vuelve a responder.",
  "status.provider.modelAttemptRetried": "El modelo se detuvo antes de terminar. {provider} volvió a intentarlo.",
  "status.provider.retryRecovered": "{provider} vuelve a recibir respuestas de su servidor.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude respondió a la velocidad estándar. Con una suscripción de Claude, el modo rápido usa créditos de uso. Actívalos en tu cuenta de Claude.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude respondió a la velocidad estándar. Tu plan de Claude no incluye el modo rápido.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude respondió a la velocidad estándar. El modo rápido solo funciona con una clave de API de Anthropic o una suscripción de Claude, no con Bedrock, Vertex, Foundry ni una pasarela.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude respondió a la velocidad estándar. Este modelo no puede usar el modo rápido en tu cuenta.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude respondió a la velocidad estándar. El modo rápido está desactivado en los ajustes de Claude Code o por tu organización.",
  "status.provider.claudeFastModeUnavailable":
    "Claude respondió a la velocidad estándar. Claude Code no pudo usar el modo rápido en este turno.",
  "status.provider.claudeOwnApiKey":
    "Claude Code está configurado para usar una clave de API de Anthropic. Anthropic cobra cada solicitud al crédito de API de la clave, no a tu plan de Claude. Para usar tu plan, quita la clave de la configuración de Claude Code o de las variables de entorno y luego reinicia OpenBot.",
  "status.provider.accountRemovesAfterTurn":
    "OpenBot quita esta cuenta cuando terminan los turnos en curso. Sus agentes usan entonces otras cuentas.",
} as const satisfies PartialTranslation<typeof source>;
