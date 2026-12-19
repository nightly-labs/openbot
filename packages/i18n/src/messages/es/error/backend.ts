import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "Los eventos no están disponibles en este host.",
  "error.backend.databaseIntegrity": "La base de datos de OpenBot no superó la comprobación de integridad.",
  "error.backend.creditsHoldAdminOnly":
    "Solo un propietario o administrador de este servidor puede permitir que los agentes usen créditos.",
  "error.backend.creditsHoldShort": "Aún no hay suficientes créditos.",
  "error.backend.creditsHoldAgentsOff":
    "Los agentes de este servidor no pueden usar créditos. Pide a un propietario o administrador del servidor que lo active.",
  "error.backend.webhookRouteLimit": "Un host puede tener un máximo de {limit} rutinas de webhook.",
  "error.backend.webhookSettingsInvalid": "Comprueba los ajustes del webhook e inténtalo de nuevo.",
  "error.backend.webhookSenderSecretInvalid":
    "Pega el secreto de firma completo del remitente. Tiene de 16 a 1024 caracteres y ningún espacio.",
  "error.backend.webhookRouteUnavailable":
    "La ruta pública del webhook no está lista. Comprueba la conexión del host e inténtalo de nuevo.",
  "error.backend.browserViewRemoteOnly": "La vista del navegador en directo solo está disponible para un host remoto.",
  "error.backend.browserViewUnsupported": "Este host remoto no admite una vista del navegador en directo.",
  "error.backend.browserViewLimit": "Hay demasiadas vistas del navegador abiertas en este host.",
  "error.backend.browserViewEnded": "La vista en directo de esta página terminó.",
  "error.backend.browserViewFailed": "La vista en directo de esta página falló.",
  "error.backend.windowTemporarilyUnavailable": "La ventana de OpenBot no está disponible temporalmente.",
  "error.backend.windowUnavailable": "La ventana de OpenBot no está disponible.",
  "error.backend.sunshineApiHttp": "La API de Sunshine falló con HTTP {status}.",
  "error.backend.sunshinePortsUnavailable":
    "No se pudo reservar una familia de puertos libre de Sunshine para el escritorio remoto.",
  "error.backend.moonlightPortsUnavailable":
    "No se pudo reservar un rango de puertos libre de Moonlight WebRTC para el escritorio remoto.",
  "error.backend.iceServerNoPort": "El servidor ICE del escritorio remoto no recibió un puerto.",
  "error.backend.remoteDesktopStoppedWhileStarting":
    "El entorno de ejecución del escritorio remoto se detuvo mientras se iniciaba.",
  "error.backend.sunshineNotStarted": "Sunshine no se inició en una familia de puertos reservada.",
  "error.backend.moonlightNoHost": "Moonlight no tiene ningún host local vinculado.",
  "error.backend.sunshineNoDesktop": "Sunshine no publicó la aplicación Desktop.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine devolvió solicitudes de vinculación local ambiguas.",
  "error.backend.sunshineNoPairingRequest": "Sunshine no recibió la solicitud de vinculación local esperada.",
  "error.backend.moonlightPairingHttp": "La vinculación de Moonlight falló con HTTP {status}.",
  "error.backend.moonlightRejectedPairing": "Moonlight rechazó la vinculación con Sunshine.",
  "error.backend.moonlightNoPin": "Moonlight no devolvió un PIN de vinculación.",
  "error.backend.moonlightPairingIncomplete": "La vinculación de Moonlight no se completó.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web no es una compilación integrada de OpenBot.",
  "error.backend.moonlightEmptyResponse": "Moonlight devolvió una respuesta vacía.",
  "error.backend.remoteDesktopTimeout": "Se agotó el tiempo de la solicitud de escritorio remoto.",
  "error.backend.moonlightApiHttp": "La API de Moonlight falló con HTTP {status}.",
  "error.backend.sunshineExited": "Sunshine se cerró antes de que su API HTTPS en el puerto {port} estuviera lista.",
  "error.backend.sunshineNoAnswer": "Sunshine no respondió.",
  "error.backend.sunshineTlsUnexpected": "Sunshine devolvió un certificado TLS inesperado.",
  "error.backend.moonlightWebExited": "Moonlight Web se cerró antes de que {url} estuviera lista.",
  "error.backend.moonlightWebNotReady": "Moonlight Web no llegó a estar listo.",
  "error.backend.channelDeleteUnsupported": "Este servidor no admite la eliminación de canales.",
  "error.backend.browserNavigateUnsupported":
    "Este host remoto no admite navegar con la barra de direcciones en una pestaña existente.",
  "error.backend.browserUserControlBusy":
    "Esta pestaña del navegador espera un secreto. Responde primero a la solicitud del secreto.",
  "error.backend.browserTeachBusy":
    "Otra persona controla esta pestaña del navegador. Inténtalo de nuevo cuando termine.",
  "error.backend.browserTeachUnavailable":
    "Esta pestaña del navegador no tiene un agente que pueda aprender una tarea.",
  "error.backend.browserTeachUnsupported": "Este host remoto no admite la grabación de una tarea.",
  "error.backend.browserUserControlUnsupported":
    "Este host remoto no admite tomar el control de una pestaña del navegador.",
  "error.backend.browserSignInUnsupported": "Este host remoto no puede recibir un inicio de sesión de este equipo.",
  "error.backend.browserSignInOpenFailed": "OpenBot no pudo abrir la ventana de inicio de sesión.",
  "error.backend.browserSignInLoadFailed":
    "OpenBot no pudo cargar la página en la ventana de inicio de sesión. Comprueba la conexión a internet y vuelve a abrir la ventana de inicio de sesión.",
  "error.backend.browserSignInReadFailed": "OpenBot no pudo leer el inicio de sesión de la ventana.",
  "error.backend.browserSignInSitePrompt":
    "Este sitio pide su propio nombre de usuario y contraseña. OpenBot no puede enviar este tipo de inicio de sesión desde este ordenador.",
  "error.backend.browserStopUnsupported": "Este host remoto no puede detener la carga de una página.",
  "error.backend.browserLocationFailed": "No se pudo establecer la ubicación de la página.",
  "error.backend.browserPermissionsUnsupported": "Este host remoto no puede responder a solicitudes de ubicación.",
  "error.backend.browserLocationRequired": "Envía la ubicación del dispositivo para permitir la solicitud.",
  "error.backend.browserHttpSignInInactive":
    "Este sitio ya no pide iniciar sesión. Vuelve a cargar la página para intentarlo de nuevo.",
  "error.backend.browserHttpSignInUnsupported": "Este host remoto no puede recibir un inicio de sesión en un sitio.",
  "error.backend.browserElementNotesUnavailable":
    "Las notas sobre elementos de la página no están disponibles en esta pestaña o este host.",
  "error.backend.sharedDataLocalOnly": "Los datos compartidos se gestionan en el equipo que ejecuta estos agentes.",
  "error.backend.browserUrlProtocol": "Solo se permiten URL HTTP(S) en el navegador.",
  "error.backend.sunshineNotReady": "Sunshine no llegó a estar listo.",
  "error.backend.sunshineNotReadyReason": "Sunshine no llegó a estar listo. {reason}",
  "error.backend.channelLeadModelUnavailable": "El modelo del coordinador del canal no está disponible.",
  "error.backend.contextCompactionIneffective":
    "La compactación no reduce este chat: tras dos compactaciones aún usa el {percent}% de la ventana de contexto del modelo, así que OpenBot deja de compactarlo. Las herramientas y las instrucciones usan la mayor parte de la ventana. Desactiva los servidores MCP o el uso del ordenador que este agente no necesita, o elige un modelo con una ventana mayor. Después, inicia un chat nuevo.",
  "error.backend.contextCompactionStopped":
    "Dos compactaciones seguidas de este chat fallaron, así que OpenBot deja de compactarlo automáticamente. Cada intento envía todo el chat al modelo y consume el límite de tu plan. Selecciona «Compactar ahora» para intentarlo de nuevo o inicia un chat nuevo.",
  "error.backend.contextCompactionRetrying":
    "El proveedor no pudo compactar este chat y lo intenta de nuevo. Los mensajes nuevos de este chat esperan hasta que termine la compactación. Si no termina pronto, OpenBot la detiene y envía tus mensajes.",
  "error.backend.contextCompactionFailed":
    "La compactación de este chat falló. El chat no cambió. Los mensajes en espera se envían ahora al agente.",
  "error.backend.contextCompactionTimedOut":
    "La compactación de este chat tardó demasiado, así que OpenBot la detuvo. El chat no cambió. Los mensajes en espera se envían ahora al agente.",
  "error.backend.providerModelAtCapacity":
    "El modelo está al límite de su capacidad. El proveedor lo intentará de nuevo en unos minutos. Para continuar ahora, detén el turno y elige otro modelo.",
  "error.backend.providerRetrying":
    "El proveedor falló esta solicitud {attempts} veces y lo vuelve a intentar. Si el agente no continúa, detén el turno.",
  "error.backend.providerRetryingLargeContext":
    "El proveedor falló esta solicitud {attempts} veces y lo vuelve a intentar. Este chat usa el {percent}% de la ventana de contexto del modelo. Si el agente no continúa, detén el turno: OpenBot compactará el chat antes del siguiente mensaje.",
  "error.backend.sharedDataUnavailable": "Los datos compartidos no están disponibles.",
  "error.backend.shuttingDown": "OpenBot se está cerrando.",
  "error.backend.channelUnconfirmedStart":
    "El canal tiene un inicio de tarea sin confirmar. Comprueba el resultado antes de eliminarlo.",
  "error.backend.channelNotFound": "No se encontró el canal.",
  "error.backend.channelMemberUnavailable": "Un miembro del canal no está disponible.",
  "error.backend.channelInstructionsTooLong":
    "Acorta las instrucciones a 2000 caracteres. Las instrucciones más largas no se guardan.",
  "error.backend.channelWaitBeforeNewConversation":
    "Espera a que termine el trabajo en este canal y luego inicia una nueva conversación.",
  "error.backend.channelWaitBeforeCompact": "Espera a que termine el trabajo en este canal y luego compáctalo.",
  "error.backend.channelWaitBeforeDeleteHistory":
    "Espera a que termine el trabajo en este canal y luego elimina su historial.",
  "error.backend.channelCompactUnavailable":
    "Ningún miembro de este canal puede compactar su contexto ahora. Un miembro debe responder primero en el canal y su proveedor debe admitir la compactación.",
  "error.backend.channelCompactNoSession":
    "Los miembros de este canal aún no tienen una conversación que compactar. Compáctalo después de que un miembro responda en el canal.",
  "error.backend.channelCompactNotSupported":
    "Ningún miembro de este canal puede compactar a petición. Los miembros que lo admiten compactan su contexto automáticamente cuando está casi lleno.",
  "error.backend.channelCompactProviderUnavailable":
    "El proveedor de los miembros del canal no funciona ahora. Actualiza los proveedores y vuelve a compactar el canal.",
  "error.backend.channelArchived": "Restaura este canal antes de enviar mensajes o cambiar tareas.",
  "error.backend.channelArchiveRunning": "Detén el trabajo en curso en este canal y luego elimínalo.",
  "error.backend.channelReferenceUnavailable": "El mensaje del canal al que se hace referencia no está disponible.",
  "error.backend.channelTaskNotFound": "No se encontró la tarea del canal.",
  "error.backend.channelTaskComplete": "Esta tarea ya está completada.",
  "error.backend.channelTaskNotStopped": "Solo se puede cancelar una tarea detenida o fallida.",
  "error.backend.channelSelectAgent": "Selecciona un agente.",
  "error.backend.channelLeadRequired": "Elige un coordinador de canal disponible o asigna esta tarea a un miembro.",
  "error.backend.channelRoutingTooLong":
    "Esta solicitud supera el límite de contexto de asignación. Selecciona un miembro o envía una solicitud más corta.",
  "error.backend.channelTaskMemberRequired": "Elige un miembro para esta tarea.",
  "error.backend.channelTaskStopped": "Detenida. Continúa o reasigna esta tarea.",
  "error.backend.channelSteerUnconfirmed":
    "El agente no confirmó que recibió tu nuevo mensaje. Revisa su última respuesta y luego continúa o reasigna esta tarea.",
  "error.backend.channelRoutingUnreadable": "El líder no pudo dirigir este mensaje. Reasígnalo a un miembro.",
  "error.backend.channelRoutingFailed": "La asignación falló. Elige un miembro o inténtalo de nuevo.",
  "error.backend.channelLeadTimedOut":
    "El coordinador del canal no respondió a tiempo. Elige un miembro o inténtalo de nuevo.",
  "error.backend.channelLeadFailed":
    "El coordinador del canal no pudo asignar este mensaje. Elige un miembro o inténtalo de nuevo.",
  "error.backend.channelLeadBusy":
    "El modelo del coordinador está ocupado. Inténtalo de nuevo en unos minutos o elige un miembro.",
  "error.backend.channelLeadOffline":
    "El modelo del coordinador perdió la conexión. Inténtalo de nuevo o elige un miembro.",
  "error.backend.channelLeadSignIn":
    "La sesión del proveedor del coordinador expiró. Vuelve a iniciar sesión o elige un miembro.",
  "error.backend.channelLeadModelGone":
    "El modelo del coordinador no está disponible. Elige otro modelo para el coordinador o elige un miembro.",
  "error.backend.channelLeadRefused":
    "El modelo del coordinador rechazó esta solicitud. Elige un miembro u otro modelo para el coordinador.",
  "error.backend.channelLeadNotPermitted":
    "El proveedor del coordinador rechazó el acceso de esta cuenta. Revisa la cuenta o elige un miembro.",
  "error.backend.channelLeadBilling":
    "La cuenta del coordinador no tiene crédito, o su plan no incluye este modelo. Revisa el plan o elige un miembro.",
  "error.backend.channelLeadUsageLimit":
    "El modelo del coordinador alcanzó su límite de uso. Elige un miembro o elige otro modelo para el coordinador.",
  "error.backend.channelLeadBlocked":
    "El proveedor del coordinador bloqueó esta solicitud. Cambia la solicitud o elige un miembro.",
  "error.backend.channelLeadNoAnswer":
    "El modelo del coordinador no dio ninguna respuesta. Inténtalo de nuevo o elige un miembro.",
  "error.backend.channelLeadProviderError":
    "El proveedor del coordinador tuvo un error. Inténtalo de nuevo en unos minutos o elige un miembro.",
  "error.backend.channelLeadStopped":
    "El modelo del coordinador se detuvo antes de responder. Inténtalo de nuevo o elige un miembro.",
  "error.backend.channelRequestMemberRequired": "Elige un miembro para esta solicitud.",
  "error.backend.channelDeliveryNotCreated": "No se creó la entrega del canal.",
  "error.backend.channelAssignmentStopped": "Esta asignación del canal se detuvo o se reemplazó.",
  "error.backend.channelAssigneeUnavailable": "El agente asignado no está disponible.",
  "error.backend.channelAssigneeRemoved": "Se quitó al miembro asignado.",
  "error.backend.channelAssigneeReassign": "El miembro asignado no está disponible. Reasigna esta tarea.",
  "error.backend.channelAssignmentChanged": "Esta asignación del canal cambió.",
  "error.backend.channelMemberRequired": "Selecciona un miembro disponible de este canal.",
  "error.backend.memoryEssentialBudget":
    "Los recuerdos esenciales superan el límite del prompt. Configura una entrada para buscarla cuando sea necesario e inténtalo de nuevo.",
  "error.backend.memorySelectionConflict": "El recuerdo cambió. Vuelve a cargarlo e inténtalo de nuevo.",
  "error.backend.memorySelectionUserControlled":
    "El usuario controla la selección de este recuerdo. Respeta la elección del usuario.",
  "error.backend.memorySearchQuery": "Escribe una o más palabras de búsqueda, hasta 256 caracteres.",
  "error.backend.memoryOperationFailed": "Falló la operación de memoria. Inténtalo de nuevo.",
  "error.backend.memoryGone": "Este recuerdo ya no existe.",
  "error.backend.routineGone": "Esta rutina ya no existe.",
  "error.backend.routineCheckScriptInvalid":
    "El script de comprobación debe ser el nombre de un archivo de la carpeta de scripts del agente.",
  "error.backend.routineRunGone": "Esta ejecución de la rutina ya no existe.",
  "error.backend.routineRunFailedNoReason":
    "La ejecución se detuvo con un error, pero no llegó ningún motivo. Abre la ejecución para ver qué hizo el agente.",
  "error.backend.turnNotStarted": "El proveedor no inició este turno.",
  "error.backend.turnStartUnconfirmed":
    "{provider} no confirmó a tiempo que inició este mensaje. OpenBot no lo envía de nuevo, para que el trabajo no se ejecute dos veces. OpenBot espera hasta 5 minutos a que el agente empiece.",
  "error.backend.turnStartAbandoned": "El agente no inició este mensaje en 5 minutos. Envía el mensaje de nuevo.",
  "error.backend.routineResultConnectionOff":
    "Esta conexión de mensajería está desactivada o eliminada. Elige otro lugar.",
  "error.backend.routineResultNoDelivery": "Esta ejecución no tiene una respuesta para enviar de nuevo.",
  "error.backend.channelMemoryLimit": "Un canal puede tener hasta {limit} recuerdos.",
  "error.backend.channelRoutineLimit": "Un canal puede tener un máximo de {limit} rutinas.",
  "error.backend.agentRoutineLimit": "Un agente puede tener un máximo de {limit} rutinas.",
  "error.backend.agentMemoryLimit": "Un agente puede tener hasta {limit} recuerdos.",
  "error.backend.agentMemoryLimitReached":
    "Tienes {saved} de {limit} recuerdos. Para hacer sitio, actualiza un recuerdo por su memoryId con el texto combinado de dos recuerdos relacionados y olvida el otro, u olvida un recuerdo que ya no sea cierto. Luego vuelve a intentarlo.",
  "error.backend.agentMemoryArchivesLeastUsed":
    "Tienes {saved} de {limit} recuerdos. Cuando se guarde este recuerdo, el recuerdo que llevas más tiempo sin usar pasará al archivo. search_memories también encuentra recuerdos archivados y los restaura.",
  "error.backend.agentMemoryArchiveFull":
    "Este agente tiene {limit} recuerdos y ninguno puede pasar al archivo. Primero elimina o archiva un recuerdo.",
  "error.backend.agentMemoryLimitExceeded":
    "Tienes {saved} recuerdos y el límite es {limit}. El usuario fijó el límite por debajo del número de recuerdos guardados. No olvides recuerdos para hacer sitio. Dile al usuario que este recuerdo no se guardó.",
  "error.backend.channelHistoryArriving": "Aún se está recibiendo un mensaje compartido. Reanuda cuando esté completo.",
  "error.backend.channelHistoryLeadRequired": "Elige un coordinador de canal para preparar el historial compartido.",
  "error.backend.channelHistoryInvalid": "El resumen del historial no es válido. Reanuda para intentarlo de nuevo.",
  "error.backend.channelContextTooLong":
    "Esta asignación supera el límite de contexto compartido. Envía una solicitud más corta o vuelve a asignarla.",
  "error.backend.draftAttachmentLimit": "Mantén un máximo de {limit} archivos adjuntos en borrador.",
  "error.backend.recipientRequired": "Se requiere al menos un destinatario.",
  "error.backend.recipientLimit": "Un mensaje puede tener un máximo de {limit} destinatarios.",
  "error.backend.attachmentDraftGone": "Un archivo adjunto ya no está disponible. Quítalo y vuelve a adjuntarlo.",
  "error.backend.attachmentInQueueEdit": "Un archivo adjunto pertenece a una edición de la cola.",
  "error.backend.messageEmpty": "El mensaje no puede estar vacío.",
  "error.backend.attachLimit": "Adjunta un máximo de {limit} archivos.",
  "error.backend.queuedMessageNotFound": "No se encontró el mensaje en cola.",
  "error.backend.cancelQueuedOnly": "Solo se pueden cancelar mensajes en cola.",
  "error.backend.messageBeingEdited": "Este mensaje se está editando. Primero guarda o cancela la edición.",
  "error.backend.queuedMessageUnavailable": "Este mensaje en cola ya no está disponible.",
  "error.backend.editedOnOtherDevice": "Este mensaje se está editando en otro dispositivo.",
  "error.backend.editUnavailable": "Esta edición ya no está disponible.",
  "error.backend.attachmentInOtherEdit": "Un archivo adjunto pertenece a otra edición.",
  "error.backend.messageBeingSaved": "Este mensaje se está guardando. Inténtalo de nuevo cuando termine.",
  "error.backend.editQueuedOnly": "Solo se pueden editar mensajes en cola.",
  "error.backend.attachmentNotInMessage": "Un archivo adjunto no pertenece al mensaje en cola.",
  "error.backend.queueOrderStale": "El orden de la cola está desactualizado. Actualiza la cola e inténtalo de nuevo.",
  "error.backend.fileGone": "El archivo no existe o ya se ha eliminado.",
  "error.backend.managedAttachmentChanged": "El archivo adjunto gestionado falta o ha cambiado: {name}",
  "error.backend.mailboxStateCorrupt":
    "El estado del buzón está dañado o pertenece a una versión más reciente de OpenBot; no se sobrescribirá.",
  "error.backend.recipientDeleting":
    "El destinatario se está eliminando. Inténtalo de nuevo cuando termine la eliminación.",
  "error.backend.recipientHidden": "Este agente está oculto. Restáuralo para enviarle mensajes.",
  "error.backend.agentIdUnknown":
    "Ningún agente tiene el ID {id}. Obtén los ID con openbot.list_agents y vuelve a intentarlo.",
  "error.backend.agentIdNear":
    "Ningún agente tiene el ID {id}. El agente {name} tiene el ID {nearId}, casi igual. Si te refieres a ese agente, vuelve a intentarlo con su ID.",
  "error.backend.attachBetween": "Adjunta entre 1 y {limit} archivos.",
  "error.backend.attachmentNotFile": "El adjunto no es un archivo: {path}",
  "error.backend.generatedImageTooLarge": "La imagen generada supera el límite de 100 MB.",
  "error.backend.generatedVideoTooLarge": "El video generado supera el límite de 100 MB.",
  "error.backend.videoGenerationFailed": "La generación del video falló.",
  "error.backend.videoGenerationNoVideo": "La generación del video no devolvió ningún video.",
  "error.backend.videoGenerationInterrupted": "La generación del video se interrumpió.",
  "error.backend.grokVideoNoQuota": "Tu cuenta de Grok no puede crear videos. Genera el video con créditos.",
  "error.backend.attachmentNotRegularFile": "Solo se pueden adjuntar archivos normales: {name}",
  "error.backend.attachmentCopyFailed": "OpenBot no pudo copiar {name}.",
  "error.backend.routineNameRequired": "Se requiere un nombre para la rutina.",
  "error.backend.routineNameTooLong": "El nombre de la rutina es demasiado largo.",
  "error.backend.routineInstructionRequired": "Se requiere una instrucción para la rutina.",
  "error.backend.routineInstructionTooLong": "La instrucción de la rutina es demasiado larga.",
  "error.backend.routineScheduleInvalid": "La programación de la rutina no es válida.",
  "error.backend.routineIntervalTooShort":
    "Los intervalos de las rutinas deben ser de al menos {minutes} minutos. Usa {minutes} minutos o más, o una programación diaria, semanal o cron.",
  "error.backend.routineIntervalTooShortFixed":
    "El intervalo de una rutina debe ser de {minutes} minutos como mínimo. Elige {minutes} minutos o más, o una hora fija.",
  "error.backend.routineCronTooOften":
    "Las programaciones personalizadas no deben ejecutarse con más frecuencia que cada {minutes} minutos.",
  "error.backend.routineAnchorInvalid": "El punto de inicio del intervalo de la rutina no es válido.",
  "error.backend.routineNoOccurrence": "La programación no tiene ninguna ejecución en los próximos cinco años.",
  "error.backend.routineOncePassed": "La hora de esta rutina única ya pasó. Elige una fecha u hora posterior.",
  "error.backend.routineTimezoneInvalid": "La zona horaria de la rutina no es válida.",
  "error.backend.routineCronFields": "Las programaciones personalizadas deben usar cinco campos cron.",
  "error.backend.routineCronValueInvalid": "El valor cron {field} no es válido.",
  "error.backend.routineCronFieldEmpty": "El campo cron {field} está vacío.",
  "error.backend.routineDeletionBusy": "Ya se está eliminando otra rutina de este agente.",
  "error.backend.routineWaitForAgent": "Espera a que termine la operación del agente antes de ejecutar una rutina.",
  "error.backend.routineRunStarting":
    "Esta ejecución de la rutina aún se está iniciando. Inténtalo de nuevo cuando empiece su turno.",
  "error.backend.routineRunNoSession":
    "OpenBot no puede interrumpir la ejecución activa de la rutina porque su sesión del proveedor no está disponible.",
  "error.backend.interruptSelf": "Un agente no puede interrumpirse a sí mismo.",
  "error.backend.interruptOtherWork":
    "Este agente trabaja en una tarea que no inició tu mensaje. Solo el usuario o quien envió esa tarea puede detenerlo.",
  "error.backend.interruptSharedWork":
    "El turno de este agente trabaja en tu mensaje y también en un mensaje del usuario o de otro agente. Solo el usuario puede detenerlo, con Detener agente en el chat de ese agente.",
  "error.backend.interruptStarting":
    "Este agente aún está iniciando un turno. Inténtalo de nuevo cuando empiece el turno.",
  "error.backend.interruptNoSession":
    "OpenBot no puede interrumpir este agente porque su sesión del proveedor no está disponible.",
  "error.backend.memoryTextRequired": "Se requiere el texto del recuerdo.",
  "error.backend.memoryTextTooLong": "El texto del recuerdo es demasiado largo.",
  "error.backend.mcpServerGone": "Este servidor MCP ya no existe.",
  "error.backend.routineFlowLinkGone": "Esta conexión ya no existe.",
  "error.backend.routineFlowSameAgent": "Un agente no puede pasarse trabajo a sí mismo.",
  "error.backend.routineFlowIntoOwner":
    "La rutina empieza con su propio agente, por lo que ese agente no puede recibir trabajo de otro.",
  "error.backend.routineFlowNotOnPath": "Este agente aún no forma parte de la rutina. Primero conéctalo a la rutina.",
  "error.backend.routineFlowDuplicate": "Estos agentes ya están conectados en esta rutina.",
  "error.backend.routineFlowCycle": "Esta conexión crearía un bucle.",
  "error.backend.routineFlowLinkLimit": "Una rutina puede tener un máximo de {limit} conexiones.",
  "error.backend.agentWaitLimit":
    "Este agente ya tiene {count} esperas abiertas. Cierra una espera con openbot.close_wait antes de abrir otra.",
  "error.backend.agentWaitGone": "Esta espera no está abierta. El agente la cerró o alguien la canceló.",
  "error.backend.agentWaitNoRequest":
    "Una espera necesita un mensaje para continuar. Este turno no tiene ningún mensaje.",
  "error.backend.agentWaitOwnChatOnly":
    "Abre una espera en tu propio chat o en un hilo lateral. Una conversación de canal o de mensajería no puede esperar.",
  "error.backend.agentWaitNoteRequired": "Escribe una nota breve que diga para qué es la espera.",
  "error.backend.agentWaitRoutineGone": "Este agente no tiene ninguna rutina con este id.",
  "error.backend.agentWaitNoRoutine":
    "Solo una ejecución de una de tus rutinas despierta una espera, y no tienes ninguna rutina. Crea una con openbot.create_routine y luego abre la espera.",
  "error.backend.markUnreadRemoteUnsupported":
    "Marcar un mensaje como no leído solo está disponible para agentes en este equipo.",
  "error.backend.messageDeleteUnsupported": "Este servidor no permite eliminar mensajes.",
  "error.backend.messageDeleteNotFound": "Este mensaje no está en el chat.",
  "error.backend.messageDeleteBusy":
    "Este mensaje forma parte de un turno en curso. Elimínalo cuando termine el turno.",
  "error.backend.messageDeleteForbidden": "Solo puedes eliminar los mensajes que enviaste.",
  "error.backend.messagePinNotFound": "Este mensaje no está en el chat.",
  "error.backend.messagePinLimit": "Este chat tiene 50 mensajes fijados. Desfija uno antes de fijar otro.",
  "error.backend.routineFlowHandoffFailed": "La rutina no pudo pasar el trabajo a este agente.",
  "error.backend.mcpServerLimit": "OpenBot mantiene hasta {limit} servidores MCP.",
  "error.backend.mcpServerNameTaken": "Ya existe un servidor MCP llamado {name}.",
  "error.backend.mcpServerInvalid": "OpenBot no puede guardar esta configuración del servidor MCP.",
  "error.backend.mcpHeaderNameInvalid":
    "Los nombres de encabezado no pueden tener espacios ni símbolos como : ( ) /. Usa un nombre como Authorization y pon la clave o el token en Valor.",
  "error.backend.mcpServerNoAnswer": "El servidor no respondió en {seconds} segundos.",
  "error.backend.mcpServerNoAnswerWithOutput": "El servidor no respondió en {seconds} segundos. Escribió: {detail}",
  "error.backend.mcpSignInNotAccepted": "El servidor no aceptó ese inicio de sesión.",
  "error.backend.mcpSignInGrantRefused":
    "El servidor no aceptó el inicio de sesión. Inicia sesión de nuevo. Si el problema continúa, comprueba que tu cuenta esté en el mismo sitio o región que esta app.",
  "error.backend.mcpSignInAccountRefused":
    "El servidor rechazó la cuenta con la que iniciaste sesión. Comprueba que esa cuenta puede usar el servicio. Para usar otra cuenta, cierra sesión y vuelve a iniciar sesión.",
  "error.backend.mcpSignInClientRefused":
    "El servidor de inicio de sesión no aceptó a OpenBot al completar el inicio de sesión. Inicia sesión de nuevo: OpenBot se registra otra vez en el servidor.",
  "error.backend.googleSignInNeedsAccount":
    "Primero inicia sesión en tu cuenta de OpenBot. OpenBot la necesita para completar un inicio de sesión con Google.",
  "error.backend.googleSignInUnavailable":
    "OpenBot no pudo completar el inicio de sesión con Google. Inténtalo de nuevo más tarde.",
  "error.backend.googleMcpDailyLimit":
    "{service} alcanzó el límite de hoy de OpenBot para esta cuenta de Google. Volverá a funcionar mañana.",
  "error.backend.googleMcpLimited": "Google limitó el uso de {service} por ahora. Inténtalo de nuevo más tarde.",
  "error.backend.googleAppsLimitReached":
    "{service} se detuvo: este servidor usó su límite mensual de créditos para las apps de Google. Un propietario o administrador puede cambiar el límite en Ajustes del servidor > Apps de Google.",
  "error.backend.googleAppsNoCredits":
    "{service} se detuvo: este servidor no tiene créditos suficientes para más llamadas a las apps de Google. Un propietario o administrador puede comprar créditos en Ajustes del servidor > Apps de Google.",
  "error.backend.googleAppsCreditsUnavailable":
    "OpenBot no puede obtener créditos para las llamadas a {service} ahora. Inténtalo de nuevo más tarde.",
  "error.backend.googleAppsMonthlyLimit":
    "A este servidor no le quedan llamadas pagadas a las apps de Google este mes. Añade créditos e inténtalo de nuevo.",
  "error.backend.mcpSignInAppRefused":
    "El servidor de inicio de sesión no aceptó la app de inicio de sesión de este servidor. Revisa el ID de cliente y el secreto de cliente de la app de inicio de sesión y vuelve a iniciar sesión.",
  "error.backend.mcpSignInAppSecretMissing":
    "El servidor de inicio de sesión necesita un secreto de cliente. Introduce el secreto de cliente en la app de inicio de sesión de este servidor y vuelve a iniciar sesión.",
  "error.backend.mcpCommandNotFound": "No se encontró el comando: {command}",
  "error.backend.mcpProviderLimit":
    "Este agente solo puede usar un número limitado de servidores MCP. Para usar este servidor, desactiva un servidor MCP que el agente no necesite.",
  "error.backend.mcpRegistrationRefused":
    "El servidor de inicio de sesión aún no acepta OpenBot como aplicación. Tu cuenta no es la causa. Usa otra forma de conexión, como un servidor MCP local.",
  "error.backend.mcpRegistrationUnavailable":
    "El servidor de inicio de sesión no puede registrar OpenBot como aplicación. Tu cuenta no es la causa. Para conectar, guarda este servidor en Marketplace, Apps, y después añádele una app de inicio de sesión.",
  "error.backend.mcpSignInAppNeeded":
    "El servidor de inicio de sesión no puede registrar OpenBot como aplicación. Tu cuenta no es la causa. Para conectar, abre este servidor en Marketplace, Apps, haz clic en Probar conexión y después añade una app de inicio de sesión.",
  "error.backend.mcpSignInAbandonedGeneric": "Se abandonó el inicio de sesión.",
  "error.backend.mcpSignInForgotten": "Se olvidó el inicio de sesión de MCP mientras estaba en curso.",
  "error.backend.mcpSignInAbandoned": "Se abandonó el inicio de sesión de MCP.",
  "error.backend.mcpSignInNoBrowser": "Este inicio de sesión de MCP no puede abrir un navegador.",
  "error.backend.mcpSignInNotWebPage": "La dirección de inicio de sesión no es una página web.",
  "error.backend.mcpSignInRequired":
    "Este servidor pide que inicies sesión. Elige Iniciar sesión para continuar en tu navegador.",
  "error.backend.mcpSignInOnHost":
    "Este servidor pide un inicio de sesión. Inicia sesión en él desde OpenBot en el equipo host.",
  "error.backend.mcpSignInNeedsHttps":
    "Este servidor pide un inicio de sesión, y OpenBot solo inicia sesión por https. Cambia la URL a {url}.",
  "error.backend.mcpSignInOtherAddress":
    "Este servidor solo inicia sesión en {url}. Cambia la URL a esta dirección y vuelve a iniciar sesión.",
  "error.backend.mcpSignInCancelled": "Se canceló el inicio de sesión.",
  "error.backend.mcpSignInTimedOut": "El inicio de sesión no se completó en el navegador.",
  "error.backend.mcpSignInRefused": "La página de inicio de sesión rechazó el acceso. Inicia sesión de nuevo.",
  "error.backend.mcpSignInResponseTimedOut": "La respuesta del inicio de sesión no llegó a tiempo.",
  "error.backend.mcpSignInMetadataUnreadable":
    "OpenBot no pudo leer la información de inicio de sesión de este servidor. Comprueba la dirección del servidor e inténtalo de nuevo.",
  "error.backend.mcpSignInAnswerUnreadable":
    "El servidor de inicio de sesión envió una respuesta que OpenBot no puede leer. Si el servicio te da una clave de API o un token, añádelo en la configuración de este servidor y vuelve a probar la conexión.",
  "error.backend.mcpServerExited":
    "El servidor se detuvo antes de responder. Ejecuta el comando en una terminal para ver su error.",
  "error.backend.mcpServerExitedWithOutput": "El servidor se detuvo antes de responder. Escribió: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "El servidor no se inició porque su descarga falló. Comprueba la conexión a internet y vuelve a intentarlo.",
  "error.backend.mcpServerFailedToStart": "El servidor no se inició: {reason}",
  "error.backend.mcpServerProgramMissing":
    "OpenBot no pudo iniciar el servidor MCP {name}, porque su programa no está instalado en el equipo que ejecuta OpenBot. Instala la aplicación que ofrece {name} en ese equipo, o desactiva {name} en Marketplace, Apps.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "{provider} no puede usar el servidor MCP {name}, porque su herramienta {tool} tiene un formato de entrada que {provider} no admite. Los agentes de {provider} funcionan sin {name}. Los agentes con otros proveedores aún pueden usarlo.",
  "error.backend.mcpServerToolCheckPending":
    "Los agentes de {provider} no usan el servidor MCP {name} en este chat, porque {name} no envió su lista de herramientas a tiempo. Un chat posterior puede usar {name} cuando OpenBot haya revisado sus herramientas.",
  "error.backend.mcpServerStartAbandoned":
    "{provider} dejó de esperar antes de que el servidor se iniciara, así que sus agentes no reciben las herramientas de este servidor.",
  "error.backend.mcpServerStoppedDuringCall": "El servidor MCP se detuvo antes de responder a esta llamada.",
  "error.backend.mcpToolSchemaRefused":
    "Su herramienta {tool} tiene un formato de entrada que este proveedor no puede leer. Los agentes con otros proveedores siguen recibiendo el servidor.",
  "error.backend.mcpServerSignInForProvider":
    "{provider} no pudo usar el servidor MCP {name} porque el servidor pide iniciar sesión. Abre {name} en Marketplace, Apps, y elige Iniciar sesión.",
  "error.backend.mcpServerKeyForProvider":
    "{provider} no pudo usar el servidor MCP {name} porque el servidor pide una clave. Abre {name} en Marketplace, Apps, elige Editar y escribe la clave correcta en Cabeceras.",
  "error.backend.mcpServerFailedForProvider":
    "{provider} no pudo iniciar el servidor MCP {name}. Abre {name} en Marketplace, Apps, y elige Probar conexión para ver la causa.",
  "error.backend.mcpServerFailedInProvider":
    "{provider} no pudo iniciar el servidor MCP {name}. Sus herramientas no están disponibles para {provider}. {provider} inicia el servidor por su cuenta, así que la prueba de conexión en OpenBot puede funcionar. Inicia un chat nuevo para intentarlo de nuevo.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider} no pudo iniciar el servidor MCP {name}, porque el servidor no respondió a tiempo. Inicia un chat nuevo para intentarlo de nuevo.",
  "error.backend.mcpServerUnavailableInProvider":
    "{provider} no pudo iniciar el servidor MCP {name}, porque el servidor no está disponible ahora. Espera unos minutos y luego inicia un chat nuevo para intentarlo de nuevo.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider} no pudo conectar con el servidor MCP {name}. Abre {name} en Marketplace, Apps, y comprueba que su dirección es correcta y que el servidor está en marcha. Luego inicia un chat nuevo para intentarlo de nuevo.",
  "error.backend.mcpServerProgramNotFoundForProvider":
    "{provider} no pudo iniciar el servidor MCP {name} porque OpenBot no encontró su programa. Inicia un chat nuevo para volver a intentarlo. Si sigue sin iniciarse, abre {name} en Marketplace, Apps, elige Editar y revisa su comando.",
  "error.backend.mcpServerNameConflictForProvider":
    "{provider} no puede usar el servidor MCP {name} porque otro servidor MCP tiene el mismo nombre para {provider}. Abre {name} en Marketplace, Apps, elige Editar y ponle otro nombre.",
  "error.backend.mcpServerWorkingDirectoryForProvider":
    "{provider} no puede iniciar el servidor MCP {name} porque {provider} no puede iniciar un servidor en una carpeta de trabajo. Los agentes con otros proveedores aún pueden usar {name}.",
  "error.backend.mcpServerOverLimitForProvider":
    "Los agentes de {provider} no reciben el servidor MCP {name} porque solo pueden usar un número limitado de servidores MCP. Para usar {name}, desactiva un servidor MCP que los agentes no necesiten.",
  "error.backend.mcpServerConnectionForProvider":
    "{provider} no pudo usar el servidor MCP {name} porque OpenBot no pudo preparar su conexión. Reinicia OpenBot y vuelve a intentarlo.",
  "error.backend.githubToolsNotStarted":
    "{provider} no pudo obtener las herramientas de GitHub, porque GitHub no respondió. Abre GitHub en Marketplace, Apps, y vuelve a conectarlo si te lo pide. Luego inicia un chat nuevo para intentarlo de nuevo.",
  "error.backend.computerUseNotStarted":
    "{provider} no pudo iniciar el uso del equipo, así que los agentes no pueden usar otras apps ahora. Inicia un chat nuevo para intentarlo de nuevo. Si vuelve a fallar, reinicia OpenBot y revisa la configuración en Ajustes, Uso del equipo.",
  "error.backend.mcpOAuthProxyUnavailable":
    "OpenBot no pudo iniciar su conexión local de inicio de sesión para este servidor. Reinicia OpenBot y vuelve a intentarlo.",
  "error.backend.mcpOAuthSignInNeeded":
    "El inicio de sesión en este servidor MCP ha terminado. El usuario debe volver a iniciar sesión en OpenBot.",
  "error.backend.mcpServerUnreachable": "OpenBot no pudo conectar con el servidor. Revisa la URL y tu red.",
  "error.backend.mcpServerCertificateUntrusted":
    "OpenBot no confía en el certificado de seguridad de este servidor. Asegúrate de que el ordenador que ejecuta OpenBot confíe en él. Si lo marcaste como de confianza después de abrir OpenBot, cierra OpenBot en ese ordenador y vuelve a abrirlo.",
  "error.backend.mcpLocalServerOff":
    "Ningún servidor responde en {address} en este equipo. Inicia el servidor o actívalo en la app que lo ejecuta y vuelve a intentarlo.",
  "error.backend.mcpServerBlocked":
    "Este equipo bloqueó la conexión con el servidor. Revisa tu cortafuegos o software de seguridad y vuelve a intentarlo.",
  "error.backend.mcpServerIncompatible":
    "Algo respondió en esta dirección, pero no como un servidor MCP por Streamable HTTP. Revisa la URL y actualiza la app que ejecuta el servidor.",
  "error.backend.mcpServerKeyNotAccepted":
    "El servidor no aceptó la clave de API. Revisa la clave y vuelve a intentarlo.",
  "error.backend.mcpRemoteBridge":
    "{reason} Este comando ejecuta el puente mcp-remote. Elige Streamable HTTP con la URL {url} y OpenBot iniciará tu sesión.",
  "error.backend.oauthNotHttps": "El endpoint OAuth {origin} no usa https, por lo que no se enviaron las credenciales.",
  "error.backend.oauthTooManyRedirects": "El endpoint OAuth redirigió demasiadas veces.",
  "error.backend.oauthRedirectOrigin":
    "El endpoint OAuth redirigió a {origin}, por lo que no se reenviaron las credenciales.",
  "error.backend.oauthTimedOut": "El endpoint OAuth {origin} no respondió a tiempo.",
  "error.backend.oauthResponseTooLarge": "El endpoint OAuth {origin} envió una respuesta demasiado grande.",
  "error.backend.oauthResponseUnreadable": "No se pudo leer la respuesta del endpoint OAuth {origin}.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "El endpoint OAuth {origin} está en una red privada, pero el servidor MCP es público, por lo que no se enviaron las credenciales.",
  "error.backend.sidebarSectionLimit": "Un servidor puede tener hasta {limit} secciones en la barra lateral.",
  "error.backend.sectionNameRequired": "Se requiere un nombre para la sección.",
  "error.backend.sectionNameTooLong": "El nombre de la sección es demasiado largo.",
  "error.backend.sidebarFolderTooDeep": "Las carpetas solo pueden tener tres niveles.",
  "error.backend.sidebarFolderMoveInvalid": "Esta carpeta no se puede mover ahí.",
  "error.backend.libraryFolderName": "El nombre de una carpeta debe tener entre 1 y {limit} caracteres.",
  "error.backend.libraryFolderLimit": "Un servidor puede tener hasta {limit} carpetas de la Biblioteca.",
  "error.backend.libraryFolderFileLimit": "Hay demasiados archivos en las carpetas de la Biblioteca.",
  "error.backend.libraryFolderTooDeep": "Las carpetas de la Biblioteca solo pueden tener {limit} niveles.",
  "error.backend.libraryFolderGone": "La carpeta no existe o ya se eliminó.",
  "error.backend.libraryFolderOtherAgent": "Un archivo solo puede ir a una carpeta de su agente.",
  "error.backend.libraryFolderMoveInvalid": "Esta carpeta no se puede mover ahí.",
  "error.backend.dashboardCardLimit": "El Panel solo puede tener {limit} tarjetas.",
  "error.backend.dashboardCardGone": "La tarjeta no existe o ya se quitó.",
  "error.backend.customWidgetLimit": "Este servidor solo puede guardar {limit} widgets de la pantalla de inicio.",
  "error.backend.customWidgetGone": "El widget no existe o ya se eliminó.",
  "error.backend.customWidgetPictureGone": "La imagen del widget no existe o ya se reemplazó.",
  "error.backend.dashboardCardSize": "La tarjeta no puede tener este tamaño.",
  "error.backend.dashboardChart": "El gráfico de la tarjeta no es válido.",
  "error.backend.dashboardContent": "El título o el contenido de la tarjeta está vacío o es demasiado largo.",
  "error.backend.dashboardRefresh":
    "La actualización automática necesita un comando y un intervalo de 10 segundos a 1 día.",
  "error.backend.dashboardPageLimit": "El Panel solo puede tener {limit} páginas.",
  "error.backend.dashboardPageGone": "La página no existe o ya se quitó.",
  "error.backend.dashboardPagePublishUnavailable": "Inicia sesión en OpenBot para publicar una página.",
  "error.backend.dashboardPageContent":
    "El título o el texto de la página está vacío o es demasiado largo, o sus fuentes o su rutina no son válidas.",
  "error.backend.dashboardPageMasked":
    "OpenBot oculta los secretos cuando muestra una página y ocultaría parte del texto de {field} en la línea {line}, carácter {column}. Allí, una contraseña, un PIN o una clave guardados pueden formar parte de una palabra o de un color, o un campo puede tener un nombre secreto como key. Cambia esa parte y vuelve a escribir la página.",
  "error.backend.workflowFolderLimit": "Un servidor puede tener hasta {limit} carpetas de flujos de trabajo.",
  "error.backend.workflowFolderPlacementLimit": "Hay demasiados flujos de trabajo en las carpetas.",
  "error.backend.sectionNameDuplicate": "Los nombres de las secciones deben ser únicos.",
  "error.backend.directMessageRequired": "Escribe un mensaje primero.",
  "error.backend.directMessageTooLong": "Un mensaje directo puede tener hasta {limit} caracteres.",
  "error.backend.directMessageSelf": "No puedes enviarte un mensaje directo a ti mismo.",
  "error.backend.readBoundaryUnavailable": "El punto de lectura ya no está disponible.",
  "error.backend.sharedFileOutside": "El archivo compartido debe estar dentro del directorio compartido.",
  "error.backend.sharedPathIsFolder": "La ruta compartida es una carpeta, no un archivo.",
  "error.backend.pathIsFolder":
    "Este enlace apunta a una carpeta, no a un archivo. Pide al agente un enlace a un archivo de la carpeta.",
  "error.backend.spreadsheetTooLarge": "Este libro es demasiado grande para editarlo aquí. Ábrelo en otra app.",
  "error.backend.spreadsheetSheetMissing": "Esta hoja ya no está en el libro. Vuelve a abrir el archivo.",
  "error.backend.spreadsheetEditFailed": "OpenBot no pudo cambiar este libro.",
  "error.backend.sharedPathNotFile": "La ruta compartida no es un archivo.",
  "error.backend.workspaceFileOutside":
    "El archivo del espacio de trabajo debe estar dentro del espacio de trabajo del agente.",
  "error.backend.workspacePathNotFile": "La ruta del espacio de trabajo no es un archivo.",
  "error.backend.workspacePathNotDirectory": "La ruta del espacio de trabajo no es una carpeta.",
  "error.backend.workspacePathMissing": "No existe nada en {path} dentro del espacio de trabajo del agente {root}.",
  "error.backend.workspacePathMissingForMember": "No existe nada en {path} dentro del espacio de trabajo del agente.",
  "error.backend.useChannelTaskControls": "Usa los controles de tareas del canal para esta asignación.",
  "error.backend.editFinished": "Esta edición ya terminó.",
  "error.backend.editCancelled": "Esta edición se canceló, por lo que el mensaje conserva su texto original.",
  "error.backend.editSaved": "Esta edición ya se guardó.",
  "error.backend.editSavedDifferent": "Esta edición ya se guardó con otro contenido. Tus cambios no se guardaron.",
  "error.backend.useChannelTaskControlsWork": "Usa los controles de tareas del canal para el trabajo del canal.",
  "error.backend.steerTurnChanged": "El turno activo cambió antes de que se pudiera orientar con este mensaje.",
  "error.backend.steerUnsupported": "Este proveedor no puede orientar un turno en curso. Tu mensaje sigue en la cola.",
  "error.backend.steerRoutineRun":
    "Ahora se ejecuta una rutina. Tu mensaje sigue en la cola y empieza después de la rutina.",
  "error.backend.steerQueuedOnly": "Solo se puede orientar con mensajes en cola.",
  "error.backend.promptInactive": "Esta pregunta ya no está activa.",
  "error.backend.promptAnswerMismatch": "Una respuesta no coincide con ninguna pregunta activa.",
  "error.backend.approvalInactive": "Esta aprobación ya no está activa.",
  "error.backend.feedbackNeedsPhone":
    "Solo la app de OpenBot del teléfono puede enviar este informe, porque añade la versión y el registro de soporte del teléfono. Abre este chat en el teléfono. Si ves este mensaje allí, actualiza la app del teléfono.",
  "error.backend.takeoverInactive": "Esta toma de control del navegador ya no está activa.",
  "error.backend.authSubmitting": "Ya se están enviando los datos de autenticación.",
  "error.backend.apiKeyListFailed": "OpenBot no pudo leer las claves de API guardadas.",
  "error.backend.apiKeySaveFailed": "OpenBot no pudo guardar la clave de API. Inténtalo de nuevo.",
  "error.backend.apiKeySaving": "La clave de API ya se está guardando.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot no pudo leer la clave de API. Introduce una clave de 8000 caracteres o menos y elige quién puede usarla.",
  "error.backend.authRequestInactive": "Esta solicitud de autenticación segura ya no está activa.",
  "error.backend.secureAuthUnavailable": "La autenticación segura no está disponible.",
  "error.backend.browserUrlRequired": "Se requiere una URL para el navegador.",
  "error.backend.browserUrlTooLong": "La URL del navegador es demasiado larga.",
  "error.backend.browserTabLimit": "El navegador puede tener hasta {limit} pestañas abiertas.",
  "error.backend.browserProfileMissing":
    "El perfil de navegador de este agente ya no existe. Elige otro perfil en los ajustes del agente.",
  "error.backend.browserProfileNotFound": "Este perfil de navegador ya no existe.",
  "error.backend.browserProfileNameTaken": "Ya existe un perfil de navegador con este nombre.",
  "error.backend.browserSessionInUse": "Una pestaña todavía usa esta sesión del navegador. Inténtalo de nuevo.",
  "error.backend.browserProfileLimit": "Puedes tener hasta {limit} perfiles de navegador.",
  "error.backend.browserProxyNotFound": "Este proxy ya no existe.",
  "error.backend.browserProxyAddressInvalid":
    "Escribe una dirección de proxy, como socks5://host:1080 o http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "Puedes tener hasta {limit} proxies.",
  "error.backend.browserProxyTaken": "Ya existe un proxy con esta dirección.",
  "error.backend.browserProxyChanged":
    "Este proxy cambió después de que lo abrieras. Revísalo de nuevo y vuelve a intentarlo.",
  "error.backend.browserProxyUnreachable": "El proxy {name} no responde, así que la página no se abrió.",
  "error.backend.browserProxySignInRefused":
    "El proxy {name} rechazó el inicio de sesión, así que la página no se abrió.",
  "error.backend.browserSystemProxyFailed":
    "El proxy de la configuración del ordenador que ejecuta OpenBot no responde o rechazó la conexión, así que la página no se abrió. Revisa la configuración de proxy de ese ordenador.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "El sitio o el proxy de la configuración del ordenador que ejecuta OpenBot cerró la conexión sin responder, así que la página no se abrió. Si no se abre ningún sitio, revisa la configuración de proxy de ese ordenador.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "El sitio o el proxy de este perfil del navegador cerró la conexión sin responder, así que la página no se abrió. Si no se abre ningún sitio, revisa el proxy del perfil.",
  "error.backend.browserProxyComputerUnreachable":
    "El ordenador que usa este perfil no responde, así que la página no se abrió.",
  "error.backend.browserProxyMemberComputerOffline":
    "El ordenador de {name} no está conectado, así que la página no se abrió. Abre OpenBot en ese ordenador. Un propietario o administrador también puede cambiar el proxy de este perfil del navegador a «Automático».",
  "error.backend.browserProxyComputerOffline":
    "El ordenador que usa este perfil no está conectado, así que la página no se abrió. Abre OpenBot en ese ordenador. Un propietario o administrador también puede cambiar el proxy de este perfil del navegador a «Automático».",
  "error.backend.browserProxyComputerSiteNotFound":
    "El ordenador que usa este perfil no encuentra este sitio, así que la página no se abrió. Comprueba la dirección. Si no se abre ningún sitio, comprueba la conexión a internet de ese ordenador.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "Este sitio no responde al ordenador que usa este perfil, así que la página no se abrió. Inténtalo de nuevo más tarde. Si no se abre ningún sitio, comprueba la conexión a internet de ese ordenador.",
  "error.backend.browserProxyComputerLocalAddress":
    "El ordenador que usa este perfil solo abre sitios públicos. No abre direcciones de una red local, por eso la página no se abrió.",
  "error.backend.browserCertificateUntrusted":
    "El certificado de seguridad de este sitio no es de confianza, así que la página no se abrió.",
  "error.backend.browserLowMemory":
    "Este servidor tiene poca memoria disponible, por lo que el navegador no puede abrir otra pestaña. Cierra una pestaña o espera a que terminen otros agentes.",
  "error.backend.browserNoMemory":
    "Este servidor casi no tiene memoria libre, por lo que el navegador no puede abrir una pestaña ahora. Espera a que terminen otros agentes y vuelve a intentarlo.",
  "error.backend.browserOpenFailed": "No se pudo abrir {url}: {reason}",
  "error.backend.popupSecureInput":
    "Las ventanas emergentes están bloqueadas durante la entrada segura. Termina o cancela la entrada segura y vuelve a intentarlo desde la página.",
  "error.backend.popupUnsupportedType":
    "Este tipo de ventana emergente no se admite. Usa un enlace normal o un botón de inicio de sesión en la página.",
  "error.backend.popupUnsupportedAddress":
    "Esta ventana emergente usa una dirección no admitida. Usa una opción de inicio de sesión HTTP o HTTPS en la página.",
  "error.backend.popupTabLimit":
    "Se alcanzó el límite de pestañas del navegador. Cierra una pestaña y vuelve a intentarlo desde la página.",
  "error.backend.popupLoadFailed":
    "No se pudo cargar la ventana emergente. Intenta iniciar sesión de nuevo desde la página original.",
  "error.backend.browserTabNotFound": "No se encontró la pestaña del navegador.",
  "error.backend.authActive": "La autenticación ya está activa.",
  "error.backend.authWebPageRequired": "La autenticación segura requiere HTTP/HTTPS.",
  "error.backend.authDigitsRange": "Los códigos de autenticación requieren entre 4 y 12 dígitos.",
  "error.backend.authExpired": "La solicitud de autenticación caducó.",
  "error.backend.authDigitsRequired": "Introduce el número de dígitos solicitado.",
  "error.backend.browserViewProtected": "La vista del navegador está protegida durante la autenticación.",
  "error.backend.browserPreviewPageChanged":
    "La página del navegador cambió durante la vista previa. Inténtalo de nuevo.",
  "error.backend.browserInputProtected": "La entrada del navegador está protegida durante la autenticación.",
  "error.backend.mcpServerHttpCredentials":
    "El servidor respondió {status}. Comprueba la clave de API u otras credenciales.",
  "error.backend.mcpServerHttpUrl":
    "El servidor respondió {status}. Comprueba la URL. El enlace puede ser incorrecto, haber caducado o haberse eliminado.",
  "error.backend.mcpServerTemporaryFailure": "{host} tiene un problema ahora. Vuelve a intentarlo en unos minutos.",
  "error.backend.mcpServerBlocksNetwork":
    "{host} bloquea las conexiones desde la red del equipo que ejecuta OpenBot. Iniciar sesión de nuevo no sirve. Vuelve a intentarlo más tarde o usa otra red.",
  "error.backend.mcpServerBearerKey":
    "Este servidor usa una clave de API, no un inicio de sesión. En los encabezados, pon Authorization como clave y, como valor, Bearer, un espacio y tu clave de API.",
  "error.backend.mcpSignInAppUrl": "La app de inicio de sesión necesita una URL de servidor válida.",
  "error.backend.mcpSignInAppClientId": "Introduce el ID de cliente de la app de inicio de sesión.",
  "error.backend.mcpSignInAppIssuerChanged":
    "El servidor de inicio de sesión de este servidor MCP cambió, así que OpenBot no le envió la app de inicio de sesión. Si el cambio es correcto, quita la app de inicio de sesión y añádela de nuevo.",
  "error.backend.mcpSignInAppNoServer":
    "Guarda este servidor MCP como servidor de URL antes de añadir una app de inicio de sesión.",
  "error.backend.mcpSignInAppUnavailable": "Este equipo no puede guardar una app de inicio de sesión.",
  "error.backend.taskMoveRefused": "Solo un mensaje que enviaste únicamente a este agente puede ejecutarse como tarea.",
  "error.backend.taskNotFound": "Esta tarea no está disponible.",
  "error.backend.taskClosed": "Esta tarea está cerrada. Vuelve a abrirla para enviar un mensaje.",
  "error.backend.taskStillRunning": "Esta tarea sigue en ejecución. Espera a que se detenga y después ciérrala.",
  "error.backend.threadNotFound": "Este hilo no está disponible.",
  "error.backend.threadStillRunning": "Este hilo sigue en ejecución. Detenlo y vuelve a intentarlo.",
  "error.backend.threadArchived": "Este hilo está archivado. Restáuralo para enviar un mensaje.",
  "error.backend.threadTitleRequired": "Dale al hilo un título corto.",
  "error.backend.threadOpenLimitReached":
    "Este agente tiene {count} hilos abiertos. Archiva un hilo y después inicia o restaura otro.",
  "error.backend.threadRemoteUnsupported": "Los hilos solo están disponibles para los agentes de este equipo.",
  "error.backend.branchSourceBusy": "Detén el turno actual antes de crear una rama de este chat.",
  "error.backend.branchMessageNotFound": "Solo puedes crear una rama desde una respuesta terminada del agente.",
  "error.backend.branchRemoteUnsupported": "Las ramas solo están disponibles para los agentes de este equipo.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "Para eliminar este informe, pide al agente que lo elimine.",
  "error.backend.threadMoveRefused":
    "Solo un mensaje que enviaste únicamente a este agente puede ejecutarse en un hilo nuevo.",
  "error.backend.taskTitleRequired": "Dale a la tarea un título corto.",
  "error.backend.taskToolInvalid":
    "Dale a la tarea un título de 120 caracteres como máximo y una descripción que diga qué hay que hacer.",
  "error.backend.taskControlInvalid": "Indica el taskId de una tarea que iniciaste. Un mensaje también necesita texto.",
  "error.backend.taskOwnChatOnly":
    "Inicia una tarea solo desde tu propio chat. Un canal, una conversación de mensajería u otra tarea no pueden iniciarla.",
  "error.backend.taskUnfinishedLimit":
    "Este agente ya tiene {count} tareas sin terminar. Inicia otra tarea cuando una de ellas termine.",
  "error.backend.taskOpenLimitReached":
    "Este agente tiene {count} tareas abiertas. Cierra una tarea y después inicia o abre otra.",
  "error.backend.taskRemoteUnsupported": "Las tareas solo están disponibles para los agentes de este equipo.",
  "error.backend.taskMessageFailed": "OpenBot no pudo enviar el mensaje a la tarea. Inténtalo de nuevo más tarde.",
  "error.backend.taskStartFailed": "OpenBot no pudo iniciar la tarea. Haz el trabajo en este turno.",
  "error.backend.uiBlockActionRunning": "OpenBot todavía está haciendo esto. Espera a que termine.",
  "error.backend.gmailDraftChanged":
    "El borrador cambió después de que OpenBot lo mostrara, así que no se envió. Pide al agente que lo muestre de nuevo.",
  "error.backend.gmailSendFailed": "Gmail no envió el borrador: {reason}",
  "error.backend.outlookSendFailed": "Outlook no envió el borrador: {reason}",
  "error.backend.memorySourceSignedOut":
    "{name} no tiene la sesión iniciada para este agente. Pide al usuario que vuelva a iniciar sesión en tu configuración.",
  "error.backend.memorySourceUnavailable":
    "{name} no está disponible para este agente. Pide al usuario que vuelva a conectarlo en tus ajustes.",
  "error.backend.webhookDomainInvalid": "Introduce un nombre de dominio, por ejemplo hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "OpenBot no pudo conectar con https://{domain}. Comprueba el registro DNS y el certificado TLS, y vuelve a intentarlo.",
  "error.backend.webhookDomainNotForwarded":
    "{domain} no envía las solicitudes de webhook sin cambios a hooks.openbot.run. Comprueba el proxy y vuelve a intentarlo.",
  "error.backend.dashboardPageChanged": "La página del panel ha cambiado. Revísala e inténtalo de nuevo.",
} as const satisfies PartialTranslation<typeof source>;
