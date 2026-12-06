import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/skill";

export const messages = {
  "skill.title": "Compétences",
  "skill.close": "Fermer les compétences",
  "skill.detailsDescription": "Détails de {name}",
  "skill.assignedDescription": "Compétences attribuées à {name}",
  "skill.addFromMarketplace": "Ajouter depuis la Marketplace",
  "skill.limitReached":
    "Cet agent a atteint la limite de {limit} compétences. Retirez une compétence avant d’en ajouter une autre.",
  "skill.managedOnHost": "Les compétences de cet agent sont gérées sur l’hôte.",
  "skill.loading": "Chargement des compétences…",
  "skill.loadingDetails": "Chargement des détails…",
  "skill.emptyEnabled": "Cet agent n’a aucune compétence activée.",
  "skill.emptyAssigned": "Cet agent n’a encore aucune compétence attribuée.",
  "skill.folderSkill": "OpenBot n’a pas installé cette compétence. Modifiez-la ou retirez-la dans {location}.",
  "skill.moreFor": "Plus d’options pour {name}",
  "skill.update": "Mettre à jour",
  "skill.updateName": "Mettre à jour {name}",
  "skill.enableName": "Activer {name}",
  "skill.repair": "Réparer",
  "skill.uninstall": "Désinstaller",
  "skill.version": "v{version}",
  "skill.versionUpdate": "v{installed} · v{available} disponible",

  "skill.loadFailed": "Impossible de charger les compétences.",
  "skill.loadDetailsFailed": "Impossible de charger les détails de la compétence.",
  "skill.enableFailed": "Impossible d’activer la compétence.",
  "skill.disableFailed": "Impossible de désactiver la compétence.",
  "skill.removeFailed": "Impossible de retirer la compétence.",
  "skill.updateFailed": "Impossible de mettre à jour la compétence.",

  "skill.confirm.replaceTitle": "Remplacer les modifications locales ?",
  "skill.confirm.removeTitle": "Retirer cette compétence ?",
  "skill.confirm.replaceBody":
    "La mise à jour de cette compétence remplace les fichiers locaux par le dernier paquet de la compétence. Vos modifications dans ce dossier seront perdues.",
  "skill.confirm.removeModifiedBody":
    "Cette compétence a des modifications locales dans l’espace de travail de l’agent. Le retrait supprime ces fichiers. Les messages d’origine de la discussion restent.",
  "skill.confirm.removeBody": "OpenBot va retirer cette compétence de l’agent. L’historique de discussion reste.",
  "skill.confirm.replace": "Remplacer la compétence",
  "skill.confirm.remove": "Retirer la compétence",

  "skill.unavailable.readOnly": "Les compétences distantes sont en lecture seule.",
  "skill.unavailable.add": "Ajoutez cette compétence pour l’essayer.",
  "skill.unavailable.repair": "Réparez cette compétence pour l’essayer.",
  "skill.unavailable.updateVersion": "Mettez à jour cette compétence pour essayer cette version.",
  "skill.unavailable.updateRevision": "Mettez à jour cette compétence pour essayer cette révision.",
  "skill.unavailable.saving": "Attendez la fin de l’enregistrement de cette compétence, puis essayez-la.",
  "skill.unavailable.composer": "La zone de message de l’agent n’est pas disponible.",

  "skill.toolbar.source": "Source des compétences",
  "skill.toolbar.all": "Toutes",
  "skill.toolbar.local": "Locales",
  "skill.toolbar.enabled": "Activées",
  "skill.toolbar.create": "Créer une compétence",

  "skill.local.loadFailed": "Impossible de charger les compétences locales.",
  "skill.local.toggleFailed": "Impossible de changer l’état de la compétence.",
  "skill.local.addFailed": "Impossible d’ajouter la compétence locale.",
  "skill.local.back": "Retour aux compétences locales",
  "skill.local.added": "Ajoutée",
  "skill.local.add": "Ajouter",
  "skill.local.loading": "Chargement des compétences locales…",
  "skill.local.empty": "Aucune compétence locale pour le moment.",
  "skill.local.deleteDescription":
    "La compétence est supprimée de la bibliothèque de compétences et de chaque agent qui l’a, avec ses modifications locales. Cette action est irréversible.",
  "skill.local.deleteFailed": "Impossible de supprimer la compétence. Réessayez.",

  "skill.preview.label": "Aperçu de {name}",
  "skill.preview.creator": "Par {name}",
  "skill.preview.examplePrompt": "Aidez-moi à utiliser cette compétence.",
  "skill.preview.try": "Essayer la compétence",
  "skill.preview.linkFailed": "Impossible d’ouvrir le lien.",

  "skill.marketplace.changed": {
    one: "{name} modifié sur {count} agent.",
    other: "{name} modifié sur {count} agents.",
  },
  "skill.marketplace.updated": {
    one: "{name} mis à jour sur {count} agent.",
    other: "{name} mis à jour sur {count} agents.",
  },
  "skill.marketplace.undone": "La modification de {name} est annulée.",
  "skill.marketplace.confirmAgents": "Agents : {agents}.",
  "skill.marketplace.limitReason": "Un agent peut avoir jusqu’à {limit} compétences.",
  "skill.marketplace.cannotRemove":
    "OpenBot ne peut pas retirer une compétence intégrée ni une compétence qu’il n’a pas installée.",
} as const satisfies PartialTranslation<typeof source>;
