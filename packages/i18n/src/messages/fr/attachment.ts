import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "Ouvrir le fichier",
  "attachment.preview": "Aperçu de {name}",
  "attachment.notFound": "Fichier introuvable",
  "attachment.download": "Télécharger {name}",
  "attachment.downloadProgress": "{received} sur {total}",
  "attachment.stopDownload": "Arrêter le téléchargement de {name}, {percent} %",
  "attachment.downloadFailed": "Échec du téléchargement",
  "attachment.retryDownload": "Relancer le téléchargement de {name}",
  "attachment.open": "Ouvrir {name}",
  "attachment.loadMedia": "Lire {name}",
  "attachment.showPicture": "Afficher {name}",
  "attachment.previewUnavailable": "L’aperçu n’est pas disponible.",
  "attachment.error.preview": "Impossible d’afficher l’aperçu de {name}. Réessayez.",
  "attachment.error.download": "Impossible de télécharger les pièces jointes. Réessayez.",
  "attachment.error.open": "Impossible d’ouvrir ou d’enregistrer cette pièce jointe. Réessayez.",
  "attachment.error.openFile": "Impossible d’ouvrir ce fichier. Réessayez.",
  "attachment.error.fileFallback": "Fichier",
  "attachment.error.fileNotFound":
    "« {name} » est introuvable à cet emplacement. Il a peut-être été déplacé ou supprimé.",
  "attachment.error.linkBesideOriginal":
    "Ce lien est relatif au fichier d’origine, et une pièce jointe ne garde pas son dossier. Demandez à l’agent d’envoyer aussi le fichier lié, ou ouvrez le fichier d’origine depuis le dossier de l’agent.",
  "attachment.error.previewFile": "Impossible d’afficher l’aperçu de « {name} ». Réessayez.",
} as const satisfies PartialTranslation<typeof source>;
