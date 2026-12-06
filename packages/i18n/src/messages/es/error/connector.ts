import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/connector";

export const messages = {
  "error.connector.githubUnavailable": "Esta versión de OpenBot no tiene una GitHub App.",
  "error.connector.githubDenied": "Se rechazó el inicio de sesión de GitHub.",
  "error.connector.githubCodeExpired": "El código de GitHub caducó. Conecta GitHub de nuevo.",
  "error.connector.githubDeviceFlowDisabled": "La GitHub App no permite iniciar sesión desde un dispositivo.",
  "error.connector.githubClientUnknown": "GitHub no reconoce el Client ID de esta GitHub App.",
  "error.connector.githubUnexpected": "GitHub envió una respuesta inesperada: {detail}",
  "error.connector.githubUnreachable": "OpenBot no puede acceder a GitHub: {detail}",
  "error.connector.githubOffline":
    "OpenBot no puede acceder a GitHub. Comprueba la conexión a internet y la configuración DNS del ordenador o servidor donde se ejecuta OpenBot y vuelve a intentarlo.",
  "error.connector.githubExpired": "La conexión con GitHub caducó. Conecta GitHub de nuevo.",
  "error.connector.githubFileUnreadable": "El archivo de conexión de GitHub no se puede leer.",
  "error.connector.githubFileTooLarge": "El archivo de conexión de GitHub es demasiado grande.",
  "error.connector.nearSignIn": "Inicia sesión en OpenBot para usar la cartera cripto.",
  "error.connector.nearServiceUnavailable":
    "El servicio de la cartera cripto no está disponible. Inténtalo de nuevo más tarde.",
  "error.connector.nearWalletNotFound": "Esta cartera no pertenece a esta cuenta ni a este servidor de OpenBot.",
  "error.connector.nearWalletLimit": "Demasiadas carteras nuevas hoy. Inténtalo de nuevo mañana.",
  "error.connector.nearProviderBusy": "NEAR Intents no responde en este momento. Inténtalo de nuevo en unos minutos.",
  "error.connector.nearNoWallet":
    "No hay ninguna cartera cripto configurada. Configúrala en Ajustes del servidor > Vault > Cripto.",
  "error.connector.nearWalletExists": "Ya hay una cartera cripto configurada.",
  "error.connector.nearFrozen":
    "Los pagos desde la cartera cripto están en pausa. Reanúdalos en Ajustes del servidor > Vault > Cripto.",
  "error.connector.nearAgentNotAllowed":
    "Este agente no puede pagar desde la cartera cripto. Actívalo en Ajustes del servidor > Vault > Cripto.",
  "error.connector.nearGrantExpired":
    "OpenBot no tiene permiso de pago para la cartera cripto. Renuévalo en Ajustes del servidor > Vault > Cripto.",
  "error.connector.nearUnknownAsset": "La cartera cripto no tiene el activo {asset}.",
  "error.connector.nearAmountInvalid": "{amount} no es una cantidad válida de {asset}.",
  "error.connector.nearRecipientInvalid": "{recipient} no es una cuenta de NEAR ni una dirección chain:address.",
  "error.connector.nearRefused": "La NEAR Intents Agent API rechazó la solicitud: {detail}",
  "error.connector.nearUnexpected": "La NEAR Intents Agent API envió una respuesta inesperada: {detail}",
  "error.connector.nearUnreachable": "OpenBot no puede acceder a la NEAR Intents Agent API: {detail}",
  "error.connector.nearFileUnreadable": "El archivo de la cartera cripto no se puede leer.",
  "error.connector.nearFileTooLarge": "El archivo de la cartera cripto es demasiado grande.",
  "error.connector.nearSigningCanceled": "Se canceló la firma.",
  "error.connector.nearSigningExpired": "La firma no llegó a tiempo. Inténtalo de nuevo.",
  "error.connector.nearSigningInvalid": "La firma del navegador no es válida.",
  "error.connector.nearSigningBusy": "Hay otra firma pendiente en el navegador. Termínala o cancélala primero.",
  "error.connector.nearPolicyCooldown": "Podrás volver a cambiar las reglas de la cartera a partir de {time}.",
  "error.connector.nearPolicyPending": "El cambio de reglas no se completó. Inténtalo de nuevo en unos minutos.",
  "error.connector.nearDeclined": "El propietario rechazó el pago.",
  "error.connector.nearUncertain":
    "OpenBot no sabe si el pago se envió. No vuelvas a pagar. El propietario puede consultar el historial de la cartera.",
  "error.connector.nearPaymentFailed": "El pago falló: {detail}",
  "error.connector.nearPaymentUnknown": "Este pago ya no espera una respuesta.",
  "error.connector.nearRuleFull": "Una regla de pago puede tener como máximo {limit} destinatarios.",
  "error.connector.nearRulesFull": "La cartera puede tener como máximo {limit} reglas de pago.",
  "error.connector.onePasswordCliMissing":
    "OpenBot no encuentra la CLI de 1Password. Instálala y activa su integración en la aplicación 1Password, o usa un token de cuenta de servicio.",
  "error.connector.onePasswordCliInstallFailed":
    "OpenBot no pudo instalar la CLI de 1Password. Comprueba la conexión a Internet e inténtalo de nuevo.",
  "error.connector.onePasswordCliSignedOut":
    "La CLI de 1Password no tiene una sesión iniciada. Activa su integración en la aplicación 1Password y vuelve a conectar.",
  "error.connector.onePasswordAppUnreachable":
    "OpenBot no puede comunicarse con la aplicación de 1Password. Abre 1Password y desbloquéalo. En Ajustes > Desarrollador, comprueba que «Integrar con la CLI de 1Password» está activado. Luego vuelve a intentarlo.",
  "error.connector.onePasswordCliFailed": "La CLI de 1Password falló: {detail}",
  "error.connector.onePasswordCliForbidden":
    "Tu cuenta de 1Password no te permite crear la bóveda compartida ni una cuenta de servicio. Pide este permiso a un propietario o administrador de la cuenta, o pídele un token de cuenta de servicio y haz clic en «Usar token».",
  "error.connector.onePasswordUnexpected": "1Password envió una respuesta inesperada: {detail}",
  "error.connector.onePasswordTokenRejected": "1Password no aceptó el token de cuenta de servicio.",
  "error.connector.onePasswordUnreachable":
    "OpenBot no pudo conectarse a 1Password. Comprueba la conexión a Internet e inténtalo de nuevo.",
  "error.connector.onePasswordRateLimited":
    "1Password recibió demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo.",
  "error.connector.onePasswordRequestLimit":
    "1Password recibió demasiadas solicitudes de cuentas de servicio. Inténtalo de nuevo en 1 hora. Si sigue fallando, tu cuenta de 1Password alcanzó su límite diario: inténtalo de nuevo en 24 horas. Todas las cuentas de servicio de tu cuenta cuentan para este límite.",
  "error.connector.onePasswordNoVault":
    "La cuenta de servicio no puede leer ninguna bóveda. Dale acceso a una bóveda e inténtalo de nuevo.",
  "error.connector.onePasswordReadFailed":
    "OpenBot no puede leer tus inicios de sesión de 1Password. Desconecta 1Password y vuelve a conectarlo.",
  "error.connector.onePasswordFileUnreadable": "El archivo de conexión de 1Password no se puede leer.",
  "error.connector.onePasswordFileTooLarge": "El archivo de conexión de 1Password es demasiado grande.",
  "error.connector.bitwardenFailed":
    "No se pudo leer Bitwarden. Instala la CLI bw, inicia sesión, desbloquéala y crea una carpeta llamada Shared with OpenBot. Conecta con una nueva clave de sesión.",
  "error.connector.bitwardenCertificateUntrusted":
    "OpenBot no confía en el certificado de seguridad de tu servidor de Bitwarden. Asegúrate de que este equipo confíe en su certificado raíz. Si configuraste NODE_EXTRA_CA_CERTS para OpenBot, agrega el certificado a ese archivo. Si confiaste en él después de iniciar OpenBot, cierra OpenBot y vuelve a abrirlo. Luego vuelve a conectar.",
  "error.connector.bitwardenCertificateExpired":
    "El certificado de seguridad de tu servidor de Bitwarden caducó. Pide al propietario de ese servidor que lo renueve y luego vuelve a conectar.",
  "error.connector.bitwardenCliMissing":
    "OpenBot no encuentra la CLI de Bitwarden. Instala bw, comprueba que funciona en una terminal nueva y vuelve a conectar.",
  "error.connector.bitwardenFolderMissing":
    "Bitwarden debe tener exactamente una carpeta llamada Shared with OpenBot. Créala o elimina la carpeta adicional y vuelve a conectar.",
  "error.connector.bitwardenHostInput":
    "Introduce una dirección de servidor HTTPS, el client_id y el client_secret de la clave de API y la contraseña maestra.",
  "error.connector.bitwardenHostFailed":
    "No se pudo abrir Bitwarden en este servidor. Comprueba la dirección del servidor, la clave de API y la contraseña maestra, y asegúrate de que una carpeta se llama Shared with OpenBot. Después, conecta de nuevo.",
  "error.connector.bitwardenHostCertificateUntrusted":
    "OpenBot en este servidor no confía en el certificado de seguridad de tu servidor de Bitwarden. Asegúrate de que este servidor confíe en su certificado raíz. Si NODE_EXTRA_CA_CERTS está configurado para OpenBot en este servidor, agrega el certificado a ese archivo. Si confiaste en él después de iniciar OpenBot, reinicia OpenBot en este servidor. Luego vuelve a conectar.",
  "error.connector.bitwardenHostSignInFailed":
    "No se pudo iniciar sesión en Bitwarden en este servidor. Comprueba la dirección del servidor y la clave de API, y conecta de nuevo.",
  "error.connector.bitwardenHostUnlockFailed":
    "No se pudo desbloquear Bitwarden en este servidor. Comprueba la contraseña maestra y conecta de nuevo.",
  "error.connector.bitwardenCliInstallFailed":
    "No se pudo instalar la CLI de Bitwarden en este servidor. Comprueba su conexión de red y conecta de nuevo.",
  "error.connector.bitwardenCliCannotStart":
    "La CLI de Bitwarden no se inició en este servidor. Conecta de nuevo. Si sigue sin iniciarse, elige Ayuda > Informar de un problema.",
  "error.connector.bitwardenFileUnreadable": "El archivo de conexión de Bitwarden no se puede leer.",
  "error.connector.passwordManagerUnknown": "OpenBot no conoce este gestor de contraseñas.",
  "error.connector.passwordManagerMethod": "Este gestor de contraseñas no se puede conectar de esta forma.",
  "error.connector.passwordManagerNoSignIn": "No hay ninguna página de inicio de sesión abierta. Vuelve a conectar.",
  "error.connector.protonPassFailed": "No se pudo conectar Proton Pass. Vuelve a conectar.",
  "error.connector.protonPassCliInstallFailed":
    "No se pudo instalar la CLI de Proton Pass. Comprueba la conexión de red y vuelve a conectar.",
  "error.connector.protonPassPlan":
    "Tu plan de Proton no permite la CLI de Proton Pass. Cambia el plan y vuelve a conectar.",
  "error.connector.protonPassPlanMissing":
    "Tu plan de Proton no incluye la CLI de Proton Pass. Necesita un plan de Proton que incluya Pass Plus. Cambia el plan y vuelve a conectar.",
  "error.connector.protonPassExpired": "El acceso a Proton Pass ha terminado. Vuelve a conectar.",
  "error.connector.protonPassKeyInvalid": "Introduce una clave de acceso de Proton Pass que empiece por pst_.",
  "error.connector.protonPassExtraPassword": "La contraseña adicional no es correcta. Introdúcela de nuevo.",
  "error.connector.protonPassExtraPasswordNotAsked": "Proton Pass no ha pedido una contraseña adicional.",
  "error.connector.protonPassFileUnreadable": "El archivo de conexión de Proton Pass no se puede leer.",
  "error.connector.protonPassSignInTimeout": "El inicio de sesión de Proton tardó demasiado. Vuelve a conectar.",
  "error.connector.protonPassSetupFailed":
    "No se pudo crear la bóveda Shared with OpenBot ni su clave de acceso en Proton Pass. Vuelve a conectar.",
} as const satisfies PartialTranslation<typeof source>;
