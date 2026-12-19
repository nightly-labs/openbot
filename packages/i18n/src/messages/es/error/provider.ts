import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot no pudo registrar los servidores MCP en la configuración de Codex. Comprueba que tu config.toml de Codex sea válido y se pueda escribir, y reinicia OpenBot.",
  "error.provider.computerUseConfig":
    "OpenBot no pudo registrar el uso del equipo en la configuración de Codex. Comprueba que tu config.toml de Codex sea válido y se pueda escribir, y reinicia OpenBot. Puedes desactivar el uso del equipo en los ajustes del compañero para continuar sin él.",
  "error.provider.codexUnresponsive": "Codex dejó de responder, así que OpenBot terminó su proceso.",
  "error.provider.acpUnresponsive": "{provider} no respondió a tiempo, así que OpenBot terminó su proceso.",
  "error.provider.acpSignInLost":
    "{provider} perdió su inicio de sesión, así que OpenBot terminó su proceso. Envía tu mensaje de nuevo.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} rechazó un mensaje, así que OpenBot terminó su proceso. Envía tu mensaje de nuevo.",
  "error.provider.acpServerLost": "{provider} perdió su conexión. Envía tu mensaje de nuevo.",
  "error.provider.acpServerLostEnded": "{provider} perdió su conexión, así que OpenBot terminó su proceso.",
  "error.provider.acpSettingsTimedOut": "{provider} no respondió a tiempo. Vuelve a intentarlo en un momento.",
  "error.provider.acpPlanUsedUp":
    "{provider} indica que tu plan está agotado. Elige otro modelo o mejora tu plan de {provider}.",
  "error.provider.acpMcpNotLoaded":
    "{provider} no cargó las herramientas de OpenBot, así que este agente no puede usarlas ni comunicarse con sus compañeros. Una política de equipo de {provider} puede bloquear los servidores MCP locales. Pide al administrador de tu equipo que los permita y vuelve a intentarlo.",
  "error.provider.acpToolsNotLoaded":
    "{provider} ejecutó este mensaje sin las herramientas de OpenBot, así que el agente no pudo comunicarse con sus compañeros, usar el navegador ni adjuntar archivos. Vuelve a intentarlo.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} no pudo iniciar el servidor MCP {name}, así que la respuesta se detuvo. Este servidor está en tu propia configuración de {provider}, no en OpenBot. Quítalo o repáralo allí y luego inicia un chat nuevo.",
  "error.provider.endpointsReadOnly":
    "Los endpoints guardados se escribieron con una versión más reciente de OpenBot o el archivo no se puede leer. Actualiza OpenBot para cambiarlos.",
  "error.provider.endpointNoSecureStorage":
    "Este equipo no tiene almacenamiento seguro, por lo que no se puede guardar una clave de API ni una cabecera. Elimínalas o usa un endpoint que no necesite credenciales.",
  "error.provider.endpointDuplicate":
    "Ya hay un endpoint guardado con este ID de proveedor. Elimínalo primero o usa otro ID.",
  "error.provider.endpointNotSaved": "Este endpoint no está guardado. Actualiza la lista e inténtalo de nuevo.",
  "error.provider.endpointKeyForNewAddress":
    "La dirección tiene un nuevo host o puerto. Introduce la clave de API y las cabeceras de nuevo para no enviar las guardadas a esa dirección.",
  "error.provider.endpointSecretUnreadable":
    "Este equipo no puede leer la clave de API ni las cabeceras guardadas. Introdúcelas de nuevo para que no se pierda ninguna.",
  "error.provider.discoveryTimeout": "{host} no respondió a tiempo.",
  "error.provider.discoveryUnreachable": "OpenBot no pudo conectarse a {host}.",
  "error.provider.discoveryRedirect": "{host} envió una redirección. Introduce la dirección final del servidor.",
  "error.provider.discoveryRefused": "{host} rechazó la solicitud. Comprueba la clave de API y las cabeceras.",
  "error.provider.discoveryHttp": "{host} respondió con HTTP {status}.",
  "error.provider.discoveryTooLarge": "La lista de modelos de {host} es demasiado grande.",
  "error.provider.discoveryInvalid": "{host} no envió una lista de modelos compatible con OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "Los ajustes de detección se escribieron con una versión más reciente de OpenBot o el archivo no se puede leer. Actualiza OpenBot para cambiarlos.",
  "error.provider.detectionEntryInvalid":
    "Una dirección debe ser una URL http:// o https:// sin contraseña, y una carpeta debe ser una ruta absoluta.",
  "error.provider.detectionEntriesTooMany": "Hay demasiadas direcciones o carpetas.",
  "error.provider.credentialFileUnreadable": "El archivo de credenciales del proveedor no se puede leer.",
  "error.provider.credentialFileTooLarge": "El archivo de credenciales del proveedor es demasiado grande.",
  "error.provider.environmentNameInvalid":
    "{name} no es un nombre de variable válido. Usa letras, dígitos y _, y no empieces con un dígito.",
  "error.provider.environmentNameReserved": "OpenBot define {name} para este proveedor. Quita esta variable.",
  "error.provider.environmentNameDuplicate": "{name} aparece más de una vez en la lista.",
  "error.provider.environmentValueTooLong": "El valor de {name} es demasiado largo.",
  "error.provider.environmentTooMany": "Un proveedor puede tener como máximo {limit} variables.",
  "error.provider.environmentSecretsTooLarge":
    "Los valores sensibles son demasiado largos en conjunto. Guarda valores más cortos o menos valores.",
  "error.provider.archiveSpecialFile": "El archivo del entorno de ejecución contiene un enlace o un archivo especial.",
  "error.provider.archiveUnsafePath": "El archivo del entorno de ejecución contiene una ruta no segura.",
  "error.provider.runtimeSpecialFile": "El entorno de ejecución contiene un enlace o un archivo especial.",
  "error.provider.codexArchivePath": "El archivo de Codex tiene una ruta inesperada.",
  "error.provider.codexVersionUnexpected": "Versión inesperada del entorno de ejecución de Codex.",
  "error.provider.claudeArchivePath": "El archivo de Claude tiene una ruta inesperada.",
  "error.provider.claudePackageMismatch": "El paquete de Claude no coincide con el catálogo de entornos de ejecución.",
  "error.provider.claudeChecksum": "La suma de comprobación del entorno de ejecución de Claude no coincide.",
  "error.provider.claudeLicenseChecksum": "La suma de comprobación de la licencia de Claude no coincide.",
  "error.provider.opencodeArchivePath": "El archivo de OpenCode tiene una ruta inesperada.",
  "error.provider.opencodePackageMismatch":
    "El paquete de OpenCode no coincide con el catálogo de entornos de ejecución.",
  "error.provider.opencodeChecksum": "La suma de comprobación del entorno de ejecución de OpenCode no coincide.",
  "error.provider.opencodeLicenseChecksum": "La suma de comprobación de la licencia de OpenCode no coincide.",
  "error.provider.grokChecksum": "La suma de comprobación del entorno de ejecución de Grok no coincide.",
  "error.provider.grokLicenseChecksum": "La suma de comprobación de la licencia de Grok no coincide.",
  "error.provider.grokNoticesChecksum": "La suma de comprobación de los avisos de Grok no coincide.",
  "error.provider.bunArchivePath": "El archivo de Bun tiene una ruta inesperada.",
  "error.provider.bunPackageMismatch": "El paquete de Bun no coincide con el catálogo de entornos de ejecución.",
  "error.provider.bunChecksum": "La suma de comprobación del entorno de ejecución de Bun no coincide.",
  "error.provider.bunLicenseChecksum": "La suma de comprobación de la licencia de Bun no coincide.",
  "error.provider.bunxDamaged": "El ejecutor del gestor de paquetes de Bun falta o está dañado.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot no pudo acceder a las fuentes de versiones del proveedor. Comprueba la conexión e inténtalo de nuevo.",
  "error.provider.runtimesUnsupported":
    "Los entornos de ejecución de proveedores no están disponibles en esta plataforma.",
  "error.provider.closing": "OpenBot se está cerrando.",
  "error.provider.removeWhileOn": "Desactiva el proveedor antes de quitar su descarga.",
  "error.provider.removeWhileDownloading": "Espera a que termine la descarga y luego quítala.",
  "error.provider.removeIncomplete": "Un programa usa archivos de esta CLI. Ciérralo y vuelve a intentarlo.",
  "error.provider.removeDownloadsFailed": "No se pudieron quitar las descargas de la CLI de {providers}.",
  "error.provider.cliOverride": "Elimina la ruta de CLI definida explícitamente antes de actualizar en OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "La actualización del entorno de ejecución no se completó.",
  "error.provider.downloadHttp": "La descarga del entorno de ejecución falló con HTTP {status}.",
  "error.provider.downloadNoData": "La descarga del entorno de ejecución no devolvió datos.",
  "error.provider.downloadStalled":
    "La descarga se detuvo porque no llegaron datos durante un minuto. Comprueba la conexión a internet y vuelve a intentarlo.",
  "error.provider.downloadUnreachable":
    "OpenBot no pudo descargar un archivo del entorno de ejecución. Comprueba la conexión a internet y vuelve a intentarlo.",
  "error.provider.downloadSize": "La descarga del entorno de ejecución tiene un tamaño inesperado.",
  "error.provider.downloadIntegrity": "La descarga del entorno de ejecución no superó la comprobación de integridad.",
  "error.provider.runtimeReplacing":
    "No se pudo instalar el entorno de ejecución porque otra instancia lo está reemplazando.",
  "error.provider.runtimeFilesInUse":
    "No se pudo instalar el entorno de ejecución porque otro programa tiene sus archivos abiertos. Ciérralo e inténtalo de nuevo.",
  "error.provider.runtimeInstallFailed":
    "La descarga terminó, pero OpenBot no pudo instalar los archivos. Un antivirus u otro programa puede bloquearlos. Vuelve a intentarlo.",
  "error.provider.runtimeSetupFailed": "OpenBot no pudo terminar la configuración. Vuelve a intentarlo.",
  "error.provider.metadataHttp": "La descarga de metadatos del entorno de ejecución falló con HTTP {status}.",
  "error.provider.metadataIntegrity":
    "Los metadatos del entorno de ejecución no superaron la comprobación de integridad.",
  "error.provider.diskSpace": "No hay suficiente espacio libre en disco para este proveedor.",
  "error.provider.unexpectedVersion": "El entorno de ejecución del proveedor devolvió una versión inesperada.",
  "error.provider.metadataNoData": "La descarga de metadatos del entorno de ejecución no devolvió datos.",
  "error.provider.metadataTooLarge": "Los metadatos del entorno de ejecución son demasiado grandes.",
  "error.provider.requestFailed": "OpenBot no pudo descargar {url}. {reason}",
  "error.provider.installRecordMismatch": "El registro de instalación del entorno de ejecución no coincide.",
  "error.provider.runtimeChecksum": "La suma de comprobación del entorno de ejecución del proveedor no coincide.",
  "error.provider.codexReleaseShape": "La versión de Codex tiene una estructura inesperada.",
  "error.provider.codexReleaseNoDownload": "La versión de Codex no tiene una descarga verificable para este equipo.",
  "error.provider.claudeReleaseShape": "La versión de Claude tiene una estructura inesperada.",
  "error.provider.grokReleaseVersion": "La publicación de Grok tiene una versión inesperada.",
  "error.provider.blockedListShape": "La lista de versiones bloqueadas tiene una estructura inesperada.",
  "error.provider.releaseNoDownload": "La versión de {name} no tiene una descarga verificable.",
  "error.provider.releaseSizeUnknown": "Se desconoce el tamaño de la descarga de la versión.",
  "error.provider.releaseMetadataNotObject": "Los metadatos de la versión no son un objeto JSON.",
  "error.provider.releaseCheckHttp": "La comprobación de la versión falló con HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "Los metadatos de la versión son demasiado grandes.",
  "error.provider.idInvalid": "Un ID de proveedor debe contener letras minúsculas, dígitos, `-` o `_`.",
  "error.provider.baseUrlInvalid": "La URL base no es una URL.",
  "error.provider.baseUrlProtocol": "La URL base debe empezar por http:// o https://.",
  "error.provider.baseUrlCredentials":
    "La URL base no debe contener un nombre de usuario ni una contraseña. Pon la credencial en una cabecera.",
  "error.provider.modelsRequired": "Se requiere al menos un modelo.",
  "error.provider.modelsTooMany": "Hay demasiados modelos.",
  "error.provider.modelIdCharacter": "Un ID de modelo contiene un carácter no permitido.",
  "error.provider.modelIdDuplicate": "Dos modelos tienen el mismo ID.",
  "error.provider.contextWindowInvalid":
    "La ventana de contexto de un modelo debe ser un número entero de tokens entre {min} y {max}.",
  "error.provider.maxOutputInvalid":
    "La salida máxima de un modelo debe ser un número entero de tokens entre {min} y {max}.",
  "error.provider.maxOutputAboveWindow": "La salida máxima de un modelo debe ser menor que su ventana de contexto.",
  "error.provider.reasoningEffortsInvalid": "Los niveles de esfuerzo de un modelo no son válidos.",
  "error.provider.inputsInvalid": "Los tipos de entrada de un modelo no son válidos.",
  "error.provider.headersTooMany": "Hay demasiadas cabeceras.",
  "error.provider.headerNameCharacter": "El nombre de una cabecera contiene un carácter que HTTP no permite.",
  "error.provider.headerNameTooLong": "El nombre de una cabecera es demasiado largo.",
  "error.provider.headerNameDuplicate": "Dos cabeceras tienen el mismo nombre.",
  "error.provider.headerValueInvalid": "Falta el valor de una cabecera o es demasiado largo.",
  "error.provider.headerValueMissing": "Introduce un valor para la cabecera {name}.",
  "error.provider.apiKeyTooLong": "La clave de API es demasiado larga.",
  "error.provider.localOnly": "Los proveedores solo se pueden cambiar en el equipo que ejecuta los agentes.",
  "error.provider.keyRequired": "Se requiere una clave de proveedor.",
  "error.provider.keyTooLong": "La clave del proveedor es demasiado larga.",
  "error.provider.keyInvalidCharacters":
    "La clave del proveedor contiene un espacio o un carácter que una clave no puede contener.",
  "error.provider.noModel": "El proveedor seleccionado no tiene ningún modelo disponible.",
  "error.provider.noModelNamed": "{provider} no tiene ningún modelo disponible.",
  "error.provider.acpModelsNotLoaded": "{provider} no pudo cargar sus modelos. Vuelve a enviar tu mensaje.",
  "error.provider.acpNoModels":
    "La CLI de ACP no anunció ningún modelo ACP. OpenBot no adivinará un modelo alternativo.",
  "error.provider.endpointRemoveBusy":
    "Espera a que terminen el turno activo y la cola antes de eliminar este endpoint.",
  "error.provider.codexOutdated": "Codex CLI {version} es demasiado antiguo. OpenBot requiere 0.156.0 o posterior.",
  "error.provider.codexNotStarted": "Se encontró Codex CLI, pero no se pudo iniciar.",
  "error.provider.codexNotStartedHint":
    "Se encontró Codex CLI, pero no se pudo iniciar. Ejecuta `codex --version` en una nueva terminal.",
  "error.provider.codexManagedNotStarted":
    "ChatGPT se descargó, pero no se pudo iniciar. Vuelve a descargarlo en OpenBot.",
  "error.provider.codexMissing": "ChatGPT no está descargado. Descárgalo en OpenBot para continuar.",
  "error.provider.claudeOutdated": "Claude Code {version} es demasiado antiguo. OpenBot requiere 2.1.232 o posterior.",
  "error.provider.claudeNotStarted": "Se encontró Claude CLI, pero no se pudo iniciar.",
  "error.provider.claudeNotStartedHint":
    "Se encontró Claude CLI, pero no se pudo iniciar. Ejecuta `claude --version` en una nueva terminal.",
  "error.provider.claudeManagedNotStarted":
    "Claude se descargó, pero no se pudo iniciar. Vuelve a descargarlo en OpenBot.",
  "error.provider.claudeMissing": "Claude no está descargado. Descárgalo en OpenBot para continuar.",
  "error.provider.grokOutdated": "Grok CLI {version} es demasiado antiguo. OpenBot requiere 1.0.5 o posterior.",
  "error.provider.grokNotStarted": "Se encontró Grok CLI, pero no se pudo iniciar.",
  "error.provider.grokNotStartedHint":
    "Se encontró Grok CLI, pero no se pudo iniciar. Ejecuta `grok --version` en una nueva terminal.",
  "error.provider.grokMissing": "Grok no está descargado. Descárgalo en OpenBot para continuar.",
  "error.provider.opencodeNotStarted": "OpenCode no pudo iniciarse. Ejecuta `opencode --version` en una terminal.",
  "error.provider.opencodeMissing": "OpenCode no está descargado. Descárgalo en OpenBot para continuar.",
  "error.provider.codexVersionUnreadable": "No se pudo leer la versión de Codex CLI.",
  "error.provider.claudeVersionUnreadable": "No se pudo leer la versión de Claude CLI.",
  "error.provider.grokVersionUnreadable": "No se pudo leer la versión de Grok CLI.",
  "error.provider.opencodeVersionUnreadable": "No se pudo leer la versión de OpenCode CLI.",
  "error.provider.bunVersionUnreadable": "No se pudo leer la versión del entorno de ejecución de Bun.",
  "error.provider.connectBeforeProfile": "Conecta el proveedor seleccionado antes de generar un perfil.",
  "error.provider.cliNotReady": "La CLI de {provider} no está lista o no tiene una sesión iniciada.",
  "error.provider.cliTimedOut":
    "{provider} no respondió a tiempo. El equipo puede estar ocupado. OpenBot lo intentará de nuevo.",
  "error.provider.cliTimedOutRefresh":
    "{provider} no respondió a tiempo. El equipo puede estar ocupado. Actualiza los proveedores para intentarlo de nuevo.",
  "error.provider.stoppedBeforeStart":
    "{provider} se detuvo antes de que empezara este mensaje. Envía el mensaje de nuevo.",
  "error.provider.sessionStartTimedOut":
    "{provider} no abrió un chat nuevo a tiempo, así que este mensaje no empezó. En el ordenador que ejecuta OpenBot, abre Proveedores, selecciona {provider} y haz clic en Reiniciar. Luego vuelve a intentarlo.",
  "error.provider.sessionResumeTimedOut":
    "{provider} no abrió este chat a tiempo, así que este mensaje no empezó. En el ordenador que ejecuta OpenBot, abre Proveedores, selecciona {provider} y haz clic en Reiniciar. Luego vuelve a intentarlo.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} no abrió este chat a tiempo, así que este mensaje no empezó. Envía el mensaje de nuevo.",
  "error.provider.serviceUnreachable":
    "{provider} no puede conectarse a su servicio. Comprueba tu conexión a internet. OpenBot lo intentará de nuevo.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} no puede conectarse a su servicio. Comprueba tu conexión a internet y luego actualiza los proveedores.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} no puede conectarse a su servicio. Comprueba tu conexión a internet y vuelve a intentarlo.",
  "error.provider.acpStartTimedOut":
    "{provider} no terminó de iniciarse en {seconds} s. El equipo puede estar ocupado.",
  "error.provider.acpModelsTimedOut": "{provider} no listó sus modelos en {seconds} s. El equipo puede estar ocupado.",
  "error.provider.startStopped":
    "{provider} no se inició varias veces seguidas, así que OpenBot dejó de intentarlo. Actualiza los proveedores para intentarlo de nuevo.",
  "error.provider.startPaused":
    "{provider} no se inició varias veces seguidas. OpenBot lo intentará de nuevo con el siguiente mensaje o rutina. Para intentarlo ahora, actualiza los proveedores.",
  "error.provider.tempDiskSpace":
    "{provider} necesita al menos 1 GB de espacio libre en disco para iniciarse. Libera espacio y luego actualiza los proveedores.",
  "error.provider.noCodeSignIn": "No se puede iniciar sesión en {provider} con un código.",
  "error.provider.codeLoginNoLink": "El proveedor no mostró un enlace de inicio de sesión. Inténtalo de nuevo.",
  "error.provider.hostSignInEnded": "No se completó el inicio de sesión en {provider}. Inténtalo de nuevo.",
  "error.provider.codeLoginNotWaiting": "Ningún inicio de sesión está esperando un código. Inicia sesión de nuevo.",
  "error.provider.codeLoginBadCode": "Pega el código que muestra la página de inicio de sesión.",
  "error.provider.codeLoginRefused": "El proveedor no aceptó el código. Inicia sesión de nuevo.",
  "error.provider.codeLoginUnsupported":
    "Este servidor no permite iniciar sesión con un código pegado. Inicia sesión en el navegador del equipo del servidor.",
  "error.provider.claudeLoginNotSaved":
    "Claude no pudo guardar el inicio de sesión en el Mac. Reinicia el Mac donde se ejecuta OpenBot y vuelve a conectar Claude.",
  "error.provider.cliBusyRetry":
    "La CLI de {provider} está procesando un turno. Espera a que termine e inténtalo de nuevo.",
  "error.provider.cliSigningIn":
    "La CLI de {provider} está iniciando sesión. Termina o cancela el inicio de sesión y luego actualiza.",
  "error.provider.cliBusyUpdate":
    "La CLI de {provider} está procesando un turno. Espera a que termine y luego actualiza.",
  "error.provider.cliSelectFailed": "OpenBot no pudo seleccionar la CLI gestionada instalada.",
  "error.provider.noAuthenticatedAccount": "{provider} no devolvió una cuenta autenticada.",
  "error.provider.codexModelProvider":
    "Codex en este ordenador usa otro proveedor de modelos, y ese proveedor no usa un inicio de sesión de ChatGPT ni una clave de API de OpenAI. Los agentes de ChatGPT ya pueden usar ese proveedor. Para usar tu cuenta de ChatGPT, vuelve a poner OpenAI como proveedor de modelos de Codex.",
  "error.provider.signInExpired": "Tu sesión de {provider} caducó. Vuelve a iniciar sesión para continuar.",
  "error.provider.cliActivateFailed": "OpenBot no pudo activar la CLI gestionada.",
  "error.provider.noMainlandChinaSignIn": "{provider} no tiene inicio de sesión para China continental.",
  "error.provider.cliNewVersionNotStarted": "La nueva versión no se inició.",
  "error.provider.cliBusyReconnect":
    "La CLI de {provider} está procesando un turno. Espera a que termine y vuelve a conectar.",
  "error.provider.cliBusySignOut":
    "La CLI de {provider} está procesando un turno. Espera a que termine y luego desconecta.",
  "error.provider.opencodeCredentialsRejected":
    "El proveedor del modelo rechazó la clave de API. Corrige la clave de OpenCode en Ajustes o la clave del proveedor con `opencode auth login`. Luego inténtalo de nuevo o elige otro modelo.\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode no tiene una sesión para el proveedor del modelo «{provider}». Elige un modelo con la etiqueta Gratis o conecta el proveedor: pega una clave de OpenCode Go en los ajustes de OpenCode o ejecuta `opencode auth login` en un terminal. Luego inténtalo de nuevo.",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode no tiene una sesión para el proveedor de este modelo. Elige un modelo con la etiqueta Gratis o conecta el proveedor: pega una clave de OpenCode Go en los ajustes de OpenCode o ejecuta `opencode auth login` en un terminal. Luego inténtalo de nuevo.",
  "error.provider.opencodeProviderRefused":
    'El proveedor del modelo "{provider}" rechazó la solicitud. OpenCode tiene una clave para este proveedor, así que la causa puede ser tu red: algunos proveedores bloquean VPN, proxies o algunos países. Desactiva la VPN o usa otra red y vuelve a intentarlo. Si el error continúa, la clave puede ser incorrecta: ejecuta `opencode auth login` en un terminal e introduce la clave de nuevo.',
  "error.provider.opencodeProviderKeyRefused":
    'El proveedor del modelo "{provider}" rechazó la clave de API que OpenCode tiene para él. Ejecuta `opencode auth login` en un terminal e introduce la clave correcta de este proveedor. Luego inténtalo de nuevo.',
  "error.provider.opencodeFreeModelRefused":
    "OpenCode rechazó este modelo gratuito. Algunos modelos gratuitos no están disponibles en todos los países. Elige otro modelo con la etiqueta Gratis o pega una clave de OpenCode Go en los ajustes de OpenCode y elige un modelo de OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    "El endpoint «{provider}» rechazó su clave de API o sus encabezados. Vuelve a introducirlos en Ajustes del servidor → Proveedores y luego inténtalo de nuevo.",
  "error.provider.customEndpointAccessRefused":
    "El endpoint «{provider}» rechazó la solicitud. Puede que su clave de API o sus encabezados sean incorrectos, o que su cuenta no pueda usar este modelo. Revísalos en Ajustes del servidor → Proveedores o elige otro modelo. Luego inténtalo de nuevo.",
  "error.provider.customEndpointKeyMissing":
    "El endpoint «{provider}» necesita una clave de API. Añade la clave en Ajustes del servidor → Proveedores y luego inténtalo de nuevo.",
  "error.provider.customEndpointEffortRefused":
    "El endpoint «{provider}» rechazó el esfuerzo de razonamiento de este modelo. En Ajustes del servidor → Proveedores, edita «{provider}». En Esfuerzo, deja solo los niveles que acepta este modelo, o selecciona Sin razonamiento. Luego inténtalo de nuevo.",
  "error.provider.customEndpointNotFound":
    "OpenBot no encuentra {host}, la dirección del endpoint «{provider}». Revisa su URL base en Ajustes del servidor → Proveedores. Si la dirección es correcta, revisa la conexión de red del equipo que ejecuta OpenBot. Luego inténtalo de nuevo.\n{detail}",
  "error.provider.customEndpointRefused":
    "El endpoint «{provider}» en {host} no aceptó la conexión o la cerró. Comprueba que su servidor esté en marcha y que ningún firewall ni proxy lo bloquee. Luego inténtalo de nuevo.\n{detail}",
  "error.provider.customEndpointCertificate":
    "El equipo que ejecuta OpenBot no confía en el certificado de seguridad del endpoint «{provider}» en {host}. En Ajustes del servidor → Proveedores, usa una dirección con un certificado de confianza, o añade el certificado a ese equipo. Luego inténtalo de nuevo.\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot no pudo conectarse al endpoint «{provider}» en {host}. Revisa su URL base en Ajustes del servidor → Proveedores y la conexión de red del equipo que ejecuta OpenBot. Luego inténtalo de nuevo.\n{detail}",
  "error.provider.opencodeKeyExpired":
    "Tu clave de API de OpenCode caducó. Crea una clave nueva en OpenCode Console, pégala en los ajustes de OpenCode y luego inténtalo de nuevo.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go rechazó tu clave de API guardada. Puede que la clave haya caducado. Crea una clave nueva en OpenCode Console, pégala en los ajustes de OpenCode y luego inténtalo de nuevo.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode no usó la clave que guardaste en OpenBot. Usó otra clave de OpenCode Go que OpenCode guarda por su cuenta, y OpenCode Go rechazó esa clave. Para quitar esa clave, ejecuta `opencode auth logout opencode-go` en una terminal del equipo que ejecuta el agente y elige la clave. Luego inténtalo de nuevo.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go rechazó la solicitud. Una clave de API nueva no lo soluciona. Puede que tu plan de OpenCode Go no esté activo, o que OpenCode Go bloquee tu red: algunos servicios bloquean VPN, proxies o algunos países. Comprueba que tu plan esté activo en OpenCode Console o desactiva la VPN, y luego inténtalo de nuevo. También puedes elegir otro modelo.",
  "error.provider.opencodeServiceFailure":
    "OpenCode no pudo completar este turno porque falló su servicio local. Inténtalo de nuevo. Si el error continúa, vuelve a conectar OpenCode en Ajustes.",
  "error.provider.opencodeStorageFailure":
    "OpenCode no pudo guardar este turno en su propio almacenamiento, así que el turno se detuvo. Envía tu mensaje de nuevo. Si ocurre a menudo, deja que menos agentes de OpenCode trabajen a la vez y comprueba que el disco tenga espacio libre.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode se detuvo porque un agente abrió un archivo demasiado grande para él. Esto detuvo el trabajo de todos los agentes de OpenCode a la vez. Envía tu mensaje de nuevo. Pide a tus agentes que no abran archivos de más de unos 7 MB.",
  "error.provider.opencodeStillStarting": "OpenCode no terminó de cargarse a tiempo. OpenBot lo intentará de nuevo.",
  "error.provider.opencodeRateLimited":
    "El proveedor del modelo rechazó la solicitud por su límite de frecuencia. Espera unos minutos o elige otro modelo e inténtalo de nuevo.\n{detail}",
  "error.provider.opencodeBilling":
    "El proveedor del modelo rechazó la solicitud por la facturación de la cuenta. Esperar no lo resuelve. Añade un método de pago o saldo en la cuenta del proveedor, o elige otro modelo.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "El proveedor del modelo de OpenCode informó de una solicitud de carga no válida. Elige otro modelo y continúa. Comprueba las rutinas guardadas antes de crearlas de nuevo.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Este modelo no puede leer un archivo o una imagen de este chat. OpenBot inició una nueva sesión de OpenCode con el historial del chat. Vuelve a enviar tu mensaje sin el archivo o elige un modelo que pueda leer archivos. Si añadiste este modelo a un proveedor personalizado, desmarca «Imágenes» en «Acepta» en su configuración.",
  "error.provider.opencodeOutOfMemory":
    "El servidor del modelo se quedó sin memoria para este chat. Empieza un chat nuevo, o carga el modelo con una longitud de contexto menor e introduce la misma ventana en la configuración de su proveedor en OpenBot.",
  "error.provider.opencodeContextTooSmall":
    "Este chat no cabe en la ventana de contexto del modelo. En Ollama o LM Studio, carga el modelo con una longitud de contexto mayor e introduce la misma ventana en la configuración de su proveedor en OpenBot. O elige un modelo más grande.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "El plan del proveedor del modelo acepta solo {limit} tokens por minuto. Este mensaje necesita {requested} tokens, porque también contiene las instrucciones y herramientas del agente. Esperar o enviar un mensaje más corto no lo resuelve. Elige otro modelo o un plan mayor en la cuenta del proveedor.",
  "error.provider.opencodeFreeLimit":
    "Los modelos gratuitos de OpenCode alcanzaron su límite de uso. Todos los modelos gratuitos comparten este límite. Para continuar, pega una clave de OpenCode Go en los ajustes de OpenCode o elige un modelo de otro proveedor.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "Los modelos gratuitos de OpenCode alcanzaron su límite de uso. Todos los modelos gratuitos comparten este límite, y no está vinculado a ninguna cuenta. Se restablece en aproximadamente {count} minuto. Para continuar ahora, pega una clave de OpenCode Go en los ajustes de OpenCode o elige un modelo de otro proveedor.",
    other:
      "Los modelos gratuitos de OpenCode alcanzaron su límite de uso. Todos los modelos gratuitos comparten este límite, y no está vinculado a ninguna cuenta. Se restablece en aproximadamente {count} minutos. Para continuar ahora, pega una clave de OpenCode Go en los ajustes de OpenCode o elige un modelo de otro proveedor.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "Los modelos gratuitos de OpenCode alcanzaron su límite de uso. Todos los modelos gratuitos comparten este límite, y no está vinculado a ninguna cuenta. Se restablece en aproximadamente {count} hora. Para continuar ahora, pega una clave de OpenCode Go en los ajustes de OpenCode o elige un modelo de otro proveedor.",
    other:
      "Los modelos gratuitos de OpenCode alcanzaron su límite de uso. Todos los modelos gratuitos comparten este límite, y no está vinculado a ninguna cuenta. Se restablece en aproximadamente {count} horas. Para continuar ahora, pega una clave de OpenCode Go en los ajustes de OpenCode o elige un modelo de otro proveedor.",
  },
  "error.provider.opencodeProviderFailed":
    "El proveedor del modelo tuvo un fallo interno. Tu conexión no es la causa. Inténtalo más tarde o elige otro modelo.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Este modelo no está disponible para ti. Elige otro modelo para este agente.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "La respuesta del modelo se cortó o no era válida. Envía tu mensaje de nuevo o elige otro modelo.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "La respuesta del modelo superó su límite de salida tres veces, así que el turno se detuvo. Elige un esfuerzo menor u otro modelo y vuelve a enviar tu mensaje.",
  "error.provider.opencodeOutputLimitEndpoint":
    "La respuesta del modelo superó su límite de salida tres veces, así que el turno se detuvo. En Ajustes, abre Proveedor personalizado, haz clic en Editar en este endpoint y establece una Salida máx. mayor para este modelo. O elige un esfuerzo menor u otro modelo.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode no pudo leer el razonamiento de este modelo con este esfuerzo. Selecciona un esfuerzo menor u otro modelo y vuelve a enviar tu mensaje.",
  "error.provider.opencodeModelNotServed":
    "El proveedor del modelo no ofrece este modelo a tu cuenta ahora. Elige otro modelo y envía tu mensaje de nuevo.",
  "error.provider.opencodeSafetyBlocked":
    "El proveedor del modelo bloqueó este mensaje por sus reglas de seguridad. Envía tu solicitud de nuevo con otras palabras. Si también bloquea tus próximos mensajes, inicia un chat nuevo o elige otro modelo.",
  "error.provider.opencodeNetwork":
    "OpenCode no pudo conectarse al proveedor del modelo. Comprueba la conexión de red del equipo que ejecuta OpenBot e inténtalo de nuevo.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT todavía está preparando su historial local después de un inicio anterior. Espera unos minutos y vuelve a intentarlo.",
  "error.provider.codexWorkspaceMissing":
    "{provider} no aceptó el espacio de trabajo que elegiste. Vuelve a iniciar sesión y elige tu cuenta personal u otro espacio de trabajo.",
  "error.provider.codexThreadInUse":
    "Otra app de Codex tiene este chat abierto, como la app de escritorio de Codex, Codex CLI o una extensión de IDE. Solo una app a la vez puede escribir en un chat de Codex. Cierra el chat en esa app y vuelve a enviar tu mensaje.",
  "error.provider.realtimeLimitZero":
    "Linux detuvo el proveedor porque OpenBot tiene un límite de CPU en tiempo real de 0. El límite viene de tu sistema. Instala e inicia rtkit (`rtkit-daemon`), ejecuta `systemctl --user restart xdg-desktop-portal` y luego reinicia OpenBot. Reiniciar solo xdg-desktop-portal no sirve mientras falte rtkit.",
  "error.provider.cpuUnsupported": "El procesador de este equipo no puede ejecutar este proveedor. Usa otro proveedor.",
  "error.provider.largeMemoryPages":
    "Este proveedor no puede ejecutarse en este kernel de Linux, porque el kernel usa páginas de memoria de más de 4 KiB, como en Raspberry Pi 5 o Asahi Linux. Usa un kernel con páginas de 4 KiB u otro proveedor.",
  "error.provider.ipv6Missing":
    "Este proveedor necesita IPv6, y IPv6 está desactivado en este equipo. Activa IPv6 y vuelve a intentarlo. En WSL, quita ipv6.disable=1 de .wslconfig y ejecuta wsl --shutdown.",
  "error.provider.windowsBlocked":
    "La configuración de seguridad de Windows, como el Control inteligente de aplicaciones, impidió que este proveedor se iniciara. Usa otro proveedor.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode no pudo abrir su base de datos porque una versión más reciente de OpenCode la cambió. Actualiza OpenCode a la versión 2 o posterior y vuelve a intentarlo.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok no se inició porque el ajuste allowed_models de su configuración no incluye su modelo predeterminado. Añade el modelo predeterminado a allowed_models, o elimina allowed_models, y vuelve a intentarlo.",
  "error.provider.opencodeNoAnswer":
    "El modelo de OpenCode terminó el turno sin respuesta. Inténtalo de nuevo o elige otro modelo.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "El modelo de OpenCode terminó el turno después de razonar, sin respuesta. Inténtalo de nuevo o elige otro modelo.",
  "error.provider.opencodeToolCallsAsText":
    "El modelo de OpenCode escribió sus acciones como texto y no las hizo. Inténtalo de nuevo o elige otro modelo.",
  "error.provider.acpNoAnswer":
    "{provider} terminó el turno sin respuesta. Envía el mensaje de nuevo o empieza un nuevo chat.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} recibió los resultados de sus compañeros y luego terminó el turno sin respuesta. Pide al agente que continúe.",
  "error.provider.noAnswerAfterSteps":
    "{provider} hizo algunos pasos y terminó el turno sin respuesta. Pregunta al agente qué hizo antes de enviar la misma solicitud otra vez.",
  "error.provider.stepsWithoutAnswer":
    "{provider} hizo algunos pasos, pero no respondió. Pregunta al agente qué hizo antes de volver a intentarlo.",
  "error.provider.acpRefusedNoReason": "{provider} se detuvo sin respuesta. Envía el mensaje de nuevo.",
  "error.provider.channelNoAnswer":
    "{provider} terminó el turno sin respuesta. En el canal, haz clic en Continuar para ejecutar la tarea de nuevo, o en Reasignar para dársela a otro miembro.",
  "error.provider.acpProcessStopped": "{provider} se detuvo antes de responder. Envía el mensaje de nuevo.",
  "error.provider.acpProcessStoppedWithOutput":
    "{provider} se detuvo antes de responder. Envía el mensaje de nuevo. Escribió: {detail}",
  "error.provider.lowMemoryStopped":
    "{provider} se detuvo mientras este servidor tenía poca memoria disponible. Haz que trabajen menos agentes a la vez y luego envía el mensaje de nuevo.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} se detuvo mientras este servidor tenía poca memoria disponible. Haz que trabajen menos agentes a la vez y luego envía el mensaje de nuevo. Un plan superior proporciona más memoria al servidor.",
  "error.provider.chatgptPageFailed": "OpenBot no pudo abrir la página de conexión de ChatGPT.",
  "error.provider.noneReady": "Ningún proveedor de agentes está listo.",
  "error.provider.claudeTurnActive": "Espera a que termine el turno activo de Claude antes de actualizar su contexto.",
  "error.provider.codexLoginRequired":
    "Codex requiere iniciar sesión con una suscripción de ChatGPT. Ejecuta `codex login`.",
  "error.provider.cliUpdateFailed": "OpenBot no pudo actualizar la CLI de {provider}. {reason}",
  "error.provider.tryAgain": "Inténtalo de nuevo.",
  "error.provider.noAgentProcess": "{provider} no tiene ningún proceso en ejecución para este agente.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} se detuvo antes de que se iniciara el proceso del agente.",
  "error.provider.archiveUnreadable":
    "El archivo del entorno de ejecución no se puede leer o usa un formato no admitido.",
  "error.provider.antigravityMissing": "Gemini no está descargado. Descárgalo en OpenBot para continuar.",
  "error.provider.antigravityNotStarted": "Se encontró el servidor de Gemini, pero no se puede leer su versión.",
  "error.provider.antigravityOverrideInvalid":
    "El servidor de Gemini de OPENBOT_ANTIGRAVITY_PATH no existe o no es ejecutable. Corrige la ruta o elimina la variable y reinicia OpenBot.",
  "error.provider.antigravityVersionUnreadable": "No se pudo leer la versión del servidor de Gemini.",
  "error.provider.antigravitySignIn": "Inicia sesión con Google para usar Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "Google no tiene capacidad libre para este modelo de Gemini ahora. La cuota de tu plan no es la causa. Vuelve a intentarlo en unos minutos o elige otro modelo.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini rechazó la solicitud porque se alcanzó un límite de frecuencia o la cuota del plan. Espera unos minutos o elige otro modelo y vuelve a intentarlo.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google indica que se alcanzó un límite de uso de Gemini. El límite puede ser de un solo modelo, así que la página de uso de tu plan puede mostrar más disponible. Elige otro modelo de Gemini o espera al restablecimiento.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google detuvo un grupo de modelos de tu plan hasta que se restablezca el límite. Otro modelo de Gemini puede tener el mismo límite. Espera al restablecimiento o elige un modelo de otro proveedor.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini no puede usar este modelo ahora. Elige otro modelo y vuelve a intentarlo.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "El servicio Gemini de Google no completó la solicitud. Vuelve a intentarlo en unos minutos.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google no aceptó el inicio de sesión de Gemini para esta solicitud. Envía tu mensaje de nuevo. Si el error continúa, vuelve a conectar Gemini en Ajustes.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini no puede leer el formato de entrada de una herramienta de una de tus apps, así que este agente no respondió. En Marketplace, Apps, desactiva una app cada vez y vuelve a enviar tu mensaje, o elige un modelo de otro proveedor.",
  "error.provider.antigravityRequestRejected":
    "Gemini rechazó esta solicitud. Elige otro modelo y vuelve a enviar tu mensaje. Si vuelve a fallar, inicia un nuevo chat.\n{detail}",
  "error.provider.antigravityNetwork": "Gemini perdió la conexión con Google. Vuelve a enviar tu mensaje. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini rechazó esta solicitud y no indicó la causa. Un elemento del historial del chat puede causarlo, como una imagen que abrió el agente. OpenBot inició una nueva sesión de Gemini con el historial del chat. Inténtalo de nuevo. Si el error continúa, elige otro modelo.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini no pudo leer el historial guardado de este chat. OpenBot inició una nueva sesión de Gemini con el historial del chat. Vuelve a enviar tu mensaje.",
  "error.provider.acpTurnStuck":
    "{provider} no terminó su turno anterior, por lo que no aceptó este mensaje. OpenBot inició una nueva sesión de {provider} con el historial del chat. Vuelve a enviar tu mensaje.",
  "error.provider.antigravityLicenseRefused":
    "Google indica que tu cuenta no tiene licencia para usar este modelo. Elige otro modelo y vuelve a enviar tu mensaje.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google no permite que Gemini funcione desde la ubicación de red del equipo que ejecuta este agente. Usa Gemini en otro equipo o elige otro proveedor para este agente.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini se detuvo por un error. Vuelve a enviar tu mensaje. Si se detiene de nuevo, elige otro modelo u otro proveedor.",
  "error.provider.antigravityConnectionLost":
    "Gemini perdió la conexión con su agente y se detuvo. Envía un mensaje para continuar.",
  "error.provider.grokServiceFailure":
    "El servicio de Grok está ocupado o tiene un error. Vuelve a intentarlo en unos minutos o elige otro modelo.",
  "error.provider.grokConnectionFailed":
    "Grok no puede conectarse a su servicio. Comprueba tu conexión a internet y vuelve a enviar el mensaje.",
  "error.provider.grokRefused":
    "El modelo de Grok rechazó esta solicitud. Cambia la solicitud o elige otro modelo para este agente y vuelve a intentarlo.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "En un host con Windows, Gemini abre la página de Google en el propio host. Conecta Gemini en el equipo host.",
  "error.provider.cursorArchivePath": "El archivo de Cursor contiene un archivo inesperado.",
  "error.provider.cursorChecksum": "La suma de comprobación del entorno de ejecución de Cursor no coincide.",
  "error.provider.cursorReleaseShape": "La versión de Cursor tiene una estructura inesperada.",
  "error.provider.cursorMissing": "Cursor no está descargado. Descárgalo en OpenBot para continuar.",
  "error.provider.cursorNotStarted": "Se encontró el agente de Cursor, pero no se puede leer su versión.",
  "error.provider.cursorVersionUnreadable": "No se pudo leer la versión del agente de Cursor.",
  "error.provider.cursorSignIn": "Inicia sesión con Cursor o define CURSOR_API_KEY para usar Cursor.",
  "error.provider.cursorSignInUnusable":
    "Cursor no pudo conectarse a su servidor con tu inicio de sesión. Revisa tu conexión a internet y vuelve a iniciar sesión en Cursor.",
  "error.provider.copilotAccountRefused":
    "GitHub no permite que esta cuenta use la CLI de Copilot. Volver a iniciar sesión no lo soluciona. Pide al administrador de tu organización de GitHub que active la política de la CLI de Copilot, o revisa tu plan de Copilot.",
  "error.provider.cursorNoModels":
    "Cursor no envió su lista de modelos. Elige «Conectar» para volver a iniciar sesión en Cursor. Si este mensaje sigue apareciendo, comprueba que tu plan de Cursor incluye modelos.",
  "error.provider.geminiNoModels":
    "Gemini no envió su lista de modelos. Elige «Conectar» para volver a iniciar sesión con Google. Si este mensaje sigue apareciendo, comprueba que tu cuenta de Google puede usar Gemini.",
  "error.provider.clineArchivePath": "El archivo de Cline tiene una ruta inesperada.",
  "error.provider.clinePackageMismatch": "El paquete de Cline no coincide con el catálogo de entornos de ejecución.",
  "error.provider.clineChecksum": "La suma de comprobación del entorno de ejecución de Cline no coincide.",
  "error.provider.clineLicenseChecksum": "La suma de comprobación de la licencia de Cline no coincide.",
  "error.provider.clineMissing": "Cline no está descargado. Descárgalo en OpenBot para continuar.",
  "error.provider.clineOutdated": "Cline CLI {version} es demasiado antiguo. OpenBot requiere 3.0.68 o posterior.",
  "error.provider.clineNotStarted": "Cline no pudo iniciarse. Ejecuta `cline --version` en una terminal.",
  "error.provider.clineVersionUnreadable": "No se pudo leer la versión de Cline CLI.",
  "error.provider.clineSignIn": "Inicia sesión con Cline o define CLINE_API_KEY para usar Cline.",
  "error.provider.kimiArchivePath": "El archivo de Kimi tiene una ruta inesperada.",
  "error.provider.kimiChecksum": "La suma de comprobación del entorno de ejecución de Kimi no coincide.",
  "error.provider.kimiLicenseChecksum": "La suma de comprobación de la licencia de Kimi no coincide.",
  "error.provider.kimiMissing": "Kimi no está descargado. Descárgalo en OpenBot para continuar.",
  "error.provider.kimiOutdated": "Kimi CLI {version} es demasiado antiguo. OpenBot requiere 1.52.0 o posterior.",
  "error.provider.kimiNotStarted": "Kimi no pudo iniciarse. Ejecuta `kimi --version` en una terminal.",
  "error.provider.kimiVersionUnreadable": "No se pudo leer la versión de Kimi CLI.",
  "error.provider.kimiSignIn": "Inicia sesión con Kimi Code para usar Kimi.",
  "error.provider.devinSignIn": "Inicia sesión con Devin para usar Devin.",
  "error.provider.copilotSignIn": "Inicia sesión con GitHub o define COPILOT_GITHUB_TOKEN para usar GitHub Copilot.",
  "error.provider.mistralSignIn": "Inicia sesión con Mistral o define MISTRAL_API_KEY para usar Mistral.",
  "error.provider.hermesMissing": "Hermes Agent no está instalado. Instálalo y vuelve a intentarlo.",
  "error.provider.hermesNotStarted": "Hermes Agent no se pudo iniciar. Ejecuta `hermes --version` en una terminal.",
  "error.provider.hermesVersionUnreadable": "No se puede leer la versión de Hermes Agent.",
  "error.provider.hermesSignIn":
    "Inicia sesión con Nous Portal o ejecuta `hermes setup` en una terminal para usar Hermes.",
  "error.provider.hermesTurnFailed":
    "Hermes no pudo terminar este turno. Si su respuesta da un motivo, haz lo que indica. Si no, puede que un servidor MCP de este agente no esté disponible: revísalo en Marketplace, Apps, y vuelve a enviar tu mensaje.",
  "error.provider.hermesProviderFailed":
    "Hermes no pudo terminar este turno porque su proveedor del modelo devolvió un error. Haz lo que indica el mensaje del proveedor de abajo, o elige otro modelo para este agente, y vuelve a enviar tu mensaje.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes rechazó este mensaje antes de empezar. Envíalo de nuevo. Si Hermes rechaza cada mensaje, reinicia OpenBot en el ordenador que ejecuta este agente.",
  "error.provider.hermesConnectionLost":
    "Hermes perdió su conexión durante este mensaje, así que no sabe si el trabajo terminó. Revisa lo que hizo el agente antes de enviar el mensaje de nuevo.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes no pudo cambiar a ese modelo. Revisa los nombres del modelo y del proveedor en tu mensaje, o elige un modelo para este agente en el selector de modelos.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot no pudo usar este modelo: el modelo no aceptó su ajuste de razonamiento. Selecciona otro modelo para este agente y envía tu mensaje de nuevo.",
  "error.provider.copilotAnswerIncomplete":
    "El modelo se detuvo antes de completar su respuesta. Envía tu mensaje de nuevo o selecciona otro modelo para este agente.",
  "error.provider.usageLimitReached": "La cuenta alcanzó su límite de uso.",
  "error.provider.claudeContextFull":
    "Este chat se volvió demasiado largo para Claude. OpenBot inició una nueva sesión de Claude Code con el historial del chat. Inténtalo de nuevo.",
  "error.provider.codexContextFull":
    "Este chat se ha vuelto demasiado largo para {provider}. OpenBot ha iniciado una nueva sesión de {provider} con el historial reciente del chat. Envía tu mensaje de nuevo. Si este mensaje vuelve a aparecer, abre los ajustes del agente e inicia un chat nuevo.",
  "error.provider.codexContextRestarted":
    "Este chat se ha vuelto demasiado largo para {provider}. OpenBot ha iniciado una nueva sesión de {provider} con el historial reciente del chat y ha enviado tu mensaje de nuevo.",
  "error.provider.claudeApiKeyNoCredit":
    "La clave de API de Anthropic no tiene crédito de API. Un plan de Claude no paga las solicitudes con una clave de API. Añade crédito en la Anthropic Console, o inicia sesión en Claude en Ajustes y selecciona la cuenta de Claude en el menú de modelos del agente.",
  "error.provider.claudeAccountNoCredit":
    "El saldo de créditos de tu cuenta de Claude es demasiado bajo. Algunas solicitudes, como el modo rápido, usan créditos de uso aunque tu plan de Claude tenga uso disponible. Añade créditos de uso en tu cuenta de Claude, o selecciona otro modelo en el menú de modelos del agente.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code usa una clave de API de Anthropic que no es válida en lugar de tu plan de Claude. Quita la clave de la configuración de Claude Code o de las variables de entorno y luego reinicia OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code envía las solicitudes a {host}, no a Anthropic: los ajustes de Claude Code o las variables de entorno definen esta dirección de API. {host} rechazó la solicitud por el saldo de la cuenta, no por tu plan de Claude. Añade saldo a tu cuenta de {host}, o selecciona otro modelo en el menú de modelos del agente.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "El servicio de Claude bloqueó esta solicitud. Suele ser un problema breve de Claude, no de tu cuenta. Vuelve a enviar el mensaje en unos minutos.",
  "error.provider.foreignReasoning":
    "{provider} no aceptó el razonamiento anterior de este chat porque lo recibió otra cuenta o clave de API. OpenBot inició una nueva sesión de {provider} con el historial del chat. Inténtalo de nuevo.",
  "error.provider.blankHistoryText":
    "El modelo no aceptó este chat porque su historial guardado tiene un mensaje vacío. OpenBot inició una nueva sesión de {provider} con el historial del chat. Inténtalo de nuevo.",
  "error.provider.codexHistoryItemMissing":
    "Codex no pudo continuar este chat porque falta un elemento en su historial guardado. OpenBot inició una nueva sesión de Codex con el historial del chat. Inténtalo de nuevo.",
  "error.provider.codexRequestRefused":
    "{provider} rechazó la solicitud de este chat y no indicó la causa. Esto puede ocurrir en un chat largo con muchas imágenes. OpenBot inició una nueva sesión de {provider} con el historial del chat. Inténtalo de nuevo.",
  "error.provider.codexSafetyBlocked":
    "{provider} bloqueó este mensaje por sus reglas de seguridad: {reason} El agente ya no ve este mensaje, así que no detiene tus próximos mensajes. Envía tu solicitud de nuevo con otras palabras.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} bloqueó este mensaje por sus reglas de seguridad: {reason} Si {provider} también bloquea tus próximos mensajes, inicia un nuevo chat.",
  "error.provider.claudeSafetyBlocked":
    "{provider} bloqueó este mensaje por sus reglas de seguridad. El agente ya no ve este mensaje, así que no detiene tus próximos mensajes. Envía tu solicitud de nuevo con otras palabras.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} bloqueó este mensaje por sus reglas de seguridad. Si {provider} también bloquea tus próximos mensajes, inicia un nuevo chat.",
  "error.provider.codexAudioRefused":
    "Este modelo no puede escuchar audio, por eso no aceptó el sonido de este chat. OpenBot inició una nueva sesión de Codex con el historial del chat. Para continuar, envía tu solicitud de nuevo y pide al agente que trabaje sin el sonido. Para revisar el sonido, selecciona en el menú de modelos del agente un modelo que pueda escuchar audio.",
  "error.provider.codexAudioUnreadable":
    "El modelo no pudo leer el sonido de este chat. OpenBot inició una nueva sesión de Codex con el historial del chat. Inténtalo de nuevo. Si enviaste un archivo de audio, envía otro.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex no pudo cargar los ajustes de tu cuenta de ChatGPT, por eso el agente se detuvo. Inténtalo de nuevo. Si se detiene otra vez, selecciona Reconectar para ChatGPT en Ajustes del servidor → Proveedores.",
  "error.provider.imageTooSmall":
    "El modelo no aceptó una imagen de este chat porque la imagen es demasiado pequeña. OpenBot inició una nueva sesión de {provider} con el historial del chat. Inténtalo de nuevo.",
  "error.provider.imageTooLarge":
    "El modelo no aceptó una imagen de este chat porque la imagen es demasiado grande. OpenBot inició una nueva sesión de {provider} con el historial del chat. Inténtalo de nuevo.",
  "error.provider.imageCountLimit":
    "El modelo no aceptó este chat porque tiene demasiadas imágenes. OpenBot inició una nueva sesión de {provider} con el historial del chat. Inténtalo de nuevo.",
  "error.provider.imageCountLimitRepeated":
    "El modelo otra vez no aceptó este chat: tiene demasiadas imágenes. Una tarea abre más imágenes de las que este modelo acepta, así que una nueva sesión no ayuda. Selecciona Nuevo chat y pide al agente que abra menos imágenes en cada paso, o selecciona un modelo que acepte más imágenes.",
  "error.provider.imageUnreadable":
    "El modelo no pudo leer una imagen de este chat. OpenBot inició una nueva sesión de {provider} con el historial del chat. Inténtalo de nuevo. Si enviaste una imagen, envía otra.",
  "error.provider.requestTooLarge":
    "Este chat se volvió demasiado grande para enviarlo al modelo. Las imágenes del chat suelen causarlo. OpenBot inició una nueva sesión de {provider} con el historial del chat. Inténtalo de nuevo.",
  "error.provider.opencodeSessionRejected":
    "OpenCode rechazó la solicitud y no indicó la causa. Esto puede ocurrir en un chat largo o después de cambiar de modelo. OpenBot inició una nueva sesión de OpenCode con el historial del chat. Inténtalo de nuevo. Si el error continúa, elige otro modelo o un esfuerzo menor.",
  "error.provider.opencodeInputRefused":
    "El modelo rechazó el contenido de este chat y no indicó la causa. Un archivo del chat, como un PDF o una imagen, puede causarlo. OpenBot inició una nueva sesión de OpenCode con el historial del chat. Envía tu mensaje de nuevo sin el archivo o elige otro modelo.",
  "error.provider.opencodeCompactionFailed":
    "El modelo no pudo resumir este chat largo para liberar espacio en su ventana de contexto. OpenBot inició una nueva sesión de OpenCode con el historial del chat. Inténtalo de nuevo. Si el error continúa, elige un modelo más potente.",
  "error.provider.museMcpStartupFault":
    "Muse no pudo iniciar un servidor MCP y bloqueó MCP en esta sesión. OpenBot inició una nueva sesión de Muse con el historial del chat. Inténtalo de nuevo. Si el error continúa, desactiva Uso del equipo o el servidor MCP que falló para este agente.",
  "error.provider.claudeSessionMissing":
    "Claude Code no encontró la sesión guardada de este chat. OpenBot inició una nueva sesión de Claude Code con el historial del chat. Inténtalo de nuevo.",
  "error.provider.claudeMcpHistoryRefused":
    "El modelo no pudo leer una llamada a herramienta anterior de este chat. OpenBot inició una nueva sesión de Claude Code con el historial del chat. Inténtalo de nuevo. Si el error continúa, selecciona otro modelo.",
  "error.provider.opencodeSessionMissing":
    "OpenCode no encontró la sesión guardada de este chat. OpenBot inició una nueva sesión de OpenCode con el historial del chat. Inténtalo de nuevo.",
  "error.provider.sessionTurnLimit":
    "El servicio del modelo solo permite un número fijo de turnos por sesión, y este chat lo alcanzó. OpenBot inició una nueva sesión de {provider} con el historial del chat. Inténtalo de nuevo.",
  "error.provider.grokSignIn": "Ejecuta `grok login` o define XAI_API_KEY para usar Grok.",
  "error.provider.acpSignInNoStart":
    "El proveedor no se inició, así que el inicio de sesión no pudo empezar. Vuelve a intentarlo o reinicia OpenBot.",
  "error.provider.acpSignInTimedOut": "Se agotó el tiempo del inicio de sesión.",
  "error.provider.acpSignInStopped": "El inicio de sesión se detuvo antes de completarse.",
  "error.provider.geminiNoBrowserUseCode":
    "Este equipo no tiene un navegador para iniciar sesión en Google. Elige «Usar código», abre el enlace en cualquier dispositivo y pega el código.",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini solo puede mostrar su página de inicio de sesión en el equipo que lo ejecuta. Elige «Usar código», abre el enlace en cualquier dispositivo y pega el código.",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini solo puede mostrar su página de inicio de sesión en el equipo que lo ejecuta. Elige «Añadir cuenta con código», abre el enlace en cualquier dispositivo y pega el código.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini no pudo abrir la página de inicio de sesión. Instala un navegador y xdg-utils, y conéctate desde una sesión de escritorio en este host. Un servidor sin escritorio no puede completar este inicio de sesión.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini no pudo abrir la página de inicio de sesión en tu navegador. Revisa tu navegador predeterminado y vuelve a conectarte.",
  "error.provider.acpSignInFailed": "El inicio de sesión no se completó.",
  "error.provider.acpSignInFailedReason": "El inicio de sesión no se completó: {reason}",
  "error.provider.acpSignInNetwork":
    "El inicio de sesión no pudo llegar al servidor del proveedor. Revisa la conexión de red y la configuración DNS del equipo que ejecuta OpenBot y vuelve a intentarlo.",
  "error.provider.acpSignOutFailed": "El cierre de sesión no se completó.",
  "error.provider.acpSignOutFailedReason": "El cierre de sesión no se completó: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Este proveedor no ofrece este inicio de sesión en este equipo. Actualiza el proveedor y vuelve a intentarlo.",
  "error.provider.httpsSignInLinkOnly": "Solo se pueden abrir en el navegador enlaces de inicio de sesión HTTPS.",
  "error.provider.geminiKeyRefused":
    "Gemini rechazó la clave de API guardada. Reemplaza o elimina la clave en Ajustes y vuelve a conectar.",
  "error.provider.geminiKeyRateLimited":
    "Gemini rechazó la solicitud porque tu clave de API de Gemini guardada alcanzó un límite de frecuencia o su cuota. La clave se usa en lugar de tu plan de Google. Espera unos minutos o elige otro modelo y vuelve a intentarlo. Para usar tu plan de Google, elimina la clave en Ajustes.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Tu clave de API de Gemini guardada no tiene cuota para este modelo. La clave se usa en lugar de tu plan de Google. Elige otro modelo o elimina la clave en Ajustes para usar tu plan de Google.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini no puede abrir el archivo de ajustes de esta cuenta, así que no puede iniciar sesión. Elimina esta cuenta y vuelve a añadirla.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini no puede abrir su archivo de ajustes en este ordenador, así que no puede iniciar sesión. Cierra las otras apps que usan Gemini y luego cierra y vuelve a abrir OpenBot.",
  "error.provider.geminiVerificationRequired":
    "Google debe verificar tu cuenta antes de que Gemini pueda responder. Verifica tu cuenta de Google en un navegador y vuelve a enviar tu mensaje.",
  "error.provider.keyProviderRefused":
    "{provider} rechazó la clave de API guardada. Reemplaza o elimina la clave en Ajustes y vuelve a intentarlo.",
  "error.provider.keyProviderNoBalance":
    "La cuenta de {provider} de la clave de API guardada no tiene saldo. Añade saldo a la cuenta y vuelve a intentarlo.",
  "error.provider.keyProviderLowCredit":
    "La cuenta de {provider} de la clave de API guardada no tiene saldo suficiente para una respuesta de este modelo. Añade saldo a la cuenta o elige otro modelo, y vuelve a intentarlo.",
  "error.provider.modelServiceRefused":
    "El servicio del modelo rechazó la solicitud. Elige otro modelo o comprueba tu acceso a este modelo en el servicio.",
  "error.provider.modelServiceRefusedReason":
    "El servicio del modelo rechazó la solicitud: {reason}. Elige otro modelo o comprueba tu acceso a este modelo en el servicio.",
  "error.provider.messageTooLarge": "OpenBot detuvo {provider} porque envió un mensaje de más de {limit} MB.",
  "error.provider.customAgentIdInvalid":
    "Un ID de agente debe contener letras minúsculas, dígitos o `-`, y no puede ser el ID de un proveedor integrado.",
  "error.provider.customAgentEnvInvalid":
    "Un nombre de variable debe contener letras, dígitos o `_`, y no empezar por un dígito. Usa cada nombre una vez, con un máximo de 16 nombres.",
  "error.provider.customAgentUsagePromptInvalid":
    "Un comando de uso debe ser una sola línea de 256 caracteres como máximo.",
  "error.provider.customAgentCommandInvalid":
    "El comando debe ser una ruta completa, una ruta que empiece por ~/ o un nombre de comando sin espacios.",
  "error.provider.customAgentArgsInvalid":
    "Un argumento no puede contener saltos de línea. Usa un máximo de 32 argumentos.",
  "error.provider.customAgentWindowsScript":
    "Un comando .cmd o .bat solo puede aceptar letras, números y - _ . , : = @ + / \\ en sus argumentos.",
  "error.provider.customAgentNotFound": "OpenBot no encuentra {command}. Introduce la ruta completa del comando.",
  "error.provider.customAgentCheckTimedOut": "El agente no respondió en 20 segundos.",
  "error.provider.customAgentCheckStopped": "El agente se detuvo antes de responder.",
  "error.provider.customAgentProtocolVersion": "El agente usa la versión {version} de ACP. OpenBot usa la versión 1.",
  "error.provider.customAgentCheckFailed": "El agente no respondió como un agente ACP.",
  "error.provider.customAgentRemoveBusy":
    "Espera a que terminen el turno activo y la cola antes de eliminar este agente personalizado.",
  "error.provider.customAgentNone": "No hay ningún agente personalizado guardado.",
  "error.provider.customAgentMissing": "Este agente personalizado no está guardado ahora. Elige otro modelo.",
  "error.provider.customAgentSignIn": "Inicia sesión con el comando propio del agente e inténtalo de nuevo.",
  "error.provider.customAgentsReadOnly":
    "Los agentes personalizados guardados se escribieron con una versión más reciente de OpenBot o el archivo no se puede leer. Actualiza OpenBot para cambiarlos.",
  "error.provider.customAgentNoSecureStorage":
    "Este equipo no tiene almacenamiento seguro, por lo que no se pueden guardar los valores del entorno. Elimínalos e inténtalo de nuevo.",
  "error.provider.customAgentNotSaved":
    "Este agente personalizado no está guardado. Actualiza la lista e inténtalo de nuevo.",
  "error.provider.customAgentWorkspaceOnly":
    "{reason}. «Solo espacio de trabajo» lo bloquea. Prueba «Acceso completo».",
  "error.provider.customAgentModelsNotListed": "{agent} no listó sus modelos. {reason}",
  "error.provider.customAgentTooMany": "Puedes guardar un máximo de {count} agentes personalizados.",
  "error.provider.customAgentEnvValueMissing": "Introduce un valor para {name}.",
  "error.provider.off": "{provider} está desactivado en OpenBot. Actívalo primero en los ajustes de proveedores.",
  "error.provider.inUse": "Un agente usa {provider}. Cambia su modelo antes de desactivar este proveedor.",
  "error.provider.useBusy":
    "Espera a que termine la comprobación del proveedor o el inicio de sesión e inténtalo de nuevo.",
  "error.provider.useSettingsReadOnly":
    "No se pueden leer los ajustes guardados del proveedor. Actualiza OpenBot antes de cambiarlos.",
  "error.provider.useChangeFailed": "OpenBot no pudo cambiar el ajuste del proveedor.",
  "error.provider.accountsUnsupported": "{provider} solo admite una cuenta.",
  "error.provider.accountPoolUnsupported":
    "{provider} no puede repartir agentes entre cuentas. Elige la cuenta de cada agente.",
  "error.provider.accountNeedsConnection": "Conecta {provider} antes de añadir otra cuenta.",
  "error.provider.usageResetUnsupported": "{provider} no puede restablecer los límites de uso.",
  "error.provider.signOutUnsupported": "OpenBot no puede desconectar la sesión de {provider}.",
  "error.provider.usageResetNotConnected":
    "Vuelve a iniciar sesión en esta cuenta de {provider} antes de restablecer su uso.",
  "error.provider.accountLimit": "{provider} admite como máximo {limit} cuentas.",
  "error.provider.accountNotFound": "Esta cuenta de {provider} no está en este equipo. Actualiza e inténtalo de nuevo.",
  "error.provider.accountAlreadyAdded": "Esta cuenta de {provider} ya está conectada.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google inició sesión con una cuenta de {provider} que ya está conectada. Google usa la cuenta con la que iniciaste sesión en tu navegador. Para añadir otra cuenta, elige Añadir cuenta con código y luego la cuenta en la página de Google.",
  "error.provider.accountDefault": "No se puede eliminar la primera cuenta de {provider}.",
  "error.provider.accountUsesKey":
    "Esta cuenta de {provider} usa la clave de API guardada y no tiene inicio de sesión. Cambia la clave en Ajustes del servidor → Proveedores.",
  "error.provider.accountNeedsKey":
    "Una cuenta nueva de {provider} necesita una clave de API. Actualiza OpenBot en este dispositivo y añade la cuenta de nuevo.",
  "error.provider.accountKeyRefused": "{provider} no aceptó esta clave de API. Revisa la clave e inténtalo de nuevo.",
  "error.provider.accountKeyUnreachable":
    "OpenBot no pudo conectar con {provider} para comprobar la clave de API. Revisa la conexión a internet e inténtalo de nuevo.",
  "error.provider.accountKeySignedOut":
    "{provider} ya no acepta la clave de API de esta cuenta. Pon una clave nueva en la cuenta.",
  "error.provider.accountInUse":
    "Un agente que usa esta cuenta está trabajando. Inténtalo de nuevo cuando el agente se detenga.",
  "error.provider.accountsReadOnly":
    "No se pueden leer las cuentas guardadas del proveedor. Actualiza OpenBot antes de cambiarlas.",
  "error.provider.accountSignedOut": "Se cerró la sesión de esta cuenta de {provider}. Inicia sesión de nuevo.",
  "error.provider.sessionSettingUnavailable": "Este ajuste no está disponible en la sesión actual del proveedor.",
  "error.provider.sessionSettingInvalid": "Este valor no está disponible para el ajuste.",
  "error.provider.sessionSettingsBusy": "Espera a que termine el turno actual antes de cambiar un ajuste de la sesión.",
  "error.provider.sessionSettingsTimedOut": "La sesión del agente no respondió a tiempo. Inténtalo de nuevo.",
  "error.provider.piOutdated":
    "Pi {version} es demasiado antiguo. Instala Pi 1.1.0 o posterior para la compatibilidad nativa con RPC y MCP.",
  "error.provider.nativeMissing": "La CLI de {provider} no está instalada. Descárgala en Ajustes.",
  "error.provider.nativeNotStarted":
    "OpenBot encontró el {provider} que instalaste, pero no se inició. Actualiza o reinstala {provider} y vuelve a intentarlo.",
  "error.provider.nativeManagedNotStarted":
    "{provider} no se inició en el equipo que ejecuta este servidor. Reinicia OpenBot en ese equipo. Si sigue sin iniciarse, elige Ayuda > Informar de un problema.",
  "error.provider.nativeVersionUnreadable": "No se pudo leer la versión de la CLI de {provider}.",
  "error.provider.piSessionBusy": "Espera a que termine el turno actual de Pi.",
  "error.provider.acpSessionBusy": "{provider} aún termina un turno detenido. Inténtalo de nuevo en un momento.",
  "error.provider.acpSettingsConflict":
    "{provider} cambió este chat mientras OpenBot aplicaba su configuración. Inténtalo de nuevo.",
  "error.provider.acpSessionStale":
    "{provider} no pudo cargar la versión más reciente de este chat. Envía tu mensaje de nuevo.",
  "error.provider.acpModelNotOffered":
    "{provider} no ofrece {model} ahora. Elige otro modelo para este agente y vuelve a intentarlo.",
  "error.provider.piStopped": "Pi no se está ejecutando. Conecta Pi e inténtalo de nuevo.",
  "error.provider.piStartTimeout":
    "{provider} tardó demasiado en iniciarse. Reinicia {provider} para intentarlo de nuevo.",
  "error.provider.piSessionMissing": "El archivo de sesión de Pi no está disponible en este equipo.",
  "error.provider.piResumeCancelled": "Pi canceló la reanudación de la sesión. Inténtalo de nuevo.",
  "error.provider.piSessionIdentity": "Pi devolvió una sesión diferente. La sesión guardada no se reemplazó.",
  "error.provider.piExtensionFailed":
    "Pi se detuvo porque no pudo cargar una extensión. Elimina o actualiza esa extensión e inténtalo de nuevo. {detail}",
  "error.provider.piThreadStopped":
    "Pi se detuvo de forma inesperada antes de terminar este turno. Envía un mensaje para continuar.",
  "error.provider.piModelInvalid": "Selecciona un modelo de Pi que incluya su proveedor.",
  "error.provider.piToolInvalid": "La herramienta devolvió un resultado no válido.",
  "error.provider.piSignIn": "Usa /login en Pi en el equipo host. Cierra Pi cuando termines de iniciar sesión.",
  "error.provider.museBusy": "La sesión de Muse está ocupada.",
  "error.provider.museStopped": "El cliente de Muse no se está ejecutando.",
  "error.provider.museUnexpectedProvider": "Muse devolvió un proveedor de modelo inesperado.",
  "error.provider.museNoActiveTurn": "Muse no tiene ningún turno activo que orientar.",
  "error.provider.museInvalidProtocol": "Muse devolvió una respuesta de protocolo no válida.",
  "error.provider.museNotStarted": "Muse no se inició.",
  "error.provider.museNativeWindows": "Muse necesita un ejecutable nativo en Windows.",
  "error.provider.museStartTimeout": "Se agotó el tiempo de inicialización de Muse.",
  "error.provider.museStartStopped": "Muse se detuvo durante la inicialización.",
  "error.provider.museProtocolVersion": "Versión del protocolo de Muse no admitida.",
  "error.provider.museHistoryRequired": "Muse debe conservar el historial de la sesión.",
  "error.provider.museRequestUnsupported": "Solicitud del servidor de Muse no admitida.",
  "error.provider.museConnectionFailed":
    "Falló la conexión con Muse. Reanuda la conversación para recuperar su historial guardado.",
  "error.provider.museChatStopped": "Muse se detuvo durante esta respuesta. Envía tu mensaje de nuevo.",
  "error.provider.museUnknownSession": "Sesión de Muse desconocida.",
  "error.provider.museInvalidToolResult": "Resultado de herramienta de OpenBot no válido.",
  "error.provider.museMcpRequired": "Muse debe admitir servidores MCP de sesión.",
  "error.provider.museSessionMismatch": "Muse devolvió una sesión diferente.",
  "error.provider.museCompactRejected": "Muse no aceptó la compactación.",
  "error.provider.museTurnMismatch": "Muse devolvió un turno diferente.",
  "error.provider.museHistoryMismatch": "El historial de Muse mezcló sesiones.",
  "error.provider.museRecoveryFailed": "Muse no pudo recuperar los eventos que faltan.",
  "error.provider.museHistoryStalled": "El cursor del historial de Muse no avanzó.",
  "error.provider.museApprovalUnavailable": "Muse no ofreció esta respuesta de aprobación.",
  "error.provider.museHistoryOwner": "El historial de Muse pertenece a otra sesión.",
  "error.provider.museHistoryMissing": "Muse no devolvió el historial de la sesión.",
  "error.provider.museEmptyInput": "Muse necesita texto o una imagen.",
  "error.provider.museMethodUnsupported": "Muse no admite {method}.",
  "error.provider.museTurnFailed": "Falló el turno de Muse.",
  "error.provider.museModelUnavailable":
    "Muse no puede usar este modelo. Es posible que Muse no esté disponible en el país donde se ejecuta este agente, o que esta cuenta no tenga acceso al modelo. Elige otro modelo y vuelve a intentarlo.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse no pudo completar esta solicitud. Muse usa tu clave de API de Meta guardada, no tu inicio de sesión. Reemplaza la clave o elimínala en Ajustes para usar tu inicio de sesión.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse no puede generar un perfil sin acceso a herramientas externas. Usa otro proveedor para generar el perfil y luego selecciona Muse para el agente.",
  "error.provider.museAuthUnverified":
    "La autenticación de Muse no está verificada. Conéctate en el equipo host o define una clave de API de Meta.",
  "error.provider.museSignIn": "Inicia sesión en Muse en el equipo host para continuar.",
  "error.provider.inceptionSignIn": "Añade una clave de API de Inception para continuar.",
  "error.provider.deepseekSignIn": "Añade una clave de API de DeepSeek para continuar.",
  "error.provider.openrouterKeyLimit":
    "Esta solicitud supera el límite de gasto de la clave de API de OpenRouter guardada. Comprueba el límite en la página Keys de OpenRouter.",
  "error.provider.openrouterInFlightBudget":
    "Tus solicitudes activas han alcanzado el límite de gasto temporal de OpenRouter. Espera un momento y vuelve a intentarlo.",
  "error.provider.openrouterCreditLimit":
    "OpenRouter rechazó esta solicitud. En OpenRouter, comprueba el límite de la clave de API en Keys y el saldo en Credits. También puedes probar un modelo más económico.",
  "error.provider.openrouterSignIn": "Añade una clave de API de OpenRouter para continuar.",
  "error.provider.terminalLoginFailed":
    "No se pudo abrir la terminal de inicio de sesión. Abre la CLI del proveedor en este host, inicia sesión allí y actualiza los proveedores.",
  "error.provider.nativeArchiveInvalid": "La descarga del proveedor no contiene una instalación válida.",
  "error.provider.nativeChecksum": "La instalación del proveedor no superó su comprobación de integridad.",
  "error.provider.registryUnavailable": "El registro ACP no está disponible. Inténtalo de nuevo.",
  "error.provider.registryInvalid": "El registro ACP devolvió datos no válidos.",
  "error.provider.registryMissing": "Este agente no está en el registro ACP.",
  "error.provider.registryBusy": "Ya hay una instalación en curso para este agente.",
  "error.provider.registryCancelled": "Se canceló la instalación del agente.",
  "error.provider.registryPrerequisite": "Instala {tool} en el host antes de instalar este agente.",
  "error.provider.registryBindingChanged": "El agente personalizado cambió durante la instalación. Inténtalo de nuevo.",
  "error.provider.registryInstallFailed": "Falló la instalación del agente. La instalación anterior no cambió.",
  "error.provider.hermesInstallFailed": "Hermes Agent no se instaló. Inténtalo de nuevo o usa la guía de instalación.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent necesita git y curl. Instálalos e inténtalo de nuevo.",
  "error.provider.registryRemoveBusy":
    "Espera a que terminen la instalación del agente y el trabajo ACP activo antes de quitarlo.",
} as const satisfies PartialTranslation<typeof source>;
