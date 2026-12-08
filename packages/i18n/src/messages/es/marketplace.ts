import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Programación",
  "marketplace.category.design": "Diseño",
  "marketplace.category.dataAnalytics": "Datos y análisis",
  "marketplace.category.documents": "Documentos",
  "marketplace.category.productivity": "Productividad",
  "marketplace.category.research": "Investigación",
  "marketplace.category.automation": "Automatización",
  "marketplace.category.other": "Otros",
  "marketplace.loadFailed": "No se pudo cargar el marketplace.",
  "marketplace.loading.skills": "Cargando habilidades",
  "marketplace.loading.agents": "Cargando agentes",
  "marketplace.noMatch.skills": "Ninguna habilidad coincide con esta búsqueda.",
  "marketplace.noMatch.agents": "Ningún agente coincide con esta búsqueda.",
  "marketplace.loadMore": "Cargar más",
  "marketplace.version": "Versión {version}",
  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Tipos de contenido del marketplace",
  "marketplace.tab.agents": "Agentes",
  "marketplace.tab.skills": "Habilidades",
  "marketplace.description.apps": "Conecta las herramientas y los servicios con los que trabajan tus agentes.",
  "marketplace.description.agents": "Agentes listos para usar, con sus propias instrucciones y habilidades.",
  "marketplace.description.skills": "Instrucciones que enseñan a un agente una tarea o una herramienta.",
  "marketplace.plugins.missing": "Este plugin no está en el catálogo de OpenBot.",
  "marketplace.agents.loadingDetail": "Cargando detalles del agente…",
  "marketplace.agents.skills": "Habilidades",
  "marketplace.agents.routines": "Rutinas",
  "marketplace.agents.routineInactive": "Inactiva",
  "marketplace.agents.by": "de {name}",
  "marketplace.agents.routineCount": { one: "{count} rutina", other: "{count} rutinas" },
  "marketplace.agents.yours": "Tus agentes",
  "marketplace.agents.all": "Todos los agentes",
  "marketplace.agents.missing": "Este agente no está en el Marketplace.",
  "marketplace.agents.trust.reviewed":
    "Creado por otra persona usuaria de OpenBot. OpenBot lo revisó antes de publicarlo.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Creado por otra persona usuaria de OpenBot. OpenBot lo revisó antes de publicarlo. Una vez añadido, puede actuar en tu nombre.",
  "marketplace.agents.trust.pending": "Compartido por su creador antes de que OpenBot lo revisara.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Compartido por su creador antes de que OpenBot lo revisara. Una vez añadido, puede actuar en tu nombre.",
  "marketplace.agents.source.pending": "Aún sin revisar",
  "marketplace.skill.loading": "Cargando habilidad",
  "marketplace.try.readFailed": "OpenBot no pudo leer las habilidades de este agente. Inténtalo de nuevo.",
  "marketplace.try.enable": "Activa esta habilidad en los ajustes del agente para probarla.",
  "marketplace.try.repair": "Repara esta habilidad en los ajustes del agente para probarla.",
  "marketplace.try.update": "Actualiza esta habilidad para probar esta versión.",
  "marketplace.try.composerUnavailable": "El editor de mensajes del agente no está disponible.",
  "marketplace.open": "Abrir {name}",
  "marketplace.tab.apps": "Apps",
  "marketplace.crumbs.label": "Ubicación",
  "marketplace.search.label": "Buscar en el marketplace",
  "marketplace.search.placeholder": "Buscar",
  "marketplace.installs": {
    one: "{installs} instalación",
    other: "{installs} instalaciones",
  },
  "marketplace.filter.clear": "Borrar filtros",
  "marketplace.noMatch.apps": "Ninguna app coincide con esta búsqueda.",
  "marketplace.noMatch.filters": "Ningún resultado coincide con los filtros.",
  "marketplace.noMatch.showAgents": {
    one: "Mostrar {count} agente",
    other: "Mostrar {count} agentes",
  },
  "marketplace.noMatch.showApps": {
    one: "Mostrar {count} app",
    other: "Mostrar {count} apps",
  },
  "marketplace.noMatch.showSkills": {
    one: "Mostrar {count} habilidad",
    other: "Mostrar {count} habilidades",
  },
  "marketplace.empty.agents": "Todavía no hay agentes en el marketplace.",
  "marketplace.empty.apps": "Todavía no hay apps en el marketplace.",
  "marketplace.empty.skills": "Todavía no hay habilidades en el marketplace.",
  "marketplace.properties.creator": "Creador",
  "marketplace.properties.category": "Categoría",
  "marketplace.properties.version": "Versión",
  "marketplace.properties.updated": "Actualización",
  "marketplace.properties.installs": "Instalaciones",
  "marketplace.agent.add": "Añadir",
  "marketplace.agent.addNamed": "Añadir {name}",
  "marketplace.agent.addAgent": "Añadir agente",
  "marketplace.agent.added": "Añadido",
  "marketplace.agent.updateAvailable": "Actualización disponible",
  "marketplace.agent.update": "Actualizar",
  "marketplace.agent.openChat": "Abrir chat",
  "marketplace.app.connect": "Conectar",
  "marketplace.app.reconnect": "Reconectar",
  "marketplace.app.connectNamed": "Conectar {name}",
  "marketplace.app.reconnectNamed": "Reconectar {name}",
  "marketplace.app.connected": "Conectada",
  "marketplace.app.attention": "Requiere atención",
  "marketplace.app.partialTitle": "{name} no está completo",
  "marketplace.app.partialDescription":
    "Algunas de sus apps o habilidades no están instaladas. Reconectar las instala.",
  "marketplace.app.pausedTitle": "{name} está desactivado",
  "marketplace.app.pausedDescription": "Los agentes no reciben las herramientas de {name}. Reconectar lo activa.",
  "marketplace.app.notConnected": "Sin conectar",
  "marketplace.app.paused": "En pausa",
  "marketplace.app.custom": "Servidor MCP",
  "marketplace.app.githubTagline": "Repositorios, incidencias y pull requests",
  "marketplace.app.onePasswordTagline": "Inicia sesión en sitios con las credenciales que compartes",
  "marketplace.app.slackTagline": "Menciones y mensajes directos en Slack",
  "marketplace.app.discordTagline": "Menciones y mensajes directos en Discord",
  "marketplace.app.telegramTagline": "Grupos y chats directos en Telegram",
  "marketplace.app.whatsappTagline": "Tu propio chat y las personas que permitas en WhatsApp",
  "marketplace.app.bitwardenTagline": "Inicia sesión en sitios con credenciales de una carpeta compartida",
  "marketplace.app.protonPassTagline": "Inicia sesión en sitios con credenciales de una bóveda compartida",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Responde a un post en X con @openbot_ y un agente hace el trabajo",
  "marketplace.xApp.description":
    "X añade a este servidor un agente, también llamado X. En X, responde a cualquier post y menciona a @openbot_ con lo que quieras: resumirlo, traducirlo, redactar una respuesta, guardar una nota o crear un recordatorio. La extensión de OpenBot para Chrome lee el post y lo envía al agente X, y X publica tu respuesta como siempre. La respuesta te espera en el chat de X en OpenBot. El agente X nunca publica, da me gusta, sigue ni envía mensajes en X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Sin configurar",
  "marketplace.xApp.setUp": "Configurar",
  "marketplace.xApp.howTitle": "Cómo funciona",
  "marketplace.xApp.howReplyTitle": "Responde en X.",
  "marketplace.xApp.howReply":
    "Responde a cualquier post y menciona a @openbot_ con lo que quieras, por ejemplo «@openbot_ resume esto».",
  "marketplace.xApp.howSendTitle": "La extensión lo envía.",
  "marketplace.xApp.howSend":
    "OpenBot para Chrome lee el post y los posts anteriores y los envía al agente X. X publica tu respuesta como siempre.",
  "marketplace.xApp.howWorkTitle": "X hace el trabajo.",
  "marketplace.xApp.howWork": "La respuesta te espera en el chat de X en OpenBot. Nada de OpenBot aparece en X.",
  "marketplace.xApp.agentTitle": "Agente",
  "marketplace.xApp.agentDescription": "X responde en su propio chat a cada post que envías desde X.",
  "marketplace.xApp.extensionTitle": "En Chrome",
  "marketplace.xApp.extensionDescription": "X solo funciona con la extensión de OpenBot para Chrome.",
  "marketplace.xApp.extensionName": "OpenBot para Chrome",
  "marketplace.xApp.extensionNote":
    "Abre su panel lateral e inicia sesión en este servidor. Solo lee un post cuando respondes con @openbot_.",
  "marketplace.xApp.getExtension": "Obtener extensión",
  "marketplace.xApp.stepExtension": "Extensión",
  "marketplace.xApp.stepAgent": "Agente",
  "marketplace.xApp.next": "Siguiente",
  "marketplace.xApp.extensionStepTitle": "Añade OpenBot a Chrome",
  "marketplace.xApp.extensionStepDescription":
    "La extensión lee un post en X cuando respondes con @openbot_ y lo envía a este servidor.",
  "marketplace.xApp.extensionStepStore": "Abre la página de OpenBot en Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Haz clic en «Añadir a Chrome»",
  "marketplace.xApp.extensionStepSignIn": "Abre el panel lateral de OpenBot e inicia sesión en este servidor",
  "marketplace.xApp.agentStepTitle": "Añade el agente X",
  "marketplace.xApp.agentStepDescription": "X recibe los posts que envías desde X. OpenBot lo añade a este servidor.",
  "marketplace.xApp.agentDoesReceive": "Recibe cada post que respondes en X con @openbot_",
  "marketplace.xApp.agentDoesWork": "Resume, traduce, redacta respuestas, guarda notas y crea recordatorios",
  "marketplace.xApp.agentDoesNoPost": "Nunca publica en X: la respuesta te espera en su chat",
  "marketplace.xApp.addAgent": "Añadir agente",
  "marketplace.xApp.doneTitle": "X está listo",
  "marketplace.xApp.doneDescription":
    "Responde a un post en X y menciona a @openbot_. La respuesta te espera en el chat de X.",
  "marketplace.app.onePasswordCategory": "Gestión de inicios de sesión y credenciales",
  "marketplace.app.yourApps": "Tus apps",
  "marketplace.app.off": "Desactivada",
  "marketplace.app.addCustom": "Añadir personalizada",
  "marketplace.app.server": "Servidor",
  "marketplace.app.command": "Comando",
  "marketplace.app.address": "Dirección",
  "marketplace.app.disconnect.title": "Desconectar {name}",
  "marketplace.app.disconnect.description":
    "Elimina {name} y sus habilidades de este equipo. Puedes volver a conectarla más adelante.",
  "marketplace.app.disconnect.action": "Desconectar",
  "marketplace.app.remove.title": "Eliminar servidor",
  "marketplace.app.remove.description": "Tus agentes ya no podrán usar este servidor. Se eliminarán sus ajustes.",
  "marketplace.app.remove.action": "Eliminar",
  "marketplace.app.remove.confirmTitle": "¿Eliminar {name}?",
  "marketplace.app.remove.keep": "Conservar",
  "marketplace.app.replace.title": "¿Reemplazar {server}?",
  "marketplace.app.replace.description":
    "Ya tienes un servidor llamado {server}, pero no es {name}. ¿Reemplazarlo por {name}? Se eliminarán su dirección y sus claves guardadas.",
  "marketplace.app.replace.action": "Reemplazar",
  "marketplace.app.connection": "Conexión",
  "marketplace.app.access.use": "Puede usar",
  "marketplace.app.access.noAgents": "Ningún agente",
  "marketplace.app.access.agentsOf": "Agentes que pueden usar {name}",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Elegir agentes",
  "marketplace.app.access.level": "Acceso de {role} a {name}",
  "marketplace.app.setup.account": "Inicia sesión con tu cuenta de {name} en el navegador.",
  "marketplace.app.setup.key": "Necesita una clave de API de tu cuenta de {name}.",
  "marketplace.app.setup.keySaved": "{field} se guarda en {host}.",
  "marketplace.app.account.removeDescription": "OpenBot elimina el inicio de sesión de esta cuenta en {host}.",
  "marketplace.app.setup.desktop": "Se ejecuta en la app de escritorio de {name} en {address}.",
  "marketplace.app.setup.desktopConnected": "Conectada a {address}.",
  "marketplace.app.setup.open": "No necesita inicio de sesión ni clave.",
  "marketplace.app.blocked.update":
    "{host} usa una versión antigua de OpenBot que no puede conectar apps. Actualiza OpenBot en {host} o pide a su propietario que lo actualice.",
  "marketplace.app.blocked.member":
    "Solo un propietario o administrador de {host} puede conectar apps allí. Pide a uno de ellos que conecte {name} o que actualice OpenBot en {host} para que los miembros puedan conectar apps.",
  "marketplace.app.blocked.mac": "{name} solo funciona en un Mac que ejecuta OpenBot.",
  "marketplace.app.connectAgain": "Volver a conectar",
  "marketplace.app.automation.askOnInstall": "Pedir acceso a macOS al instalar",
  "marketplace.app.automation.title": "Acceso a las apps de Apple",
  "marketplace.app.automation.description":
    "macOS muestra un aviso por cada app. Una app cerrada se abre un momento y luego se cierra.",
  "marketplace.app.automation.request": "Pedir acceso",
  "marketplace.app.automation.allowed": "OpenBot ya puede controlar todas las apps de Apple.",
  "marketplace.app.automation.refused":
    "macOS no dio acceso a {apps}. Permite OpenBot en Ajustes del Sistema › Privacidad y seguridad › Automatización.",
  "marketplace.app.automation.failed": "OpenBot no pudo preguntar a macOS por {apps}. Inténtalo de nuevo.",
  "marketplace.app.automation.app.calendar": "Calendario",
  "marketplace.app.automation.app.contacts": "Contactos",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Notas",
  "marketplace.app.automation.app.reminders": "Recordatorios",
  "marketplace.app.automation.app.messages": "Mensajes",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Vuelve a iniciar sesión en {name}",
  "marketplace.app.signInDescription":
    "{name} rechazó el inicio de sesión guardado. Tus agentes no pueden usarla hasta que vuelvas a iniciar sesión.",
  "marketplace.plugin.aave.tagline": "Datos y transacciones de Aave",
  "marketplace.plugin.aave.description":
    "Aave ayuda a los usuarios a explorar los mercados en vivo de Aave V3 y V4, revisar posiciones de wallets y la gobernanza de la DAO, simular operaciones de préstamo y preparar transacciones sin custodia. Cada transacción se devuelve sin firmar: el plugin lee los mercados y escribe la llamada, y la wallet sigue en manos del usuario.",
  "marketplace.plugin.aave.app":
    "Mercados en vivo de V3 y V4, posiciones de wallets, gobernanza de la DAO y transacciones preparadas, mediante un único servidor MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield":
    "¿Dónde puedo obtener ahora mismo el mayor rendimiento con stablecoins en Aave?",
  "marketplace.plugin.aave.prompt.usdcRates": "¿Qué paga más por USDC ahora mismo, Aave V3 o V4 en Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "¿Cuál es el factor de salud de 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c y a qué distancia está de la liquidación?",
  "marketplace.plugin.canva.tagline": "Diseños, recursos y exportaciones",
  "marketplace.plugin.canva.description":
    "Canva permite a los usuarios crear y editar diseños con palabras, buscar en su propia biblioteca de diseños, subir y organizar recursos, exportar en el formato que necesita cada canal y dejar comentarios donde está el trabajo. Cada usuario inicia sesión en su propia cuenta de Canva, y el agente puede hacer lo que esa cuenta puede hacer.",
  "marketplace.plugin.canva.app":
    "Creación y edición de diseños, búsqueda en la biblioteca, gestión de recursos y de marca, exportaciones y comentarios, mediante un único servidor MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Muéstrame el diseño de Canva que edité más recientemente.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Cambia el tamaño de mi póster de lanzamiento para Instagram y exporta ambos como PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Convierte estas notas de la versión en una presentación de Canva de seis diapositivas.",
  "marketplace.plugin.linear.tagline": "Incidencias y triaje de proyectos",
  "marketplace.plugin.linear.description":
    "Linear permite a los agentes listar las incidencias asignadas, clasificar el backlog, actualizar estados y redactar nuevas incidencias en el espacio de trabajo al que pertenece la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Linear desde el navegador.",
  "marketplace.plugin.linear.app":
    "Búsqueda, triaje, cambios de estado y creación de incidencias, mediante el servidor MCP de Linear con inicio de sesión en el navegador.",
  "marketplace.plugin.linear.prompt.myWeek": "¿Qué tengo asignado esta semana?",
  "marketplace.plugin.linear.prompt.backlog": "Clasifica el backlog: ¿qué está obsoleto, bloqueado o sin responsable?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Crea una incidencia para el fallo en la cola de sincronización con los pasos para reproducirlo.",
  "marketplace.plugin.notion.tagline": "Documentos y base de conocimiento",
  "marketplace.plugin.notion.description":
    "Notion permite a los agentes leer y escribir páginas, buscar en el espacio de trabajo y guardar notas de reuniones y especificaciones donde el equipo ya trabaja. Cada usuario inicia sesión en su propia cuenta de Notion desde el navegador.",
  "marketplace.plugin.notion.app":
    "Búsqueda, lectura y escritura de páginas, y navegación por el espacio de trabajo, mediante el servidor MCP de Notion con inicio de sesión en el navegador.",
  "marketplace.plugin.notion.prompt.findSpec":
    "Busca la especificación de lanzamiento actual y resume las preguntas abiertas.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Convierte estos puntos en una nota de reunión estructurada en el espacio de mi equipo.",
  "marketplace.plugin.notion.prompt.updateDoc":
    "Actualiza el documento de incorporación con la nueva lista de comprobación de versiones.",
  "marketplace.plugin.cobrain.tagline": "Memoria compartida para tus agentes de IA",
  "marketplace.plugin.cobrain.description":
    "Cobrain es una memoria en Markdown que toda IA que conectes puede leer y escribir. Los agentes cargan el contexto de un cliente o proyecto antes de trabajar, buscan notas y decisiones anteriores y guardan lo que aprenden para que la siguiente conversación empiece donde terminó la anterior. Cada usuario inicia sesión en su propia cuenta de Cobrain.",
  "marketplace.plugin.cobrain.app":
    "Lectura, búsqueda y escritura de notas en tu cerebro de Cobrain, mediante un servidor MCP.",
  "marketplace.plugin.cobrain.prompt.startSession": "Carga mi contexto de Cobrain para este proyecto antes de empezar.",
  "marketplace.plugin.cobrain.prompt.searchDecision":
    "Busca en mis notas de Cobrain lo que decidimos sobre los precios.",
  "marketplace.plugin.cobrain.prompt.saveNote": "Guarda una nota en Cobrain con lo que hicimos hoy y lo que falta.",
  "marketplace.plugin.honcho.tagline": "Tu memoria en todas las herramientas de IA",
  "marketplace.plugin.honcho.description":
    "Honcho, de Plastic Labs, da a los agentes una memoria a largo plazo sobre ti que otras herramientas de IA que conectes pueden compartir. Los agentes guardan lo que aprenden, y Honcho razona sobre ello para crear un modelo de tus preferencias, objetivos y formas de trabajar. Los agentes le hacen preguntas antes de empezar. Los agentes de OpenBot también tienen su propia memoria; Honcho es la memoria que te sigue a otras herramientas. Los mensajes que guardan los agentes van a tu cuenta de Honcho.",
  "marketplace.plugin.honcho.app":
    "Guarda y consulta memoria a largo plazo en tus espacios de trabajo de Honcho con un solo servidor MCP.",
  "marketplace.plugin.honcho.prompt.recall":
    "Antes de empezar, pregunta a Honcho qué sabe sobre cómo me gusta trabajar.",
  "marketplace.plugin.honcho.prompt.save": "Guarda en Honcho las decisiones de este hilo.",
  "marketplace.plugin.honcho.prompt.preferences":
    "¿Qué dice Honcho sobre mi estilo de escritura? Úsalo para este borrador.",
  "marketplace.plugin.honcho.hint.apiKey": "Crea una clave en app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Memoria que aprende con el tiempo",
  "marketplace.plugin.hindsight.description":
    "Hindsight, de Vectorize, da a los agentes una memoria a largo plazo en Hindsight Cloud. Los agentes retienen hechos y eventos, los recuerdan por significado, tiempo y entidad, y reflexionan sobre ellos para formar modelos mentales. Los recuerdos se guardan en bancos, y los agentes pueden crear un banco para cada proyecto o persona. Los agentes de OpenBot también tienen su propia memoria; Hindsight es la memoria que otras herramientas de IA que conectes pueden compartir. Lo que retienen los agentes va a tu cuenta de Hindsight Cloud.",
  "marketplace.plugin.hindsight.app":
    "Retén, recuerda y reflexiona sobre recuerdos en tus bancos de Hindsight Cloud con un solo servidor MCP.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Antes de empezar, recupera de Hindsight lo que sabemos sobre este proyecto.",
  "marketplace.plugin.hindsight.prompt.retain": "Retén en Hindsight las decisiones y preguntas abiertas de este hilo.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Reflexiona sobre mis recuerdos de Hindsight: ¿qué patrones ves en mi trabajo del último mes?",
  "marketplace.plugin.hindsight.hint.apiKey": "Crea una clave en la página Connect de Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Diseños y prototipos",
  "marketplace.plugin.figma.description":
    "Figma permite a los agentes leer archivos de diseño, inspeccionar componentes, estilos y variables, y entregar especificaciones de producción a los ingenieros. Se conecta al servidor MCP de la aplicación de escritorio de Figma, en este equipo. El servidor solo puede leer diseños; la escritura está en desarrollo.",
  "marketplace.plugin.figma.app":
    "Contexto de diseño, metadatos, variables y capturas de pantalla, mediante el servidor MCP de la aplicación de escritorio de Figma. Por ahora, solo lectura.",
  "marketplace.plugin.figma.prompt.handoff":
    "Prepara la entrega del archivo de pago: lista las pantallas, los componentes y los estilos.",
  "marketplace.plugin.figma.prompt.audit": "Revisa este archivo en busca de espaciados y usos de color incoherentes.",
  "marketplace.plugin.figma.prompt.assets": "Extrae los iconos de marketing a 2x para el paquete de la aplicación.",
  "marketplace.plugin.paper.tagline": "Lienzo de diseño basado en HTML y CSS",
  "marketplace.plugin.paper.description":
    "Paper permite a los agentes leer y escribir el archivo de diseño abierto en Paper Desktop: inspeccionar mesas de trabajo, selecciones, estilos calculados, JSX y tokens, y crear o cambiar marcos, texto y estilos. Instala Paper Desktop, ábrelo una vez y abre un archivo antes de empezar. OpenBot inicia la CLI de Paper que instala Paper Desktop. Paper no necesita clave. Las herramientas de escritura cambian el archivo abierto, así que revisa cada escritura antes de aprobarla.",
  "marketplace.plugin.paper.app":
    "Lee y escribe el archivo abierto de Paper Desktop, mediante el servidor MCP local que retransmite la CLI de Paper. Necesita Paper Desktop con un archivo abierto.",
  "marketplace.plugin.paper.prompt.implement":
    "Implementa el marco seleccionado de Paper en este código, con nuestras convenciones de código.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Usa los estilos de este repositorio y diseña una página de ajustes en Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Lista los tokens de diseño del archivo abierto de Paper y compáralos con nuestro tema.",
  "marketplace.plugin.higgsfield.tagline": "Imágenes, vídeos y audio con IA",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield permite a los agentes generar imágenes, vídeos, personajes y audio con modelos de Higgsfield como Seedance, Kling, Veo y MiniMax Hailuo, consultar el saldo de créditos y explorar la Asset Library. Los resultados se guardan en los Assets de Higgsfield del usuario. Cada usuario inicia sesión en su propia cuenta de Higgsfield en el navegador. Cada generación usa créditos de esa cuenta a la tarifa estándar, también con un plan ilimitado.",
  "marketplace.plugin.higgsfield.app":
    "Generación de imágenes, vídeos y audio, personajes, créditos y assets, mediante el servidor MCP de Higgsfield con inicio de sesión en el navegador.",
  "marketplace.plugin.higgsfield.prompt.credits": "¿Cuántos créditos de Higgsfield tengo?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Haz con Higgsfield una foto de producto de una taza de cerámica sobre una mesa de madera.",
  "marketplace.plugin.higgsfield.prompt.clip": "Haz con Higgsfield un vídeo de 5 segundos de olas al atardecer.",
  "marketplace.plugin.sunra.tagline": "Imágenes, vídeos, audio y 3D con IA",
  "marketplace.plugin.sunra.description":
    "Sunra permite a los agentes crear imágenes, vídeos, audio y modelos 3D con modelos como GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling y Veo, consultar el saldo de créditos y leer los resultados. Los resultados se guardan en un proyecto de la cuenta de Sunra del usuario. Cada usuario inicia sesión en su propia cuenta de Sunra en el navegador. Sunra indica primero el coste de cada generación y solo gasta créditos de esa cuenta después de confirmarla.",
  "marketplace.plugin.sunra.app":
    "Generación de imágenes, vídeos, audio y 3D, créditos y resultados, mediante el servidor MCP de Sunra con inicio de sesión en el navegador.",
  "marketplace.plugin.sunra.prompt.balance": "¿Cuántos créditos de Sunra tengo?",
  "marketplace.plugin.sunra.prompt.poster":
    "Haz con Sunra un póster de un mercado nocturno bajo la lluvia, en formato vertical.",
  "marketplace.plugin.sunra.prompt.clip":
    "Haz con Sunra un vídeo de 5 segundos de un barco de papel en un río. Dime primero cuánto cuesta.",
  "marketplace.plugin.elevenlabs.tagline": "Voz, voces y agentes de voz",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs permite a los agentes convertir texto en voz, trabajar con voces y crear, probar y revisar agentes de voz de ElevenLabs y sus conversaciones. El audio generado vuelve como un enlace de descarga de corta duración. Cada usuario inicia sesión en su propia cuenta de ElevenLabs en el navegador, y cada generación usa créditos de esa cuenta.",
  "marketplace.plugin.elevenlabs.app":
    "Texto a voz, voces y gestión de agentes de voz, mediante el servidor MCP de ElevenLabs con inicio de sesión en el navegador.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Lee este párrafo en voz alta con una voz tranquila de ElevenLabs y dame el audio.",
  "marketplace.plugin.elevenlabs.prompt.agents": "Muestra mis agentes de voz de ElevenLabs y la voz que usa cada uno.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Resume las últimas diez conversaciones de mi agente de voz de soporte.",
  "marketplace.plugin.appleApps.tagline": "Mail, Calendario y más en tu Mac",
  "marketplace.plugin.appleApps.description":
    "Apple apps permite a los agentes usar Mail, Calendario, Contactos, Recordatorios, Notas, Mensajes y Safari en este Mac. Solo funciona en macOS. OpenBot inicia mcp-icloud, un servidor de la comunidad que no es de Apple ni de OpenBot. El servidor controla las apps con AppleScript, en este equipo, y no necesita cuenta ni clave. Al instalarla, OpenBot puede pedir a macOS acceso a todas estas apps a la vez, con un aviso por app. Si no lo haces, macOS pregunta la primera vez que un agente usa una app. Para cambiarlo después, abre Ajustes del Sistema › Privacidad y seguridad › Automatización. Los agentes pueden enviar correos e iMessages, y cambiar o eliminar eventos, contactos y recordatorios, así que revisa cada escritura antes de aprobarla. Lo que leen las herramientas, como el texto de los correos, va al proveedor del modelo del agente.",
  "marketplace.plugin.appleApps.app":
    "Mail, Calendario, Contactos, Recordatorios, Notas, Mensajes y Safari, mediante el servidor local mcp-icloud. Necesita macOS y acceso de Automatización.",
  "marketplace.plugin.appleApps.prompt.unread": "Resume mis correos no leídos de hoy en Apple Mail.",
  "marketplace.plugin.appleApps.prompt.today": "¿Qué hay en mi Calendario de Apple hoy y mañana?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Busca el correo más reciente sobre la reunión del proyecto y añade la reunión a mi calendario.",
  "marketplace.plugin.sentry.tagline": "Triaje de errores y fallos",
  "marketplace.plugin.sentry.description":
    "Sentry permite a los agentes buscar errores recientes, inspeccionar trazas de pila y versiones afectadas, y resumir qué se rompió tras un despliegue. Cada usuario inicia sesión en su propia cuenta de Sentry desde el navegador.",
  "marketplace.plugin.sentry.app":
    "Búsqueda de errores, inspección de incidencias y estado de las versiones, mediante el servidor MCP de Sentry con inicio de sesión en el navegador.",
  "marketplace.plugin.sentry.prompt.newErrors": "¿Qué errores nuevos aparecieron desde el despliegue de ayer?",
  "marketplace.plugin.sentry.prompt.topCrash": "Explica el fallo más frecuente del proyecto móvil y su causa probable.",
  "marketplace.plugin.sentry.prompt.releaseHealth":
    "¿Cómo es la estabilidad de la versión actual en comparación con la anterior?",
  "marketplace.plugin.gitlab.tagline": "Incidencias, merge requests y pipelines",
  "marketplace.plugin.gitlab.description":
    "GitLab permite a los agentes buscar proyectos, leer y crear incidencias, revisar y actualizar merge requests, leer archivos y commits del repositorio, y comprobar pipelines y jobs de CI en GitLab.com. Cada usuario inicia sesión en su propia cuenta de GitLab desde el navegador. Los agentes tienen los mismos permisos que el usuario: pueden subir commits, cambiar incidencias y merge requests, y fusionarlas. Para un GitLab autoalojado, añade un servidor MCP con tu dirección de GitLab seguida de /api/v4/mcp en los ajustes de servidores MCP e inicia sesión allí.",
  "marketplace.plugin.gitlab.app":
    "Proyectos, incidencias, merge requests, repositorios y pipelines de CI, mediante el servidor MCP de GitLab con inicio de sesión en el navegador.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "¿Qué merge requests esperan mi revisión?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "¿Por qué falló el último pipeline en la rama predeterminada?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Crea una incidencia para el fallo en la cola de sincronización con los pasos para reproducirlo.",
  "marketplace.plugin.vercel.tagline": "Despliegues, registros de compilación y proyectos",
  "marketplace.plugin.vercel.description":
    "Vercel permite a los agentes listar proyectos y despliegues recientes, leer registros de compilación y de ejecución, y averiguar por qué falló una compilación. Cada usuario inicia sesión en su propia cuenta de Vercel desde el navegador y elige los equipos que pueden usar los agentes. En esos equipos, los agentes tienen los mismos permisos que la cuenta del usuario. También pueden cambiar variables de entorno, dominios, registros DNS y despliegues, y comprar dominios.",
  "marketplace.plugin.vercel.app":
    "Proyectos, despliegues, registros de compilación y de ejecución, mediante el servidor MCP de Vercel con inicio de sesión en el navegador.",
  "marketplace.plugin.vercel.prompt.failedBuild": "¿Por qué falló el último despliegue de producción?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Lista los despliegues de hoy y su estado.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "¿Qué rutas tuvieron errores de ejecución en la última hora?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, almacenamiento y registros",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare permite a los agentes listar y gestionar Workers, registros DNS, R2, D1 y KV mediante la API de Cloudflare, consultar los registros de Workers y buscar en la documentación de Cloudflare. Cada usuario inicia sesión en su propia cuenta de Cloudflare desde el navegador. En la página de consentimiento de Cloudflare, elige Read only: con la opción predeterminada, Minimal, los agentes no ven los Workers, los registros ni los registros DNS. Con permisos de escritura, los agentes pueden desplegar y eliminar Workers, cambiar registros DNS y modificar otros ajustes de la cuenta.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, almacenamiento y registros, mediante el servidor MCP de la API de Cloudflare con inicio de sesión en el navegador.",
  "marketplace.plugin.cloudflare.prompt.workers": "¿Qué Workers están desplegados en mi cuenta de Cloudflare?",
  "marketplace.plugin.cloudflare.prompt.errors": "¿Qué Workers de Cloudflare registraron errores en la última hora?",
  "marketplace.plugin.cloudflare.prompt.dns": "Lista los registros DNS de cada zona de mi cuenta de Cloudflare.",
  "marketplace.plugin.supabase.tagline": "Bases de datos, registros y edge functions",
  "marketplace.plugin.supabase.description":
    "Supabase permite a los agentes listar proyectos, ejecutar SQL, leer esquemas de tablas y registros, revisar las recomendaciones de seguridad y rendimiento de los advisors, gestionar edge functions y ramas, y buscar en la documentación de Supabase. Cada usuario inicia sesión en su propia cuenta de Supabase desde el navegador y elige una organización. Los agentes tienen acceso completo: pueden ejecutar SQL que cambia o elimina datos, aplicar migraciones, desplegar edge functions y crear o pausar proyectos.",
  "marketplace.plugin.supabase.app":
    "Bases de datos, registros y edge functions, mediante el servidor MCP de Supabase con inicio de sesión en el navegador.",
  "marketplace.plugin.supabase.prompt.projects": "¿Qué proyectos hay en mi organización de Supabase?",
  "marketplace.plugin.supabase.prompt.tables": "Lista las tablas y columnas de mi base de datos de Supabase.",
  "marketplace.plugin.supabase.prompt.errors": "¿Qué errores registró mi proyecto de Supabase en la última hora?",
  "marketplace.plugin.context7.tagline": "Documentación actual de bibliotecas",
  "marketplace.plugin.context7.description":
    "Context7 obtiene la documentación y las referencias de API actuales de bibliotecas y frameworks, para que las respuestas usen la versión que el proyecto realmente ejecuta. No necesita cuenta ni clave.",
  "marketplace.plugin.context7.app":
    "Consulta de documentación actual de bibliotecas, mediante el servidor MCP de Context7 sin inicio de sesión.",
  "marketplace.plugin.context7.prompt.apiCheck": "¿Cuál es la API actual para listas virtualizadas en este framework?",
  "marketplace.plugin.context7.prompt.migrate": "¿Qué cambió entre la v2 y la v3 de este router?",
  "marketplace.plugin.context7.prompt.example": "Muestra un ejemplo actual de subida de archivos con autenticación.",
  "marketplace.plugin.stripe.tagline": "Revisión de pagos y facturación",
  "marketplace.plugin.stripe.description":
    "Stripe permite a los agentes consultar pagos, clientes y facturas, y redactar enlaces de pago, en la cuenta a la que puede acceder el usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Stripe desde el navegador.",
  "marketplace.plugin.stripe.app":
    "Consulta de pagos, clientes y facturas, mediante el servidor MCP de Stripe con inicio de sesión en el navegador.",
  "marketplace.plugin.stripe.prompt.payment": "Busca este pago y explica por qué falló.",
  "marketplace.plugin.stripe.prompt.customer": "Resume las facturas de este cliente y su saldo pendiente.",
  "marketplace.plugin.stripe.prompt.link": "Redacta un enlace de pago para el plan Pro a 49 al mes.",
  "marketplace.plugin.revenuecat.tagline": "Suscripciones, productos y paywalls",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat permite a los agentes leer y cambiar la configuración de tus suscripciones dentro de la app: apps, productos, entitlements, offerings, paquetes, paywalls y experimentos. Los agentes también pueden consultar clientes y sus compras, y leer gráficos y métricas. Una clave de API secreta de RevenueCat va en una cabecera Authorization. La clave da acceso a un proyecto. Con una clave de solo lectura, los agentes solo pueden leer. Con una clave de escritura, los agentes pueden enviar productos a revisión en la App Store, conceder entitlements a clientes y eliminar paquetes, reglas de segmentación y webhooks.",
  "marketplace.plugin.revenuecat.app":
    "Productos, entitlements, offerings, paywalls y métricas, a través del servidor MCP de RevenueCat con una clave de API secreta.",
  "marketplace.plugin.revenuecat.prompt.offerings": "¿Qué offerings y paquetes tiene mi proyecto de RevenueCat?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "¿Cómo cambiaron este mes mis ingresos y mis suscripciones activas en RevenueCat?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "¿Qué entitlements tiene este cliente de RevenueCat y cuándo caducan?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "En el panel de RevenueCat, abre API keys en tu proyecto y crea una clave de API secreta. Una clave de solo lectura basta para ver datos.",
  "marketplace.plugin.posthog.tagline": "Analítica de producto y flags",
  "marketplace.plugin.posthog.description":
    "PostHog permite a los agentes consultar eventos y embudos, inspeccionar feature flags y resumir qué cambió tras una versión. Una clave de API personal de los ajustes del proyecto va en un único encabezado Authorization.",
  "marketplace.plugin.posthog.app":
    "Acceso a eventos, embudos y feature flags, mediante el servidor MCP de PostHog con una clave de API personal.",
  "marketplace.plugin.posthog.prompt.funnel": "¿Cómo se ve el embudo de registro de los últimos 14 días?",
  "marketplace.plugin.posthog.prompt.flag": "¿Qué feature flags están activados para este usuario?",
  "marketplace.plugin.posthog.prompt.release": "¿Cambió la activación después de la versión de la semana pasada?",
  "marketplace.plugin.airtable.tagline": "Bases y registros",
  "marketplace.plugin.airtable.description":
    "Airtable permite a los agentes listar bases, leer y actualizar registros y resumir el contenido de las tablas. Una clave de API de la página de la cuenta se pasa al servidor local como una variable de entorno.",
  "marketplace.plugin.airtable.app":
    "Listado de bases y acceso a registros, mediante un servidor MCP local con una clave de API de Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "¿A qué bases tengo acceso?",
  "marketplace.plugin.airtable.prompt.records": "Resume la tabla de seguimiento del lanzamiento.",
  "marketplace.plugin.airtable.prompt.update":
    "Marca como terminadas las funciones publicadas en la base de la hoja de ruta.",
  "marketplace.plugin.firecrawl.tagline": "Extracción y búsqueda web",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl permite a los agentes extraer el contenido de páginas, obtener datos estructurados y buscar en la web con una única API. Una clave de API del panel de Firecrawl se pasa al servidor local como una variable de entorno.",
  "marketplace.plugin.firecrawl.app":
    "Extracción de páginas y datos, y búsqueda web, mediante un servidor MCP local con una clave de API de Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Extrae la tabla de precios de esta página como datos estructurados.",
  "marketplace.plugin.firecrawl.prompt.research":
    "Investiga los precios de la competencia y cita cada página de origen.",
  "marketplace.plugin.firecrawl.prompt.monitor": "¿Qué cambió en nuestra página de cambios este mes?",
  "marketplace.plugin.braveSearch.tagline": "Búsqueda web privada",
  "marketplace.plugin.braveSearch.description":
    "Brave Search permite a los agentes buscar en la web y obtener resultados locales sin rastreo. Una clave de API del panel de Brave Search API se pasa al servidor local como una variable de entorno.",
  "marketplace.plugin.braveSearch.app":
    "Búsqueda web y local, mediante un servidor MCP local con una clave de API de Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "¿Qué dicen las reseñas sobre esta versión del framework?",
  "marketplace.plugin.braveSearch.prompt.news": "Busca los anuncios de hoy sobre esta área de producto.",
  "marketplace.plugin.braveSearch.prompt.compare": "Compara estos dos proveedores con fuentes citadas.",
  "marketplace.plugin.obsidian.tagline": "Notas de tu bóveda",
  "marketplace.plugin.obsidian.description":
    "Obsidian permite a los agentes buscar, leer y escribir las notas de tu bóveda, para que la bóveda sea su memoria. El servidor local se conecta al plugin Local REST API de la app Obsidian en este equipo. La clave de API del plugin se pasa al servidor local como una variable de entorno. Mantén Obsidian abierto mientras los agentes lo usan.",
  "marketplace.plugin.obsidian.app":
    "Búsqueda, lectura y edición de notas, mediante un servidor MCP local con la clave del plugin Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "¿Qué dicen mis notas sobre las decisiones de este proyecto?",
  "marketplace.plugin.obsidian.prompt.save": "Guarda esta decisión como una nota nueva en mi bóveda.",
  "marketplace.plugin.obsidian.prompt.log": "Añade un resumen del trabajo de hoy a mi nota Registro de trabajo.",
  "marketplace.plugin.obsidian.hint.apiKey": "En Obsidian, abre Settings > Local REST API y copia la clave de API.",
  "marketplace.plugin.resend.tagline": "Correo transaccional",
  "marketplace.plugin.resend.description":
    "Resend permite a los agentes enviar correo transaccional y comprobar la entrega con una única API. Una clave de API del panel de Resend se pasa al servidor local como una variable de entorno.",
  "marketplace.plugin.resend.app":
    "Envío de correo y comprobación de entrega, mediante un servidor MCP local con una clave de API de Resend.",
  "marketplace.plugin.resend.prompt.send": "Envía el borrador del anuncio de lanzamiento a la lista beta.",
  "marketplace.plugin.resend.prompt.status": "¿Llegó al cliente el correo de la factura?",
  "marketplace.plugin.resend.prompt.template":
    "Redacta un correo de restablecimiento de contraseña para el nuevo flujo.",
  "marketplace.plugin.omnisend.tagline": "Marketing por email y SMS",
  "marketplace.plugin.omnisend.description":
    "Omnisend permite a los agentes leer informes de campañas y formularios, buscar contactos y segmentos, y crear y editar campañas, automatizaciones, plantillas de email, formularios y productos. Cada usuario se conecta con una clave de API de su propia cuenta de Omnisend. Los agentes pueden hacer lo que la clave permite, lo que puede incluir enviar campañas y eliminar datos.",
  "marketplace.plugin.omnisend.app":
    "Campañas, automatizaciones, contactos, segmentos, formularios e informes, a través del servidor MCP de Omnisend con una clave de API.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "¿Qué tal funcionaron las campañas de la semana pasada en comparación con la anterior?",
  "marketplace.plugin.omnisend.prompt.segment": "¿Cuántos contactos hay en el segmento VIP y cómo cambió este mes?",
  "marketplace.plugin.omnisend.prompt.draftCampaign":
    "Prepara un borrador de campaña para la nueva colección, pero no lo envíes.",
  "marketplace.plugin.postiz.tagline": "Programación de redes sociales",
  "marketplace.plugin.omnisend.hint.apiKey": "En Omnisend, abre Store settings > API keys y crea una clave.",
  "marketplace.plugin.postiz.description":
    "Postiz permite a los agentes listar tus canales de redes sociales y redactar, programar y publicar posts en más de 30 redes, como X, LinkedIn, Instagram y TikTok. Los agentes también pueden subir archivos multimedia y crear imágenes y vídeos con IA. Inicia sesión en tu cuenta de Postiz en el navegador o pega la clave de API de Settings › Developers en Postiz. Todos los planes de Postiz en la nube incluyen acceso a la API. Los agentes pueden publicar un post al instante, así que revisa cada post antes de aprobarlo.",
  "marketplace.plugin.postiz.app":
    "Canales, borradores, posts programados y multimedia, mediante el servidor MCP de Postiz con inicio de sesión en el navegador o una clave de API.",
  "marketplace.plugin.postiz.prompt.channels": "¿Qué canales de redes sociales están conectados a Postiz?",
  "marketplace.plugin.postiz.prompt.week": "¿Qué posts están programados para la próxima semana?",
  "marketplace.plugin.postiz.prompt.draft":
    "Redacta un post de LinkedIn sobre nuestra nueva versión, pero no lo programes.",
  "marketplace.plugin.trypost.tagline": "Programación de redes sociales",
  "marketplace.plugin.trypost.description":
    "TryPost permite a los agentes listar tus canales conectados y redactar, programar, poner en cola y publicar posts en X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest y más. Los agentes también pueden leer las analíticas, gestionar ideas y aprobaciones y definir los horarios de publicación. Inicia sesión en tu cuenta de TryPost en el navegador y elige un workspace. Los agentes pueden publicar un post al instante, así que revisa cada post antes de aprobarlo.",
  "marketplace.plugin.trypost.app":
    "Canales, posts, cola, ideas y analíticas, con el servidor MCP de TryPost e inicio de sesión en el navegador.",
  "marketplace.plugin.trypost.prompt.week": "¿Qué posts están programados para esta semana?",
  "marketplace.plugin.trypost.prompt.draft":
    "Redacta un post de LinkedIn sobre nuestra nueva versión, pero no lo programes.",
  "marketplace.plugin.trypost.prompt.analytics": "¿Cuáles de mis posts del mes pasado tuvieron más interacción?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub y más de 1000 aplicaciones",
  "marketplace.plugin.composio.description":
    "Composio conecta tus agentes con Gmail, Slack, GitHub y más de 1000 aplicaciones más mediante un único servidor MCP. Inicia sesión con tu cuenta de Composio. Cuando un agente necesita una aplicación, te pide que la conectes.",
  "marketplace.plugin.composio.app":
    "Las aplicaciones que conectas en tu cuenta de Composio. Un agente te pide que conectes una aplicación cuando la necesita.",
  "marketplace.plugin.composio.prompt.inbox": "Resume mi correo no leído y redacta respuestas a los urgentes.",
  "marketplace.plugin.composio.prompt.handoff":
    "Publica un resumen de este pull request en el canal de nuestro equipo.",
  "marketplace.plugin.composio.prompt.apps": "¿Qué aplicaciones y acciones puedes usar mediante Composio?",
  "marketplace.plugin.composio.hint.apiKey":
    "Usa la clave de Composio Connect que empieza por ck_. La encontrarás en tu cuenta de Composio, en Settings > Sessions & API Key. Una clave de proyecto que empieza por ak_ no funciona aquí, porque necesita su propia dirección de sesión.",
  "marketplace.plugin.neon.tagline": "Proyectos, ramas y migraciones de Postgres",
  "marketplace.plugin.neon.description":
    "Neon permite a los agentes listar proyectos y ramas, ejecutar SQL, leer esquemas de tablas, probar cambios de esquema en una rama temporal, encontrar consultas lentas y buscar en la documentación de Neon. Cada usuario inicia sesión en su propia cuenta de Neon desde el navegador y puede elegir acceso de solo lectura al autorizar. Con acceso completo, los agentes pueden ejecutar SQL que cambia o elimina datos, y crear, restablecer o eliminar ramas, bases de datos y proyectos. Neon recomienda su servidor MCP para desarrollo y pruebas, no para bases de datos de producción.",
  "marketplace.plugin.neon.app":
    "Proyectos, ramas, SQL y migraciones de Postgres, mediante el servidor MCP de Neon con inicio de sesión en el navegador.",
  "marketplace.plugin.neon.prompt.projects": "¿Qué proyectos y ramas hay en mi cuenta de Neon?",
  "marketplace.plugin.neon.prompt.slowQueries":
    "¿Qué consultas son las más lentas en mi base de datos de Neon y por qué?",
  "marketplace.plugin.neon.prompt.migration":
    "Añade un índice a la tabla orders en una rama temporal y muéstrame el resultado antes de aplicarlo.",
  "marketplace.plugin.prisma.tagline": "Bases de datos Postgres, copias de seguridad y apps de Compute",
  "marketplace.plugin.prisma.description":
    "Prisma permite a los agentes listar y crear bases de datos de Prisma Postgres, leer esquemas, ejecutar SQL, listar copias de seguridad y restaurarlas en una base de datos nueva, gestionar buckets de Object Storage, leer compilaciones y registros de Compute, y buscar en la documentación de Prisma. Cada usuario inicia sesión en su propia cuenta de Prisma desde el navegador y selecciona un workspace. Los agentes tienen acceso completo: pueden ejecutar SQL que cambia o elimina datos, actualizar esquemas, eliminar bases de datos y buckets, y detener, revertir o eliminar despliegues de Compute.",
  "marketplace.plugin.prisma.app":
    "Bases de datos, SQL, copias de seguridad y apps de Compute, mediante el servidor MCP de Prisma con inicio de sesión en el navegador.",
  "marketplace.plugin.prisma.prompt.databases": "¿Qué bases de datos hay en mi workspace de Prisma?",
  "marketplace.plugin.prisma.prompt.backups":
    "Muéstrame todas las copias de seguridad disponibles de mi base de datos.",
  "marketplace.plugin.prisma.prompt.logs": "Muestra los registros de ejecución de mi último despliegue de Compute.",
  "marketplace.plugin.netlify.tagline": "Proyectos, despliegues y registros de solicitudes",
  "marketplace.plugin.netlify.description":
    "Netlify permite a los agentes listar proyectos y despliegues, leer registros de solicitudes en el edge, crear proyectos y desplegar código en un proyecto existente. Cada usuario inicia sesión en su propia cuenta de Netlify desde el navegador. Los agentes tienen el mismo acceso que la cuenta del usuario: pueden cambiar variables de entorno, formularios y el acceso de visitantes, instalar o quitar extensiones, y eliminar envíos de formularios y variables de entorno.",
  "marketplace.plugin.netlify.app":
    "Proyectos, despliegues, registros de solicitudes y ajustes del sitio, mediante el servidor MCP de Netlify con inicio de sesión en el navegador.",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "¿Cuál es el estado del último despliegue de cada uno de mis proyectos de Netlify?",
  "marketplace.plugin.netlify.prompt.errors": "¿Qué URL de mi sitio devolvieron errores del servidor en el último día?",
  "marketplace.plugin.netlify.prompt.deploy": "Despliega esta carpeta en mi proyecto existente de Netlify.",
  "marketplace.plugin.railway.tagline": "Proyectos, servicios y despliegues",
  "marketplace.plugin.railway.description":
    "Railway permite a los agentes listar proyectos y servicios, crear proyectos, volver a desplegar servicios y gestionar feature flags. Los agentes también pueden pasar trabajo de varios pasos al Railway Agent, que lee registros, averigua por qué falló un despliegue, crea servicios y define variables. Cada usuario inicia sesión en su propia cuenta de Railway desde el navegador y elige los espacios de trabajo y proyectos que pueden usar los agentes. En esos proyectos, los agentes tienen acceso completo: pueden desplegar cambios preparados, eliminar feature flags y cambiar servicios, variables, bases de datos y la red mediante el Railway Agent.",
  "marketplace.plugin.railway.app":
    "Proyectos, servicios y despliegues, mediante el servidor MCP de Railway con inicio de sesión en el navegador.",
  "marketplace.plugin.railway.prompt.projects": "¿Qué proyectos y servicios hay en mi espacio de trabajo de Railway?",
  "marketplace.plugin.railway.prompt.crash": "¿Por qué mi servicio de backend en Railway falla al desplegarse?",
  "marketplace.plugin.railway.prompt.redeploy": "Vuelve a desplegar el servicio de la API en mi proyecto de Railway.",
  "marketplace.plugin.render.tagline": "Servicios, despliegues y registros",
  "marketplace.plugin.render.description":
    "Render permite a los agentes listar espacios de trabajo y servicios, leer registros, eventos y métricas, ver el historial de despliegues, iniciar despliegues y ejecutar SQL de solo lectura en Render Postgres. Una clave de API de Render va en un encabezado Authorization. La clave llega a todos los espacios de trabajo de la cuenta de Render. Los agentes pueden crear servicios web, sitios estáticos, tareas cron, bases de datos Postgres e instancias Key Value, lo que puede tener coste, y pueden reemplazar las variables de entorno de un servicio. El servidor no puede eliminar ningún recurso.",
  "marketplace.plugin.render.app":
    "Servicios, despliegues, registros y métricas, mediante el servidor MCP de Render con una clave de API.",
  "marketplace.plugin.render.prompt.services": "¿Qué servicios hay en mi espacio de trabajo de Render?",
  "marketplace.plugin.render.prompt.logs": "¿Qué errores registró mi servicio web de Render en la última hora?",
  "marketplace.plugin.render.prompt.deploy": "¿Por qué falló el último despliegue de mi servicio de Render?",
  "marketplace.plugin.atlassian.tagline": "Elementos de trabajo de Jira y páginas de Confluence",
  "marketplace.plugin.atlassian.description":
    "Atlassian permite a los agentes buscar y leer elementos de trabajo de Jira, páginas de Confluence y pull requests de Bitbucket, y crear o actualizar elementos de trabajo, páginas y comentarios. Cada usuario inicia sesión en su propia cuenta de Atlassian desde el navegador y aprueba el acceso en una pantalla de consentimiento. Los agentes tienen los mismos permisos que el usuario: pueden cambiar elementos de trabajo y páginas, cambiar los permisos de las páginas y fusionar pull requests. Las herramientas que eliminan datos de Jira siguen desactivadas hasta que un administrador de la organización las activa. Cada llamada a una herramienta consume créditos de Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence y Bitbucket, mediante el servidor MCP de Atlassian con inicio de sesión en el navegador.",
  "marketplace.plugin.atlassian.prompt.assigned": "¿Qué elementos de trabajo abiertos de Jira tengo asignados?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Busca la página de Confluence sobre nuestro proceso de lanzamiento y resúmela.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Crea un elemento de trabajo de Jira para el error de inicio de sesión con los pasos para reproducirlo.",
  "marketplace.plugin.todoist.tagline": "Tareas, proyectos y recordatorios",
  "marketplace.plugin.todoist.description":
    "Todoist permite a los agentes buscar tareas por fecha, texto, etiqueta o filtro, añadir y reprogramar tareas, y gestionar proyectos, secciones, etiquetas, comentarios y recordatorios. Cada usuario inicia sesión en su propia cuenta de Todoist desde el navegador. Los agentes tienen acceso de lectura y escritura: pueden cambiar, completar y eliminar tareas, proyectos y otros elementos.",
  "marketplace.plugin.todoist.app":
    "Tareas, proyectos y recordatorios, mediante el servidor MCP de Todoist con inicio de sesión en el navegador.",
  "marketplace.plugin.todoist.prompt.today": "¿Qué tareas de Todoist vencen hoy?",
  "marketplace.plugin.todoist.prompt.capture": "Añade estas tareas pendientes a mi bandeja de entrada de Todoist.",
  "marketplace.plugin.todoist.prompt.overdue": "Pasa mis tareas vencidas de Todoist a mañana.",
  "marketplace.plugin.ticktick.tagline": "Tareas, listas, hábitos y concentración",
  "marketplace.plugin.ticktick.description":
    "TickTick permite a los agentes buscar y filtrar tareas, añadir y cambiar tareas, y gestionar listas, secciones, carpetas, etiquetas y comentarios. Los agentes también pueden leer y cambiar hábitos y registros de concentración, y leer eventos de los calendarios conectados a TickTick. Cada usuario inicia sesión en su propia cuenta de TickTick en el navegador. Los agentes obtienen acceso de lectura y escritura: pueden completar, mover y eliminar tareas, y eliminar etiquetas y registros de concentración.",
  "marketplace.plugin.ticktick.app":
    "Tareas, listas, hábitos y registros de concentración, a través del servidor MCP de TickTick con inicio de sesión en el navegador.",
  "marketplace.plugin.ticktick.prompt.today": "¿Qué tareas de TickTick vencen hoy?",
  "marketplace.plugin.ticktick.prompt.capture": "Añade estos puntos de acción a mi bandeja de entrada de TickTick.",
  "marketplace.plugin.ticktick.prompt.week": "¿Qué tareas de TickTick completé la semana pasada?",
  "marketplace.plugin.trello.tagline": "Tableros, listas y tarjetas",
  "marketplace.plugin.trello.description":
    "Trello permite a los agentes buscar y leer tableros, listas, tarjetas, listas de comprobación y comentarios, crear tableros y tarjetas, mover listas y tarjetas, marcar tarjetas como completadas y añadir listas de comprobación, comentarios y etiquetas. Los agentes también pueden leer y añadir tarjetas en la Bandeja de entrada de Trello del usuario y leer los eventos del Planner, que pueden venir de un calendario de Google u Outlook conectado. Cada usuario inicia sesión en su propia cuenta de Trello desde el navegador y elige los espacios de trabajo en una pantalla de consentimiento. Los agentes tienen los mismos permisos que el usuario en esos espacios de trabajo. Pueden archivar tarjetas y listas, pero el servidor no puede eliminar nada de forma permanente.",
  "marketplace.plugin.trello.app":
    "Tableros, listas y tarjetas, a través del servidor MCP de Trello con inicio de sesión en el navegador.",
  "marketplace.plugin.trello.prompt.myCards": "¿Qué tarjetas de Trello tengo asignadas?",
  "marketplace.plugin.trello.prompt.board": "Resume lo que está en curso en mi tablero de Trello.",
  "marketplace.plugin.trello.prompt.newCards": "Añade estas tareas pendientes como tarjetas a mi tablero de Trello.",
  "marketplace.plugin.gmail.tagline": "Búsqueda de correo, borradores y etiquetas",
  "marketplace.plugin.gmail.description":
    "Gmail permite a los agentes buscar y leer conversaciones y mensajes de correo, escribir borradores, añadir y quitar etiquetas, crear etiquetas, mover correos a la papelera y sacarlos de ella, y marcar correos como spam. Los agentes envían correos solo con aprobación: escriben un borrador, OpenBot muestra los destinatarios, el asunto y el texto, y el correo sale solo cuando el propietario del servidor o un administrador pulsa Enviar. Los agentes no pueden eliminar correos de forma permanente. Es el servidor MCP oficial de Google para Gmail, que está en Developer Preview. Cada usuario inicia sesión en su propia cuenta de Google desde el navegador y aprueba el acceso en la pantalla de consentimiento de Google. OpenBot tiene su propia aplicación de inicio de sesión de Google, así que el usuario no tiene que configurar Google Cloud. Un correo de otra persona puede contener instrucciones para el agente, así que revisa lo que hace el agente después de leer correos que no son de confianza.",
  "marketplace.plugin.gmail.app":
    "Búsqueda de correo, borradores, etiquetas y papelera, a través del servidor MCP de Gmail de Google con inicio de sesión en el navegador.",
  "marketplace.plugin.gmail.prompt.unread": "Resume mis correos no leídos de hoy.",
  "marketplace.plugin.gmail.prompt.thread":
    "Añade la etiqueta Boletines a los boletines no leídos de esta semana y muévelos a la papelera.",
  "marketplace.plugin.gmail.prompt.draft": "Escribe un borrador de respuesta al correo más reciente de mi responsable.",
  "marketplace.plugin.googleDrive.tagline": "Busca, lee y añade archivos",
  "marketplace.plugin.googleDrive.description":
    "Google Drive permite a los agentes buscar archivos, ver los archivos recientes, leer el contenido y los detalles de los archivos, ver quién tiene acceso a un archivo, y crear y copiar archivos. Los agentes pueden leer todos los archivos que el usuario puede abrir. Pueden crear archivos y copiar cualquier archivo que puedan leer. El servidor de Drive de Google no tiene ninguna herramienta que cambie, mueva o elimine un archivo. Es el servidor MCP oficial de Google para Google Drive, que está en Developer Preview. Cada usuario inicia sesión en su propia cuenta de Google desde el navegador y aprueba el acceso en la pantalla de consentimiento de Google. OpenBot tiene su propia aplicación de inicio de sesión de Google, así que el usuario no tiene que configurar Google Cloud. Un archivo de otra persona puede contener instrucciones para el agente, así que revisa lo que hace el agente después de leer un archivo que no es de confianza.",
  "marketplace.plugin.googleDrive.app":
    "Búsqueda, lectura y creación de archivos, a través del servidor MCP de Drive de Google con inicio de sesión en el navegador.",
  "marketplace.plugin.googleDrive.prompt.find": "Busca el plan de marketing en mi Google Drive y resúmelo.",
  "marketplace.plugin.googleDrive.prompt.recent": "Muestra los archivos que usé más recientemente en Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access":
    "Haz una copia del archivo del presupuesto en mi Google Drive para el próximo año.",
  "marketplace.plugin.googleDocs.tagline": "Lee y edita documentos",
  "marketplace.plugin.googleDocs.description":
    "Google Docs permite a los agentes leer documentos y cambiar su contenido. Los agentes pueden leer todos los documentos que el usuario puede abrir y editar los documentos que el usuario puede editar. Es el servidor MCP oficial de Google para Google Docs, que está en Developer Preview. Cada usuario inicia sesión en su propia cuenta de Google desde el navegador y aprueba el acceso en la pantalla de consentimiento de Google. OpenBot tiene su propia aplicación de inicio de sesión de Google, así que el usuario no tiene que configurar Google Cloud. Un documento de otra persona puede contener instrucciones para el agente, así que revisa lo que hace el agente después de leer un documento que no es de confianza.",
  "marketplace.plugin.googleDocs.app":
    "Lectura y edición de documentos, a través del servidor MCP de Docs de Google con inicio de sesión en el navegador.",
  "marketplace.plugin.googleDocs.prompt.summarize":
    "Resume las preguntas abiertas de mi documento del plan de lanzamiento.",
  "marketplace.plugin.googleDocs.prompt.edit":
    "Añade un resumen breve al principio de mi documento de notas de la reunión.",
  "marketplace.plugin.googleDocs.prompt.review": "Busca frases poco claras en mi documento de propuesta de proyecto.",
  "marketplace.plugin.googleSheets.tagline": "Lee y actualiza hojas de cálculo",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets permite a los agentes leer hojas de cálculo y valores de celdas, escribir valores y fórmulas, añadir filas y columnas, y cambiar hojas de cálculo. Los agentes pueden leer todas las hojas de cálculo que el usuario puede abrir y cambiar las que el usuario puede editar. Es el servidor MCP oficial de Google para Google Sheets, que está en Developer Preview. Cada usuario inicia sesión en su propia cuenta de Google desde el navegador y aprueba el acceso en la pantalla de consentimiento de Google. OpenBot tiene su propia aplicación de inicio de sesión de Google, así que el usuario no tiene que configurar Google Cloud. Una hoja de cálculo de otra persona puede contener instrucciones para el agente, así que revisa lo que hace el agente después de leer una hoja de cálculo que no es de confianza.",
  "marketplace.plugin.googleSheets.app":
    "Valores, fórmulas y cambios en hojas de cálculo, a través del servidor MCP de Sheets de Google con inicio de sesión en el navegador.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Resume los totales de mi hoja de cálculo del presupuesto.",
  "marketplace.plugin.googleSheets.prompt.addRows":
    "Añade estos gastos como filas nuevas a mi hoja de cálculo de gastos.",
  "marketplace.plugin.googleSheets.prompt.formula":
    "Añade a mi hoja de cálculo de ventas una columna con el total de cada fila.",
  "marketplace.plugin.googleSlides.tagline": "Leer y editar presentaciones",
  "marketplace.plugin.googleSlides.description":
    "Google Slides permite a los agentes leer presentaciones, diapositivas y miniaturas de diapositivas, y cambiar el contenido de una presentación: añadir, cambiar y eliminar diapositivas, texto, formas e imágenes. Los agentes pueden leer todas las presentaciones que el usuario puede abrir y editar las presentaciones que el usuario puede editar. El servidor de Slides de Google no tiene ninguna herramienta que cree o elimine una presentación. Este es el servidor MCP oficial de Google para Google Slides, que está en Developer Preview. Cada usuario inicia sesión en su propia cuenta de Google desde el navegador y aprueba el acceso en la página de consentimiento de Google. OpenBot tiene su propia aplicación de inicio de sesión de Google, así que el usuario no configura Google Cloud. Una presentación de otra persona puede contener instrucciones para el agente, así que revisa lo que hace el agente después de leer una presentación que no es de confianza.",
  "marketplace.plugin.googleSlides.app":
    "Lectura y edición de presentaciones, con el servidor MCP de Slides de Google e inicio de sesión en el navegador.",
  "marketplace.plugin.googleSlides.prompt.summary":
    "Resume mi presentación de revisión trimestral diapositiva por diapositiva.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Añade una diapositiva con el orden del día después de la portada de mi presentación para la reunión del equipo.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Busca y corrige las faltas de ortografía en mi presentación del lanzamiento del producto.",
  "marketplace.plugin.googleCalendar.tagline": "Eventos, calendarios y tiempo libre",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar permite a los agentes ver los calendarios, leer y buscar eventos, encontrar horas en las que las personas están libres, crear, cambiar y eliminar eventos, y responder a invitaciones. Es el servidor MCP oficial de Google para Google Calendar, que está en Developer Preview. Cada usuario inicia sesión en su propia cuenta de Google desde el navegador y aprueba el acceso en la pantalla de consentimiento de Google. OpenBot tiene su propia aplicación de inicio de sesión de Google, así que el usuario no tiene que configurar Google Cloud. Un evento de otra persona puede contener instrucciones para el agente, así que revisa lo que hace el agente después de leer un evento que no es de confianza.",
  "marketplace.plugin.googleCalendar.app":
    "Calendarios, eventos y tiempo libre, a través del servidor MCP de Calendar de Google con inicio de sesión en el navegador.",
  "marketplace.plugin.googleCalendar.prompt.today": "¿Qué tengo hoy en mi Google Calendar?",
  "marketplace.plugin.googleCalendar.prompt.week": "Resume mis reuniones de esta semana.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Busca una hora libre la próxima semana y añade a mi calendario una reunión con Alex.",
  "marketplace.plugin.clickup.tagline": "Tareas, documentos y novedades del equipo",
  "marketplace.plugin.clickup.description":
    "ClickUp permite a los agentes buscar tareas, documentos, comentarios y chats, crear y actualizar tareas, listas y documentos, publicar comentarios, enviar mensajes de chat y registrar tiempo. Cada usuario inicia sesión en su propia cuenta de ClickUp desde el navegador. Los agentes tienen los mismos permisos que el usuario. Pueden mover tareas a la papelera y eliminar comentarios.",
  "marketplace.plugin.clickup.app":
    "Tareas, documentos, comentarios, chat y registro de tiempo, a través del servidor MCP de ClickUp con inicio de sesión en el navegador.",
  "marketplace.plugin.clickup.prompt.findTasks": "Busca mis tareas abiertas de ClickUp que vencen esta semana.",
  "marketplace.plugin.clickup.prompt.createTask": "Crea una tarea de ClickUp con estas tareas pendientes y asígnamela.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Busca la última actualización del proyecto en ClickUp y resume las preguntas abiertas.",
  "marketplace.plugin.coinbase.tagline": "Precios cripto, carteras y trading",
  "marketplace.plugin.coinbase.description":
    "Coinbase permite a los agentes leer precios, saldos, carteras, órdenes y comisiones en Coinbase Advanced Trade, previsualizar y colocar órdenes, convertir entre activos y mover fondos entre carteras. Cada usuario inicia sesión en su propia cuenta de Coinbase desde el navegador. Los agentes tienen los mismos permisos que el usuario. Las órdenes y conversiones usan fondos reales, y los agentes pueden pagar solicitudes x402 con el saldo en USDC.",
  "marketplace.plugin.coinbase.app":
    "Precios, saldos, carteras, órdenes y conversiones, a través del servidor MCP de Coinbase con inicio de sesión en el navegador.",
  "marketplace.plugin.coinbase.prompt.balances": "¿Cuáles son mis saldos de Coinbase en cada cartera?",
  "marketplace.plugin.coinbase.prompt.price": "Muestra el precio de BTC-USD en Coinbase y cómo se movió esta semana.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Previsualiza una compra a mercado de ETH por 50 USD en Coinbase. No coloques la orden.",
  "marketplace.plugin.robinhood.tagline": "Cuentas de bolsa y trading con agentes",
  "marketplace.plugin.robinhood.description":
    "Robinhood permite a los agentes leer las cuentas, posiciones, saldos, historial de transacciones y listas de seguimiento de un cliente de Robinhood, leer datos de mercado y colocar órdenes de acciones, opciones y cripto. Cada usuario inicia sesión en su propia cuenta de Robinhood desde el navegador. En el primer inicio de sesión, Robinhood pide al usuario que abra una cuenta Agentic aparte. Los agentes solo pueden operar en esa cuenta y, por defecto, colocan órdenes sin pedir al usuario que apruebe cada una.",
  "marketplace.plugin.robinhood.app":
    "Cuentas, posiciones, datos de mercado y operaciones, a través del servidor MCP de Robinhood con inicio de sesión en el navegador.",
  "marketplace.plugin.robinhood.prompt.positions": "Resume mis posiciones en Robinhood y cómo se movieron hoy.",
  "marketplace.plugin.robinhood.prompt.watchlist":
    "¿Cómo se movió esta semana cada acción de mi lista de seguimiento de Robinhood?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "¿Cuánto efectivo hay en mi cuenta Agentic de Robinhood?",
  "marketplace.plugin.huggingface.tagline": "Modelos, datasets y artículos en el Hub",
  "marketplace.plugin.huggingface.description":
    "Hugging Face permite a los agentes buscar modelos, datasets, Spaces, colecciones y artículos en el Hugging Face Hub, leer model cards y archivos de repositorios, ver una vista previa de datasets y buscar en la documentación de Hugging Face. Usa datos públicos del Hub y no necesita cuenta ni clave. Las herramientas solo leen: los agentes no pueden crear repositorios ni ejecutar jobs.",
  "marketplace.plugin.huggingface.app":
    "Búsqueda de modelos, datasets, Spaces, artículos y documentación, mediante el servidor MCP de Hugging Face sin inicio de sesión.",
  "marketplace.plugin.huggingface.prompt.models":
    "Busca modelos abiertos pequeños de reconocimiento de voz en Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "¿Qué artículos son tendencia hoy en Hugging Face?",
  "marketplace.plugin.huggingface.prompt.dataset":
    "Busca un dataset de series temporales meteorológicas y muestra sus columnas.",
  "marketplace.plugin.mem0.tagline": "Capa de memoria para agentes de IA",
  "marketplace.plugin.mem0.description":
    "Mem0 da a los agentes una memoria a largo plazo en tu cuenta de Mem0. Los agentes añaden datos y preferencias, los buscan por significado y los actualizan o eliminan. Otras herramientas de IA que conectes a Mem0 comparten los mismos recuerdos. Para que Mem0 sea la única memoria de un agente, desactiva la memoria de OpenBot en los ajustes del agente. Lo que guardan los agentes va a tu cuenta de Mem0.",
  "marketplace.plugin.mem0.app":
    "Añade, busca, actualiza y elimina recuerdos en tu cuenta de Mem0 mediante el servidor MCP de Mem0 con inicio de sesión en el navegador.",
  "marketplace.plugin.mem0.prompt.recall": "Busca en Mem0 lo que sabes sobre mis proyectos actuales antes de empezar.",
  "marketplace.plugin.mem0.prompt.save":
    "Añade a Mem0 que prefiero actualizaciones de estado breves, con las preguntas abiertas primero.",
  "marketplace.plugin.mem0.prompt.clean":
    "Lista mis recuerdos de Mem0 sobre la oficina antigua y elimina los que estén desactualizados.",
  "marketplace.plugin.appsignal.tagline": "Errores, rendimiento y registros",
  "marketplace.plugin.appsignal.description":
    "AppSignal permite a los agentes buscar incidencias de errores y trazas de pila, encontrar acciones y trazas lentas, leer registros, métricas, check-ins y monitores de disponibilidad, y crear paneles. Cada usuario inicia sesión en su propia cuenta de AppSignal desde el navegador. El inicio de sesión da acceso a todas las herramientas de lectura y escritura, así que los agentes también pueden cambiar el estado, la gravedad y la persona asignada de una incidencia, y añadir notas.",
  "marketplace.plugin.appsignal.app":
    "Incidencias de errores, rendimiento, registros, métricas y paneles, mediante el servidor MCP de AppSignal con inicio de sesión en el navegador.",
  "marketplace.plugin.appsignal.prompt.newErrors":
    "¿Qué errores nuevos ha tenido mi app de producción desde el último despliegue?",
  "marketplace.plugin.appsignal.prompt.slowActions": "¿Qué acciones fueron las más lentas esta semana y por qué?",
  "marketplace.plugin.appsignal.prompt.uptime":
    "¿Ha fallado algún monitor de disponibilidad o check-in en las últimas 24 horas?",
  "marketplace.plugin.cloud66.tagline": "Aplicaciones, despliegues y servidores",
  "marketplace.plugin.cloud66.description":
    "Cloud 66 permite a los agentes listar cuentas, aplicaciones, servidores y nubes, leer despliegues y sus registros, iniciar despliegues, gestionar perfiles de despliegue y crear clústeres de Deploy v3. Cada usuario inicia sesión en su propia cuenta de Cloud 66 desde el navegador y elige los permisos en la página de consentimiento. Los agentes no pueden hacer más de lo que permite el rol del usuario en Cloud 66. Desplegar y crear servidores puede costar dinero. Para eliminar una aplicación o un perfil de despliegue, o para añadir una nube, Cloud 66 pide al agente que muestre un enlace de confirmación. Si el chat no puede mostrarlo, haz estas acciones en el panel de Cloud 66.",
  "marketplace.plugin.cloud66.app":
    "Aplicaciones, despliegues, servidores, nubes y clústeres, mediante el servidor MCP de Cloud 66 con inicio de sesión en el navegador.",
  "marketplace.plugin.cloud66.prompt.applications": "¿Qué aplicaciones hay en mis cuentas de Cloud 66?",
  "marketplace.plugin.cloud66.prompt.failedDeploy": "¿Por qué falló el último despliegue de mi app? Lee sus registros.",
  "marketplace.plugin.cloud66.prompt.deploy": "Despliega mi aplicación de staging y avísame cuando termine.",
  "marketplace.plugin.openpanel.tagline": "Analítica web y de producto de código abierto",
  "marketplace.plugin.openpanel.description":
    "OpenPanel permite a los agentes consultar eventos, sesiones, perfiles, embudos, retención, páginas principales y referentes, y leer paneles e informes en OpenPanel. Un cliente de lectura puede ver un proyecto. Un cliente root puede ver todos los proyectos de la organización y también cambiar paneles e informes. El token MCP de Settings → API Clients va en una sola cabecera Authorization.",
  "marketplace.plugin.openpanel.app":
    "Eventos, sesiones, perfiles, embudos, retención y paneles, mediante el servidor MCP de OpenPanel con un token MCP.",
  "marketplace.plugin.openpanel.prompt.overview":
    "¿Cuántos visitantes y sesiones tuvimos en los últimos 7 días, comparado con la semana anterior?",
  "marketplace.plugin.openpanel.prompt.funnel":
    "Muéstrame el embudo de registro de los últimos 30 días y el paso con la mayor caída.",
  "marketplace.plugin.openpanel.prompt.retention":
    "¿Cuál es la retención semanal de los usuarios que se registraron este mes?",
  "marketplace.plugin.bulkpublish.tagline": "Programación de redes sociales",
  "marketplace.plugin.bulkpublish.description":
    "BulkPublish permite a los agentes listar tus canales de redes sociales conectados, subir imágenes y vídeo, y redactar, programar o publicar posts en 15 redes, como Instagram, TikTok, YouTube, LinkedIn, X y Pinterest. Los agentes también pueden leer las analíticas de los posts, y leer y responder comentarios, mensajes directos y reseñas en la bandeja de entrada (Inbox). Inicia sesión en tu cuenta de BulkPublish desde el navegador. Los agentes pueden publicar un post de inmediato, así que revisa cada post antes de aprobarlo.",
  "marketplace.plugin.bulkpublish.app":
    "Canales, posts, contenido multimedia, analíticas y la bandeja de entrada (Inbox), mediante el servidor MCP de BulkPublish con inicio de sesión en el navegador.",
  "marketplace.plugin.bulkpublish.prompt.channels": "¿Qué canales de redes sociales están conectados a BulkPublish?",
  "marketplace.plugin.bulkpublish.prompt.week": "¿Qué posts están programados para la próxima semana?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "Redacta un post de LinkedIn sobre nuestra nueva versión, pero no lo programes.",
  "marketplace.plugin.1inch.tagline": "Documentación de la API y ejemplos de SDK",
  "marketplace.plugin.1inch.description":
    "1inch permite a los agentes buscar en la documentación de la API de 1inch Business y leer ejemplos de código del SDK para swaps, órdenes límite y otras integraciones. La búsqueda en la documentación y los ejemplos del SDK no necesitan cuenta ni clave.",
  "marketplace.plugin.1inch.app":
    "Búsqueda en la documentación de 1inch y ejemplos de SDK, mediante el servidor MCP de 1inch sin inicio de sesión.",
  "marketplace.plugin.1inch.prompt.swapApi":
    "¿Cómo obtengo una cotización de swap con la API de 1inch? Muéstrame los parámetros de la solicitud.",
  "marketplace.plugin.1inch.prompt.sdkExample": "Muéstrame el ejemplo de SDK para crear una orden límite.",
  "marketplace.plugin.1inch.prompt.chains": "¿Qué cadenas admite la API de Swap de 1inch?",
  "marketplace.plugin.21st.tagline": "Catálogo de componentes de interfaz React",
  "marketplace.plugin.21st.description":
    "21st permite a los agentes buscar en un catálogo de componentes de interfaz React y añadir al proyecto los componentes elegidos. Cada usuario inicia sesión en su propia cuenta de 21st desde el navegador.",
  "marketplace.plugin.21st.app":
    "Búsqueda e instalación de componentes de interfaz, mediante el servidor MCP de 21st con inicio de sesión en el navegador.",
  "marketplace.plugin.21st.prompt.pricingTable":
    "Busca un componente de tabla de precios que encaje con esta landing page.",
  "marketplace.plugin.21st.prompt.navbar": "Añade al encabezado un componente de barra de navegación adaptable.",
  "marketplace.plugin.21st.prompt.compare": "Muéstrame tres componentes de selector de fecha y compara sus props.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, SMS y voz",
  "marketplace.plugin.2chat.description":
    "2Chat permite a los agentes leer conversaciones de WhatsApp y SMS, buscar y añadir contactos, y redactar respuestas en los números de 2Chat de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de 2Chat desde el navegador.",
  "marketplace.plugin.2chat.app":
    "Herramientas de WhatsApp, SMS, contactos y llamadas, mediante el servidor MCP de 2Chat con inicio de sesión en el navegador.",
  "marketplace.plugin.2chat.prompt.unread": "Resume las conversaciones de WhatsApp que aún no tienen respuesta.",
  "marketplace.plugin.2chat.prompt.contact": "Añade un contacto para Ana Ruiz con su número de teléfono y su empresa.",
  "marketplace.plugin.2chat.prompt.draftReply":
    "Redacta una respuesta al último mensaje de este cliente sobre la fecha de entrega.",
  "marketplace.plugin.adobeAnalytics.tagline": "Informes y segmentos de analítica web",
  "marketplace.plugin.adobeAnalytics.description":
    "Adobe Analytics permite a los agentes encontrar report suites, dimensiones, métricas, segmentos y proyectos de Workspace, y ejecutar informes clasificados y de tendencias. Cada usuario inicia sesión con su propio Adobe ID desde el navegador y elige una organización. Un administrador de Adobe debe dar antes a la cuenta MCP Read-only Access o MCP Full Access. Con MCP Full Access, los agentes también pueden crear y actualizar segmentos, métricas calculadas, rangos de fechas y proyectos de Workspace.",
  "marketplace.plugin.adobeAnalytics.app":
    "Report suites, informes, segmentos y proyectos de Workspace, mediante el servidor MCP de Adobe con inicio de sesión en el navegador.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "¿Qué páginas tuvieron más visitas la semana pasada?",
  "marketplace.plugin.adobeAnalytics.prompt.trend":
    "Muéstrame los pedidos diarios de este mes y compáralos con el mes pasado.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "¿Qué segmentos tenemos para visitantes móviles y cómo están definidos?",
  "marketplace.plugin.adspirer.tagline": "Informes de campañas publicitarias",
  "marketplace.plugin.adspirer.description":
    "Adspirer permite a los agentes leer el rendimiento de las campañas y redactar cambios de campaña en las cuentas de Google Ads, Meta Ads, LinkedIn Ads y TikTok Ads que el usuario conecta en Adspirer. Cada usuario inicia sesión en su propia cuenta de Adspirer desde el navegador.",
  "marketplace.plugin.adspirer.app":
    "Informes de cuentas publicitarias y gestión de campañas, mediante el servidor MCP de Adspirer con inicio de sesión en el navegador.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "¿Cómo rindieron mis campañas de Google Ads la semana pasada en comparación con la anterior?",
  "marketplace.plugin.adspirer.prompt.waste": "¿Qué palabras clave gastaron más este mes sin conversiones?",
  "marketplace.plugin.adspirer.prompt.draftAds":
    "Redacta tres titulares nuevos para la campaña de rebajas de primavera.",
  "marketplace.plugin.affinity.tagline": "CRM de relaciones para cerrar acuerdos",
  "marketplace.plugin.affinity.description":
    "Affinity permite a los agentes buscar personas, empresas y oportunidades, leer notas e historial de interacciones, y actualizar listas en el CRM de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Affinity desde el navegador.",
  "marketplace.plugin.affinity.app":
    "Búsqueda en el CRM, notas y actualización de listas, mediante el servidor MCP de Affinity con inicio de sesión en el navegador.",
  "marketplace.plugin.affinity.prompt.whoKnows": "¿Quién de mi equipo tiene la conexión más fuerte con esta empresa?",
  "marketplace.plugin.affinity.prompt.pipeline":
    "Resume los acuerdos de mi lista de pipeline que llevan 30 días sin contacto.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "Prepara un resumen sobre este fundador a partir de nuestras notas y correos anteriores.",
  "marketplace.plugin.agentmail.tagline": "Bandejas de correo para agentes",
  "marketplace.plugin.agentmail.description":
    "AgentMail permite a los agentes crear bandejas de correo, leer hilos, y redactar y enviar mensajes desde esas bandejas. Cada usuario inicia sesión en su propia cuenta de AgentMail desde el navegador.",
  "marketplace.plugin.agentmail.app":
    "Herramientas de bandejas, hilos y mensajes, mediante el servidor MCP de AgentMail con inicio de sesión en el navegador.",
  "marketplace.plugin.agentmail.prompt.newInbox": "Crea una bandeja para el agente de soporte.",
  "marketplace.plugin.agentmail.prompt.summarize": "Resume los hilos sin leer de la bandeja de soporte.",
  "marketplace.plugin.agentmail.prompt.draft": "Redacta una respuesta al último mensaje del hilo de facturación.",
  "marketplace.plugin.ahrefs.tagline": "Datos de SEO y palabras clave",
  "marketplace.plugin.ahrefs.description":
    "Ahrefs permite a los agentes investigar palabras clave, backlinks, tráfico orgánico y sitios de la competencia con datos de Ahrefs. Cada usuario inicia sesión en su propia cuenta de Ahrefs desde el navegador.",
  "marketplace.plugin.ahrefs.app":
    "Investigación de palabras clave, backlinks y sitios, mediante el servidor MCP de Ahrefs con inicio de sesión en el navegador.",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "Encuentra palabras clave de baja dificultad sobre cafeteras espresso para casa.",
  "marketplace.plugin.ahrefs.prompt.competitors": "¿Qué páginas aportan más tráfico orgánico a este competidor?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "Lista los backlinks nuevos a nuestro sitio de los últimos 30 días.",
  "marketplace.plugin.airwallex.tagline": "Cuentas y tarjetas de empresa",
  "marketplace.plugin.airwallex.description":
    "Airwallex permite a los agentes leer saldos y transacciones, crear informes de flujo de caja, crear beneficiarios y emitir tarjetas en la cuenta de producción del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Airwallex desde el navegador.",
  "marketplace.plugin.airwallex.app":
    "Saldos, transacciones, informes, beneficiarios y tarjetas, mediante el servidor MCP de Airwallex con inicio de sesión en el navegador.",
  "marketplace.plugin.airwallex.prompt.balances": "¿Cuáles son mis saldos en cada moneda hoy?",
  "marketplace.plugin.airwallex.prompt.cashflow": "Crea un informe de flujo de caja del mes pasado.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "¿Qué tarjetas tuvieron más gasto este trimestre?",
  "marketplace.plugin.akiflow.tagline": "Tareas y planificación del calendario",
  "marketplace.plugin.akiflow.description":
    "Akiflow permite a los agentes leer y añadir tareas, planificar el día y consultar eventos del calendario en la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Akiflow desde el navegador.",
  "marketplace.plugin.akiflow.app":
    "Herramientas de tareas, calendario y planificación, mediante el servidor MCP de Akiflow con inicio de sesión en el navegador.",
  "marketplace.plugin.akiflow.prompt.today": "¿Qué hay en mi plan para hoy?",
  "marketplace.plugin.akiflow.prompt.addTask":
    "Añade una tarea para revisar el borrador del contrato el viernes por la mañana.",
  "marketplace.plugin.akiflow.prompt.freeTime": "¿Dónde tengo dos horas libres esta semana para trabajo profundo?",
  "marketplace.plugin.aleph.tagline": "Datos financieros para FP&A",
  "marketplace.plugin.aleph.description":
    "Aleph permite a los agentes consultar los datos financieros, informes y modelos del espacio de trabajo de Aleph del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Aleph desde el navegador.",
  "marketplace.plugin.aleph.app":
    "Consultas de datos financieros e informes, mediante el servidor MCP de Aleph con inicio de sesión en el navegador.",
  "marketplace.plugin.aleph.prompt.variance":
    "Explica la desviación entre el presupuesto y los resultados reales del último trimestre.",
  "marketplace.plugin.aleph.prompt.burn": "¿Cuál es nuestra tasa de consumo de caja mensual de los últimos seis meses?",
  "marketplace.plugin.aleph.prompt.boardSummary":
    "Redacta un resumen de las tendencias de ingresos y margen para el informe del consejo.",
  "marketplace.plugin.algolia.tagline": "Gestión de índices de búsqueda",
  "marketplace.plugin.algolia.description":
    "Algolia permite a los agentes buscar en índices, leer y actualizar la configuración de los índices, y consultar las analíticas de búsqueda en las aplicaciones a las que el usuario con sesión iniciada tiene acceso. Cada usuario inicia sesión en su propia cuenta de Algolia desde el navegador.",
  "marketplace.plugin.algolia.app":
    "Búsqueda en índices, configuración y analíticas, mediante el servidor MCP de Algolia con inicio de sesión en el navegador.",
  "marketplace.plugin.algolia.prompt.noResults":
    "¿Qué consultas de búsqueda no devolvieron resultados la semana pasada?",
  "marketplace.plugin.algolia.prompt.settings":
    "Muéstrame los atributos de búsqueda y la configuración de ranking del índice de productos.",
  "marketplace.plugin.algolia.prompt.testQuery":
    "Busca 'running shoes' en el índice de productos y explica el ranking.",
  "marketplace.plugin.allo.tagline": "Teléfono y SMS para empresas",
  "marketplace.plugin.allo.description":
    "Allo permite a los agentes leer transcripciones de llamadas y SMS, buscar y actualizar contactos, y redactar mensajes de texto en el espacio de trabajo con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Allo desde el navegador.",
  "marketplace.plugin.allo.app":
    "Herramientas de llamadas, SMS y contactos, mediante el servidor MCP de Allo con inicio de sesión en el navegador.",
  "marketplace.plugin.allo.prompt.missed": "¿Qué llamadas perdí hoy y qué querían quienes llamaron?",
  "marketplace.plugin.allo.prompt.transcript": "Resume mi última llamada con este cliente.",
  "marketplace.plugin.allo.prompt.contact": "Actualiza el contacto de Tom Becker con el nombre de su nueva empresa.",
  "marketplace.plugin.alphavantage.tagline": "Datos de acciones y mercados",
  "marketplace.plugin.alphavantage.description":
    "Alpha Vantage permite a los agentes consultar precios de acciones, datos fundamentales de empresas, tipos de cambio de divisas y criptomonedas, indicadores económicos e indicadores técnicos. Cada usuario inicia sesión en su propia cuenta de Alpha Vantage desde el navegador.",
  "marketplace.plugin.alphavantage.app":
    "Precios de mercado, datos fundamentales e indicadores, mediante el servidor MCP de Alpha Vantage con inicio de sesión en el navegador.",
  "marketplace.plugin.alphavantage.prompt.quote": "¿Cuál es el último precio y la variación diaria de MSFT?",
  "marketplace.plugin.alphavantage.prompt.earnings":
    "Compara los resultados de los últimos cuatro trimestres de AAPL y GOOGL.",
  "marketplace.plugin.alphavantage.prompt.rsi": "Muéstrame el RSI de 14 días de NVDA durante el último mes.",
  "marketplace.plugin.amplemarket.tagline": "Prospección de ventas y enriquecimiento de datos",
  "marketplace.plugin.amplemarket.description":
    "Amplemarket permite a los agentes encontrar e investigar leads, enriquecer datos de empresas y contactos, revisar la actividad de contacto y añadir leads a listas en la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Amplemarket desde el navegador.",
  "marketplace.plugin.amplemarket.app":
    "Búsqueda de leads, enriquecimiento y datos de contacto comercial, mediante el servidor MCP de Amplemarket con inicio de sesión en el navegador.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "Encuentra directores de finanzas de empresas de logística de Alemania con entre 200 y 1.000 empleados.",
  "marketplace.plugin.amplemarket.prompt.account":
    "Investiga esta empresa: tecnologías que usa, contrataciones recientes y financiación.",
  "marketplace.plugin.amplemarket.prompt.touchpoints":
    "¿Cuáles fueron nuestros puntos de contacto anteriores con esta dirección de correo?",
  "marketplace.plugin.amplitude.tagline": "Analítica de producto",
  "marketplace.plugin.amplitude.description":
    "Amplitude permite a los agentes consultar eventos, gráficos, paneles y experimentos en los proyectos a los que el usuario con sesión iniciada tiene acceso. Cada usuario inicia sesión en su propia cuenta de Amplitude desde el navegador.",
  "marketplace.plugin.amplitude.app":
    "Consultas y gráficos de analítica de producto, mediante el servidor MCP de Amplitude con inicio de sesión en el navegador.",
  "marketplace.plugin.amplitude.prompt.retention":
    "¿Cómo cambió la retención de la primera semana después de la última versión?",
  "marketplace.plugin.amplitude.prompt.funnel": "¿Dónde abandonan los usuarios el embudo de registro?",
  "marketplace.plugin.amplitude.prompt.experiment": "Resume los resultados del experimento de pago que está en curso.",
  "marketplace.plugin.ando.tagline": "Chat de equipo con agentes",
  "marketplace.plugin.ando.description":
    "Ando permite a los agentes unirse a un espacio de trabajo como miembro, leer canales e hilos, y publicar mensajes. Cada usuario inicia sesión en su propia cuenta de Ando desde el navegador.",
  "marketplace.plugin.ando.app":
    "Herramientas de canales, hilos y mensajes, mediante el servidor MCP de Ando con inicio de sesión en el navegador.",
  "marketplace.plugin.ando.prompt.catchUp": "Resume lo que pasó hoy en el canal de producto.",
  "marketplace.plugin.ando.prompt.mentions": "¿Qué hilos me mencionan y aún necesitan respuesta?",
  "marketplace.plugin.ando.prompt.draftUpdate": "Redacta una actualización de estado para el hilo del lanzamiento.",
  "marketplace.plugin.apify.tagline": "Web scraping y automatización",
  "marketplace.plugin.apify.description":
    "Apify permite a los agentes buscar en Apify Store, ejecutar Actors que rastrean y extraen datos de la web, y leer los resultados. Cada usuario inicia sesión en su propia cuenta de Apify desde el navegador.",
  "marketplace.plugin.apify.app":
    "Búsqueda de Actors, ejecuciones y resultados de datasets, mediante el servidor MCP de Apify con inicio de sesión en el navegador.",
  "marketplace.plugin.apify.prompt.findActor": "Encuentra un Actor que extraiga reseñas de Google Maps.",
  "marketplace.plugin.apify.prompt.scrape":
    "Extrae los nombres y precios de los productos de esta página de categoría.",
  "marketplace.plugin.apify.prompt.lastRun": "Muéstrame los resultados de mi última ejecución de un Actor.",
  "marketplace.plugin.apollo.tagline": "Contactos B2B y prospección",
  "marketplace.plugin.apollo.description":
    "Apollo permite a los agentes buscar contactos y empresas B2B, enriquecer registros y revisar secuencias en la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Apollo desde el navegador.",
  "marketplace.plugin.apollo.app":
    "Búsqueda de contactos, enriquecimiento y secuencias, mediante el servidor MCP de Apollo con inicio de sesión en el navegador.",
  "marketplace.plugin.apollo.prompt.findContacts":
    "Encuentra vicepresidentes de ingeniería de empresas fintech en Londres.",
  "marketplace.plugin.apollo.prompt.enrich": "Enriquece esta lista de empresas con tamaño, sector y ubicación.",
  "marketplace.plugin.apollo.prompt.sequences": "¿Cuál de mis secuencias tuvo la mejor tasa de respuesta este mes?",
  "marketplace.plugin.artie.tagline": "Pipelines de datos en tiempo real",
  "marketplace.plugin.artie.description":
    "Artie permite a los agentes crear, comprobar y gestionar los pipelines de replicación de bases de datos en tiempo real de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Artie desde el navegador.",
  "marketplace.plugin.artie.app":
    "Configuración, estado y gestión de pipelines, mediante el servidor MCP de Artie con inicio de sesión en el navegador.",
  "marketplace.plugin.artie.prompt.status": "¿Cuáles de mis pipelines tienen errores o retraso ahora mismo?",
  "marketplace.plugin.artie.prompt.tables": "Lista las tablas que el pipeline de Postgres replica a Snowflake.",
  "marketplace.plugin.artie.prompt.newPipeline":
    "Ayúdame a configurar un pipeline desde nuestra base de datos MySQL a BigQuery.",
  "marketplace.plugin.atlan.tagline": "Catálogo de datos y linaje",
  "marketplace.plugin.atlan.description":
    "Atlan permite a los agentes buscar activos de datos, leer el linaje y la propiedad, y actualizar los metadatos de los activos con los permisos del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Atlan desde el navegador.",
  "marketplace.plugin.atlan.app":
    "Búsqueda de activos, linaje y metadatos, mediante el servidor MCP de Atlan con inicio de sesión en el navegador.",
  "marketplace.plugin.atlan.prompt.findTable": "¿Qué tabla contiene las cifras de ingresos certificadas?",
  "marketplace.plugin.atlan.prompt.lineage": "Muéstrame el linaje de origen del panel mensual de cancelaciones.",
  "marketplace.plugin.atlan.prompt.owner": "¿Quién es el responsable de la tabla de pedidos y qué paneles la usan?",
  "marketplace.plugin.attio.tagline": "Registros de CRM y acuerdos",
  "marketplace.plugin.attio.description":
    "Attio permite a los agentes buscar registros, actualizar acuerdos, anotar notas y crear tareas en el espacio de trabajo de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Attio desde el navegador.",
  "marketplace.plugin.attio.app":
    "Búsqueda de registros, actualización de acuerdos, notas y tareas, mediante el servidor MCP de Attio con inicio de sesión en el navegador.",
  "marketplace.plugin.attio.prompt.staleDeals":
    "¿Qué acuerdos abiertos no han tenido actividad en las últimas dos semanas?",
  "marketplace.plugin.attio.prompt.logNote": "Anota en el acuerdo de Acme los puntos de la llamada de hoy.",
  "marketplace.plugin.attio.prompt.followUp":
    "Crea una tarea para hacer seguimiento a este contacto el próximo martes.",
  "marketplace.plugin.awsKnowledge.tagline": "Consulta de la documentación de AWS",
  "marketplace.plugin.awsKnowledge.description":
    "AWS Knowledge permite a los agentes buscar y leer la documentación actual de AWS, y comprobar qué servicios y funciones están disponibles en cada región de AWS. No necesita cuenta ni clave.",
  "marketplace.plugin.awsKnowledge.app":
    "Búsqueda en la documentación de AWS y disponibilidad por región, mediante el servidor MCP de AWS Knowledge sin inicio de sesión.",
  "marketplace.plugin.awsKnowledge.prompt.region": "¿Está Amazon Bedrock disponible en eu-central-1?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice":
    "¿Qué recomienda la documentación de AWS para el control de acceso a buckets de S3?",
  "marketplace.plugin.awsKnowledge.prompt.limits":
    "¿Cuáles son los límites de concurrencia predeterminados de Lambda y cómo los aumento?",
  "marketplace.plugin.base44.tagline": "Creador de apps con IA",
  "marketplace.plugin.base44.description":
    "Base44 permite a los agentes crear y gestionar proyectos de Base44, editar el código de una app en su sandbox y llamar a la API de la plataforma Base44. Cada usuario inicia sesión en su propia cuenta de Base44 desde el navegador.",
  "marketplace.plugin.base44.app":
    "Herramientas de proyectos, código de apps y plataforma, mediante el servidor MCP de Base44 con inicio de sesión en el navegador.",
  "marketplace.plugin.base44.prompt.listApps": "Lista mis apps de Base44 y cuándo cambió cada una por última vez.",
  "marketplace.plugin.base44.prompt.newApp": "Crea una app de Base44 para reservar salas de reuniones.",
  "marketplace.plugin.base44.prompt.fix": "Arregla la validación del formulario de la página de registro de mi app.",
  "marketplace.plugin.basecamp.tagline": "Proyectos, tareas y mensajes",
  "marketplace.plugin.basecamp.description":
    "Basecamp permite a los agentes leer proyectos e hilos de mensajes, añadir tareas pendientes y publicar actualizaciones con el acceso que el usuario con sesión iniciada ya tiene. Cada usuario inicia sesión en su propia cuenta de Basecamp desde el navegador.",
  "marketplace.plugin.basecamp.app":
    "Herramientas de proyectos, tareas y mensajes, mediante el servidor MCP de Basecamp con inicio de sesión en el navegador.",
  "marketplace.plugin.basecamp.prompt.catchUp":
    "Ponme al día sobre el proyecto de rediseño del sitio web de esta semana.",
  "marketplace.plugin.basecamp.prompt.overdue": "¿Qué tareas asignadas a mí están atrasadas?",
  "marketplace.plugin.basecamp.prompt.addTodo":
    "Añade una tarea para revisar la lista de verificación del lanzamiento antes del jueves.",
  "marketplace.plugin.beehiiv.tagline": "Posts y suscriptores de newsletters",
  "marketplace.plugin.beehiiv.description":
    "beehiiv permite a los agentes leer posts, suscriptores y datos de rendimiento, y redactar posts en las publicaciones de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de beehiiv desde el navegador.",
  "marketplace.plugin.beehiiv.app":
    "Herramientas de posts, suscriptores y analíticas, mediante el servidor MCP de beehiiv con inicio de sesión en el navegador.",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "¿Cuál de mis últimos diez posts tuvo las mejores tasas de apertura y de clics?",
  "marketplace.plugin.beehiiv.prompt.growth": "¿Cómo cambió mi número de suscriptores este mes y de qué fuentes?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "Redacta un post que anuncie nuestros nuevos precios.",
  "marketplace.plugin.betterstack.tagline": "Disponibilidad, registros e incidencias",
  "marketplace.plugin.betterstack.description":
    "Better Stack permite a los agentes comprobar monitores e incidencias, consultar registros y métricas, y leer los turnos de guardia del equipo con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Better Stack desde el navegador.",
  "marketplace.plugin.betterstack.app":
    "Herramientas de monitores, incidencias y registros, mediante el servidor MCP de Better Stack con inicio de sesión en el navegador.",
  "marketplace.plugin.betterstack.prompt.incidents": "¿Qué incidencias están abiertas y qué las causó?",
  "marketplace.plugin.betterstack.prompt.errors":
    "Encuentra los errores más frecuentes en los registros de la API de la última hora.",
  "marketplace.plugin.betterstack.prompt.onCall": "¿Quién está de guardia este fin de semana?",
  "marketplace.plugin.bird.tagline": "API de correo, SMS y WhatsApp",
  "marketplace.plugin.bird.description":
    "Bird permite a los agentes enviar correos, SMS y mensajes de WhatsApp, verificar dominios, gestionar números e inspeccionar la entrega de mensajes en el espacio de trabajo de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Bird desde el navegador.",
  "marketplace.plugin.bird.app":
    "Herramientas de mensajería, dominios, números y entrega, mediante el servidor MCP de Bird con inicio de sesión en el navegador.",
  "marketplace.plugin.bird.prompt.delivery":
    "¿Por qué falló el último correo de restablecimiento de contraseña a esta dirección?",
  "marketplace.plugin.bird.prompt.domain": "Revisa los registros DNS de nuestro dominio de envío y dime qué falta.",
  "marketplace.plugin.bird.prompt.testSms": "Envía un SMS de prueba a mi número con la plantilla nueva.",
  "marketplace.plugin.blotato.tagline": "Publicación en redes sociales",
  "marketplace.plugin.blotato.description":
    "Blotato permite a los agentes redactar, programar y publicar posts en las cuentas sociales que el usuario conecta en Blotato. Cada usuario inicia sesión en su propia cuenta de Blotato desde el navegador.",
  "marketplace.plugin.blotato.app":
    "Redacción, programación y publicación de posts, mediante el servidor MCP de Blotato con inicio de sesión en el navegador.",
  "marketplace.plugin.blotato.prompt.draftThread": "Redacta un post de LinkedIn a partir de este artículo del blog.",
  "marketplace.plugin.blotato.prompt.schedule": "Programa este post para el martes a las 9:00 en mi cuenta de X.",
  "marketplace.plugin.blotato.prompt.queue": "¿Qué posts están programados para esta semana?",
  "marketplace.plugin.brex.tagline": "Gastos, tarjetas y facturas",
  "marketplace.plugin.brex.description":
    "Brex permite a los agentes consultar gastos, usuarios, tarjetas, transacciones bancarias y facturas en la cuenta del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Brex desde el navegador.",
  "marketplace.plugin.brex.app":
    "Consulta de gastos, tarjetas, transacciones y facturas, mediante el servidor MCP de Brex con inicio de sesión en el navegador.",
  "marketplace.plugin.brex.prompt.missingReceipts": "¿A cuáles de mis gastos de este mes les faltan recibos?",
  "marketplace.plugin.brex.prompt.teamSpend": "Resume el gasto con tarjeta por equipo del último trimestre.",
  "marketplace.plugin.brex.prompt.bills": "¿Qué facturas vencen en las próximas dos semanas?",
  "marketplace.plugin.brightdata.tagline": "Búsqueda web y scraping",
  "marketplace.plugin.brightdata.description":
    "Bright Data permite a los agentes buscar en la web, leer páginas como Markdown y recopilar datos estructurados de sitios públicos mediante la infraestructura de desbloqueo y navegadores de Bright Data. Cada usuario inicia sesión en su propia cuenta de Bright Data desde el navegador, y las solicitudes usan la cuota de esa cuenta.",
  "marketplace.plugin.brightdata.app":
    "Búsqueda web, scraping de páginas y datos web estructurados, mediante el servidor MCP de Bright Data con inicio de sesión en el navegador.",
  "marketplace.plugin.brightdata.prompt.search": "Busca en la web reseñas recientes de este producto y resúmelas.",
  "marketplace.plugin.brightdata.prompt.scrape": "Lee esta página como Markdown y lista los precios que muestra.",
  "marketplace.plugin.brightdata.prompt.compare":
    "Recopila las páginas públicas de precios de estos tres competidores y compara los planes.",
  "marketplace.plugin.browserless.tagline": "Navegadores en la nube para agentes",
  "marketplace.plugin.browserless.description":
    "Browserless permite a los agentes abrir páginas en un navegador alojado, leer su contenido, hacer capturas de pantalla y crear PDF, también en sitios que necesitan JavaScript. Cada usuario inicia sesión en su propia cuenta de Browserless desde el navegador.",
  "marketplace.plugin.browserless.app":
    "Sesiones de navegador alojado, contenido de páginas, capturas de pantalla y PDF, mediante el servidor MCP de Browserless con inicio de sesión en el navegador.",
  "marketplace.plugin.browserless.prompt.readPage": "Abre esta página en un navegador y dame su texto principal.",
  "marketplace.plugin.browserless.prompt.screenshot":
    "Haz una captura de pantalla de página completa de nuestra página de precios.",
  "marketplace.plugin.browserless.prompt.pdf": "Crea un PDF de este artículo.",
  "marketplace.plugin.buffer.tagline": "Programación de redes sociales",
  "marketplace.plugin.buffer.description":
    "Buffer permite a los agentes leer los canales conectados, la cola de posts, los borradores y las ideas, leer las analíticas de los posts, y redactar, programar o editar posts. Cada usuario inicia sesión en su propia cuenta de Buffer desde el navegador.",
  "marketplace.plugin.buffer.app":
    "Canales, cola, borradores, ideas y analíticas de posts, mediante el servidor MCP de Buffer con inicio de sesión en el navegador.",
  "marketplace.plugin.buffer.prompt.queue": "¿Qué hay en mi cola de Buffer para esta semana?",
  "marketplace.plugin.buffer.prompt.draft":
    "Redacta un post de LinkedIn sobre nuestra nueva versión y guárdalo como borrador en Buffer.",
  "marketplace.plugin.buffer.prompt.analytics": "¿Cuáles de mis posts del mes pasado tuvieron más interacción?",
  "marketplace.plugin.buildkite.tagline": "Pipelines y builds de CI",
  "marketplace.plugin.buildkite.description":
    "Buildkite permite a los agentes leer pipelines, builds, jobs, registros y resultados de pruebas, y encontrar por qué falló un build, en las organizaciones de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Buildkite desde el navegador.",
  "marketplace.plugin.buildkite.app":
    "Pipelines, builds, registros de jobs y resultados de pruebas, mediante el servidor MCP de Buildkite con inicio de sesión en el navegador.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "¿Por qué falló el último build de main?",
  "marketplace.plugin.buildkite.prompt.flaky":
    "¿Qué pruebas fallaron con más frecuencia en los builds de la última semana?",
  "marketplace.plugin.buildkite.prompt.status": "Muéstrame el estado de los builds abiertos de esta rama.",
  "marketplace.plugin.calendly.tagline": "Agenda y disponibilidad",
  "marketplace.plugin.calendly.description":
    "Calendly permite a los agentes comprobar la disponibilidad, consultar eventos programados e invitados, y gestionar tipos de evento y enlaces de reserva. Cada usuario inicia sesión en su propia cuenta de Calendly desde el navegador.",
  "marketplace.plugin.calendly.app":
    "Disponibilidad, eventos programados y enlaces de reserva, mediante el servidor MCP de Calendly con inicio de sesión en el navegador.",
  "marketplace.plugin.calendly.prompt.week": "¿Qué reuniones de Calendly tengo esta semana?",
  "marketplace.plugin.calendly.prompt.availability": "¿Cuándo estoy libre para una reunión de 30 minutos el jueves?",
  "marketplace.plugin.calendly.prompt.link": "Dame el enlace de reserva de mi tipo de evento de llamada introductoria.",
  "marketplace.plugin.cartesia.tagline": "Voz y voces",
  "marketplace.plugin.cartesia.description":
    "Cartesia permite a los agentes convertir texto en voz, transcribir audio, y listar, clonar y localizar voces. Cada usuario inicia sesión en su propia cuenta de Cartesia desde el navegador, y cada generación usa créditos de esa cuenta.",
  "marketplace.plugin.cartesia.app":
    "Texto a voz, transcripción y gestión de voces, mediante el servidor MCP de Cartesia con inicio de sesión en el navegador.",
  "marketplace.plugin.cartesia.prompt.speech":
    "Lee este párrafo en voz alta con una voz cálida de Cartesia y dame el audio.",
  "marketplace.plugin.cartesia.prompt.voices": "Lista las voces de Cartesia que hablan alemán.",
  "marketplace.plugin.cartesia.prompt.transcribe": "Transcribe este archivo de audio.",
  "marketplace.plugin.circleback.tagline": "Notas y transcripciones de reuniones",
  "marketplace.plugin.circleback.description":
    "Circleback permite a los agentes buscar reuniones, leer notas, transcripciones y tareas pendientes, y consultar las personas y empresas que aparecen en ellas. Cada usuario inicia sesión en su propia cuenta de Circleback desde el navegador.",
  "marketplace.plugin.circleback.app":
    "Reuniones, notas, transcripciones y tareas pendientes, mediante el servidor MCP de Circleback con inicio de sesión en el navegador.",
  "marketplace.plugin.circleback.prompt.lastMeeting": "Resume mi última reunión con Acme y sus tareas pendientes.",
  "marketplace.plugin.circleback.prompt.mentions":
    "Encuentra dónde salieron los precios en las transcripciones de las reuniones de este mes.",
  "marketplace.plugin.circleback.prompt.openItems": "¿Qué tareas asignadas a mí siguen abiertas?",
  "marketplace.plugin.clarify.tagline": "Datos y señales industriales",
  "marketplace.plugin.clarify.description":
    "Clarify permite a los agentes leer señales, series temporales y eventos de los datos industriales de la organización de Clarify con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Clarify desde el navegador.",
  "marketplace.plugin.clarify.app":
    "Señales industriales, series temporales y eventos, mediante el servidor MCP de Clarify con inicio de sesión en el navegador.",
  "marketplace.plugin.clarify.prompt.trend":
    "¿Cómo cambiaron las señales de temperatura de esta planta en las últimas 24 horas?",
  "marketplace.plugin.clarify.prompt.anomalies": "¿Qué señales se salieron de su rango normal esta semana?",
  "marketplace.plugin.clarify.prompt.find": "Encuentra las señales que miden la presión de las bombas.",
  "marketplace.plugin.clerk.tagline": "Autenticación y usuarios",
  "marketplace.plugin.clerk.description":
    "Clerk permite a los agentes crear y configurar aplicaciones de Clerk, ver los ajustes de autenticación, gestionar usuarios y comprobar los registros DNS de las instancias de producción. Cada usuario inicia sesión en su propia cuenta de Clerk desde el navegador.",
  "marketplace.plugin.clerk.app":
    "Aplicaciones, ajustes de autenticación y usuarios, mediante el servidor MCP de Clerk con inicio de sesión en el navegador.",
  "marketplace.plugin.clerk.prompt.apps": "Lista mis aplicaciones de Clerk y sus instancias.",
  "marketplace.plugin.clerk.prompt.signups": "¿Quién se registró esta semana en mi instancia de desarrollo?",
  "marketplace.plugin.clerk.prompt.dns": "¿Qué registros DNS le faltan todavía a mi instancia de producción?",
  "marketplace.plugin.clickhouse.tagline": "Consultas de solo lectura en ClickHouse Cloud",
  "marketplace.plugin.clickhouse.description":
    "ClickHouse Cloud permite a los agentes listar servicios, bases de datos y tablas, ejecutar consultas SELECT de solo lectura, y leer copias de seguridad, ClickPipes y costes. Cada usuario inicia sesión en su propia cuenta de ClickHouse Cloud desde el navegador, y el servidor MCP remoto debe activarse en cada servicio.",
  "marketplace.plugin.clickhouse.app":
    "Servicios, esquemas, consultas de solo lectura y costes, mediante el servidor MCP de ClickHouse Cloud con inicio de sesión en el navegador.",
  "marketplace.plugin.clickhouse.prompt.tables":
    "¿Qué tablas hay en la base de datos analytics de mi servicio de producción?",
  "marketplace.plugin.clickhouse.prompt.query": "¿Cuántos eventos por día guardamos la semana pasada?",
  "marketplace.plugin.clickhouse.prompt.cost": "¿Cuánto costó mi organización de ClickHouse Cloud el mes pasado?",
  "marketplace.plugin.close.tagline": "CRM de ventas",
  "marketplace.plugin.close.description":
    "Close permite a los agentes buscar leads, contactos y oportunidades, leer el historial de actividad, y anotar notas y tareas. Cada usuario inicia sesión en su propia cuenta de Close desde el navegador y elige los ámbitos de acceso al iniciar sesión.",
  "marketplace.plugin.close.app":
    "Leads, contactos, oportunidades y actividades, mediante el servidor MCP de Close con inicio de sesión en el navegador.",
  "marketplace.plugin.close.prompt.stale":
    "¿Qué oportunidades abiertas no han tenido actividad en las últimas dos semanas?",
  "marketplace.plugin.close.prompt.lead": "Resume el historial del lead de Acme.",
  "marketplace.plugin.close.prompt.note": "Anota en este lead los puntos de la llamada de hoy.",
  "marketplace.plugin.cloudinary.tagline": "Recursos de imagen y vídeo",
  "marketplace.plugin.cloudinary.description":
    "Cloudinary permite a los agentes buscar, subir, etiquetar y organizar imágenes, vídeos y archivos, y crear URL de transformación. Cada usuario inicia sesión en su propia cuenta de Cloudinary desde el navegador.",
  "marketplace.plugin.cloudinary.app":
    "Búsqueda, subida, etiquetado y carpetas de recursos, mediante el servidor MCP de Cloudinary con inicio de sesión en el navegador.",
  "marketplace.plugin.cloudinary.prompt.find":
    "Encuentra en mi cuenta de Cloudinary las imágenes de productos etiquetadas con summer.",
  "marketplace.plugin.cloudinary.prompt.upload": "Sube esta imagen a la carpeta de marketing.",
  "marketplace.plugin.cloudinary.prompt.resize": "Dame una URL de esta imagen redimensionada a 800 píxeles de ancho.",
  "marketplace.plugin.coda.tagline": "Documentos, páginas y tablas",
  "marketplace.plugin.coda.description":
    "Coda permite a los agentes leer y escribir documentos, páginas y tablas en el espacio de trabajo de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Coda desde el navegador.",
  "marketplace.plugin.coda.app":
    "Documentos, páginas y tablas, mediante el servidor MCP de Coda con inicio de sesión en el navegador.",
  "marketplace.plugin.coda.prompt.summary": "Resume el documento del plan del proyecto en Coda.",
  "marketplace.plugin.coda.prompt.table": "¿Qué filas de la tabla de seguimiento del lanzamiento siguen abiertas?",
  "marketplace.plugin.coda.prompt.page":
    "Redacta una página nueva en este documento con las notas de la reunión de hoy.",
  "marketplace.plugin.coingecko.tagline": "Datos del mercado cripto",
  "marketplace.plugin.coingecko.description":
    "CoinGecko permite a los agentes leer precios actuales e históricos de criptomonedas, capitalización de mercado, volumen de operaciones y datos de tokens desde la API de CoinGecko. El servidor público no necesita cuenta ni clave.",
  "marketplace.plugin.coingecko.app":
    "Precios y datos de mercado cripto, mediante el servidor MCP de CoinGecko sin inicio de sesión.",
  "marketplace.plugin.coingecko.prompt.price": "¿Cuáles son los precios actuales de Bitcoin y Ethereum en EUR?",
  "marketplace.plugin.coingecko.prompt.topMovers":
    "¿Cuál de las 100 principales monedas se movió más en las últimas 24 horas?",
  "marketplace.plugin.coingecko.prompt.history":
    "Muéstrame el precio de cierre diario de Solana de los últimos 30 días.",
  "marketplace.plugin.coinmarketcap.tagline": "Datos y noticias del mercado cripto",
  "marketplace.plugin.coinmarketcap.description":
    "CoinMarketCap permite a los agentes leer precios de criptomonedas, datos de mercado, indicadores técnicos, métricas on-chain, sentimiento del mercado y noticias cripto de CoinMarketCap. Cada usuario inicia sesión en su propia cuenta de CoinMarketCap desde el navegador, o se conecta con una clave de API. Una cuenta gratuita incluye créditos mensuales. Las herramientas solo leen datos: no pueden operar ni mover fondos.",
  "marketplace.plugin.coinmarketcap.app":
    "Precios cripto, datos de mercado, indicadores y noticias, mediante el servidor MCP de CoinMarketCap con inicio de sesión en el navegador o una clave de API.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "¿Cuáles son los precios actuales de Bitcoin y Ethereum, y cómo cambiaron en los últimos 7 días?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "Dame un resumen del mercado: capitalización total, dominancia de Bitcoin y el índice de Miedo y Codicia.",
  "marketplace.plugin.coinmarketcap.prompt.rsi":
    "Muéstrame el RSI de 14 días y el MACD de Solana, y dime qué sugieren.",
  "marketplace.plugin.convex.tagline": "Guía de configuración de apps con Convex",
  "marketplace.plugin.convex.description":
    "Convex da a los agentes la guía de Convex para empezar una app nueva o añadir Convex a un proyecto existente, además de orientación sobre índices, paginación y escalado. Estas herramientas de orientación no necesitan cuenta ni clave.",
  "marketplace.plugin.convex.app":
    "Guía de configuración y escalado de apps con Convex, mediante el servidor MCP de Convex sin inicio de sesión.",
  "marketplace.plugin.convex.prompt.newApp":
    "Empieza una app nueva de Convex para una lista de tareas compartida con inicio de sesión.",
  "marketplace.plugin.convex.prompt.addConvex": "Añade Convex como backend de este proyecto de React existente.",
  "marketplace.plugin.convex.prompt.scaling":
    "¿Cómo debería indexar y paginar una tabla de mensajes que crecerá hasta millones de filas?",
  "marketplace.plugin.craft.tagline": "Notas, documentos y tareas",
  "marketplace.plugin.craft.description":
    "Craft permite a los agentes leer, buscar y actualizar documentos y tareas en el espacio de Craft que el usuario aprueba. Cada usuario inicia sesión en su propia cuenta de Craft desde el navegador.",
  "marketplace.plugin.craft.app":
    "Documentos, búsqueda y tareas, mediante el servidor MCP de Craft con inicio de sesión en el navegador.",
  "marketplace.plugin.craft.prompt.search": "Encuentra mis notas de Craft sobre la hoja de ruta del tercer trimestre.",
  "marketplace.plugin.craft.prompt.summary": "Resume las notas diarias de esta semana.",
  "marketplace.plugin.craft.prompt.tasks": "Añade estas tareas pendientes como tareas en Craft.",
  "marketplace.plugin.crustdata.tagline": "Datos de empresas y personas",
  "marketplace.plugin.crustdata.description":
    "Crustdata permite a los agentes buscar y enriquecer datos de empresas y personas, buscar ofertas de empleo y seguir publicaciones sociales. Cada usuario inicia sesión en su propia cuenta de Crustdata desde el navegador, y cada solicitud usa créditos de esa cuenta.",
  "marketplace.plugin.crustdata.app":
    "Búsqueda y enriquecimiento de empresas y personas, empleos y publicaciones, mediante el servidor MCP de Crustdata con inicio de sesión en el navegador.",
  "marketplace.plugin.crustdata.prompt.companies":
    "Encuentra empresas fintech de Serie A en Berlín con entre 50 y 200 empleados.",
  "marketplace.plugin.crustdata.prompt.profile":
    "Dame un perfil de esta empresa: plantilla, financiación y contrataciones recientes.",
  "marketplace.plugin.crustdata.prompt.jobs": "¿Para qué puestos de ingeniería está contratando ahora esta empresa?",
  "marketplace.plugin.customerio.tagline": "Datos de mensajería con clientes",
  "marketplace.plugin.customerio.description":
    "Customer.io permite a los agentes leer personas, segmentos, campañas, difusiones y métricas de mensajes en los espacios de trabajo que el usuario elige. Cada usuario inicia sesión en su propia cuenta de Customer.io desde el navegador, y un administrador debe activar antes MCP en la cuenta.",
  "marketplace.plugin.customerio.app":
    "Personas, segmentos, campañas y métricas de mensajes, mediante el servidor MCP de Customer.io con inicio de sesión en el navegador.",
  "marketplace.plugin.customerio.prompt.campaigns":
    "¿Cómo rindieron mis campañas activas de Customer.io el mes pasado?",
  "marketplace.plugin.customerio.prompt.segment": "¿Cuántas personas hay en el segmento de usuarios de prueba?",
  "marketplace.plugin.customerio.prompt.person": "Muéstrame el perfil y los mensajes recientes de este cliente.",
  "marketplace.plugin.dart.tagline": "Tareas y documentos de proyecto",
  "marketplace.plugin.dart.description":
    "Dart permite a los agentes leer, crear y actualizar tareas, proyectos y documentos en el espacio de trabajo de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Dart desde el navegador.",
  "marketplace.plugin.dart.app":
    "Tareas, proyectos y documentos, mediante el servidor MCP de Dart con inicio de sesión en el navegador.",
  "marketplace.plugin.dart.prompt.mine": "¿Qué tareas de Dart tengo asignadas esta semana?",
  "marketplace.plugin.dart.prompt.create": "Crea tareas de Dart para cada paso de este plan.",
  "marketplace.plugin.dart.prompt.doc": "Resume el documento del resumen del proyecto en Dart.",
  "marketplace.plugin.datadog.tagline": "Monitorización, registros y trazas",
  "marketplace.plugin.datadog.description":
    "Datadog permite a los agentes buscar registros, métricas, trazas, monitores, paneles e incidencias en la organización de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Datadog en el sitio US1 desde el navegador.",
  "marketplace.plugin.datadog.app":
    "Registros, métricas, trazas, monitores e incidencias, mediante el servidor MCP de Datadog con inicio de sesión en el navegador.",
  "marketplace.plugin.datadog.prompt.errors": "¿Qué servicios tuvieron más errores en la última hora?",
  "marketplace.plugin.datadog.prompt.monitor": "¿Por qué está alertando el monitor de latencia del pago?",
  "marketplace.plugin.datadog.prompt.incident": "Resume las incidencias abiertas y su estado.",
  "marketplace.plugin.datadogEu.tagline": "Monitorización, registros y trazas",
  "marketplace.plugin.datadogEu.description":
    "Datadog EU permite a los agentes buscar registros, métricas, trazas, monitores, paneles e incidencias en la organización de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Datadog en el sitio de la UE (datadoghq.eu) desde el navegador.",
  "marketplace.plugin.datadogEu.app":
    "Registros, métricas, trazas, monitores e incidencias, mediante el servidor MCP de Datadog para la UE con inicio de sesión en el navegador.",
  "marketplace.plugin.datadogEu.prompt.errors": "¿Qué servicios tuvieron más errores en la última hora?",
  "marketplace.plugin.datadogEu.prompt.monitor": "¿Por qué está alertando el monitor de latencia del pago?",
  "marketplace.plugin.datadogEu.prompt.incident": "Resume las incidencias abiertas y su estado.",
  "marketplace.plugin.dataforseo.tagline": "Datos de SEO y búsqueda",
  "marketplace.plugin.dataforseo.description":
    "DataForSEO permite a los agentes leer resultados de búsqueda, volúmenes de palabras clave, backlinks, posiciones y datos on-page. Cada usuario inicia sesión en su propia cuenta de DataForSEO desde el navegador, y cada solicitud se paga con el saldo de esa cuenta.",
  "marketplace.plugin.dataforseo.app":
    "Resultados de búsqueda, palabras clave, backlinks y posiciones, mediante el servidor MCP de DataForSEO con inicio de sesión en el navegador.",
  "marketplace.plugin.dataforseo.prompt.keywords":
    "¿Cuál es el volumen de búsqueda mensual de estas palabras clave en EE. UU.?",
  "marketplace.plugin.dataforseo.prompt.serp": "¿Quién está entre los diez primeros de Google para esta consulta?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "Resume el perfil de backlinks de este dominio.",
  "marketplace.plugin.dealroom.tagline": "Datos de startups e inversores",
  "marketplace.plugin.dealroom.description":
    "Dealroom permite a los agentes buscar empresas, inversores, rondas de financiación y fundadores, y analizar inversores y coinversores. Cada usuario inicia sesión en su propia cuenta de Dealroom desde el navegador, y el acceso a MCP necesita un puesto Dealroom Premium.",
  "marketplace.plugin.dealroom.app":
    "Empresas, inversores, rondas de financiación y fundadores, mediante el servidor MCP de Dealroom con inicio de sesión en el navegador.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "¿Qué startups europeas de tecnología climática cerraron una Serie A este trimestre?",
  "marketplace.plugin.dealroom.prompt.investor": "¿En qué empresas ha invertido este inversor en los últimos dos años?",
  "marketplace.plugin.dealroom.prompt.company": "Dame un perfil de esta startup: financiación, inversores y plantilla.",
  "marketplace.plugin.deepledger.tagline": "Contabilidad para QuickBooks y Xero",
  "marketplace.plugin.deepledger.description":
    "DeepLedger permite a los agentes leer y registrar transacciones, informes, cuentas por cobrar y por pagar en QuickBooks Online, Xero y Bill.com, y ayudar con la conciliación y el cierre de fin de mes. Cada usuario inicia sesión en su propia cuenta de DeepLedger desde el navegador.",
  "marketplace.plugin.deepledger.app":
    "Contabilidad, informes y cierre de fin de mes, mediante el servidor MCP de DeepLedger con inicio de sesión en el navegador.",
  "marketplace.plugin.deepledger.prompt.pnl": "Muéstrame el informe de pérdidas y ganancias del mes pasado.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "¿Qué transacciones bancarias siguen sin categoría?",
  "marketplace.plugin.deepledger.prompt.receivables": "¿Qué facturas llevan más de 30 días vencidas?",
  "marketplace.plugin.deepwiki.tagline": "Documentación de repos públicos de GitHub",
  "marketplace.plugin.deepwiki.description":
    "DeepWiki permite a los agentes leer la documentación generada de repositorios públicos de GitHub y hacer preguntas sobre su código. No necesita cuenta ni clave.",
  "marketplace.plugin.deepwiki.app":
    "Documentación de repositorios y preguntas sobre el código, mediante el servidor MCP de DeepWiki sin inicio de sesión.",
  "marketplace.plugin.deepwiki.prompt.architecture": "Explica la arquitectura del repositorio facebook/react.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "En vercel/next.js, ¿dónde está implementada la caché del router?",
  "marketplace.plugin.deepwiki.prompt.topics": "Lista los temas de documentación del repositorio tokio-rs/tokio.",
  "marketplace.plugin.dida365.tagline": "Tareas y listas",
  "marketplace.plugin.dida365.description":
    "DIDA (滴答清单) permite a los agentes leer, añadir y actualizar tareas y listas. Cada usuario inicia sesión en su propia cuenta de DIDA desde el navegador.",
  "marketplace.plugin.dida365.app":
    "Tareas y listas, mediante el servidor MCP de DIDA con inicio de sesión en el navegador.",
  "marketplace.plugin.dida365.prompt.today": "¿Qué tareas de DIDA vencen hoy?",
  "marketplace.plugin.dida365.prompt.capture": "Añade estas tareas pendientes a mi Inbox de DIDA.",
  "marketplace.plugin.dida365.prompt.week": "¿Qué tareas de DIDA completé la semana pasada?",
  "marketplace.plugin.digitalocean.tagline": "Recursos en la nube y apps",
  "marketplace.plugin.digitalocean.description":
    "DigitalOcean permite a los agentes encontrar y ejecutar herramientas de App Platform, Droplets, bases de datos, Kubernetes, Spaces y redes mediante una sola dirección de enrutador. Cada usuario inicia sesión en su propia cuenta de DigitalOcean desde el navegador.",
  "marketplace.plugin.digitalocean.app":
    "Apps, Droplets, bases de datos y otros recursos en la nube, mediante el servidor MCP de DigitalOcean con inicio de sesión en el navegador.",
  "marketplace.plugin.digitalocean.prompt.droplets": "Lista mis Droplets con sus regiones y tamaños.",
  "marketplace.plugin.digitalocean.prompt.deploy": "¿Por qué falló el último despliegue de mi app de App Platform?",
  "marketplace.plugin.digitalocean.prompt.databases": "¿Qué bases de datos gestionadas tengo y qué plan usa cada una?",
  "marketplace.plugin.dropbox.tagline": "Archivos y carpetas",
  "marketplace.plugin.dropbox.description":
    "Dropbox permite a los agentes listar, buscar, leer y subir archivos y carpetas, y crear enlaces para compartir. Cada usuario inicia sesión en su propia cuenta de Dropbox desde el navegador.",
  "marketplace.plugin.dropbox.app":
    "Búsqueda, lectura, subida e intercambio de archivos, mediante el servidor MCP de Dropbox con inicio de sesión en el navegador.",
  "marketplace.plugin.dropbox.prompt.find":
    "Encuentra la última versión del informe del tercer trimestre en mi Dropbox.",
  "marketplace.plugin.dropbox.prompt.summary": "Resume los PDF de mi carpeta Contracts.",
  "marketplace.plugin.dropbox.prompt.save": "Guarda este borrador en mi carpeta Drafts de Dropbox.",
  "marketplace.plugin.eden.tagline": "Contenido y posts para creadores",
  "marketplace.plugin.eden.description":
    "Eden permite a los agentes investigar posts sociales, leer analíticas de varias plataformas, y redactar y programar posts, que esperan la aprobación del usuario. Cada usuario inicia sesión en su propia cuenta de Eden desde el navegador.",
  "marketplace.plugin.eden.app":
    "Investigación de posts, analíticas, borradores y programación, mediante el servidor MCP de Eden con inicio de sesión en el navegador.",
  "marketplace.plugin.eden.prompt.trends": "¿Qué posts de mi nicho funcionaron mejor esta semana?",
  "marketplace.plugin.eden.prompt.analytics": "¿Cómo rindieron mis posts en todas las plataformas el mes pasado?",
  "marketplace.plugin.eden.prompt.draft": "Redacta tres ideas de posts a partir de este artículo y guárdalas en Eden.",
  "marketplace.plugin.era.tagline": "Finanzas personales",
  "marketplace.plugin.era.description":
    "Era permite a los agentes leer las cuentas, transacciones y análisis de las cuentas bancarias que el usuario conecta a Era. Cada usuario inicia sesión en su propia cuenta de Era desde el navegador.",
  "marketplace.plugin.era.app":
    "Cuentas, transacciones y análisis, mediante el servidor MCP de Era con inicio de sesión en el navegador.",
  "marketplace.plugin.era.prompt.spending": "¿Cuánto gasté en restaurantes el mes pasado?",
  "marketplace.plugin.era.prompt.subscriptions": "¿Qué suscripciones recurrentes estoy pagando?",
  "marketplace.plugin.era.prompt.balances": "Resume los saldos de mis cuentas.",
  "marketplace.plugin.etoro.tagline": "Datos de cartera y mercado",
  "marketplace.plugin.etoro.description":
    "eToro permite a los agentes leer la cartera, las posiciones y los datos de mercado del usuario mediante la API pública de eToro, y consultar las rutas de la API. Cada usuario inicia sesión en su propia cuenta de eToro desde el navegador, y el servidor también puede llamar a rutas de la API que modifican la cuenta, como las órdenes.",
  "marketplace.plugin.etoro.app":
    "Cartera, posiciones y rutas de la API pública, mediante el servidor MCP de eToro con inicio de sesión en el navegador.",
  "marketplace.plugin.etoro.prompt.portfolio": "Resume mi cartera de eToro y cómo se movió hoy.",
  "marketplace.plugin.etoro.prompt.copied": "¿A qué traders copio y cómo les va?",
  "marketplace.plugin.etoro.prompt.routes": "¿Qué rutas de la API pública de eToro devuelven datos de mercado?",
  "marketplace.plugin.evernote.tagline": "Notas y libretas",
  "marketplace.plugin.evernote.description":
    "Evernote permite a los agentes leer, buscar y crear notas. Cada usuario inicia sesión en su propia cuenta de Evernote desde el navegador.",
  "marketplace.plugin.evernote.app":
    "Búsqueda, lectura y creación de notas, mediante el servidor MCP de Evernote con inicio de sesión en el navegador.",
  "marketplace.plugin.evernote.prompt.search": "Encuentra mis notas de Evernote sobre la reforma de la cocina.",
  "marketplace.plugin.evernote.prompt.summary": "Resume las notas que guardé la semana pasada.",
  "marketplace.plugin.evernote.prompt.create": "Crea una nota de Evernote con estas notas de la reunión.",
  "marketplace.plugin.exa.tagline": "Búsqueda web para agentes",
  "marketplace.plugin.exa.description":
    "Exa permite a los agentes buscar en la web y leer páginas como texto limpio. No necesita cuenta ni clave.",
  "marketplace.plugin.exa.app":
    "Búsqueda web y lectura de páginas, mediante el servidor MCP de Exa sin inicio de sesión.",
  "marketplace.plugin.exa.prompt.findPapers":
    "Encuentra artículos recientes sobre la evaluación de la generación aumentada por recuperación.",
  "marketplace.plugin.exa.prompt.companyResearch":
    "Encuentra las páginas de documentación oficial de la API de Stripe Billing.",
  "marketplace.plugin.exa.prompt.readPage": "Lee esta entrada del blog y lista sus puntos clave.",
  "marketplace.plugin.excalidraw.tagline": "Diagramas dibujados a mano",
  "marketplace.plugin.excalidraw.description":
    "Excalidraw permite a los agentes dibujar diagramas de estilo dibujado a mano en el chat y exportarlos a excalidraw.com como un enlace para compartir. No necesita cuenta ni clave.",
  "marketplace.plugin.excalidraw.app":
    "Dibujo y exportación de diagramas, mediante el servidor MCP de Excalidraw sin inicio de sesión.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "Dibuja un diagrama de una app web con un balanceador de carga, dos servidores de API y una base de datos.",
  "marketplace.plugin.excalidraw.prompt.flow":
    "Esboza el flujo de registro, desde la landing page hasta el primer inicio de sesión.",
  "marketplace.plugin.excalidraw.prompt.export": "Exporta este diagrama a Excalidraw y dame el enlace.",
  "marketplace.plugin.extend.tagline": "Tarjetas virtuales y gastos",
  "marketplace.plugin.extend.description":
    "Extend permite a los agentes consultar tarjetas virtuales, transacciones con tarjeta y recibos en la cuenta de Extend con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Extend desde el navegador.",
  "marketplace.plugin.extend.app":
    "Consulta de tarjetas virtuales, transacciones y recibos, mediante el servidor MCP de Extend con inicio de sesión en el navegador.",
  "marketplace.plugin.extend.prompt.cardSpend": "¿Qué tarjetas virtuales tuvieron más gasto este mes?",
  "marketplace.plugin.extend.prompt.missingReceipts":
    "Lista las transacciones de la semana pasada que no tienen recibo.",
  "marketplace.plugin.extend.prompt.cardSummary":
    "Resume los límites y el saldo restante de mis tarjetas virtuales activas.",
  "marketplace.plugin.fal.tagline": "Modelos de medios generativos",
  "marketplace.plugin.fal.description":
    "fal permite a los agentes encontrar modelos de generación de imagen, vídeo y audio, y ejecutarlos con la cuenta de fal con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de fal desde el navegador.",
  "marketplace.plugin.fal.app":
    "Búsqueda de modelos y generación de imagen, vídeo y audio, mediante el servidor MCP de fal con inicio de sesión en el navegador.",
  "marketplace.plugin.fal.prompt.findModel":
    "¿Qué modelos de fal pueden convertir la foto de un producto en un vídeo corto?",
  "marketplace.plugin.fal.prompt.generateImage":
    "Genera una imagen cuadrada de un faro al amanecer en estilo de ilustración plana.",
  "marketplace.plugin.fal.prompt.modelInputs": "¿Qué entradas y opciones acepta el modelo de imagen FLUX en fal?",
  "marketplace.plugin.fanvue.tagline": "Análisis de cuentas de creadores",
  "marketplace.plugin.fanvue.description":
    "Fanvue permite a los agentes leer ingresos, suscriptores, mensajes y posts en la cuenta de creador de Fanvue con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Fanvue desde el navegador.",
  "marketplace.plugin.fanvue.app":
    "Acceso a ingresos, suscriptores, mensajes y posts, mediante el servidor MCP de Fanvue con inicio de sesión en el navegador.",
  "marketplace.plugin.fanvue.prompt.earnings": "¿Cómo se comparan mis ingresos de este mes con los del mes pasado?",
  "marketplace.plugin.fanvue.prompt.unread": "¿Qué mensajes de suscriptores siguen esperando respuesta?",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "Redacta un pie de foto para un post que anuncie mi nuevo horario semanal.",
  "marketplace.plugin.fastmail.tagline": "Correo, calendario y contactos",
  "marketplace.plugin.fastmail.description":
    "Fastmail permite a los agentes buscar y leer correo, consultar calendarios y buscar contactos en la cuenta de Fastmail con sesión iniciada. Cada usuario inicia sesión desde el navegador y elige qué acceso da, incluido el envío.",
  "marketplace.plugin.fastmail.app":
    "Acceso a correo, calendario y contactos, mediante el servidor MCP de Fastmail con inicio de sesión en el navegador.",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "Resume el correo sin leer de hoy en mi bandeja de entrada.",
  "marketplace.plugin.fastmail.prompt.calendar": "¿Qué hay en mi calendario para mañana?",
  "marketplace.plugin.fastmail.prompt.draftReply": "Redacta una respuesta al último correo de mi casero.",
  "marketplace.plugin.fathom.tagline": "Notas y transcripciones de reuniones",
  "marketplace.plugin.fathom.description":
    "Fathom permite a los agentes buscar reuniones grabadas y leer sus resúmenes, transcripciones y tareas pendientes en la cuenta de Fathom con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Fathom desde el navegador.",
  "marketplace.plugin.fathom.app":
    "Búsqueda de reuniones, resúmenes, transcripciones y tareas pendientes, mediante el servidor MCP de Fathom con inicio de sesión en el navegador.",
  "marketplace.plugin.fathom.prompt.lastCall": "Resume mi última llamada con un cliente y lista las tareas pendientes.",
  "marketplace.plugin.fathom.prompt.searchMeetings":
    "Encuentra las reuniones de este mes en las que salieron los precios.",
  "marketplace.plugin.fathom.prompt.followUp":
    "Redacta un correo de seguimiento de la reunión de ayer con el equipo de diseño.",
  "marketplace.plugin.feishu.tagline": "Documentos, mensajes y grupos",
  "marketplace.plugin.feishu.description":
    "Feishu permite a los agentes leer y editar documentos en la nube, y leer mensajes y grupos en la cuenta de Feishu con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Feishu desde el navegador.",
  "marketplace.plugin.feishu.app":
    "Acceso a documentos en la nube, mensajes y grupos, mediante el servidor MCP de Feishu con inicio de sesión en el navegador.",
  "marketplace.plugin.feishu.prompt.docSummary":
    "Resume el documento de Feishu sobre el plan de lanzamiento del tercer trimestre.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "¿De qué habló hoy el grupo del proyecto?",
  "marketplace.plugin.feishu.prompt.draftDoc":
    "Redacta un documento de Feishu con la agenda de la reunión de equipo de la próxima semana.",
  "marketplace.plugin.fellow.tagline": "Notas y acciones de reuniones",
  "marketplace.plugin.fellow.description":
    "Fellow permite a los agentes buscar reuniones y leer sus resúmenes, transcripciones y tareas pendientes en el espacio de trabajo de Fellow con sesión iniciada. Un administrador del espacio de trabajo debe activar el servidor MCP, y cada usuario inicia sesión desde el navegador.",
  "marketplace.plugin.fellow.app":
    "Resúmenes, transcripciones y tareas pendientes de reuniones, mediante el servidor MCP de Fellow con inicio de sesión en el navegador.",
  "marketplace.plugin.fellow.prompt.openActions":
    "¿Qué tareas pendientes de mis reuniones de esta semana siguen abiertas?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "Resume la última reunión de revisión de producto.",
  "marketplace.plugin.fellow.prompt.prep":
    "Prepara los puntos a tratar en mi próxima reunión individual a partir de nuestras reuniones anteriores.",
  "marketplace.plugin.fireflies.tagline": "Transcripciones y búsqueda de reuniones",
  "marketplace.plugin.fireflies.description":
    "Fireflies.ai permite a los agentes buscar transcripciones de reuniones y leer resúmenes y tareas pendientes en la cuenta de Fireflies con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Fireflies desde el navegador.",
  "marketplace.plugin.fireflies.app":
    "Búsqueda de transcripciones, resúmenes y tareas pendientes, mediante el servidor MCP de Fireflies.ai con inicio de sesión en el navegador.",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "Lista mis reuniones de esta semana con un resumen de una línea de cada una.",
  "marketplace.plugin.fireflies.prompt.searchTopic":
    "Encuentra lo que se dijo sobre la fecha de renovación en mis llamadas con Acme.",
  "marketplace.plugin.fireflies.prompt.actionItems":
    "Reúne las tareas pendientes que me asignaron en las reuniones de ayer.",
  "marketplace.plugin.floot.tagline": "Crea y edita apps web",
  "marketplace.plugin.floot.description":
    "Floot permite a los agentes crear, editar, ejecutar y publicar apps de Floot en la cuenta de Floot con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Floot desde el navegador.",
  "marketplace.plugin.floot.app":
    "Creación, edición, ejecución y publicación de apps, mediante el servidor MCP de Floot con inicio de sesión en el navegador.",
  "marketplace.plugin.floot.prompt.newApp":
    "Crea una app de Floot que haga seguimiento de los objetivos semanales de mi equipo.",
  "marketplace.plugin.floot.prompt.listApps": "Lista mis apps de Floot y cuándo se cambió cada una por última vez.",
  "marketplace.plugin.floot.prompt.editApp": "Añade un interruptor de modo oscuro a mi app de seguimiento de hábitos.",
  "marketplace.plugin.folk.tagline": "CRM de relaciones",
  "marketplace.plugin.folk.description":
    "folk permite a los agentes buscar y actualizar personas, empresas, notas y acuerdos en el espacio de trabajo de folk con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de folk desde el navegador.",
  "marketplace.plugin.folk.app":
    "Acceso a personas, empresas, notas y acuerdos, mediante el servidor MCP de folk con inicio de sesión en el navegador.",
  "marketplace.plugin.folk.prompt.findContact":
    "Encuentra a las personas de Acme en mi espacio de trabajo de folk y cuándo hablé con ellas por última vez.",
  "marketplace.plugin.folk.prompt.addNote":
    "Añade una nota al perfil de folk de Jane Doe sobre la llamada introductoria de hoy.",
  "marketplace.plugin.folk.prompt.staleDeals": "¿Qué acuerdos llevan más de 30 días sin actividad?",
  "marketplace.plugin.freee.tagline": "Contabilidad, RR. HH. y facturas",
  "marketplace.plugin.freee.description":
    "freee permite a los agentes leer y actualizar datos de contabilidad, facturas, RR. HH. y nóminas, y control de horas en la cuenta de freee con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de freee desde el navegador.",
  "marketplace.plugin.freee.app":
    "Acceso a contabilidad, facturas, RR. HH. y control de horas, mediante el servidor MCP de freee con inicio de sesión en el navegador.",
  "marketplace.plugin.freee.prompt.monthlyPl": "Resume los ingresos y gastos de este mes en la contabilidad de freee.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "Lista las facturas cuya fecha de vencimiento ya pasó.",
  "marketplace.plugin.freee.prompt.draftInvoice": "Redacta una factura para Example Co. por 10 horas de consultoría.",
  "marketplace.plugin.futu.tagline": "Datos de mercado y cartera",
  "marketplace.plugin.futu.description":
    "Futu permite a los agentes leer cotizaciones de acciones, datos de mercado y posiciones de la cartera en la cuenta de Futu con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Futu desde el navegador.",
  "marketplace.plugin.futu.app":
    "Acceso a cotizaciones, datos de mercado y cartera, mediante el servidor MCP de Futu con inicio de sesión en el navegador.",
  "marketplace.plugin.futu.prompt.quote": "¿Cuál es la última cotización y el rango del día de Tencent (00700)?",
  "marketplace.plugin.futu.prompt.positions": "Resume mis posiciones actuales y sus pérdidas y ganancias.",
  "marketplace.plugin.futu.prompt.watchlist":
    "Compara el rendimiento a 30 días de las acciones de mi lista de seguimiento.",
  "marketplace.plugin.gitbook.tagline": "Espacios de documentación",
  "marketplace.plugin.gitbook.description":
    "GitBook permite a los agentes buscar y leer páginas en los espacios de documentación de la organización de GitBook con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de GitBook desde el navegador.",
  "marketplace.plugin.gitbook.app":
    "Búsqueda en la documentación y acceso a páginas, mediante el servidor MCP de GitBook con inicio de sesión en el navegador.",
  "marketplace.plugin.gitbook.prompt.searchDocs":
    "Busca en nuestra documentación de GitBook cómo se rotan las claves de API.",
  "marketplace.plugin.gitbook.prompt.outdated":
    "¿Qué páginas del espacio de referencia de la API mencionan los endpoints antiguos de v1?",
  "marketplace.plugin.gitbook.prompt.draftPage":
    "Redacta una página de primeros pasos a partir de la documentación de instalación existente.",
  "marketplace.plugin.godaddy.tagline": "Búsqueda de nombres de dominio",
  "marketplace.plugin.godaddy.description":
    "GoDaddy permite a los agentes comprobar si hay nombres de dominio disponibles y sugerir nombres a partir de palabras clave o de la descripción de un negocio. Solo lee datos públicos de dominios y no puede comprar dominios ni cambiar el DNS. No necesita cuenta ni clave.",
  "marketplace.plugin.godaddy.app":
    "Comprobación de disponibilidad de dominios y sugerencias de nombres, mediante el servidor MCP de GoDaddy sin inicio de sesión.",
  "marketplace.plugin.godaddy.prompt.availability":
    "¿Está disponible northwind-bakery.com? Comprueba también los nombres .com, .co y .shop.",
  "marketplace.plugin.godaddy.prompt.suggest":
    "Sugiere diez nombres de dominio cortos para un negocio de peluquería canina a domicilio.",
  "marketplace.plugin.godaddy.prompt.compare":
    "¿Cuáles de estos cinco nombres siguen disponibles: brightdesk, deskly, workbay, tasknest, plannr?",
  "marketplace.plugin.gojiberry.tagline": "Señales de leads B2B",
  "marketplace.plugin.gojiberry.description":
    "Gojiberry permite a los agentes leer señales de leads B2B, datos enriquecidos de leads y resultados de campañas en la cuenta de Gojiberry con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Gojiberry desde el navegador.",
  "marketplace.plugin.gojiberry.app":
    "Acceso a señales de leads, enriquecimiento y campañas, mediante el servidor MCP de Gojiberry con inicio de sesión en el navegador.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "¿Qué leads mostraron señales de compra esta semana?",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "Resume lo que Gojiberry sabe de los leads de Acme.",
  "marketplace.plugin.gojiberry.prompt.campaignResults": "¿Cómo van mis campañas activas en respuestas?",
  "marketplace.plugin.grafana.tagline": "Paneles, métricas y registros",
  "marketplace.plugin.grafana.description":
    "Grafana Cloud permite a los agentes buscar paneles, consultar métricas y registros, y leer alertas e incidencias en el stack de Grafana Cloud con sesión iniciada. El usuario necesita el rol Cloud MCP User e inicia sesión desde el navegador.",
  "marketplace.plugin.grafana.app":
    "Acceso a paneles, métricas, registros y alertas, mediante el servidor MCP de Grafana Labs con inicio de sesión en el navegador.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "¿Qué alertas están disparadas ahora mismo y desde cuándo?",
  "marketplace.plugin.grafana.prompt.errorLogs":
    "Muéstrame los registros de errores del servicio de pago de la última hora.",
  "marketplace.plugin.grafana.prompt.findDashboard":
    "Encuentra el panel de latencia de la API y resume las últimas 24 horas.",
  "marketplace.plugin.granola.tagline": "Búsqueda de notas de reuniones",
  "marketplace.plugin.granola.description":
    "Granola permite a los agentes buscar y leer notas y transcripciones de reuniones en la cuenta de Granola con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Granola desde el navegador.",
  "marketplace.plugin.granola.app":
    "Búsqueda de notas y transcripciones de reuniones, mediante el servidor MCP de Granola con inicio de sesión en el navegador.",
  "marketplace.plugin.granola.prompt.weekRecap": "Resume mis reuniones de esta semana y las decisiones que tomamos.",
  "marketplace.plugin.granola.prompt.findNote":
    "Encuentra mis notas de la llamada en la que hablamos del plan de contratación.",
  "marketplace.plugin.granola.prompt.followUp":
    "Redacta un correo de seguimiento a partir de las notas de mi última reunión.",
  "marketplace.plugin.greenhouse.tagline": "Selección de personal y candidatos",
  "marketplace.plugin.greenhouse.description":
    "Greenhouse permite a los agentes leer vacantes, candidatos, solicitudes y comentarios de entrevistas en la cuenta de Greenhouse con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Greenhouse desde el navegador.",
  "marketplace.plugin.greenhouse.app":
    "Acceso a vacantes, candidatos, solicitudes y comentarios, mediante el servidor MCP de Greenhouse con inicio de sesión en el navegador.",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "Lista mis vacantes abiertas y cuántos candidatos activos tiene cada una.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "Resume los comentarios de la entrevista del último candidato a ingeniero de backend.",
  "marketplace.plugin.greenhouse.prompt.stuck": "¿Qué solicitudes llevan más de dos semanas en la misma etapa?",
  "marketplace.plugin.guru.tagline": "Búsqueda de conocimiento de la empresa",
  "marketplace.plugin.guru.description":
    "Guru permite a los agentes buscar conocimiento verificado de la empresa, responder preguntas con él y redactar tarjetas nuevas en el espacio de trabajo de Guru con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Guru desde el navegador.",
  "marketplace.plugin.guru.app":
    "Búsqueda de conocimiento, respuestas y borradores de tarjetas, mediante el servidor MCP de Guru con inicio de sesión en el navegador.",
  "marketplace.plugin.guru.prompt.policy": "¿Cuál es nuestra política de gastos de viaje según Guru?",
  "marketplace.plugin.guru.prompt.onboarding":
    "Encuentra las tarjetas de Guru que debería leer primero un nuevo agente de soporte.",
  "marketplace.plugin.guru.prompt.draftCard":
    "Redacta una tarjeta de Guru que explique cómo restablecer la contraseña de un cliente.",
  "marketplace.plugin.harmonic.tagline": "Datos de empresas e inversores",
  "marketplace.plugin.harmonic.description":
    "Harmonic permite a los agentes buscar empresas, personas e inversores, y leer sus datos de financiación y plantilla con la cuenta de Harmonic con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Harmonic desde el navegador.",
  "marketplace.plugin.harmonic.app":
    "Búsqueda de empresas, personas e inversores, mediante el servidor MCP de Harmonic con inicio de sesión en el navegador.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "Encuentra startups climáticas en fase semilla de Europa que hayan captado fondos en los últimos seis meses.",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Resume el historial de financiación y el crecimiento de la plantilla de Acme Robotics.",
  "marketplace.plugin.harmonic.prompt.founders":
    "¿Quiénes son los fundadores de Acme Robotics y dónde trabajaron antes?",
  "marketplace.plugin.helium10.tagline": "Investigación para vendedores de Amazon",
  "marketplace.plugin.helium10.description":
    "Helium 10 permite a los agentes investigar productos y palabras clave de Amazon y leer datos de vendedores con la cuenta de Helium 10 con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Helium 10 desde el navegador.",
  "marketplace.plugin.helium10.app":
    "Acceso a datos de productos, palabras clave y vendedores, mediante el servidor MCP de Helium 10 con inicio de sesión en el navegador.",
  "marketplace.plugin.helium10.prompt.keywords":
    "Encuentra palabras clave de alto volumen para una botella de agua de acero inoxidable en Amazon EE. UU.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "Compara los 10 principales anuncios de esterillas de yoga por ventas y reseñas.",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "Redacta un título de producto y cinco viñetas para mi tabla de cortar de bambú.",
  "marketplace.plugin.helpscout.tagline": "Conversaciones de soporte e informes",
  "marketplace.plugin.helpscout.description":
    "Help Scout permite a los agentes buscar conversaciones de soporte, obtener informes y buscar artículos de Docs en la cuenta de Help Scout con sesión iniciada. El acceso es de solo lectura, y cada usuario inicia sesión desde el navegador.",
  "marketplace.plugin.helpscout.app":
    "Búsqueda de conversaciones, informes y búsqueda en Docs, mediante el servidor MCP de Help Scout con inicio de sesión en el navegador.",
  "marketplace.plugin.helpscout.prompt.topIssues":
    "¿Cuáles fueron los problemas más comunes de los clientes esta semana?",
  "marketplace.plugin.helpscout.prompt.report": "Obtén el informe de tiempos de respuesta del mes pasado.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "Encuentra las conversaciones en las que los clientes preguntaron por reembolsos de planes anuales.",
  "marketplace.plugin.hevy.tagline": "Registro de entrenamientos",
  "marketplace.plugin.hevy.description":
    "Hevy permite a los agentes leer tus entrenamientos, rutinas, historial de ejercicios y medidas corporales. Los agentes también pueden registrar o cambiar entrenamientos, rutinas y medidas, y añadir ejercicios personalizados y carpetas de rutinas. Un servidor MCP de la comunidad se ejecuta en el equipo que ejecuta OpenBot, con la clave de API de tu cuenta de Hevy. La clave de API necesita Hevy Pro. Los agentes no pueden eliminar datos en Hevy.",
  "marketplace.plugin.hevy.app":
    "Entrenamientos, rutinas, historial de ejercicios y medidas corporales, mediante un servidor MCP local con tu clave de API de Hevy.",
  "marketplace.plugin.hevy.prompt.week": "Resume mis entrenamientos de la última semana.",
  "marketplace.plugin.hevy.prompt.progress": "¿Cómo ha cambiado mi press de banca en los últimos tres meses?",
  "marketplace.plugin.hevy.prompt.routine": "Crea en Hevy una rutina de tres días de empuje, tirón y pierna.",
  "marketplace.plugin.hex.tagline": "Proyectos de datos y análisis",
  "marketplace.plugin.hex.description":
    "Hex permite a los agentes buscar proyectos, leer sus resultados y hacer preguntas sobre datos en el espacio de trabajo de Hex con sesión iniciada. Necesita un plan Team o Enterprise, y cada usuario inicia sesión desde el navegador.",
  "marketplace.plugin.hex.app":
    "Búsqueda de proyectos, resultados y preguntas sobre datos, mediante el servidor MCP de Hex con inicio de sesión en el navegador.",
  "marketplace.plugin.hex.prompt.findProject":
    "Encuentra el proyecto de Hex que hace seguimiento de los usuarios activos semanales.",
  "marketplace.plugin.hex.prompt.question": "¿Cómo cambiaron los ingresos por región el último trimestre?",
  "marketplace.plugin.hex.prompt.explain":
    "Explica qué calcula el proyecto de análisis de cancelaciones y qué tablas usa.",
  "marketplace.plugin.heyreach.tagline": "Campañas de contacto en LinkedIn",
  "marketplace.plugin.heyreach.description":
    "HeyReach permite a los agentes leer campañas de contacto en LinkedIn, listas de leads y conversaciones en el espacio de trabajo de HeyReach con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de HeyReach desde el navegador.",
  "marketplace.plugin.heyreach.app":
    "Acceso a campañas, listas de leads y conversaciones, mediante el servidor MCP de HeyReach con inicio de sesión en el navegador.",
  "marketplace.plugin.heyreach.prompt.campaignStats":
    "¿Cómo van mis campañas activas en tasas de aceptación y de respuesta?",
  "marketplace.plugin.heyreach.prompt.replies": "Lista los leads que respondieron esta semana y qué dijeron.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "Redacta un breve seguimiento por LinkedIn para un lead que aceptó pero no respondió.",
  "marketplace.plugin.highlevel.tagline": "Espacio de trabajo de CRM y marketing",
  "marketplace.plugin.highlevel.description":
    "HighLevel permite a los agentes leer y actualizar contactos, conversaciones, oportunidades y calendarios en una subcuenta de HighLevel. Cada usuario se conecta con un token de Private Integration y el ID de ubicación de su propia subcuenta.",
  "marketplace.plugin.highlevel.app":
    "Acceso a contactos, conversaciones, oportunidades y calendarios, mediante el servidor MCP de HighLevel con un token de Private Integration.",
  "marketplace.plugin.highlevel.prompt.newLeads": "Lista los contactos que se añadieron esta semana.",
  "marketplace.plugin.highlevel.prompt.pipeline": "Resume las oportunidades de mi pipeline de ventas por etapa.",
  "marketplace.plugin.highlevel.prompt.appointments": "¿Qué citas tengo reservadas en mi calendario para mañana?",
  "marketplace.plugin.hospitable.tagline": "Gestión de alquileres de corta estancia",
  "marketplace.plugin.hospitable.description":
    "Hospitable permite a los agentes leer propiedades, reservas, calendarios y transacciones, y redactar respuestas a los mensajes de huéspedes en la cuenta de anfitrión con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Hospitable desde el navegador.",
  "marketplace.plugin.hospitable.app":
    "Propiedades, reservas, calendarios y mensajes de huéspedes, mediante el servidor MCP de Hospitable con inicio de sesión en el navegador.",
  "marketplace.plugin.hospitable.prompt.checkIns": "¿Qué huéspedes hacen el check-in esta semana y en qué propiedades?",
  "marketplace.plugin.hospitable.prompt.guestInbox": "Resume los mensajes de huéspedes que aún necesitan respuesta.",
  "marketplace.plugin.hospitable.prompt.draftReply":
    "Redacta una respuesta a la última pregunta de un huésped sobre el aparcamiento.",
  "marketplace.plugin.hostinger.tagline": "Hosting, dominios y DNS",
  "marketplace.plugin.hostinger.description":
    "Hostinger permite a los agentes leer y gestionar sitios web, dominios, registros DNS e instancias VPS en la cuenta de Hostinger con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Hostinger desde el navegador.",
  "marketplace.plugin.hostinger.app":
    "Gestión de hosting, dominios, DNS y VPS, mediante el servidor MCP de Hostinger con inicio de sesión en el navegador.",
  "marketplace.plugin.hostinger.prompt.domains": "Lista mis dominios y muestra cuáles caducan en los próximos 60 días.",
  "marketplace.plugin.hostinger.prompt.dns": "Muéstrame los registros DNS de mi dominio principal.",
  "marketplace.plugin.hostinger.prompt.vps": "¿Cuál es el estado y el plan de cada una de mis instancias VPS?",
  "marketplace.plugin.hubspot.tagline": "Registros de CRM, acuerdos y notas",
  "marketplace.plugin.hubspot.description":
    "HubSpot permite a los agentes buscar y leer contactos, empresas, acuerdos y tickets, y crear o actualizar registros, asociaciones, notas y tareas. El servidor local de HubSpot se ejecuta con una clave de servicio de tu cuenta de HubSpot. Los ámbitos de la clave definen lo que los agentes pueden leer y cambiar. El servidor no tiene herramientas para eliminar.",
  "marketplace.plugin.hubspot.app":
    "Búsqueda en el CRM, actualización de registros y asociaciones, notas y tareas, mediante el servidor MCP local de HubSpot con una clave de servicio.",
  "marketplace.plugin.hubspot.prompt.deals": "Resume mis acuerdos abiertos por etapa e importe.",
  "marketplace.plugin.hubspot.prompt.contact": "¿Qué sabemos de los contactos de esta empresa?",
  "marketplace.plugin.hubspot.prompt.note": "Añade en HubSpot una nota sobre la llamada de hoy a este contacto.",
  "marketplace.plugin.ibkr.tagline": "Datos de la cuenta de corretaje",
  "marketplace.plugin.ibkr.description":
    "IBKR permite a los agentes leer posiciones, saldos, órdenes y datos de mercado de la cuenta de Interactive Brokers con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Interactive Brokers desde el navegador.",
  "marketplace.plugin.ibkr.app":
    "Posiciones, saldos, órdenes y datos de mercado, mediante el servidor MCP de Interactive Brokers con inicio de sesión en el navegador.",
  "marketplace.plugin.ibkr.prompt.positions":
    "Resume mis posiciones actuales y sus pérdidas y ganancias no realizadas.",
  "marketplace.plugin.ibkr.prompt.balances": "¿Cuál es mi saldo en efectivo y mi poder de compra?",
  "marketplace.plugin.ibkr.prompt.quote": "Muéstrame la última cotización y el rango diario de AAPL.",
  "marketplace.plugin.ifttt.tagline": "Conecta apps y dispositivos",
  "marketplace.plugin.ifttt.description":
    "IFTTT permite a los agentes ejecutar acciones en los servicios y dispositivos conectados a la cuenta de IFTTT con sesión iniciada, como un mensaje de Slack o luces inteligentes, y crear applets. Cada usuario inicia sesión en su propia cuenta de IFTTT desde el navegador.",
  "marketplace.plugin.ifttt.app":
    "Acciones en servicios conectados y creación de applets, mediante el servidor MCP de IFTTT con inicio de sesión en el navegador.",
  "marketplace.plugin.ifttt.prompt.services": "¿Cuáles de mis servicios conectados puedes usar a través de IFTTT?",
  "marketplace.plugin.ifttt.prompt.ideas":
    "Sugiere applets que guarden en la nube los archivos adjuntos de los correos nuevos.",
  "marketplace.plugin.ifttt.prompt.draftApplet": "Configura un applet que encienda la luz de mi porche al atardecer.",
  "marketplace.plugin.incidentio.tagline": "Incidentes y guardias",
  "marketplace.plugin.incidentio.description":
    "incident.io permite a los agentes leer incidentes, alertas, turnos de guardia y entradas del catálogo, y actualizar incidentes en la organización con sesión iniciada. Un administrador debe activar el servidor MCP en Settings, y cada usuario inicia sesión desde el navegador.",
  "marketplace.plugin.incidentio.app":
    "Incidentes, alertas, turnos de guardia y catálogo, mediante el servidor MCP de incident.io con inicio de sesión en el navegador.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "Lista los incidentes abiertos y su gravedad.",
  "marketplace.plugin.incidentio.prompt.onCall": "¿Quién está de guardia ahora mismo en el equipo de plataforma?",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "Redacta un resumen del incidente de la base de datos de ayer para el postmortem.",
  "marketplace.plugin.instantly.tagline": "Campañas de correo en frío",
  "marketplace.plugin.instantly.description":
    "Instantly permite a los agentes leer campañas, leads y analíticas, y redactar campañas y listas de leads en el espacio de trabajo con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Instantly desde el navegador.",
  "marketplace.plugin.instantly.app":
    "Campañas, leads y analíticas, mediante el servidor MCP de Instantly con inicio de sesión en el navegador.",
  "marketplace.plugin.instantly.prompt.campaignStats":
    "Compara las tasas de apertura y de respuesta de mis campañas activas.",
  "marketplace.plugin.instantly.prompt.leads": "¿Qué leads respondieron esta semana y a qué campaña?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "Redacta una secuencia de seguimiento de tres pasos para la nueva lista de leads de SaaS, pero no la lances.",
  "marketplace.plugin.intercom.tagline": "Conversaciones de atención al cliente",
  "marketplace.plugin.intercom.description":
    "Intercom permite a los agentes buscar y leer conversaciones, tickets y contactos en el espacio de trabajo con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Intercom desde el navegador; esta dirección es para espacios de trabajo alojados en EE. UU.",
  "marketplace.plugin.intercom.app":
    "Búsqueda de conversaciones, tickets y contactos, mediante el servidor MCP de Intercom con inicio de sesión en el navegador.",
  "marketplace.plugin.intercom.prompt.openConversations": "Resume las conversaciones abiertas de las últimas 24 horas.",
  "marketplace.plugin.intercom.prompt.customer":
    "Muéstrame las conversaciones y tickets recientes del correo de este cliente.",
  "marketplace.plugin.intercom.prompt.themes":
    "¿Cuáles son los temas más comunes de las conversaciones de soporte de esta semana?",
  "marketplace.plugin.invideo.tagline": "Generación de vídeo con IA",
  "marketplace.plugin.invideo.description":
    "invideo permite a los agentes generar vídeos a partir de un guion o de una instrucción en la cuenta de invideo con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de invideo desde el navegador.",
  "marketplace.plugin.invideo.app":
    "Generación de vídeo a partir de guiones e instrucciones, mediante el servidor MCP de invideo con inicio de sesión en el navegador.",
  "marketplace.plugin.invideo.prompt.explainer":
    "Crea un vídeo explicativo de 60 segundos sobre cómo nuestra app sincroniza archivos.",
  "marketplace.plugin.invideo.prompt.script": "Convierte esta entrada del blog en un vídeo corto con voz en off.",
  "marketplace.plugin.invideo.prompt.social":
    "Crea un vídeo vertical de 30 segundos que anuncie nuestras rebajas de primavera.",
  "marketplace.plugin.jobtread.tagline": "Gestión de obras de construcción",
  "marketplace.plugin.jobtread.description":
    "JobTread permite a los agentes leer y actualizar trabajos, presupuestos, diarios de obra, tareas y documentos en la organización de JobTread con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de JobTread desde el navegador.",
  "marketplace.plugin.jobtread.app":
    "Trabajos, presupuestos, diarios de obra y tareas, mediante el servidor MCP de JobTread con inicio de sesión en el navegador.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "Lista mis trabajos activos y su estado actual.",
  "marketplace.plugin.jobtread.prompt.budget":
    "Compara el presupuesto y los costes reales de la reforma de cocina de Smith.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "Redacta el diario de obra de hoy para el trabajo de Main Street a partir de estas notas.",
  "marketplace.plugin.kajabi.tagline": "Cursos y negocio de creadores",
  "marketplace.plugin.kajabi.description":
    "Kajabi permite a los agentes leer y gestionar productos, cursos, contactos y ofertas en el sitio de Kajabi con sesión iniciada. No puede cobrar pagos ni enviar difusiones por correo.",
  "marketplace.plugin.kajabi.app":
    "Productos, cursos, contactos y ofertas, mediante el servidor MCP de Kajabi con inicio de sesión en el navegador.",
  "marketplace.plugin.kajabi.prompt.products": "Lista mis productos y cursos y cuántos miembros tiene cada uno.",
  "marketplace.plugin.kajabi.prompt.contacts": "¿Qué contactos se unieron en los últimos 30 días?",
  "marketplace.plugin.kajabi.prompt.courseOutline": "Redacta un esquema para un nuevo módulo del curso sobre precios.",
  "marketplace.plugin.kensho.tagline": "Datos financieros de S&P Global",
  "marketplace.plugin.kensho.description":
    "Kensho permite a los agentes leer datos financieros de empresas de S&P Global, transcripciones de llamadas de resultados y datos de mercado mediante la API de Kensho lista para LLM. Necesita una suscripción a S&P Global o Kensho, y cada usuario inicia sesión desde el navegador.",
  "marketplace.plugin.kensho.app":
    "Datos financieros de empresas, transcripciones y datos de mercado, mediante el servidor MCP de Kensho con inicio de sesión en el navegador.",
  "marketplace.plugin.kensho.prompt.financials":
    "Muéstrame los ingresos y el margen operativo de Microsoft de los últimos cinco años.",
  "marketplace.plugin.kensho.prompt.transcript": "Resume la última llamada de resultados de Nvidia.",
  "marketplace.plugin.kensho.prompt.compare": "Compara la deuda neta de las tres mayores aerolíneas de EE. UU.",
  "marketplace.plugin.kit.tagline": "Newsletters por correo para creadores",
  "marketplace.plugin.kit.description":
    "Kit permite a los agentes leer suscriptores, etiquetas, segmentos, secuencias y difusiones, gestionar suscriptores y redactar difusiones en la cuenta de Kit con sesión iniciada. Nunca envía una difusión y necesita un plan de pago de Kit.",
  "marketplace.plugin.kit.app":
    "Suscriptores, etiquetas, secuencias y borradores de difusiones, mediante el servidor MCP de Kit con inicio de sesión en el navegador.",
  "marketplace.plugin.kit.prompt.growth": "¿Cuántos suscriptores gané este mes y desde qué formularios?",
  "marketplace.plugin.kit.prompt.broadcastStats":
    "Compara las tasas de apertura y de clics de mis últimas cinco difusiones.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "Redacta una difusión que anuncie mi nuevo taller.",
  "marketplace.plugin.klaviyo.tagline": "Marketing por correo y SMS",
  "marketplace.plugin.klaviyo.description":
    "Klaviyo permite a los agentes leer campañas, flujos, listas, segmentos, perfiles e informes de rendimiento, y redactar campañas en la cuenta de Klaviyo con sesión iniciada. Cada usuario inicia sesión desde el navegador con un rol de Owner, Admin o Manager.",
  "marketplace.plugin.klaviyo.app":
    "Campañas, flujos, segmentos e informes, mediante el servidor MCP de Klaviyo con inicio de sesión en el navegador.",
  "marketplace.plugin.klaviyo.prompt.campaignReport": "¿Qué campañas de correo generaron más ingresos el mes pasado?",
  "marketplace.plugin.klaviyo.prompt.flows":
    "Resume el rendimiento de mis flujos de bienvenida y de carrito abandonado.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "Redacta una campaña de correo para la nueva colección de verano, pero no la programes.",
  "marketplace.plugin.knowify.tagline": "Gestión de trabajos para contratistas",
  "marketplace.plugin.knowify.description":
    "Knowify permite a los agentes leer trabajos, clientes, presupuestos, facturas y registros de horas en la cuenta de Knowify con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Knowify desde el navegador.",
  "marketplace.plugin.knowify.app":
    "Trabajos, clientes, presupuestos y facturas, mediante el servidor MCP de Knowify con inicio de sesión en el navegador.",
  "marketplace.plugin.knowify.prompt.activeJobs":
    "Lista mis trabajos activos y cuánto de cada presupuesto se ha usado.",
  "marketplace.plugin.knowify.prompt.unpaid": "¿Qué facturas están vencidas y de qué clientes?",
  "marketplace.plugin.knowify.prompt.estimate":
    "Redacta un presupuesto para la reforma de un baño a partir de estas notas.",
  "marketplace.plugin.krisp.tagline": "Notas y transcripciones de reuniones",
  "marketplace.plugin.krisp.description":
    "Krisp permite a los agentes buscar y leer transcripciones de reuniones, resúmenes, tareas pendientes y próximas reuniones en la cuenta de Krisp con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Krisp desde el navegador.",
  "marketplace.plugin.krisp.app":
    "Transcripciones, resúmenes y tareas pendientes de reuniones, mediante el servidor MCP de Krisp con inicio de sesión en el navegador.",
  "marketplace.plugin.krisp.prompt.actionItems": "Lista las tareas pendientes de mis reuniones de esta semana.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "Resume la llamada de ayer con el equipo de diseño.",
  "marketplace.plugin.krisp.prompt.upcoming":
    "¿Qué reuniones tengo mañana y qué hablamos la última vez con cada grupo?",
  "marketplace.plugin.lark.tagline": "Documentos y mensajería de equipo",
  "marketplace.plugin.lark.description":
    "Lark permite a los agentes buscar, leer, crear y comentar documentos, leer chats de grupo y mensajes, y encontrar usuarios en el espacio de trabajo de Lark con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Lark desde el navegador.",
  "marketplace.plugin.lark.app":
    "Documentos, chats de grupo y búsqueda de usuarios, mediante el servidor MCP de Lark con inicio de sesión en el navegador.",
  "marketplace.plugin.lark.prompt.findDoc":
    "Encuentra el documento más reciente de la hoja de ruta del producto y resúmelo.",
  "marketplace.plugin.lark.prompt.chatSummary": "Resume los mensajes de hoy en el chat de grupo del proyecto.",
  "marketplace.plugin.lark.prompt.draftDoc": "Crea un documento con notas de reunión a partir de estos puntos.",
  "marketplace.plugin.launchdarkly.tagline": "Feature flags y experimentos",
  "marketplace.plugin.launchdarkly.description":
    "LaunchDarkly permite a los agentes leer, crear y actualizar feature flags, segmentos y configuraciones de IA en la cuenta de LaunchDarkly con sesión iniciada. Cada usuario inicia sesión desde el navegador; las instancias de la UE y Federal no son compatibles.",
  "marketplace.plugin.launchdarkly.app":
    "Feature flags, segmentos y configuraciones de IA, mediante el servidor MCP de LaunchDarkly con inicio de sesión en el navegador.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "¿Qué feature flags no han cambiado en 90 días y se pueden limpiar sin riesgo?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus":
    "Muéstrame las reglas de segmentación del flag new-checkout en producción.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "Crea un flag booleano para el despliegue del modo oscuro, desactivado en todos los entornos.",
  "marketplace.plugin.lemlist.tagline": "Campañas de prospección comercial",
  "marketplace.plugin.lemlist.description":
    "lemlist permite a los agentes leer campañas, leads y estadísticas de campañas, y redactar secuencias y listas de leads en el equipo con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de lemlist desde el navegador.",
  "marketplace.plugin.lemlist.app":
    "Campañas, leads y estadísticas, mediante el servidor MCP de lemlist con inicio de sesión en el navegador.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "Compara las tasas de respuesta de mis campañas activas.",
  "marketplace.plugin.lemlist.prompt.interested": "¿Qué leads se marcaron como interesados esta semana?",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "Redacta una secuencia de cuatro pasos para fundadores de agencias, pero no la lances.",
  "marketplace.plugin.littlebird.tagline": "Memoria personal de trabajo",
  "marketplace.plugin.littlebird.description":
    "Littlebird permite a los agentes buscar en la memoria de Littlebird del usuario con sesión iniciada: reuniones, decisiones y trabajo anterior. Necesita un plan Littlebird Power o superior, y cada usuario inicia sesión desde el navegador.",
  "marketplace.plugin.littlebird.app":
    "Búsqueda de reuniones, decisiones y trabajo anterior, mediante el servidor MCP de Littlebird con inicio de sesión en el navegador.",
  "marketplace.plugin.littlebird.prompt.decisions": "¿Qué decidimos la semana pasada sobre el cambio de precios?",
  "marketplace.plugin.littlebird.prompt.recap": "Resume en qué trabajé ayer.",
  "marketplace.plugin.littlebird.prompt.context": "Encuentra lo que hablé con Anna sobre el plan de lanzamiento.",
  "marketplace.plugin.localmcp.tagline": "Apps en tu equipo",
  "marketplace.plugin.localmcp.description":
    "LMCP permite a los agentes usar el correo, el calendario, los archivos y otras apps del propio equipo Mac o Windows del usuario mediante el relay de LMCP. El usuario debe instalar la app LMCP y activar Cloud Data Forwarding, y luego iniciar sesión desde el navegador.",
  "marketplace.plugin.localmcp.app":
    "Correo, calendario y archivos del equipo del usuario, mediante el servidor MCP de Colibird con inicio de sesión en el navegador.",
  "marketplace.plugin.localmcp.prompt.calendar": "¿Qué hay en mi calendario para mañana?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "Resume mis correos sin leer de hoy.",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "Redacta una respuesta al último correo de mi jefe, pero no la envíes.",
  "marketplace.plugin.longbridge.tagline": "Corretaje y datos de mercado",
  "marketplace.plugin.longbridge.description":
    "Longbridge permite a los agentes leer cotizaciones, datos de mercado, posiciones y saldos de la cuenta de Longbridge con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Longbridge desde el navegador.",
  "marketplace.plugin.longbridge.app":
    "Cotizaciones, datos de mercado, posiciones y saldos, mediante el servidor MCP de Longbridge con inicio de sesión en el navegador.",
  "marketplace.plugin.longbridge.prompt.positions": "Resume mis posiciones y sus pérdidas y ganancias de hoy.",
  "marketplace.plugin.longbridge.prompt.quote": "Muéstrame la última cotización y el volumen de negociación de TSLA.",
  "marketplace.plugin.longbridge.prompt.watch": "Compara la variación de precio de este mes de AAPL, MSFT y NVDA.",
  "marketplace.plugin.lovable.tagline": "Crea apps a partir de instrucciones",
  "marketplace.plugin.lovable.description":
    "Lovable permite a los agentes crear proyectos, enviar solicitudes de desarrollo, leer analíticas de proyectos y publicar proyectos en el espacio de trabajo de Lovable con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Lovable desde el navegador.",
  "marketplace.plugin.lovable.app":
    "Creación de proyectos, solicitudes de desarrollo y analíticas, mediante el servidor MCP de Lovable con inicio de sesión en el navegador.",
  "marketplace.plugin.lovable.prompt.projects":
    "Lista mis proyectos de Lovable y cuándo se cambió cada uno por última vez.",
  "marketplace.plugin.lovable.prompt.newApp":
    "Empieza un proyecto nuevo para un seguimiento de hábitos sencillo con página de inicio de sesión.",
  "marketplace.plugin.lovable.prompt.change":
    "En mi proyecto de landing page, añade una sección de precios con tres planes.",
  "marketplace.plugin.lusha.tagline": "Datos de contactos y empresas B2B",
  "marketplace.plugin.lusha.description":
    "Lusha permite a los agentes buscar y enriquecer contactos y empresas con datos B2B de la cuenta de Lusha con sesión iniciada. El enriquecimiento usa los créditos de Lusha de la cuenta.",
  "marketplace.plugin.lusha.app":
    "Búsqueda y enriquecimiento de contactos y empresas, mediante el servidor MCP de Lusha con inicio de sesión en el navegador.",
  "marketplace.plugin.lusha.prompt.company":
    "Encuentra el tamaño, el sector y la ubicación de la empresa Acme Robotics.",
  "marketplace.plugin.lusha.prompt.prospects":
    "Encuentra directores de marketing de empresas de software en Berlín con entre 50 y 200 empleados.",
  "marketplace.plugin.lusha.prompt.enrich": "Enriquece esta lista de cinco contactos con cargos y empresas.",
  "marketplace.plugin.magicpatterns.tagline": "Prototipos de interfaz con IA",
  "marketplace.plugin.magicpatterns.description":
    "Magic Patterns permite a los agentes crear y leer diseños de interfaz y prototipos en la cuenta de Magic Patterns con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Magic Patterns desde el navegador.",
  "marketplace.plugin.magicpatterns.app":
    "Generación de diseños de interfaz y prototipos, mediante el servidor MCP de Magic Patterns con inicio de sesión en el navegador.",
  "marketplace.plugin.magicpatterns.prompt.dashboard":
    "Diseña una página de ajustes para una app de gestión de proyectos.",
  "marketplace.plugin.magicpatterns.prompt.iterate": "Haz más sencillo el diseño de la bienvenida y usa menos pasos.",
  "marketplace.plugin.magicpatterns.prompt.code": "Obtén el código de mi último diseño para añadirlo a la app.",
  "marketplace.plugin.magnific.tagline": "Herramientas de imagen y vídeo con IA",
  "marketplace.plugin.magnific.description":
    "Magnific permite a los agentes generar, ampliar y editar imágenes y vídeos con la cuenta de Magnific con sesión iniciada. Necesita un plan de pago de Magnific y usa los créditos de la cuenta.",
  "marketplace.plugin.magnific.app":
    "Generación y ampliación de imágenes y vídeos, mediante el servidor MCP de Magnific con inicio de sesión en el navegador.",
  "marketplace.plugin.magnific.prompt.heroImage":
    "Genera una imagen principal de un espacio de trabajo tranquilo al amanecer.",
  "marketplace.plugin.magnific.prompt.upscale": "Amplía esta foto de producto a 4K.",
  "marketplace.plugin.magnific.prompt.variations": "Crea tres variaciones de estilo de este boceto de logotipo.",
  "marketplace.plugin.mailerlite.tagline": "Marketing por correo",
  "marketplace.plugin.mailerlite.description":
    "MailerLite permite a los agentes leer suscriptores, grupos, campañas y automatizaciones, y redactar campañas en la cuenta de MailerLite con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de MailerLite desde el navegador.",
  "marketplace.plugin.mailerlite.app":
    "Suscriptores, grupos, campañas y automatizaciones, mediante el servidor MCP de MailerLite con inicio de sesión en el navegador.",
  "marketplace.plugin.mailerlite.prompt.campaignStats":
    "Compara las tasas de apertura y de clics de mis últimas cinco campañas.",
  "marketplace.plugin.mailerlite.prompt.groups": "¿Cuántos suscriptores activos hay en cada grupo?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "Redacta una newsletter sobre nuestras nuevas funciones, pero no la envíes.",
  "marketplace.plugin.make.tagline": "Automatización visual de flujos de trabajo",
  "marketplace.plugin.make.description":
    "Make permite a los agentes listar, leer y ejecutar los escenarios de la organización de Make con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Make desde el navegador.",
  "marketplace.plugin.make.app":
    "Búsqueda y ejecución de escenarios, mediante el servidor MCP de Make con inicio de sesión en el navegador.",
  "marketplace.plugin.make.prompt.scenarios": "Lista mis escenarios activos y cuáles fallaron esta semana.",
  "marketplace.plugin.make.prompt.explain": "Explica paso a paso qué hace mi escenario de captación de leads.",
  "marketplace.plugin.make.prompt.inputs": "¿Qué entradas necesita mi escenario del informe semanal?",
  "marketplace.plugin.massive.tagline": "Datos de mercado de acciones y criptomonedas",
  "marketplace.plugin.massive.description":
    "Massive permite a los agentes leer datos de mercado de acciones, opciones, divisas y criptomonedas, como precios, agregados y detalles de empresas, con la cuenta de Massive con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Massive desde el navegador.",
  "marketplace.plugin.massive.app":
    "Datos de mercado de acciones, opciones, divisas y criptomonedas, mediante el servidor MCP de Massive con inicio de sesión en el navegador.",
  "marketplace.plugin.massive.prompt.dailyBars": "Muéstrame los precios de cierre diarios de AAPL del último mes.",
  "marketplace.plugin.massive.prompt.compare": "Compara la rentabilidad en lo que va de año de SPY, QQQ e IWM.",
  "marketplace.plugin.massive.prompt.crypto": "¿Cuáles son el precio actual y el volumen de 24 horas de Bitcoin?",
  "marketplace.plugin.mem.tagline": "Notas y colecciones",
  "marketplace.plugin.mem.description":
    "Mem permite a los agentes buscar, leer y crear notas, y organizarlas en colecciones. Cada usuario inicia sesión en su propia cuenta de Mem desde el navegador.",
  "marketplace.plugin.mem.app":
    "Búsqueda y lectura de notas, creación de notas y colecciones, mediante el servidor MCP de Mem con inicio de sesión en el navegador.",
  "marketplace.plugin.mem.prompt.findNotes":
    "Encuentra mis notas sobre la reunión de planificación del tercer trimestre y resúmelas.",
  "marketplace.plugin.mem.prompt.newNote": "Crea una nota con las tareas pendientes de esta conversación.",
  "marketplace.plugin.mem.prompt.collection": "Lista las notas de mi colección Research del último mes.",
  "marketplace.plugin.mercury.tagline": "Cuentas bancarias y transacciones de empresa",
  "marketplace.plugin.mercury.description":
    "Mercury permite a los agentes leer saldos de cuentas, transacciones, tarjetas y destinatarios, y redactar solicitudes de pago que necesitan aprobación en Mercury. Cada usuario inicia sesión en su propia cuenta de Mercury desde el navegador.",
  "marketplace.plugin.mercury.app":
    "Saldos, transacciones, tarjetas y solicitudes de pago, mediante el servidor MCP de Mercury con inicio de sesión en el navegador.",
  "marketplace.plugin.mercury.prompt.balances": "¿Cuáles son los saldos actuales de mis cuentas de Mercury?",
  "marketplace.plugin.mercury.prompt.spend": "Resume el gasto con tarjeta del mes pasado por categoría.",
  "marketplace.plugin.mercury.prompt.receipts": "¿A qué transacciones de este mes les falta un recibo o una nota?",
  "marketplace.plugin.metaAds.tagline": "Campañas publicitarias de Facebook e Instagram",
  "marketplace.plugin.metaAds.description":
    "Meta Ads permite a los agentes leer el rendimiento de campañas, conjuntos de anuncios y anuncios, y redactar cambios en campañas en las cuentas publicitarias que el usuario puede gestionar. Cada usuario inicia sesión en su propia cuenta de Meta desde el navegador.",
  "marketplace.plugin.metaAds.app":
    "Informes y gestión de campañas, mediante el servidor MCP de Meta con inicio de sesión en el navegador.",
  "marketplace.plugin.metaAds.prompt.performance":
    "¿Cómo rindieron mis campañas la semana pasada? Muéstrame el gasto, los resultados y el coste por resultado.",
  "marketplace.plugin.metaAds.prompt.underperform":
    "¿Qué conjuntos de anuncios tienen el coste por resultado más alto este mes?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Redacta tres opciones de titular y de texto principal para un nuevo anuncio de rebajas de primavera.",
  "marketplace.plugin.metricool.tagline": "Analítica y planificación de redes sociales",
  "marketplace.plugin.metricool.description":
    "Metricool permite a los agentes leer analíticas de redes sociales y anuncios de las marcas conectadas, y planificar posts en el calendario de contenido. Cada usuario inicia sesión en su propia cuenta de Metricool desde el navegador.",
  "marketplace.plugin.metricool.app":
    "Analítica social y planificación de posts, mediante el servidor MCP de Metricool con inicio de sesión en el navegador.",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "¿Cuáles de mis posts de Instagram tuvieron más interacción el mes pasado?",
  "marketplace.plugin.metricool.prompt.bestTime":
    "¿Cuáles son los mejores momentos para publicar en LinkedIn para mi marca?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "Redacta un post para el próximo martes sobre la actualización de nuestro producto, pero no lo programes.",
  "marketplace.plugin.miro.tagline": "Tableros, diagramas y documentos",
  "marketplace.plugin.miro.description":
    "Miro permite a los agentes leer el contenido de los tableros y crear diagramas, documentos y tablas en los tableros a los que el usuario tiene acceso. Cada usuario inicia sesión en su propia cuenta de Miro desde el navegador.",
  "marketplace.plugin.miro.app":
    "Lectura de tableros y creación de diagramas, mediante el servidor MCP de Miro con inicio de sesión en el navegador.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "Resume las notas adhesivas de mi tablero de retrospectiva.",
  "marketplace.plugin.miro.prompt.flowchart":
    "Crea en un tablero nuevo un diagrama de flujo del proceso de registro de usuarios.",
  "marketplace.plugin.miro.prompt.boardToSpec":
    "Convierte las ideas de este tablero en una especificación breve del producto.",
  "marketplace.plugin.mixpanel.tagline": "Analítica de producto e informes",
  "marketplace.plugin.mixpanel.description":
    "Mixpanel permite a los agentes consultar eventos, embudos, retención e informes guardados en los proyectos a los que el usuario tiene acceso. Cada usuario inicia sesión en su propia cuenta de Mixpanel desde el navegador.",
  "marketplace.plugin.mixpanel.app":
    "Consultas de eventos, embudos y retención, mediante el servidor MCP de Mixpanel con inicio de sesión en el navegador.",
  "marketplace.plugin.mixpanel.prompt.signups": "¿Cuántos registros tuvimos cada semana de este trimestre?",
  "marketplace.plugin.mixpanel.prompt.funnel": "¿Dónde abandonan los usuarios el embudo de bienvenida?",
  "marketplace.plugin.mixpanel.prompt.retention":
    "Compara la retención a 30 días de los usuarios de las dos últimas versiones.",
  "marketplace.plugin.mobbin.tagline": "Referencias de interfaces de apps reales",
  "marketplace.plugin.mobbin.description":
    "Mobbin permite a los agentes buscar pantallas, flujos y elementos de interfaz de apps móviles y web reales como referencia de diseño. Cada usuario inicia sesión en su propia cuenta de Mobbin desde el navegador.",
  "marketplace.plugin.mobbin.app":
    "Búsqueda de pantallas, flujos y elementos de interfaz, mediante el servidor MCP de Mobbin con inicio de sesión en el navegador.",
  "marketplace.plugin.mobbin.prompt.onboarding": "Muéstrame flujos de bienvenida de apps de finanzas populares.",
  "marketplace.plugin.mobbin.prompt.paywall": "Encuentra ejemplos de pantallas de suscripción de pago en iOS.",
  "marketplace.plugin.mobbin.prompt.compare": "Compara cómo diseñan su pantalla de búsqueda tres apps de viajes.",
  "marketplace.plugin.monarch.tagline": "Finanzas personales y presupuestos",
  "marketplace.plugin.monarch.description":
    "Monarch permite a los agentes leer cuentas, transacciones, presupuestos y flujo de caja en la cuenta de Monarch del usuario. Cada usuario inicia sesión en su propia cuenta de Monarch desde el navegador.",
  "marketplace.plugin.monarch.app":
    "Cuentas, transacciones, presupuestos y flujo de caja, mediante el servidor MCP de Monarch con inicio de sesión en el navegador.",
  "marketplace.plugin.monarch.prompt.spending": "¿Cuánto gasté en comer fuera el mes pasado?",
  "marketplace.plugin.monarch.prompt.budget": "¿En qué categorías del presupuesto me he pasado este mes?",
  "marketplace.plugin.monarch.prompt.cashFlow": "Resume mis ingresos y gastos de los últimos tres meses.",
  "marketplace.plugin.monday.tagline": "Tableros, elementos y actualizaciones",
  "marketplace.plugin.monday.description":
    "monday.com permite a los agentes leer tableros y elementos, crear y actualizar elementos, y publicar actualizaciones en los espacios de trabajo a los que el usuario tiene acceso. Puede que un administrador de la cuenta deba instalar antes la app MCP de monday.",
  "marketplace.plugin.monday.app":
    "Lectura de tableros y elementos, creación de elementos y actualizaciones, mediante el servidor MCP de monday.com con inicio de sesión en el navegador.",
  "marketplace.plugin.monday.prompt.myItems": "¿Qué elementos tengo asignados con vencimiento esta semana?",
  "marketplace.plugin.monday.prompt.stuck":
    "¿Qué elementos del tablero de la hoja de ruta del producto están estancados?",
  "marketplace.plugin.monday.prompt.newItem":
    "Crea un elemento en el tablero de marketing para el lanzamiento de la newsletter con fecha límite el viernes.",
  "marketplace.plugin.moomoo.tagline": "Cotizaciones y cuenta de corretaje",
  "marketplace.plugin.moomoo.description":
    "moomoo permite a los agentes leer cotizaciones de mercado, posiciones y órdenes, y colocar órdenes en la cuenta de corretaje con sesión iniciada. Las órdenes usan fondos reales.",
  "marketplace.plugin.moomoo.app":
    "Datos de mercado, posiciones y órdenes, mediante el servidor MCP de moomoo con inicio de sesión en el navegador.",
  "marketplace.plugin.moomoo.prompt.quote": "¿Cuál es la última cotización de AAPL y cómo se movió hoy?",
  "marketplace.plugin.moomoo.prompt.positions":
    "Resume mis posiciones actuales y sus pérdidas y ganancias no realizadas.",
  "marketplace.plugin.moomoo.prompt.orders": "Lista mis órdenes abiertas y las ejecuciones recientes.",
  "marketplace.plugin.mural.tagline": "Lienzos, notas adhesivas y diagramas",
  "marketplace.plugin.mural.description":
    "Mural permite a los agentes leer murales y añadirles notas adhesivas, texto y diagramas en los espacios de trabajo a los que el usuario tiene acceso. Cada usuario inicia sesión en su propia cuenta de Mural desde el navegador.",
  "marketplace.plugin.mural.app":
    "Lectura de murales y edición de lienzos, mediante el servidor MCP de Mural con inicio de sesión en el navegador.",
  "marketplace.plugin.mural.prompt.summarize": "Resume las ideas de mi mural de lluvia de ideas.",
  "marketplace.plugin.mural.prompt.cluster": "Agrupa las notas adhesivas de este mural por temas.",
  "marketplace.plugin.mural.prompt.journey":
    "Crea en un mural nuevo un mapa del recorrido del cliente en nuestro proceso de pago.",
  "marketplace.plugin.navan.tagline": "Datos de viajes y gastos",
  "marketplace.plugin.navan.description":
    "Navan permite a los agentes leer datos de viajes y gastos, como resúmenes de gasto, transacciones y detalles de la política. Cada usuario inicia sesión en su propia cuenta de Navan desde el navegador.",
  "marketplace.plugin.navan.app":
    "Informes de viajes y gastos, mediante el servidor MCP de Navan con inicio de sesión en el navegador.",
  "marketplace.plugin.navan.prompt.travelSpend": "¿Cuánto gastó nuestro equipo en viajes el último trimestre?",
  "marketplace.plugin.navan.prompt.outOfPolicy": "Lista los gastos del mes pasado que están fuera de la política.",
  "marketplace.plugin.navan.prompt.topVendors": "¿En qué hoteles y aerolíneas gastamos más este año?",
  "marketplace.plugin.northbeam.tagline": "Datos de atribución de marketing",
  "marketplace.plugin.northbeam.description":
    "Northbeam permite a los agentes leer ingresos atribuidos, gasto y retorno de la inversión publicitaria en canales y campañas de marketing. Cada usuario inicia sesión en su propia cuenta de Northbeam desde el navegador.",
  "marketplace.plugin.northbeam.app":
    "Informes de atribución y rendimiento por canal, mediante el servidor MCP de Northbeam con inicio de sesión en el navegador.",
  "marketplace.plugin.northbeam.prompt.roas": "¿Cuál fue el ROAS por canal en los últimos 30 días?",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "¿Qué campañas de Meta generaron más ingresos atribuidos la semana pasada?",
  "marketplace.plugin.northbeam.prompt.spendTrend":
    "Compara el gasto y los ingresos de este mes con los del mes pasado.",
  "marketplace.plugin.omneky.tagline": "Generación de creatividades publicitarias con IA",
  "marketplace.plugin.omneky.description":
    "Omneky permite a los agentes leer datos de marca y generar creatividades publicitarias de imagen y vídeo. La generación usa créditos de Omneky.",
  "marketplace.plugin.omneky.app":
    "Datos de marca y generación de creatividades publicitarias, mediante el servidor MCP de Omneky con inicio de sesión en el navegador.",
  "marketplace.plugin.omneky.prompt.brand": "Resume las pautas de marca guardadas en mi cuenta de Omneky.",
  "marketplace.plugin.omneky.prompt.imageAds":
    "Genera tres opciones de anuncios de imagen para nuestras rebajas de verano.",
  "marketplace.plugin.omneky.prompt.adCopy": "Redacta titulares para un anuncio en vídeo sobre nuestro nuevo producto.",
  "marketplace.plugin.openart.tagline": "Imágenes y vídeos con IA",
  "marketplace.plugin.openart.description":
    "OpenArt permite a los agentes generar y editar imágenes y vídeos con modelos de IA. La generación usa créditos de OpenArt.",
  "marketplace.plugin.openart.app":
    "Generación de imágenes y vídeos, mediante el servidor MCP de OpenArt con inicio de sesión en el navegador.",
  "marketplace.plugin.openart.prompt.image": "Genera una ilustración en acuarela de un faro al atardecer.",
  "marketplace.plugin.openart.prompt.video": "Crea un vídeo corto de esta foto de producto girando despacio.",
  "marketplace.plugin.openart.prompt.variations": "Crea tres variaciones de estilo de mi última imagen.",
  "marketplace.plugin.opusclip.tagline": "Clips cortos a partir de vídeos largos",
  "marketplace.plugin.opusclip.description":
    "OpusClip permite a los agentes convertir vídeos largos en clips cortos y leer los clips y proyectos de la cuenta del usuario. Cada usuario inicia sesión en su propia cuenta de OpusClip desde el navegador.",
  "marketplace.plugin.opusclip.app":
    "Generación de clips y acceso a proyectos, mediante el servidor MCP de OpusClip con inicio de sesión en el navegador.",
  "marketplace.plugin.opusclip.prompt.clip": "Crea clips cortos a partir del enlace de este episodio de pódcast.",
  "marketplace.plugin.opusclip.prompt.projects": "Lista mis proyectos recientes y su estado.",
  "marketplace.plugin.opusclip.prompt.bestClips":
    "¿Qué clips de mi último proyecto tienen la puntuación de viralidad más alta?",
  "marketplace.plugin.otter.tagline": "Transcripciones y notas de reuniones",
  "marketplace.plugin.otter.description":
    "Otter.ai permite a los agentes buscar y leer transcripciones y resúmenes de reuniones en la cuenta de Otter del usuario. El acceso es de solo lectura.",
  "marketplace.plugin.otter.app":
    "Búsqueda de reuniones y lectura de transcripciones, mediante el servidor MCP de Otter.ai con inicio de sesión en el navegador.",
  "marketplace.plugin.otter.prompt.lastMeeting": "Resume mi última reunión y lista las tareas pendientes.",
  "marketplace.plugin.otter.prompt.search": "Encuentra las reuniones de este mes en las que se habló de precios.",
  "marketplace.plugin.otter.prompt.followUp": "Redacta un correo de seguimiento de la llamada con el cliente de ayer.",
  "marketplace.plugin.pandadoc.tagline": "Documentos, propuestas y firmas electrónicas",
  "marketplace.plugin.pandadoc.description":
    "PandaDoc permite a los agentes listar documentos y plantillas, comprobar el estado de los documentos y crear documentos a partir de plantillas. Cada usuario inicia sesión en su propia cuenta de PandaDoc desde el navegador.",
  "marketplace.plugin.pandadoc.app":
    "Acceso a documentos y plantillas y creación de documentos, mediante el servidor MCP de PandaDoc con inicio de sesión en el navegador.",
  "marketplace.plugin.pandadoc.prompt.status": "¿Cuáles de mis documentos están esperando una firma?",
  "marketplace.plugin.pandadoc.prompt.templates": "Lista mis plantillas de propuestas.",
  "marketplace.plugin.pandadoc.prompt.draft":
    "Crea un borrador de propuesta para Acme Corp a partir de mi plantilla estándar.",
  "marketplace.plugin.parallel.tagline": "Búsqueda y extracción web",
  "marketplace.plugin.parallel.description":
    "Parallel permite a los agentes buscar en la web, extraer contenido de páginas y responder preguntas con evidencia web actual. La búsqueda y la extracción de páginas no necesitan cuenta ni clave.",
  "marketplace.plugin.parallel.app":
    "Búsqueda web, extracción de páginas y respuestas basadas en la web, mediante el servidor MCP de Parallel sin inicio de sesión.",
  "marketplace.plugin.parallel.prompt.search":
    "Encuentra las últimas notas de la versión de PostgreSQL y resume las funciones nuevas.",
  "marketplace.plugin.parallel.prompt.extract": "Extrae la tabla de precios de esta página.",
  "marketplace.plugin.parallel.prompt.question":
    "¿Qué países europeos han adoptado hasta ahora la cartera digital eIDAS 2.0? Cita las fuentes.",
  "marketplace.plugin.pennylane.tagline": "Contabilidad y facturas",
  "marketplace.plugin.pennylane.description":
    "Pennylane permite a los agentes leer datos de contabilidad, como facturas, transacciones y asientos del libro mayor. El acceso es de solo lectura.",
  "marketplace.plugin.pennylane.app":
    "Lectura de facturas, transacciones y libro mayor, mediante el servidor MCP de Pennylane con inicio de sesión en el navegador.",
  "marketplace.plugin.pennylane.prompt.unpaid": "Lista las facturas de clientes que están vencidas.",
  "marketplace.plugin.pennylane.prompt.expenses":
    "Resume los gastos con proveedores por categoría del último trimestre.",
  "marketplace.plugin.pennylane.prompt.revenue":
    "¿Cómo se comparan los ingresos de este mes con los del mismo mes del año pasado?",
  "marketplace.plugin.picsart.tagline": "Herramientas de imagen, vídeo y audio con IA",
  "marketplace.plugin.picsart.description":
    "Picsart permite a los agentes generar y editar imágenes, vídeos y audio con herramientas de IA, como la eliminación de fondos y la ampliación. Algunas herramientas usan créditos de Picsart.",
  "marketplace.plugin.picsart.app":
    "Generación y edición de imagen, vídeo y audio, mediante el servidor MCP de Picsart con inicio de sesión en el navegador.",
  "marketplace.plugin.picsart.prompt.removeBg": "Quita el fondo de esta foto de producto.",
  "marketplace.plugin.picsart.prompt.upscale": "Amplía esta imagen al doble de su tamaño.",
  "marketplace.plugin.picsart.prompt.generate": "Genera una imagen de banner para la inauguración de una cafetería.",
  "marketplace.plugin.pipedrive.tagline": "Acuerdos y contactos del CRM de ventas",
  "marketplace.plugin.pipedrive.description":
    "Pipedrive permite a los agentes buscar y leer acuerdos, contactos y actividades, y crear y actualizar registros en el CRM del usuario. Cada usuario inicia sesión en su propia cuenta de Pipedrive desde el navegador.",
  "marketplace.plugin.pipedrive.app":
    "Gestión de acuerdos, contactos y actividades, mediante el servidor MCP de Pipedrive con inicio de sesión en el navegador.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "Resume mis acuerdos abiertos por etapa y valor.",
  "marketplace.plugin.pipedrive.prompt.stale": "¿Qué acuerdos no han tenido actividad en las últimas dos semanas?",
  "marketplace.plugin.pipedrive.prompt.activity":
    "Añade una actividad de llamada de seguimiento para el acuerdo de Acme el próximo lunes.",
  "marketplace.plugin.planetscale.tagline": "Bases de datos, ramas y análisis de consultas",
  "marketplace.plugin.planetscale.description":
    "PlanetScale permite a los agentes listar bases de datos y ramas, leer esquemas y análisis de consultas, y ejecutar consultas según lo que permita el administrador de la organización. Cada usuario inicia sesión en su propia cuenta de PlanetScale desde el navegador.",
  "marketplace.plugin.planetscale.app":
    "Acceso a bases de datos, ramas, esquemas y análisis de consultas, mediante el servidor MCP de PlanetScale con inicio de sesión en el navegador.",
  "marketplace.plugin.planetscale.prompt.databases": "Lista mis bases de datos y sus ramas.",
  "marketplace.plugin.planetscale.prompt.slowQueries":
    "¿Qué consultas fueron las más lentas en la rama main esta semana?",
  "marketplace.plugin.planetscale.prompt.schema": "Muéstrame el esquema de la tabla users en la rama main.",
  "marketplace.plugin.planningcenter.tagline": "Personas, servicios y grupos de la iglesia",
  "marketplace.plugin.planningcenter.description":
    "Planning Center permite a los agentes leer datos de personas, planes de servicio, grupos, inscripciones, check-ins, calendario y donaciones en la organización del usuario. Cada usuario inicia sesión en su propia cuenta de Planning Center desde el navegador.",
  "marketplace.plugin.planningcenter.app":
    "Datos de personas, servicios, grupos y donaciones, mediante el servidor MCP de Planning Center con inicio de sesión en el navegador.",
  "marketplace.plugin.planningcenter.prompt.sunday":
    "¿Quién está programado para servir este domingo y quién no ha confirmado?",
  "marketplace.plugin.planningcenter.prompt.checkins":
    "¿Cómo cambió la asistencia registrada en los check-ins en los últimos dos meses?",
  "marketplace.plugin.planningcenter.prompt.groups": "Lista los grupos que se reúnen entre semana por la tarde.",
  "marketplace.plugin.plaud.tagline": "Grabaciones, transcripciones y resúmenes",
  "marketplace.plugin.plaud.description":
    "Plaud permite a los agentes buscar grabaciones y leer transcripciones y resúmenes con IA de la cuenta de Plaud del usuario. Cada usuario inicia sesión en su propia cuenta de Plaud desde el navegador.",
  "marketplace.plugin.plaud.app":
    "Búsqueda de grabaciones, transcripciones y resúmenes, mediante el servidor MCP de Plaud con inicio de sesión en el navegador.",
  "marketplace.plugin.plaud.prompt.latest": "Resume mi grabación más reciente.",
  "marketplace.plugin.plaud.prompt.search": "Encuentra las grabaciones de esta semana que mencionen el presupuesto.",
  "marketplace.plugin.plaud.prompt.notes":
    "Redacta notas de reunión de la grabación de ayer con las decisiones y las tareas pendientes.",
  "marketplace.plugin.postman.tagline": "Colecciones y espacios de trabajo de API",
  "marketplace.plugin.postman.description":
    "Postman permite a los agentes leer y actualizar espacios de trabajo, colecciones, entornos y especificaciones de API en la cuenta de Postman del usuario. Cada usuario inicia sesión en su propia cuenta de Postman desde el navegador.",
  "marketplace.plugin.postman.app":
    "Acceso a espacios de trabajo, colecciones, entornos y especificaciones, mediante el servidor MCP de Postman con inicio de sesión en el navegador.",
  "marketplace.plugin.postman.prompt.collections": "Lista las colecciones de mi espacio de trabajo de equipo.",
  "marketplace.plugin.postman.prompt.document":
    "Escribe la documentación de las solicitudes de mi colección de la API de Payments.",
  "marketplace.plugin.profound.tagline": "Analítica de visibilidad en búsquedas con IA",
  "marketplace.plugin.profound.description":
    "Profound permite a los agentes leer cómo aparece una marca en los motores de respuestas de IA, incluidos los datos de visibilidad, citas y prompts. Cada usuario inicia sesión en su propia cuenta de Profound desde el navegador.",
  "marketplace.plugin.profound.app":
    "Informes de visibilidad, citas y prompts, mediante el servidor MCP de Profound con inicio de sesión en el navegador.",
  "marketplace.plugin.profound.prompt.visibility":
    "¿Cómo cambió este mes la visibilidad de nuestra marca en las respuestas de IA?",
  "marketplace.plugin.profound.prompt.citations":
    "¿Qué dominios se citan con más frecuencia en las respuestas sobre nuestra categoría?",
  "marketplace.plugin.profound.prompt.competitors":
    "Compara nuestra visibilidad con la de nuestros tres principales competidores.",
  "marketplace.plugin.public.tagline": "Cuentas de corretaje y trading",
  "marketplace.plugin.public.description":
    "Public permite a los agentes leer las cuentas, la cartera, el historial de órdenes y las cotizaciones de un cliente de Public, y previsualizar y colocar órdenes. Cada usuario inicia sesión en su propia cuenta de Public desde el navegador, y una orden colocada así es una orden real con dinero real.",
  "marketplace.plugin.public.app":
    "Cuentas, cartera, datos de mercado y órdenes, mediante el servidor MCP de Public con inicio de sesión en el navegador.",
  "marketplace.plugin.public.prompt.portfolio": "Resume mi cartera de Public y cómo se movió hoy.",
  "marketplace.plugin.public.prompt.quotes": "¿Cuáles son las últimas cotizaciones de AAPL y MSFT?",
  "marketplace.plugin.public.prompt.orders": "¿Cuáles de mis órdenes se ejecutaron esta semana?",
  "marketplace.plugin.pylon.tagline": "Incidencias de atención al cliente",
  "marketplace.plugin.pylon.description":
    "Pylon permite a los agentes consultar y actualizar incidencias de soporte, cuentas y contactos en el espacio de trabajo de Pylon del usuario con sesión iniciada. Un administrador de Pylon debe activar antes el acceso MCP del espacio de trabajo.",
  "marketplace.plugin.pylon.app":
    "Incidencias de soporte, cuentas y contactos, mediante el servidor MCP de Pylon con inicio de sesión en el navegador.",
  "marketplace.plugin.pylon.prompt.waiting": "¿Qué incidencias de alta prioridad siguen esperando nuestra respuesta?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Resume las incidencias abiertas de la cuenta de Acme.",
  "marketplace.plugin.pylon.prompt.draftReply":
    "Redacta una respuesta a la incidencia más reciente sobre errores de inicio de sesión.",
  "marketplace.plugin.qonto.tagline": "Banca y tarjetas de empresa",
  "marketplace.plugin.qonto.description":
    "Qonto permite a los agentes leer cuentas de empresa, saldos, tarjetas y transacciones, y actuar sobre los datos de Qonto dentro de los permisos del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Qonto desde el navegador.",
  "marketplace.plugin.qonto.app":
    "Cuentas, tarjetas y transacciones, mediante el servidor MCP de Qonto con inicio de sesión en el navegador.",
  "marketplace.plugin.qonto.prompt.balances": "¿Cuál es el saldo de cada una de mis cuentas de Qonto?",
  "marketplace.plugin.qonto.prompt.missingReceipts":
    "Lista las transacciones con tarjeta del mes pasado que no tienen recibo.",
  "marketplace.plugin.qonto.prompt.spendCategories": "Resume nuestro gasto por categoría de este trimestre.",
  "marketplace.plugin.quo.tagline": "Llamadas y mensajes de texto de empresa",
  "marketplace.plugin.quo.description":
    "Quo (antes OpenPhone) permite a los agentes leer llamadas, mensajes de texto, transcripciones de llamadas y contactos en el espacio de trabajo de Quo del usuario con sesión iniciada, y enviar mensajes. Cada usuario inicia sesión en su propia cuenta de Quo desde el navegador.",
  "marketplace.plugin.quo.app":
    "Llamadas, mensajes, transcripciones y contactos, mediante el servidor MCP de Quo con inicio de sesión en el navegador.",
  "marketplace.plugin.quo.prompt.missedCalls": "Resume las llamadas que perdí ayer.",
  "marketplace.plugin.quo.prompt.lastCall": "¿Qué dijo el cliente en mi última llamada con Jordan?",
  "marketplace.plugin.quo.prompt.draftText":
    "Redacta una respuesta por mensaje de texto al mensaje sin leer más reciente.",
  "marketplace.plugin.raindrop.tagline": "Marcadores y destacados",
  "marketplace.plugin.raindrop.description":
    "Raindrop.io permite a los agentes buscar, guardar y organizar los marcadores, colecciones, etiquetas y destacados del usuario con sesión iniciada. El servidor MCP está en beta y necesita un plan Raindrop.io Pro.",
  "marketplace.plugin.raindrop.app":
    "Marcadores, colecciones, etiquetas y destacados, mediante el servidor MCP de Raindrop.io con inicio de sesión en el navegador.",
  "marketplace.plugin.raindrop.prompt.findSaved":
    "Encuentra mis artículos guardados sobre el rendimiento de TypeScript.",
  "marketplace.plugin.raindrop.prompt.untagged": "¿Qué marcadores de mi colección Unsorted no tienen etiquetas?",
  "marketplace.plugin.raindrop.prompt.highlights": "Resume los destacados que guardé este mes.",
  "marketplace.plugin.ramp.tagline": "Gastos, tarjetas y facturas",
  "marketplace.plugin.ramp.description":
    "Ramp permite a los agentes trabajar con datos de gasto, como transacciones, tarjetas y facturas, como el usuario con sesión iniciada y dentro de sus permisos. Al iniciar sesión, el usuario elige acceso completo o de solo lectura.",
  "marketplace.plugin.ramp.app":
    "Transacciones, tarjetas y facturas, mediante el servidor MCP de Ramp con inicio de sesión en el navegador.",
  "marketplace.plugin.ramp.prompt.missingReceipts":
    "¿A cuáles de mis transacciones con tarjeta de este mes les faltan recibos?",
  "marketplace.plugin.ramp.prompt.departmentSpend":
    "Resume el gasto con tarjeta de empresa por departamento del último trimestre.",
  "marketplace.plugin.ramp.prompt.bills": "¿Qué facturas vencen en las próximas dos semanas?",
  "marketplace.plugin.readai.tagline": "Informes y transcripciones de reuniones",
  "marketplace.plugin.readai.description":
    "Read AI permite a los agentes buscar y leer los informes, resúmenes, transcripciones y tareas pendientes de reuniones del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Read AI desde el navegador.",
  "marketplace.plugin.readai.app":
    "Informes, transcripciones y tareas pendientes de reuniones, mediante el servidor MCP de Read AI con inicio de sesión en el navegador.",
  "marketplace.plugin.readai.prompt.yesterday": "Resume mis reuniones de ayer.",
  "marketplace.plugin.readai.prompt.actionItems": "¿Qué tareas pendientes me asignaron esta semana?",
  "marketplace.plugin.readai.prompt.decision":
    "¿Qué decidimos sobre la fecha de lanzamiento en la última sincronización de producto?",
  "marketplace.plugin.readwise.tagline": "Destacados y lecturas guardadas",
  "marketplace.plugin.readwise.description":
    "Readwise permite a los agentes buscar en los destacados del usuario con sesión iniciada y leer los documentos guardados en Readwise Reader. Cada usuario inicia sesión en su propia cuenta de Readwise desde el navegador.",
  "marketplace.plugin.readwise.app":
    "Destacados y documentos de Reader, mediante el servidor MCP de Readwise con inicio de sesión en el navegador.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "Encuentra mis destacados sobre la formación de hábitos.",
  "marketplace.plugin.readwise.prompt.unread": "¿Qué guardé esta semana en Reader que aún no he leído?",
  "marketplace.plugin.readwise.prompt.bookSummary": "Resume los destacados del último libro que terminé.",
  "marketplace.plugin.refero.tagline": "Referencias de diseño de interfaces",
  "marketplace.plugin.refero.description":
    "Refero permite a los agentes buscar en una biblioteca de pantallas, flujos y estilos de apps y sitios web reales como referencia de diseño. Necesita una suscripción a Refero Pro.",
  "marketplace.plugin.refero.app":
    "Búsqueda de referencias de diseño, mediante el servidor MCP de Refero con inicio de sesión en el navegador.",
  "marketplace.plugin.refero.prompt.onboarding": "Encuentra pantallas de bienvenida de apps fintech.",
  "marketplace.plugin.refero.prompt.pricing": "Muéstrame páginas de precios con un interruptor mensual y anual.",
  "marketplace.plugin.refero.prompt.emptyStates": "Encuentra diseños de estados vacíos para un gestor de tareas.",
  "marketplace.plugin.restream.tagline": "Directos y grabaciones",
  "marketplace.plugin.restream.description":
    "Restream permite a los agentes leer y gestionar eventos de streaming, destinos, grabaciones, clips y analíticas de emisión en la cuenta del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Restream desde el navegador.",
  "marketplace.plugin.restream.app":
    "Eventos, destinos, grabaciones y analíticas, mediante el servidor MCP de Restream con inicio de sesión en el navegador.",
  "marketplace.plugin.restream.prompt.upcoming": "Lista mis próximas emisiones programadas.",
  "marketplace.plugin.restream.prompt.viewers": "¿Cuál de mis destinos tuvo más espectadores en mi última emisión?",
  "marketplace.plugin.restream.prompt.recordings": "Encuentra las grabaciones de mis emisiones de la semana pasada.",
  "marketplace.plugin.riverside.tagline": "Grabaciones, clips y transcripciones",
  "marketplace.plugin.riverside.description":
    "Riverside permite a los agentes buscar en transcripciones de grabaciones, crear clips y editar grabaciones en los estudios del usuario con sesión iniciada. Necesita un plan Riverside Grow o superior.",
  "marketplace.plugin.riverside.app":
    "Grabaciones, clips y transcripciones, mediante el servidor MCP de Riverside con inicio de sesión en el navegador.",
  "marketplace.plugin.riverside.prompt.findTopic":
    "Encuentra dónde habló mi invitado de precios en el episodio de la semana pasada.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "Sugiere tres clips cortos de mi última grabación.",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "Resume la transcripción de mi grabación más reciente.",
  "marketplace.plugin.roam.tagline": "Notas y páginas en grafo",
  "marketplace.plugin.roam.description":
    "Roam Research permite a los agentes buscar, leer y añadir bloques y páginas en los grafos de Roam del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Roam desde el navegador.",
  "marketplace.plugin.roam.app":
    "Búsqueda en el grafo, páginas y bloques, mediante el servidor MCP de Roam Research con inicio de sesión en el navegador.",
  "marketplace.plugin.roam.prompt.dailyNotes": "¿Qué escribí en mis notas diarias esta semana?",
  "marketplace.plugin.roam.prompt.backlinks": "Encuentra todos los bloques que enlazan a [[Project Atlas]].",
  "marketplace.plugin.roam.prompt.addNotes": "Añade a mi página diaria un bloque con las notas de la reunión de hoy.",
  "marketplace.plugin.runpod.tagline": "Pods de GPU y serverless",
  "marketplace.plugin.runpod.description":
    "Runpod permite a los agentes listar y gestionar pods, endpoints serverless, plantillas y volúmenes de red en la cuenta del usuario con sesión iniciada. Los pods y endpoints que crea un agente usan el crédito de la cuenta.",
  "marketplace.plugin.runpod.app":
    "Pods, endpoints serverless, plantillas y volúmenes, mediante el servidor MCP de Runpod con inicio de sesión en el navegador.",
  "marketplace.plugin.runpod.prompt.runningPods": "Lista mis pods en ejecución y sus tipos de GPU.",
  "marketplace.plugin.runpod.prompt.volumes": "¿Qué volúmenes de red tengo y en qué centros de datos?",
  "marketplace.plugin.runpod.prompt.templates": "Muéstrame las plantillas que he creado.",
  "marketplace.plugin.runway.tagline": "Generación de imágenes y vídeo con IA",
  "marketplace.plugin.runway.description":
    "Runway permite a los agentes generar imágenes y vídeos con modelos de Runway en la cuenta del usuario con sesión iniciada. Cada generación usa créditos de la cuenta.",
  "marketplace.plugin.runway.app":
    "Generación de imágenes y vídeo, mediante el servidor MCP de Runway con inicio de sesión en el navegador.",
  "marketplace.plugin.runway.prompt.productImage":
    "Genera una imagen cuadrada de producto de una taza de cerámica sobre una mesa de madera.",
  "marketplace.plugin.runway.prompt.shortVideo": "Crea un vídeo de 5 segundos de un barquito de papel bajo la lluvia.",
  "marketplace.plugin.runway.prompt.imageToVideo":
    "Convierte esta imagen en un vídeo corto con un lento movimiento panorámico de cámara.",
  "marketplace.plugin.ryze.tagline": "Analítica de campañas publicitarias",
  "marketplace.plugin.ryze.description":
    "Ryze AI permite a los agentes leer y analizar el rendimiento de campañas de Google Ads y Meta Ads en las cuentas publicitarias que el usuario con sesión iniciada conecta a Ryze AI.",
  "marketplace.plugin.ryze.app":
    "Analítica de Google Ads y Meta Ads, mediante el servidor MCP de Ryze AI con inicio de sesión en el navegador.",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "¿Qué campañas de Google Ads tuvieron el coste por conversión más alto la semana pasada?",
  "marketplace.plugin.ryze.prompt.metaRoas": "Compara el gasto y el ROAS de Meta Ads de los últimos 30 días.",
  "marketplace.plugin.ryze.prompt.lowPerformers": "¿Qué conjuntos de anuncios rinden tan mal que debería revisarlos?",
  "marketplace.plugin.salesloft.tagline": "Pipeline de ventas y cadencias",
  "marketplace.plugin.salesloft.description":
    "Salesloft permite a los agentes leer personas, cuentas, cadencias, llamadas y acuerdos en el espacio de trabajo de Salesloft del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Salesloft desde el navegador.",
  "marketplace.plugin.salesloft.app":
    "Personas, cuentas, cadencias, llamadas y acuerdos, mediante el servidor MCP de Salesloft con inicio de sesión en el navegador.",
  "marketplace.plugin.salesloft.prompt.staleDeals": "¿Cuáles de mis acuerdos llevan dos semanas sin actividad?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Resume mi última llamada con la cuenta de Acme.",
  "marketplace.plugin.salesloft.prompt.replies": "¿Qué personas de mis cadencias respondieron esta semana?",
  "marketplace.plugin.sanity.tagline": "Consultas de contenido y documentos",
  "marketplace.plugin.sanity.description":
    "Sanity permite a los agentes ejecutar consultas GROQ, leer y editar documentos, y buscar en la documentación de Sanity en los proyectos del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Sanity desde el navegador.",
  "marketplace.plugin.sanity.app":
    "Consultas GROQ, documentos y búsqueda en la documentación, mediante el servidor MCP de Sanity con inicio de sesión en el navegador.",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "Lista las entradas del blog publicadas este mes en mi dataset de producción.",
  "marketplace.plugin.sanity.prompt.groq": "Escribe una consulta GROQ para todos los productos que no tienen imagen.",
  "marketplace.plugin.sanity.prompt.draftDoc":
    'Redacta un documento de artículo nuevo titulado "Spring release notes".',
  "marketplace.plugin.scrapecreators.tagline": "Datos públicos de redes sociales",
  "marketplace.plugin.scrapecreators.description":
    "Scrape Creators permite a los agentes leer perfiles, posts y comentarios públicos de plataformas sociales como TikTok, Instagram y YouTube. Al iniciar sesión, el usuario introduce en el navegador una clave de API de Scrape Creators, y cada solicitud usa créditos de la cuenta.",
  "marketplace.plugin.scrapecreators.app":
    "Perfiles y posts públicos de redes sociales, mediante el servidor MCP de Scrape Creators con inicio de sesión en el navegador.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "Obtén los últimos 10 posts de la cuenta de Instagram @nasa.",
  "marketplace.plugin.scrapecreators.prompt.followers": "Compara el número de seguidores en TikTok de @nike y @adidas.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos": "Resume los últimos vídeos del canal de YouTube MKBHD.",
  "marketplace.plugin.searchatlas.tagline": "Datos de SEO, contenido y anuncios",
  "marketplace.plugin.searchatlas.description":
    "Search Atlas permite a los agentes leer datos de SEO, auditoría de sitios, contenido y PPC en la cuenta de Search Atlas del usuario con sesión iniciada.",
  "marketplace.plugin.searchatlas.app":
    "Datos de SEO, auditoría de sitios, contenido y PPC, mediante el servidor MCP de Search Atlas con inicio de sesión en el navegador.",
  "marketplace.plugin.searchatlas.prompt.lostRank": "¿Qué palabras clave de mi sitio perdieron posiciones esta semana?",
  "marketplace.plugin.searchatlas.prompt.audit": "Resume los principales problemas de mi última auditoría del sitio.",
  "marketplace.plugin.searchatlas.prompt.outline": "Redacta un esquema para una entrada de blog sobre SEO local.",
  "marketplace.plugin.semrush.tagline": "Datos de SEO y tráfico",
  "marketplace.plugin.semrush.description":
    "Semrush permite a los agentes leer datos de palabras clave, dominios, backlinks y tráfico con la cuenta de Semrush del usuario con sesión iniciada. Las solicitudes usan las unidades de API de esa cuenta.",
  "marketplace.plugin.semrush.app":
    "Datos de palabras clave, dominios, backlinks y tráfico, mediante el servidor MCP de Semrush con inicio de sesión en el navegador.",
  "marketplace.plugin.semrush.prompt.competitors": "¿Qué dominios compiten con notion.so en la búsqueda orgánica?",
  "marketplace.plugin.semrush.prompt.longTail":
    "Encuentra palabras clave de cola larga sobre zapatillas de running con baja dificultad.",
  "marketplace.plugin.semrush.prompt.backlinks": "Compara los perfiles de backlinks de asana.com y monday.com.",
  "marketplace.plugin.seranking.tagline": "Datos de SEO y auditorías de sitios",
  "marketplace.plugin.seranking.description":
    "SE Ranking permite a los agentes leer datos de palabras clave, backlinks, competidores y auditoría de sitios con la cuenta de SE Ranking del usuario con sesión iniciada.",
  "marketplace.plugin.seranking.app":
    "Datos de palabras clave, backlinks, competidores y auditorías, mediante el servidor MCP de SE Ranking con inicio de sesión en el navegador.",
  "marketplace.plugin.seranking.prompt.rankings": "¿Cómo se movieron mis palabras clave monitorizadas esta semana?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "¿Para qué palabras clave se posiciona mi principal competidor y yo no?",
  "marketplace.plugin.seranking.prompt.auditErrors": "Lista los errores más graves de mi última auditoría del sitio.",
  "marketplace.plugin.servicem8.tagline": "Trabajos de servicio en campo",
  "marketplace.plugin.servicem8.description":
    "ServiceM8 permite a los agentes consultar y actualizar trabajos, clientes, presupuestos y agendas en la cuenta de ServiceM8 del usuario con sesión iniciada.",
  "marketplace.plugin.servicem8.app":
    "Trabajos, clientes, presupuestos y agenda, mediante el servidor MCP de ServiceM8 con inicio de sesión en el navegador.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "¿Qué trabajos están programados para mañana?",
  "marketplace.plugin.servicem8.prompt.openQuotes":
    "Lista los presupuestos enviados este mes que aún no se han aceptado.",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "Redacta una nota de trabajo para la reparación de fontanería en 12 King Street.",
  "marketplace.plugin.smartlead.tagline": "Campañas de correo en frío",
  "marketplace.plugin.smartlead.description":
    "Smartlead permite a los agentes leer y gestionar campañas de correo, leads y cuentas de envío, y consultar estadísticas de campañas y entregabilidad, en la cuenta de Smartlead del usuario con sesión iniciada.",
  "marketplace.plugin.smartlead.app":
    "Campañas, leads y entregabilidad, mediante el servidor MCP de Smartlead con inicio de sesión en el navegador.",
  "marketplace.plugin.smartlead.prompt.replyRates":
    "¿Qué campañas tuvieron la tasa de respuesta más alta la semana pasada?",
  "marketplace.plugin.smartlead.prompt.warmup": "¿Cuáles de mis cuentas de correo tienen problemas de calentamiento?",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "Redacta una secuencia de seguimiento de tres pasos para una campaña nueva, pero no la inicies.",
  "marketplace.plugin.snaptrade.tagline": "Datos de carteras de corretaje",
  "marketplace.plugin.snaptrade.description":
    "SnapTrade permite a los agentes leer saldos, posiciones, órdenes y actividad de las cuentas de corretaje que el usuario con sesión iniciada conecta a SnapTrade. Este servidor es de solo lectura y no puede realizar operaciones.",
  "marketplace.plugin.snaptrade.app":
    "Saldos, posiciones, órdenes y actividad, mediante el servidor MCP de SnapTrade con inicio de sesión en el navegador.",
  "marketplace.plugin.snaptrade.prompt.positions":
    "Resume mis posiciones en todas mis cuentas de corretaje conectadas.",
  "marketplace.plugin.snaptrade.prompt.balances": "¿Cuánto efectivo hay en cada una de mis cuentas de corretaje?",
  "marketplace.plugin.snaptrade.prompt.activity": "¿Qué dividendos recibí el mes pasado?",
  "marketplace.plugin.sonarqube.tagline": "Calidad del código e incidencias de seguridad",
  "marketplace.plugin.sonarqube.description":
    "SonarQube Cloud permite a los agentes leer incidencias, puntos críticos de seguridad, el estado de la quality gate y métricas de proyectos en las organizaciones del usuario con sesión iniciada. Esta dirección es para la región de la UE de SonarQube Cloud.",
  "marketplace.plugin.sonarqube.app":
    "Incidencias, puntos críticos de seguridad y quality gates, mediante el servidor MCP de SonarQube Cloud con inicio de sesión en el navegador.",
  "marketplace.plugin.sonarqube.prompt.qualityGate": "¿Pasó la quality gate en la rama main de mi proyecto?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues":
    "Lista las incidencias críticas de mi proyecto que siguen abiertas.",
  "marketplace.plugin.sonarqube.prompt.hotspot":
    "Explica el punto crítico de seguridad más reciente de mi proyecto y sugiere una corrección.",
  "marketplace.plugin.spacefast.tagline": "Publica páginas como Spaces",
  "marketplace.plugin.spacefast.description":
    "Spacefast permite a los agentes publicar sitios web, informes y paneles como Spaces, y listar y actualizar los Spaces del usuario con sesión iniciada.",
  "marketplace.plugin.spacefast.app":
    "Publicación y actualización de Spaces, mediante el servidor MCP de Spacefast con inicio de sesión en el navegador.",
  "marketplace.plugin.spacefast.prompt.publishReport": "Publica este informe como un Space.",
  "marketplace.plugin.spacefast.prompt.listSpaces": "Lista mis Spaces y cuándo se actualizó cada uno por última vez.",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "Crea un sitio web de una página para mi panadería y publícalo como un Space.",
  "marketplace.plugin.speko.tagline": "Agentes de IA de voz",
  "marketplace.plugin.speko.description":
    "Speko permite a los agentes crear y gestionar agentes de IA de voz, y leer sus llamadas, sesiones, bases de conocimiento y evaluaciones, en la cuenta de Speko del usuario con sesión iniciada.",
  "marketplace.plugin.speko.app":
    "Agentes de voz, llamadas y bases de conocimiento, mediante el servidor MCP de Speko con inicio de sesión en el navegador.",
  "marketplace.plugin.speko.prompt.listAgents": "Lista mis agentes de voz y sus números de teléfono.",
  "marketplace.plugin.speko.prompt.todayCalls": "Resume las llamadas que atendió hoy mi agente de soporte.",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "Redacta un prompt de sistema para un agente de voz que reserva citas dentales.",
  "marketplace.plugin.square.tagline": "Pagos, pedidos y catálogo",
  "marketplace.plugin.square.description":
    "Square permite a los agentes leer y gestionar pagos, pedidos, artículos del catálogo, clientes e inventario en la cuenta de Square del vendedor con sesión iniciada.",
  "marketplace.plugin.square.app":
    "Pagos, pedidos, catálogo y clientes, mediante el servidor MCP de Square con inicio de sesión en el navegador.",
  "marketplace.plugin.square.prompt.sales": "¿Cuáles fueron mis ventas totales de ayer?",
  "marketplace.plugin.square.prompt.lowStock": "¿Qué artículos del catálogo tienen poco stock?",
  "marketplace.plugin.square.prompt.regulars": "¿Qué clientes nos visitaron más de cinco veces este mes?",
  "marketplace.plugin.statsig.tagline": "Feature gates y experimentos",
  "marketplace.plugin.statsig.description":
    "Statsig permite a los agentes consultar feature gates, configuraciones dinámicas, experimentos y métricas en un proyecto de Statsig, y redactar cambios a los que se siguen aplicando las reglas de revisión del proyecto. Cada usuario inicia sesión en su propia cuenta de Statsig desde el navegador.",
  "marketplace.plugin.statsig.app":
    "Consulta y edición de feature gates, experimentos y métricas, mediante el servidor MCP de Statsig con inicio de sesión en el navegador.",
  "marketplace.plugin.statsig.prompt.staleGates":
    "¿Qué feature gates llevan más de un mes desplegados por completo y se pueden limpiar?",
  "marketplace.plugin.statsig.prompt.experimentResults": "Resume los resultados del experimento de pago hasta ahora.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "Redacta un feature gate nuevo para la página de búsqueda beta que se dirija solo a usuarios internos.",
  "marketplace.plugin.sunsama.tagline": "Planificación diaria y tareas",
  "marketplace.plugin.sunsama.description":
    "Sunsama permite a los agentes leer el plan diario, crear y actualizar tareas y subtareas, y organizarlas en canales. Cada usuario inicia sesión en su propia cuenta de Sunsama desde el navegador.",
  "marketplace.plugin.sunsama.app":
    "Gestión del plan diario, tareas y subtareas, mediante el servidor MCP de Sunsama con inicio de sesión en el navegador.",
  "marketplace.plugin.sunsama.prompt.today": "¿Qué hay en mi plan para hoy y cuánto tiempo está planificado?",
  "marketplace.plugin.sunsama.prompt.backlog": "¿Qué tareas de mi backlog no tienen una estimación de tiempo?",
  "marketplace.plugin.sunsama.prompt.addTask":
    "Añade una tarea para mañana para revisar el presupuesto trimestral, con una estimación de 30 minutos.",
  "marketplace.plugin.superhuman.tagline": "Correo y calendario",
  "marketplace.plugin.superhuman.description":
    "Superhuman Mail permite a los agentes buscar en la bandeja de entrada, leer hilos, redactar respuestas y consultar eventos del calendario en la cuenta de Superhuman con sesión iniciada. Los borradores aparecen en Superhuman Mail para que el usuario los revise.",
  "marketplace.plugin.superhuman.app":
    "Búsqueda en la bandeja de entrada, lectura de hilos, borradores de respuestas y consulta del calendario, mediante el servidor MCP de Superhuman con inicio de sesión en el navegador.",
  "marketplace.plugin.superhuman.prompt.inboxSummary":
    "Resume los correos sin leer de esta mañana que necesitan respuesta.",
  "marketplace.plugin.superhuman.prompt.findThread":
    "Encuentra el último hilo con la agencia de diseño sobre la fecha de lanzamiento.",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "Redacta una respuesta para Anna que proponga una reunión el jueves por la tarde.",
  "marketplace.plugin.superme.tagline": "Consejos de personas con experiencia",
  "marketplace.plugin.superme.description":
    "SuperMe permite a los agentes hacer preguntas a perfiles de IA que profesionales entrenan con sus propios escritos y trabajo, y obtener respuestas basadas en su experiencia. Cada usuario inicia sesión en su propia cuenta de SuperMe desde el navegador.",
  "marketplace.plugin.superme.app":
    "Preguntas a los perfiles de IA de expertos, mediante el servidor MCP de SuperMe con inicio de sesión en el navegador.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "Pregunta a personas que han dirigido startups B2B cómo fijaron sus primeros precios.",
  "marketplace.plugin.superme.prompt.hiring":
    "¿Qué dicen los responsables de ingeniería con experiencia sobre contratar al primer ingeniero de plataforma?",
  "marketplace.plugin.superme.prompt.fundraise":
    "Encuentra personas que han cerrado una ronda semilla y resume sus consejos sobre las actualizaciones a inversores.",
  "marketplace.plugin.supermemory.tagline": "Memoria entre conversaciones",
  "marketplace.plugin.supermemory.description":
    "Supermemory permite a los agentes guardar datos y preferencias, y recordarlos más tarde en otras conversaciones y herramientas. Cada usuario inicia sesión en su propia cuenta de Supermemory desde el navegador.",
  "marketplace.plugin.supermemory.app":
    "Guardado y recuerdo de memoria, mediante el servidor MCP de Supermemory con inicio de sesión en el navegador.",
  "marketplace.plugin.supermemory.prompt.recall": "¿Qué recuerdas de mis preferencias para las revisiones de código?",
  "marketplace.plugin.supermemory.prompt.save":
    "Recuerda que la base de datos de staging pasa a la nueva región la semana que viene.",
  "marketplace.plugin.supermemory.prompt.project": "¿Qué decidimos el mes pasado sobre el proyecto de bienvenida?",
  "marketplace.plugin.svelte.tagline": "Documentación de Svelte y SvelteKit",
  "marketplace.plugin.svelte.description":
    "Svelte da a los agentes la documentación actual de Svelte 5 y SvelteKit, revisa componentes de Svelte en busca de problemas y crea enlaces de Playground. No necesita cuenta ni clave.",
  "marketplace.plugin.svelte.app":
    "Documentación de Svelte, revisión de componentes y enlaces de Playground, mediante el servidor MCP de Svelte sin inicio de sesión.",
  "marketplace.plugin.svelte.prompt.runes": "¿Cómo migro este componente de stores a runes?",
  "marketplace.plugin.svelte.prompt.autofix":
    "Revisa este componente de Svelte en busca de problemas y sugiere correcciones.",
  "marketplace.plugin.svelte.prompt.load": "¿Cómo cargo datos en el servidor en una página de SvelteKit?",
  "marketplace.plugin.syncro.tagline": "Tickets y activos de MSP",
  "marketplace.plugin.syncro.description":
    "Syncro permite a los agentes leer y actualizar tickets, clientes, activos y facturas en la cuenta de Syncro PSA y RMM. Cada usuario inicia sesión en su propia cuenta de Syncro desde el navegador.",
  "marketplace.plugin.syncro.app":
    "Acceso a tickets, clientes, activos y facturas, mediante el servidor MCP de Syncro con inicio de sesión en el navegador.",
  "marketplace.plugin.syncro.prompt.openTickets": "¿Qué tickets abiertos llevan tres días sin actualización?",
  "marketplace.plugin.syncro.prompt.customerAssets": "Lista los activos del cliente Acme Dental y su último check-in.",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "Redacta una nota en el ticket de la impresora que resuma los pasos dados hasta ahora.",
  "marketplace.plugin.tableau.tagline": "Analítica de Tableau Cloud",
  "marketplace.plugin.tableau.description":
    "Tableau permite a los agentes encontrar fuentes de datos publicadas, consultarlas y leer libros de trabajo, vistas y métricas de Pulse en Tableau Cloud con los permisos del usuario con sesión iniciada. Cada usuario inicia sesión en su propio sitio de Tableau Cloud desde el navegador.",
  "marketplace.plugin.tableau.app":
    "Consultas de fuentes de datos, búsqueda de libros de trabajo y vistas, y métricas de Pulse, mediante el servidor MCP de Tableau con inicio de sesión en el navegador.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "¿Qué región tuvo las mayores ventas el último trimestre en la fuente de datos Superstore?",
  "marketplace.plugin.tableau.prompt.findDashboard":
    "Encuentra los paneles sobre cancelaciones de clientes y dime quién es responsable de ellos.",
  "marketplace.plugin.tableau.prompt.metricTrend":
    "¿Cómo cambió la métrica de usuarios activos semanales durante el último mes?",
  "marketplace.plugin.tavily.tagline": "Búsqueda web para agentes",
  "marketplace.plugin.tavily.description":
    "Tavily permite a los agentes buscar en la web, extraer el contenido de páginas, y rastrear o mapear un sitio. Cada usuario inicia sesión en su propia cuenta de Tavily desde el navegador, y las búsquedas usan los créditos de esa cuenta.",
  "marketplace.plugin.tavily.app":
    "Búsqueda web, extracción de páginas y rastreo de sitios, mediante el servidor MCP de Tavily con inicio de sesión en el navegador.",
  "marketplace.plugin.tavily.prompt.news":
    "Busca las noticias de esta semana sobre la regulación de la IA en la UE y resúmelas con fuentes.",
  "marketplace.plugin.tavily.prompt.extract": "Extrae la tabla de precios de la página de precios del proveedor.",
  "marketplace.plugin.tavily.prompt.siteMap":
    "Mapea el sitio de documentación y lista las páginas sobre autenticación.",
  "marketplace.plugin.tessie.tagline": "Datos de vehículos Tesla",
  "marketplace.plugin.tessie.description":
    "Tessie permite a los agentes leer el estado de los vehículos Tesla del usuario, como la batería, la carga, la ubicación y el historial de trayectos, y enviar los comandos al vehículo que la cuenta permite. Cada usuario se conecta con un token de acceso de su propia cuenta de Tessie. El token puede controlar los vehículos, así que dáselo solo a agentes de confianza.",
  "marketplace.plugin.tessie.app":
    "Estado del vehículo, historial de trayectos y comandos del vehículo, mediante el servidor MCP de Tessie con un token de acceso.",
  "marketplace.plugin.tessie.prompt.battery": "¿Cuál es el nivel de batería y la autonomía de mi coche ahora mismo?",
  "marketplace.plugin.tessie.prompt.drives":
    "Resume mis trayectos de la semana pasada, con la distancia y la energía usada.",
  "marketplace.plugin.tessie.prompt.charging": "¿Cuánto cargué en casa este mes?",
  "marketplace.plugin.tinyfish.tagline": "Búsqueda y navegación web",
  "marketplace.plugin.tinyfish.description":
    "TinyFish permite a los agentes buscar en la web, obtener páginas y ejecutar agentes de navegador que navegan por sitios y extraen datos. Cada usuario inicia sesión en su propia cuenta de TinyFish desde el navegador, y las ejecuciones de navegador y de agentes usan los créditos de esa cuenta.",
  "marketplace.plugin.tinyfish.app":
    "Búsqueda web, obtención de páginas y agentes de navegador, mediante el servidor MCP de TinyFish con inicio de sesión en el navegador.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "Compara los precios publicados de este modelo de portátil en tres tiendas online.",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "Reúne los nombres y las fechas de los próximos eventos de este sitio de conferencias.",
  "marketplace.plugin.tinyfish.prompt.search":
    "Busca reseñas recientes de escritorios regulables en altura y resúmelas.",
  "marketplace.plugin.tradingview.tagline": "Datos de mercado y analítica",
  "marketplace.plugin.tradingview.description":
    "TradingView permite a los agentes leer datos de mercado y analítica de símbolos, como precios e indicadores técnicos, con la cuenta de TradingView con sesión iniciada. No realiza operaciones.",
  "marketplace.plugin.tradingview.app":
    "Datos de mercado y análisis técnico, mediante el servidor MCP de TradingView con inicio de sesión en el navegador.",
  "marketplace.plugin.tradingview.prompt.symbolOverview":
    "Dame un resumen de la evolución del precio de AAPL durante el último mes.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "¿Qué muestran el RSI y las medias móviles de BTCUSD en el gráfico diario?",
  "marketplace.plugin.tradingview.prompt.compare":
    "Compara la rentabilidad en lo que va de año del S&P 500 y el Nasdaq 100.",
  "marketplace.plugin.transcriptapi.tagline": "Transcripciones de YouTube",
  "marketplace.plugin.transcriptapi.description":
    "TranscriptAPI permite a los agentes obtener las transcripciones de vídeos de YouTube y buscar vídeos y canales de YouTube. Cada usuario inicia sesión en su propia cuenta de TranscriptAPI desde el navegador, y las solicitudes usan los créditos de esa cuenta.",
  "marketplace.plugin.transcriptapi.app":
    "Transcripciones de YouTube y búsqueda de vídeos, mediante el servidor MCP de TranscriptAPI con inicio de sesión en el navegador.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "Obtén la transcripción de este vídeo de YouTube y resume los puntos principales.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "Encuentra lo que dice el ponente sobre los precios en esta charla, con marcas de tiempo.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos": "Lista los últimos vídeos de este canal y sus temas.",
  "marketplace.plugin.truthifi.tagline": "Análisis de cuentas de inversión",
  "marketplace.plugin.truthifi.description":
    "Truthifi permite a los agentes leer las cuentas de inversión vinculadas del usuario, sus posiciones, comisiones y rendimiento. El acceso es de solo lectura, y cada usuario inicia sesión en su propia cuenta de Truthifi desde el navegador.",
  "marketplace.plugin.truthifi.app":
    "Datos de cuentas de inversión de solo lectura, mediante el servidor MCP de Truthifi con inicio de sesión en el navegador.",
  "marketplace.plugin.truthifi.prompt.allocation": "¿Cuál es mi distribución de activos actual en todas mis cuentas?",
  "marketplace.plugin.truthifi.prompt.fees": "¿Cuáles de mis fondos tienen las comisiones más altas?",
  "marketplace.plugin.truthifi.prompt.performance":
    "¿Cómo rindió mi cartera este año en comparación con el año pasado?",
  "marketplace.plugin.turso.tagline": "Bases de datos de Turso Cloud",
  "marketplace.plugin.turso.description":
    "Turso permite a los agentes listar y gestionar bases de datos en una cuenta de Turso Cloud y ejecutar SQL en ellas. Cada usuario inicia sesión en su propia cuenta de Turso desde el navegador.",
  "marketplace.plugin.turso.app":
    "Gestión de bases de datos y consultas SQL, mediante el servidor MCP de Turso con inicio de sesión en el navegador.",
  "marketplace.plugin.turso.prompt.listDbs": "Lista mis bases de datos de Turso y las regiones en las que funcionan.",
  "marketplace.plugin.turso.prompt.schema": "Muéstrame el esquema de las tablas de la base de datos app.",
  "marketplace.plugin.turso.prompt.query":
    "¿Cuántos usuarios se registraron en los últimos siete días, según la tabla users?",
  "marketplace.plugin.twilioDocs.tagline": "Documentación de la API de Twilio",
  "marketplace.plugin.twilioDocs.description":
    "Twilio Docs permite a los agentes buscar en la documentación de Twilio y leer los esquemas completos de parámetros de las operaciones de la API de Twilio, como Messaging, Voice y Verify. No necesita cuenta ni clave.",
  "marketplace.plugin.twilioDocs.app":
    "Consulta de la documentación de Twilio y de los esquemas de la API, mediante el servidor MCP de Twilio sin inicio de sesión.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "¿Qué parámetros necesita la API de Twilio para enviar un SMS con un callback de estado?",
  "marketplace.plugin.twilioDocs.prompt.verify":
    "¿Cómo inicio y compruebo una verificación de teléfono con Twilio Verify?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "¿Qué necesito para registrarme en los mensajes A2P 10DLC en EE. UU.?",
  "marketplace.plugin.typeform.tagline": "Formularios y respuestas",
  "marketplace.plugin.typeform.description":
    "Typeform permite a los agentes crear y editar formularios, y leer y analizar las respuestas de los formularios de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Typeform desde el navegador.",
  "marketplace.plugin.typeform.app":
    "Creación de formularios y análisis de respuestas, mediante el servidor MCP de Typeform con inicio de sesión en el navegador.",
  "marketplace.plugin.typeform.prompt.summarizeResponses":
    "Resume las respuestas del formulario de opinión de clientes de este mes.",
  "marketplace.plugin.typeform.prompt.draftForm":
    "Redacta un formulario de inscripción a un evento de cinco preguntas.",
  "marketplace.plugin.typeform.prompt.lowScores": "¿Qué personas dieron una puntuación inferior a 6 y qué dijeron?",
  "marketplace.plugin.typefully.tagline": "Borradores de posts sociales",
  "marketplace.plugin.typefully.description":
    "Typefully permite a los agentes escribir y editar borradores, gestionar la cola de publicación y programar posts para las cuentas sociales del usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Typefully desde el navegador.",
  "marketplace.plugin.typefully.app":
    "Redacción de borradores, gestión de la cola y programación, mediante el servidor MCP de Typefully con inicio de sesión en el navegador.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "Redacta un hilo sobre lo que lanzamos esta semana a partir de estas notas de la versión.",
  "marketplace.plugin.typefully.prompt.queue": "¿Qué posts hay en mi cola para los próximos siete días?",
  "marketplace.plugin.typefully.prompt.rewrite": "Reescribe mi último borrador para que sea más corto y claro.",
  "marketplace.plugin.ubersuggest.tagline": "Investigación de palabras clave SEO",
  "marketplace.plugin.ubersuggest.description":
    "Ubersuggest permite a los agentes leer ideas de palabras clave, volumen de búsqueda, tráfico de dominios, backlinks y datos de auditoría de sitios. El acceso es de solo lectura, y cada usuario inicia sesión en su propia cuenta de Ubersuggest desde el navegador.",
  "marketplace.plugin.ubersuggest.app":
    "Datos de palabras clave, tráfico, backlinks y auditoría de sitios, mediante el servidor MCP de NP Digital con inicio de sesión en el navegador.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "Encuentra ideas de palabras clave para software de gestión de proyectos con su volumen de búsqueda.",
  "marketplace.plugin.ubersuggest.prompt.competitor":
    "¿Cuáles son las páginas principales del dominio de un competidor según el tráfico estimado?",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "Resume los backlinks de mi sitio y los dominios de referencia más fuertes.",
  "marketplace.plugin.upwork.tagline": "Trabajos y talento freelance",
  "marketplace.plugin.upwork.description":
    "Upwork permite a los agentes buscar trabajos y freelancers, redactar ofertas de trabajo, y revisar propuestas y contratos en la cuenta de Upwork con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Upwork desde el navegador.",
  "marketplace.plugin.upwork.app":
    "Búsqueda de trabajos y talento, borradores de ofertas y revisión de propuestas, mediante el servidor MCP de Upwork con inicio de sesión en el navegador.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "Encuentra desarrolladores freelance de React con buenas reseñas y una tarifa inferior a 80 $ por hora.",
  "marketplace.plugin.upwork.prompt.draftJob":
    "Redacta una oferta de trabajo para un proyecto de diseño de logotipo de dos semanas.",
  "marketplace.plugin.upwork.prompt.proposals":
    "Resume las propuestas de mi trabajo de introducción de datos y ordénalas.",
  "marketplace.plugin.videogen.tagline": "Creación de vídeo con IA",
  "marketplace.plugin.videogen.description":
    "VideoGen permite a los agentes crear vídeos, imágenes, voces en off y música a partir de un guion o de una instrucción en la cuenta de VideoGen con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de VideoGen desde el navegador.",
  "marketplace.plugin.videogen.app":
    "Generación de vídeo, imágenes y voz en off, mediante el servidor MCP de VideoGen con inicio de sesión en el navegador.",
  "marketplace.plugin.videogen.prompt.explainer":
    "Crea un vídeo explicativo de 60 segundos a partir de esta descripción de producto.",
  "marketplace.plugin.videogen.prompt.voiceover": "Crea una voz en off para este guion con una voz tranquila y clara.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "Convierte esta entrada del blog en un vídeo vertical corto para redes sociales.",
  "marketplace.plugin.vidiq.tagline": "Investigación y analítica de YouTube",
  "marketplace.plugin.vidiq.description":
    "vidIQ permite a los agentes leer estadísticas de canales y vídeos de YouTube, datos de palabras clave y tendencias. El acceso es de solo lectura, y cada usuario inicia sesión en su propia cuenta de vidIQ desde el navegador.",
  "marketplace.plugin.vidiq.app":
    "Analítica de canales de YouTube e investigación de palabras clave, mediante el servidor MCP de vidIQ con inicio de sesión en el navegador.",
  "marketplace.plugin.vidiq.prompt.topVideos":
    "¿Cuáles de mis vídeos tuvieron más visualizaciones en los últimos 90 días?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "Encuentra ideas de palabras clave para un vídeo sobre espresso casero con su competencia.",
  "marketplace.plugin.vidiq.prompt.competitors": "Compara el crecimiento de mi canal con el de dos canales similares.",
  "marketplace.plugin.webflow.tagline": "Sitios y contenido del CMS",
  "marketplace.plugin.webflow.description":
    "Webflow permite a los agentes leer y actualizar sitios, páginas y colecciones del CMS en los espacios de trabajo de Webflow que autoriza el usuario con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Webflow desde el navegador.",
  "marketplace.plugin.webflow.app":
    "Gestión de sitios, páginas y CMS, mediante el servidor MCP de Webflow con inicio de sesión en el navegador.",
  "marketplace.plugin.webflow.prompt.cmsItems":
    "Lista los elementos en borrador de la colección del blog y cuándo se editaron por última vez.",
  "marketplace.plugin.webflow.prompt.seoCheck": "¿Qué páginas de mi sitio no tienen meta descripción?",
  "marketplace.plugin.webflow.prompt.draftPost":
    "Crea en el CMS un borrador de entrada de blog a partir de estas notas.",
  "marketplace.plugin.wellnessproject.tagline": "Datos de forma física y salud",
  "marketplace.plugin.wellnessproject.description":
    "Wellness Project permite a los agentes leer y registrar entrenamientos, nutrición, sueño, métricas corporales y datos de dispositivos wearable en la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de Wellness Project desde el navegador.",
  "marketplace.plugin.wellnessproject.app":
    "Datos de entrenamiento, nutrición, sueño y wearables, mediante el servidor MCP de Wellness Project con inicio de sesión en el navegador.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek":
    "Resume mi volumen de entrenamiento de esta semana en comparación con la semana pasada.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "¿Cómo ha cambiado mi sueño durante el último mes?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout":
    "Registra el entrenamiento de hoy: 5 series de 5 sentadillas con 100 kg.",
  "marketplace.plugin.whop.tagline": "Productos digitales y membresías",
  "marketplace.plugin.whop.description":
    "Whop permite a los agentes leer y cambiar datos en vivo de la cuenta de Whop con sesión iniciada, como productos, membresías y pagos, y buscar en la documentación para desarrolladores de Whop. Cada usuario inicia sesión en su propia cuenta de Whop desde el navegador.",
  "marketplace.plugin.whop.app":
    "Datos en vivo de Whop y búsqueda en la documentación, mediante el servidor MCP de Whop con inicio de sesión en el navegador.",
  "marketplace.plugin.whop.prompt.members": "¿Cuántas membresías activas tiene cada uno de mis productos?",
  "marketplace.plugin.whop.prompt.revenue": "Resume los pagos de los últimos 30 días por producto.",
  "marketplace.plugin.whop.prompt.apiDocs": "¿Cómo verifico un webhook de Whop en mi app? Revisa la documentación.",
  "marketplace.plugin.windsor.tagline": "Datos de marketing de muchas fuentes",
  "marketplace.plugin.windsor.description":
    "Windsor.ai permite a los agentes consultar datos de marketing y analítica de las fuentes conectadas a la cuenta de Windsor.ai del usuario, como Google Ads, Meta Ads, GA4 y HubSpot. Cada usuario inicia sesión en su propia cuenta de Windsor.ai desde el navegador.",
  "marketplace.plugin.windsor.app":
    "Consultas de datos de marketing y analítica, mediante el servidor MCP de Windsor.ai con inicio de sesión en el navegador.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "Compara el gasto en anuncios y las conversiones de Google Ads y Meta Ads del mes pasado.",
  "marketplace.plugin.windsor.prompt.campaigns":
    "¿Qué campañas tuvieron el coste por adquisición más alto este trimestre?",
  "marketplace.plugin.windsor.prompt.traffic": "Resume las sesiones de GA4 por canal de los últimos 30 días.",
  "marketplace.plugin.withings.tagline": "Mediciones de salud",
  "marketplace.plugin.withings.description":
    "Withings permite a los agentes leer los datos de peso, composición corporal, presión arterial, sueño y actividad del usuario, y registrar mediciones después de que el usuario las apruebe. Necesita una membresía activa de Withings+, y cada usuario inicia sesión en su propia cuenta de Withings desde el navegador.",
  "marketplace.plugin.withings.app":
    "Datos de peso, presión arterial, sueño y actividad, mediante el servidor MCP de Withings con inicio de sesión en el navegador.",
  "marketplace.plugin.withings.prompt.weightTrend": "¿Cómo ha cambiado mi peso en los últimos tres meses?",
  "marketplace.plugin.withings.prompt.bloodPressure":
    "Resume para mi médico mis lecturas de presión arterial del último mes.",
  "marketplace.plugin.withings.prompt.sleepSteps": "¿Dormí mejor los días en que caminé más de 8.000 pasos?",
  "marketplace.plugin.wix.tagline": "Sitios de Wix y documentación para desarrolladores",
  "marketplace.plugin.wix.description":
    "Wix permite a los agentes buscar en la documentación para desarrolladores de Wix, listar los sitios de la cuenta con sesión iniciada y llamar a las APIs de Wix en un sitio seleccionado. Cada usuario inicia sesión en su propia cuenta de Wix desde el navegador.",
  "marketplace.plugin.wix.app":
    "Búsqueda en la documentación de Wix, consulta de sitios y llamadas a la API del sitio, mediante el servidor MCP de Wix con inicio de sesión en el navegador.",
  "marketplace.plugin.wix.prompt.listSites":
    "Lista los sitios de mi cuenta de Wix y cuándo se publicó cada uno por última vez.",
  "marketplace.plugin.wix.prompt.apiDocs":
    "¿Cómo consulto los productos de la tienda con la API REST de Wix? Muéstrame un ejemplo de solicitud.",
  "marketplace.plugin.wix.prompt.bookings": "¿Qué servicios de Bookings ofrece mi sitio y cuánto cuesta cada uno?",
  "marketplace.plugin.wordpress.tagline": "Sitios y posts de WordPress.com",
  "marketplace.plugin.wordpress.description":
    "WordPress.com permite a los agentes leer posts, páginas, comentarios y ajustes del sitio, y redactar contenido en los sitios de la cuenta con sesión iniciada. Cada usuario inicia sesión en su propia cuenta de WordPress.com desde el navegador y elige acceso completo o de solo lectura.",
  "marketplace.plugin.wordpress.app":
    "Acceso a sitios, posts y comentarios, mediante el servidor MCP de WordPress.com con inicio de sesión en el navegador.",
  "marketplace.plugin.wordpress.prompt.recentPosts": "Lista mis diez posts más recientes y su estado de publicación.",
  "marketplace.plugin.wordpress.prompt.comments": "¿Qué comentarios de mi sitio están esperando moderación?",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "Redacta un post sobre nuestro horario de primavera, pero no lo publiques.",
  "marketplace.plugin.workable.tagline": "Proceso de contratación y RR. HH.",
  "marketplace.plugin.workable.description":
    "Workable permite a los agentes consultar vacantes, candidatos y etapas del proceso, y leer registros de empleados y de tiempo libre en la cuenta con sesión iniciada. Los permisos de Workable del usuario con sesión iniciada limitan lo que el agente puede ver y hacer.",
  "marketplace.plugin.workable.app":
    "Acceso a vacantes, candidatos y registros de RR. HH., mediante el servidor MCP de Workable con inicio de sesión en el navegador.",
  "marketplace.plugin.workable.prompt.openJobs":
    "Lista nuestras vacantes abiertas y cuántos candidatos hay en cada etapa.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "Resume los candidatos en la etapa de entrevista para la vacante de ingeniero de backend.",
  "marketplace.plugin.workable.prompt.timeOff": "¿Quién del equipo está de vacaciones o ausente la semana que viene?",
  "marketplace.plugin.workos.tagline": "Administración de autenticación y SSO",
  "marketplace.plugin.workos.description":
    "WorkOS permite a los agentes gestionar organizaciones, usuarios, conexiones SSO y directorios, y revisar la actividad reciente de inicio de sesión en el espacio de trabajo de WorkOS con sesión iniciada. El agente actúa con el rol del propio usuario en el panel y usa el entorno sandbox de forma predeterminada.",
  "marketplace.plugin.workos.app":
    "Gestión de organizaciones, usuarios, SSO y directorios, mediante el servidor MCP de WorkOS con inicio de sesión en el navegador.",
  "marketplace.plugin.workos.prompt.draftSso": "¿Qué conexiones SSO siguen en borrador y de qué organizaciones?",
  "marketplace.plugin.workos.prompt.directorySync": "¿Qué directorios no se han sincronizado en la última semana?",
  "marketplace.plugin.workos.prompt.signInActivity":
    "Muéstrame los intentos de inicio de sesión sospechosos de las últimas 24 horas.",
  "marketplace.plugin.wpvibe.tagline": "Gestión de WordPress autoalojado",
  "marketplace.plugin.wpvibe.description":
    "WPVibe permite a los agentes leer y editar posts, archivos multimedia, campos de SEO, datos de WooCommerce y archivos del tema en un sitio de WordPress autoalojado que ejecuta el plugin de WPVibe. Cada usuario inicia sesión en su cuenta de WPVibe desde el navegador y autoriza su sitio.",
  "marketplace.plugin.wpvibe.app":
    "Acceso al contenido, los archivos multimedia y la tienda de WordPress, mediante el servidor MCP de WPVibe con inicio de sesión en el navegador.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "¿Qué posts publicados no tienen meta descripción?",
  "marketplace.plugin.wpvibe.prompt.draftPage":
    "Redacta una página Acerca de a partir de estas notas y guárdala como borrador.",
  "marketplace.plugin.wpvibe.prompt.lowStock":
    "Lista los productos de WooCommerce con menos de cinco unidades en stock.",
  "marketplace.plugin.ynab.tagline": "Revisión de presupuesto y gastos",
  "marketplace.plugin.ynab.description":
    "YNAB permite a los agentes leer los presupuestos, categorías, cuentas y transacciones de la cuenta con sesión iniciada, para que puedan responder preguntas sobre gastos y planes. Cada usuario inicia sesión en su propia cuenta de YNAB desde el navegador.",
  "marketplace.plugin.ynab.app":
    "Consulta de presupuestos, categorías y transacciones, mediante el servidor MCP de YNAB con inicio de sesión en el navegador.",
  "marketplace.plugin.ynab.prompt.overspent": "¿En qué categorías me he pasado de presupuesto este mes?",
  "marketplace.plugin.ynab.prompt.dining": "¿Cuánto gasté en comer fuera en cada uno de los últimos tres meses?",
  "marketplace.plugin.ynab.prompt.uncategorized":
    "Lista las transacciones de las últimas dos semanas que no tienen categoría.",
  "marketplace.plugin.you.tagline": "Búsqueda web e investigación",
  "marketplace.plugin.you.description":
    "You.com permite a los agentes buscar en la web, leer el contenido de páginas y hacer investigaciones de varios pasos con fuentes citadas. Cada usuario inicia sesión en su propia cuenta de You.com desde el navegador.",
  "marketplace.plugin.you.app":
    "Búsqueda web, contenido de páginas e investigación, mediante el servidor MCP de You.com con inicio de sesión en el navegador.",
  "marketplace.plugin.you.prompt.news": "¿Qué cambió este mes en la regulación de la IA en la UE? Cita las fuentes.",
  "marketplace.plugin.you.prompt.compare":
    "Compara los precios actuales de los tres mayores proveedores de Postgres gestionado.",
  "marketplace.plugin.you.prompt.readPage": "Lee este artículo y resume sus afirmaciones principales.",
  "marketplace.plugin.zapier.tagline": "Acciones en apps conectadas",
  "marketplace.plugin.zapier.description":
    "Zapier permite a los agentes ejecutar acciones en las apps que el usuario con sesión iniciada conectó en Zapier, como encontrar una fila de una hoja de cálculo o redactar un correo. Cada usuario inicia sesión en su propia cuenta de Zapier desde el navegador y elige las acciones que el agente puede usar.",
  "marketplace.plugin.zapier.app":
    "Acciones en apps conectadas, mediante el servidor MCP de Zapier con inicio de sesión en el navegador.",
  "marketplace.plugin.zapier.prompt.listActions": "¿Qué acciones de Zapier puedes usar por mí ahora mismo?",
  "marketplace.plugin.zapier.prompt.findRow": "Encuentra la fila del pedido 1042 en mi hoja de cálculo de pedidos.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "Redacta una respuesta en Gmail al último mensaje del equipo de diseño, pero no la envíes.",
  "marketplace.plugin.zoominfo.tagline": "Datos de empresas y contactos B2B",
  "marketplace.plugin.zoominfo.description":
    "ZoomInfo permite a los agentes consultar empresas y contactos, enriquecer registros de cuentas y encontrar señales de compra en los datos de ZoomInfo. Cada usuario inicia sesión en su propia cuenta de ZoomInfo desde el navegador, y el plan y los derechos de la cuenta limitan los datos.",
  "marketplace.plugin.zoominfo.app":
    "Búsqueda y enriquecimiento de empresas y contactos, mediante el servidor MCP de ZoomInfo con inicio de sesión en el navegador.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Dame un perfil de Acme Robotics: tamaño, sector y financiación reciente.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "Encuentra a los responsables de TI de empresas de logística en Polonia con más de 500 empleados.",
  "marketplace.plugin.zoominfo.prompt.intent":
    "¿Qué cuentas de mi lista muestran intención de compra de herramientas de data warehouse?",
  "marketplace.plugin.figma.auth.desktopApp": "App de escritorio de Figma",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients: crea un cliente de lectura o root y copia su token MCP.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey": "En CoinMarketCap, abre API > Dashboard > API Keys y copia tu clave.",
  "marketplace.plugin.hevy.hint.apiKey":
    "En hevy.com, abre Settings > Developer y crea una clave de API. Necesita Hevy Pro.",
  "marketplace.plugin.highlevel.hint.token":
    "En tu subcuenta de HighLevel, abre Settings > Private Integrations y crea un token.",
  "marketplace.plugin.highlevel.hint.locationId":
    "En tu subcuenta de HighLevel, abre Settings > Business Profile y copia el Location ID.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "En HubSpot, abre Development > Keys > Service keys, crea una clave con los ámbitos de CRM que necesites y cópiala. También sirve un token de acceso de una app privada.",
  "marketplace.plugin.tessie.hint.accessToken": "En Tessie, abre Settings > Developer y crea un token de acceso.",
  "marketplace.auth.apiKey": "Clave de API",
  "marketplace.auth.personalApiKey": "Clave de API personal",
  "marketplace.auth.createKey": "Crear una clave",
  "marketplace.auth.mcpToken": "Token MCP",
  "marketplace.auth.getToken": "Obtener un token",
  "marketplace.auth.privateIntegrationToken": "Token de Private Integration",
  "marketplace.auth.createToken": "Crear un token",
  "marketplace.auth.locationId": "Location ID",
  "marketplace.auth.serviceKey": "Clave de servicio",
  "marketplace.auth.accessToken": "Token de acceso",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Probar en {name}",
  "marketplace.skills.yours": "Tus habilidades",
  "marketplace.skills.seeAll": "Ver todo",
  "marketplace.skills.seeAllName": "Ver todo: {name}",
  "marketplace.skills.none": "Ningún agente tiene una habilidad todavía.",
  "marketplace.skills.noneHint": "Una habilidad enseña una tarea a un agente. Añade una abajo o crea la tuya.",
  "marketplace.skills.sourceLabel": "Origen",
  "marketplace.skills.source.all": "Todas",
  "marketplace.skills.source.verified": "Verificadas",
  "marketplace.skills.source.public": "Públicas",
  "marketplace.skills.source.verifiedLong": "Verificada por OpenBot",
  "marketplace.skills.source.publicLong": "Revisada por OpenBot",
  "marketplace.skills.sortLabel": "Ordenar",
  "marketplace.skills.sortName": "Ordenar: {name}",
  "marketplace.skills.sort.installs": "Más usadas",
  "marketplace.skills.sort.updated": "Actualizadas recientemente",
  "marketplace.skills.sort.name": "Nombre",
  "marketplace.skills.featured": "Destacadas",
  "marketplace.skills.all": "Todas las habilidades",
  "marketplace.skills.count": { one: "{count} habilidad", other: "{count} habilidades" },
  "marketplace.skills.searchIn": "Buscar en {name}",
  "marketplace.skills.missing": "Esta habilidad no está en el Marketplace.",
  "marketplace.skills.state.off": "Desactivada",
  "marketplace.skills.state.repair": "Necesita reparación",
  "marketplace.skills.state.update": "Actualización disponible",
  "marketplace.skills.state.modified": "Cambiada por ti",
  "marketplace.skills.stateOn": "{state} en {agents}",
  "marketplace.skills.version": "Versión {version}",
  "marketplace.skills.origin.local": "Creada en este equipo",
  "marketplace.skills.origin.workspace": "En la carpeta de este agente",
  "marketplace.skills.origin.marketplace": "Del Marketplace · versión {version}",
  "marketplace.skills.origin.github": "De GitHub · {repository}",
  "marketplace.skills.github.search": "Busca o pega un enlace de GitHub",
  "marketplace.skills.github.reading": "Buscando habilidades en el repositorio",
  "marketplace.skills.github.trust":
    "OpenBot no revisó las habilidades de GitHub. Lee una habilidad antes de añadirla.",
  "marketplace.skills.github.source": "GitHub · {repository} en {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Abrir {repository} en GitHub",
  "marketplace.skills.status.notAdded": "Sin añadir",
  "marketplace.skills.status.on": "Activada en {agents}",
  "marketplace.skills.agentCount": { one: "{count} agente", other: "{count} agentes" },
  "marketplace.skills.allAgents": "todos los agentes",
  "marketplace.skills.agentsTitle": "Agentes · {total}",
  "marketplace.skills.agents.search": "Buscar agentes",
  "marketplace.skills.agents.searchName": "Buscar los agentes con {name}",
  "marketplace.skills.agents.noMatch": "Ningún agente coincide con «{query}».",
  "marketplace.skills.agents.removeAll": "Quitar todo",
  "marketplace.skills.agents.removeAllName": {
    one: "Quitar {name} de {count} agente",
    other: "Quitar {name} de los {count} agentes",
  },
  "marketplace.skills.agent.toggle": "{name} para {agent}",
  "marketplace.skills.agent.remove": "Quitar",
  "marketplace.skills.agent.removeName": "Quitar {name} de {agent}",
  "marketplace.skills.add": "Añadir",
  "marketplace.skills.addName": "Añadir {name} a agentes",
  "marketplace.skills.addToAgents": "Añadir a agentes",
  "marketplace.skills.onOf": "Activada en {have} de {total}",
  "marketplace.skills.chooseAgents": "{name} está en {agents}. Elegir agentes",
  "marketplace.skills.dialog.list": "Agentes con {name}",
  "marketplace.skills.dialog.search": { one: "Buscar en {count} agente", other: "Buscar en {count} agentes" },
  "marketplace.skills.dialog.all": { one: "{count} agente", other: "Los {count} agentes" },
  "marketplace.skills.dialog.allMatches": { one: "{count} coincidencia", other: "Las {count} coincidencias" },
  "marketplace.skills.dialog.checked": "{checked} de {total}",
  "marketplace.skills.dialog.save": "Guardar",
  "marketplace.skills.dialog.saveBoth": "Guardar: añadir {added}, quitar {removed}",
  "marketplace.skills.dialog.addTo": "Añadir a {agents}",
  "marketplace.skills.dialog.removeFrom": "Quitar de {agents}",
  "marketplace.skills.dialog.full": "Límite de habilidades alcanzado",
  "marketplace.skills.dialog.unread": "Habilidades no leídas",
  "marketplace.skills.local.gone": "Ningún agente tiene esta habilidad ahora.",
  "marketplace.skills.library.deleteTitle": "Eliminar de la biblioteca",
  "marketplace.skills.library.deleteDescription":
    "Elimina esta habilidad de la biblioteca de habilidades. Los agentes que la tienen también la pierden.",
  "marketplace.skills.library.confirmTitle": '¿Eliminar "{name}"?',
  "marketplace.skills.library.confirmDescription":
    "Esto elimina la habilidad de la biblioteca de habilidades. No se puede deshacer.",
  "marketplace.skills.library.confirm": "Eliminar habilidad",
  "marketplace.skills.library.removedFrom": { one: "Se quita de {count} agente", other: "Se quita de {count} agentes" },
  "marketplace.skills.library.unused": "En ningún agente",
  "marketplace.skills.library.selectAll": "Seleccionar todo",
  "marketplace.skills.library.deleteCount": { one: "Eliminar {count}", other: "Eliminar {count}" },
  "marketplace.skills.library.select": "Seleccionar {name}",
  "marketplace.skills.library.toDelete": "Habilidades que se eliminan",
  "marketplace.skills.library.confirmManyTitle": {
    one: "¿Eliminar {count} habilidad?",
    other: "¿Eliminar {count} habilidades?",
  },
  "marketplace.skills.library.confirmManyDescription":
    "Ningún agente tiene estas habilidades. Esto las elimina de la biblioteca de habilidades. No se puede deshacer.",
  "marketplace.skills.library.confirmMany": {
    one: "Eliminar {count} habilidad",
    other: "Eliminar {count} habilidades",
  },
  "marketplace.notice.agentAdded": "{name} añadido.",
  "marketplace.notice.agentUpdated": "{name} actualizado.",
  "marketplace.notice.appConnected": "{name} conectada.",
  "marketplace.notice.appDisconnected": "{name} desconectada.",
  "marketplace.notice.serverRemoved": "{name} eliminado.",
  "marketplace.notice.skillInstalled": {
    one: "{name} instalada en {count} agente.",
    other: "{name} instalada en {count} agentes.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} eliminada de {count} agente.",
    other: "{name} eliminada de {count} agentes.",
  },
  "marketplace.error.skillPartial": "{name} no cambió en estos agentes: {agents}. {reason}",
  "marketplace.error.openLink": "No se pudo abrir el enlace.",
  "marketplace.error.copyLink": "No se pudo copiar el enlace.",
  "marketplace.error.connectNoServer": "Selecciona un servidor local para conectar esta app.",
  "marketplace.error.installNoServer": "Selecciona un servidor local para instalar un plugin.",
  "marketplace.error.installNoAgent": "Elige un agente para instalar las habilidades de este plugin.",
  "marketplace.error.installLocalOnHost":
    "Instala {name} en el equipo donde se ejecutan estos agentes: su app ejecuta su servidor en ese equipo.",
  "marketplace.error.installOnHost":
    "Instala {name} en el equipo donde se ejecutan estos agentes: su app requiere iniciar sesión en un navegador.",
  "marketplace.error.appInvalid": "No se puede añadir {name}: {reason}",
  "marketplace.error.appNotConnected": "No se pudo conectar {name}: {reason}",
  "marketplace.error.uninstallNoServer": "Selecciona un servidor local para desinstalar un plugin.",
  "marketplace.error.uninstallPartial": "No se pudieron eliminar algunas partes de {name}. {failures}",
  "marketplace.error.actionFailed": "No se pudo completar la acción del marketplace. Inténtalo de nuevo.",
  "marketplace.thisAgent": "este agente",
} as const satisfies PartialTranslation<typeof source>;
