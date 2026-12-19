import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/skill";

export const messages = {
  "error.skill.symlinks": "Los paquetes de habilidades no pueden contener enlaces simbólicos.",
  "error.skill.expandedTooLarge": "La habilidad descomprimida debe ocupar menos de 10 MB.",
  "error.skill.irregularEntry": "Los paquetes de habilidades solo pueden contener archivos y carpetas normales.",
  "error.skill.packageTooLarge": "El paquete de habilidades debe ocupar menos de 10 MB.",
  "error.skill.missingSkillFile": "El paquete de habilidades debe contener SKILL.md en su raíz.",
  "error.skill.frontmatterMissing": "SKILL.md debe empezar con metadatos iniciales en YAML.",
  "error.skill.metadataInvalid": "Los metadatos de SKILL.md no son válidos.",
  "error.skill.nameAndDescriptionRequired": "SKILL.md necesita un nombre y una descripción válidos.",
  "error.skill.zipInvalid": "El ZIP seleccionado no es válido.",
  "error.skill.fileCountInvalid": "El paquete de habilidades tiene un número de archivos no válido.",
  "error.skill.slugInvalid": "El nombre de la habilidad no puede formar un slug válido.",
  "error.skill.tooManyFiles": "Una habilidad puede contener un máximo de {limit} archivos.",
  "error.skill.unsafeFile": "El paquete de habilidades contiene un archivo no seguro: {name}",
  "error.skill.markdownTooLarge": "SKILL.md supera los 256 KB.",
  "error.skill.markdownUnreadable": "No se pudo leer SKILL.md.",
  "error.skill.frontmatterInvalid": "Los metadatos iniciales de SKILL.md no son YAML válido.",
  "error.skill.descriptionLength": "SKILL.md necesita una descripción de entre 1 y {limit} caracteres.",
  "error.skill.nameMismatch": "SKILL.md necesita «name: {slug}», igual que el nombre de su carpeta.",
  "error.skill.draftExpired": "El paquete de habilidades seleccionado caducó. Selecciónalo de nuevo.",
  "error.skill.localHasNoVersion": "Una habilidad local no tiene una versión publicada.",
  "error.skill.publishLocalFirst": "Publica las habilidades locales por separado antes de publicar este agente.",
  "error.skill.bundleMismatch": "La habilidad descargada no coincidió con su registro firmado del catálogo.",
  "error.skill.metadataMismatch": "Los metadatos de la habilidad descargada no coinciden con el catálogo.",
  "error.skill.folderTaken": "Otra habilidad instalada usa este nombre de carpeta.",
  "error.skill.replaceModified": "Esta habilidad tiene cambios locales. Confirma el reemplazo para continuar.",
  "error.skill.removeModified": "Esta habilidad tiene cambios locales. Confirma la eliminación para borrarlos.",
  "error.skill.notFound": "No se encontró la habilidad.",
  "error.skill.disableModified":
    "Esta habilidad tiene cambios locales. Guarda o concilia ambas copias de los proveedores antes de desactivarla.",
  "error.skill.disableNeedsRepair": "Esta habilidad necesita reparación antes de poder desactivarla.",
  "error.skill.enableNeedsRepair": "Esta habilidad necesita reparación antes de poder activarla.",
  "error.skill.providerFolderOccupied":
    "La carpeta del proveedor de esta habilidad está ocupada. Mueve o concilia sus archivos antes de activarla.",
  "error.skill.chooseLocalAgent": "Elige primero un agente local.",
  "error.skill.localLibraryUnavailable": "La biblioteca local de habilidades no está disponible.",
  "error.skill.lockInvalid": "El registro de la habilidad instalada no es válido. Se dejó sin cambios.",
  "error.skill.installPathSymlink": "Las rutas de instalación de habilidades no pueden contener enlaces simbólicos.",
  "error.skill.duplicateSlug": "Dos habilidades se llaman «{slug}». Cambia el nombre de una antes de publicar.",
  "error.skill.publishNeedsRepair": "{name} tiene cambios locales o necesita reparación antes de publicarse.",
  "error.skill.publishUntracked":
    "{name} se instaló antes del seguimiento de versiones exactas. Actualízala o repárala antes de publicar.",
  "error.skill.tooManySkills": "Un agente puede tener hasta {limit} habilidades.",
  "error.skill.ownSkillExists":
    "Este agente ya tiene su propia habilidad llamada {slug}. Pide al agente que cambie el nombre de esa habilidad o la elimine y vuelve a añadir esta habilidad.",
  "error.skill.ownCopyOlder":
    "La habilidad propia {slug} de este agente es una revisión anterior de esta habilidad. Sustituye sus archivos por esta revisión y vuelve a añadir la habilidad.",
  "error.skill.managedSlug": "OpenBot da a cada agente su propia habilidad {slug}. Ponle otro nombre a esta habilidad.",
  "error.skill.templateMarkdownTooLarge": "{name}: SKILL.md supera los 64 KB. Acórtalo antes de publicar.",
  "error.skill.localNoRevisions": "La habilidad local no tiene revisiones publicadas.",
  "error.skill.localNotFound": "Esta habilidad local no existe. Comprueba su ID en la lista de habilidades locales.",
  "error.skill.localRevisionNotFound":
    "Esta habilidad local no tiene la revisión {revision}. Su última revisión es {latest}.",
  "error.skill.localRevisionAhead":
    "La revisión {revision} de esta habilidad aún no existe. Su última revisión es {latest}. Pon {latest} en expectedRevision.",
  "error.skill.localRevisionChanged":
    "Esta habilidad cambió después de la revisión {revision}. Su última revisión es {latest}. Léela antes de modificarla.",
  "error.skill.localNameTaken": "Ya existe una habilidad local con este nombre. Modifícala en su lugar.",
  "error.skill.localNameClash":
    'Este nombre y la habilidad local "{name}" se convierten en "{slug}". Para cambiar esa habilidad, modifícala. Para añadir una habilidad nueva, cambia las letras latinas o los dígitos de este nombre.',
  "error.skill.localKeepName": "Mantén el nombre de la habilidad al modificarla.",
  "error.skill.localRelativeFolder":
    "Usa una carpeta de habilidades relativa dentro del espacio de trabajo del agente actual.",
  "error.skill.localSourceOutside": "El origen de la habilidad debe estar dentro del espacio de trabajo del agente.",
  "error.skill.localSourceNotFolder": "El origen de la habilidad debe ser una carpeta.",
  "error.skill.localMissingSkillFile": "La carpeta de habilidades necesita SKILL.md en su raíz.",
  "error.skill.pathSymlink": "Las rutas de habilidades no pueden contener enlaces simbólicos.",
  "error.skill.folderNotRead": "{provider} no lee {folder}. Copia esta carpeta a {target}.",
  "error.skill.githubLinkInvalid": "Pega un enlace a un repositorio o carpeta de GitHub.",
  "error.skill.githubNotFound": "OpenBot no puede abrir {repository}. El repositorio es privado o no existe.",
  "error.skill.githubNoSkills": "No hay ningún SKILL.md en {folder}.",
  "error.skill.githubUnavailable": "OpenBot no puede leer GitHub ahora. Inténtalo de nuevo más tarde.",
  "error.skill.githubRateLimited":
    "GitHub limita la frecuencia con la que OpenBot puede leerlo sin una cuenta. Inténtalo de nuevo en una hora.",
  "error.skill.githubTooLarge":
    "OpenBot no puede leer todos los archivos de {repository}. El repositorio es demasiado grande.",
  "error.skill.githubHostTooOld": "Actualiza este servidor para añadir habilidades desde GitHub.",
  "error.skill.publishGithub": "{name} viene de GitHub. Solo puedes publicar las habilidades que creaste tú.",
} as const satisfies PartialTranslation<typeof source>;
