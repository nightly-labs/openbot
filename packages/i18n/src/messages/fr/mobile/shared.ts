import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Choisir",
  "mobile.shared.crop.label": "Recadrage de la photo",
  "mobile.shared.crop.hint": "Faites glisser pour déplacer la photo. Pincez pour la redimensionner.",
  "mobile.shared.splash.loading": "Chargement du compte",
  "mobile.shared.photo.openFailed": "Impossible d’ouvrir cette photo. Réessayez.",
  "mobile.shared.photo.tooLarge":
    "OpenBot n’a pas pu réduire suffisamment cette photo. Choisissez une photo plus simple.",
  "mobile.shared.save.changes": "Enregistrer les modifications",
  "mobile.shared.permission.openSettings": "Ouvrir les Réglages",
  "mobile.shared.permission.notNow": "Pas maintenant",
  "mobile.shared.permission.camera.title": "L’accès à l’appareil photo est désactivé",
  "mobile.shared.permission.camera.body":
    "Activez l’appareil photo pour OpenBot dans les Réglages pour scanner des codes et prendre des photos.",
  "mobile.shared.permission.microphone.title": "Le micro est désactivé",
  "mobile.shared.permission.microphone.body": "Activez le micro pour OpenBot dans les Réglages pour dicter et parler.",
  "mobile.shared.permission.photos.title": "L’accès aux photos est désactivé",
  "mobile.shared.permission.photos.body":
    "Activez l’accès aux photos pour OpenBot dans les Réglages pour enregistrer et joindre des photos.",
  "mobile.shared.permission.notifications.title": "Les notifications sont désactivées",
  "mobile.shared.permission.notifications.body":
    "Activez les notifications pour OpenBot dans les Réglages pour recevoir les réponses et les demandes.",
  "mobile.shared.permission.location.title": "L’accès à la position est désactivé",
  "mobile.shared.permission.location.body":
    "Activez l’accès à la position pour OpenBot dans les Réglages pour partager votre position.",
  "mobile.shared.unavailable.permissionTitle": "Indisponible pour votre rôle",
  "mobile.shared.unavailable.permissionBody": "Demandez à un propriétaire ou à un admin de ce serveur.",
  "mobile.shared.unavailable.updateTitle": "Ce serveur doit être mis à jour",
  "mobile.shared.unavailable.updateBody": "Mettez à jour OpenBot sur ce serveur pour l’utiliser sur votre téléphone.",
  "mobile.shared.unavailable.offlineTitle": "Ce serveur est hors ligne",
  "mobile.shared.unavailable.offlineBody": "Ceci s’affiche quand le serveur se connecte.",
} as const satisfies PartialTranslation<typeof source>;
