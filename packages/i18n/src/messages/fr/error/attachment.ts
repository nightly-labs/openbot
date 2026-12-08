import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/attachment";

export const messages = {
  "error.attachment.notFound": "La pièce jointe est introuvable.",
  "error.attachment.fileTooLarge": "Un fichier dépasse la limite de 100 Mo.",
  "error.attachment.namedFileTooLarge": "{name} dépasse la limite de 100 Mo.",
  "error.attachment.emptyFile":
    "{name} est vide ou OpenBot ne peut pas le lire. Enregistrez à nouveau le fichier, puis joignez-le à nouveau.",
  "error.attachment.totalTooLarge": "Les pièces jointes dépassent la limite totale de 250 Mo.",
  "error.attachment.unavailable": "Ce fichier n’est plus disponible.",
  "error.attachment.noApp":
    "Aucune app de cet ordinateur n’a ouvert ce fichier. Téléchargez-le, puis ouvrez-le depuis votre gestionnaire de fichiers.",
  "error.attachment.downloadsUnavailable":
    "OpenBot ne trouve pas votre dossier Téléchargements et ne peut pas le créer. Vérifiez le dossier, puis réessayez.",
  "error.attachment.tooMany": "Choisissez au maximum {limit} fichiers.",
  "error.attachment.mediaUnsupported":
    "Ce serveur ne prend pas en charge les pièces jointes MP3 ou MOV. Mettez à jour OpenBot sur l’hôte, puis réessayez.",
  "error.attachment.emlUnsupported":
    "Ce serveur ne prend pas en charge les pièces jointes EML. Mettez à jour OpenBot sur l’hôte, puis réessayez.",
  "error.attachment.zipUnsupported":
    "Ce serveur ne prend pas en charge les pièces jointes ZIP. Mettez à jour OpenBot sur l’hôte, puis réessayez.",
  "error.attachment.mp4Unsupported":
    "Ce serveur ne prend pas en charge les pièces jointes MP4. Mettez à jour OpenBot sur l’hôte, puis réessayez.",
  "error.attachment.svgUnsupported":
    "Ce serveur ne prend pas en charge les pièces jointes SVG. Mettez à jour OpenBot sur l’hôte, puis réessayez.",
  "error.attachment.previewTooLarge": "Le fichier dépasse la limite de 100 Mo.",
} as const satisfies PartialTranslation<typeof source>;
