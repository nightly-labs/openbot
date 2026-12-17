import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable":
    "OpenBot no pudo acceder al servicio de cuentas. Comprueba que la API esté en funcionamiento e inténtalo de nuevo.",
  "error.auth.sessionTimeout": "OpenBot no respondió a tiempo. Comprueba tu conexión a internet y vuelve a intentarlo.",
  "error.auth.networkBlocked":
    "Un cortafuegos o proxy de esta red impidió que OpenBot accediera a {host}. Pide al administrador de la red que permita {host} e inténtalo de nuevo.",
  "error.auth.signInFirst": "Primero inicia sesión en OpenBot.",
  "error.auth.signInRequired": "Es necesario iniciar sesión.",
  "error.auth.chatColorUnavailable":
    "El servicio de cuentas todavía no admite colores de chat. Inténtalo de nuevo más tarde.",
  "error.auth.accountChangedDuringRegister":
    "La cuenta con sesión iniciada cambió mientras se registraba este servidor.",
  "error.auth.hostCredentialUnavailable":
    "La credencial del host remoto no está disponible. Registra el host de nuevo.",
  "error.auth.codeNotVerified": "No se pudo verificar el código de inicio de sesión.",
  "error.auth.serviceError": "El servicio de cuentas devolvió un error.",
  "error.auth.serviceUnreachable":
    "OpenBot no pudo acceder al servicio de cuentas. Comprueba tu conexión e inténtalo de nuevo.",
  "error.auth.serviceTimeout": "El servicio de cuentas no respondió a tiempo. Inténtalo de nuevo.",
  "error.auth.serviceStatus": "El servicio de cuentas devolvió un error ({status}). Inténtalo de nuevo más tarde.",
  "error.auth.invalidHostedServer": "El servicio de cuentas devolvió un servidor alojado no válido.",
  "error.auth.invalidServerClaim": "El servicio de cuentas devolvió un código de servidor no válido.",
  "error.auth.invalidAccountDeletion": "El servicio de cuentas devolvió un estado de eliminación de cuenta no válido.",
  "error.auth.codeNotSent": "OpenBot no pudo enviar el código de inicio de sesión.",
  "error.auth.emailUndeliverable": "El correo a esta dirección fue rechazado. Revisa la dirección o usa otro correo.",
  "error.auth.hostedServerSessionProtected":
    "No se puede desconectar la sesión de este servidor. Para eliminar el servidor, abre Facturación.",
  "error.auth.deliveryTimeout":
    "OpenBot no pudo confirmar la entrega a tiempo. El código aún puede llegar; comprueba la entrega antes de enviarlo de nuevo.",
  "error.auth.deliveryInterrupted":
    "La conexión terminó antes de que OpenBot confirmara la entrega. Comprueba la entrega para evitar enviar otro código.",
  "error.auth.deliveryUnknown":
    "OpenBot no pudo confirmar si se envió el código de inicio de sesión. Comprueba la entrega antes de enviarlo de nuevo.",
} as const satisfies PartialTranslation<typeof source>;
