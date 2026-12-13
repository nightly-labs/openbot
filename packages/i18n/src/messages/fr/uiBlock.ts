import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.waiting": "En attente de vous",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.health.summary": "Santé · {types}",
  "uiBlock.health.onPhoneRead": "Pour partager ces données, ouvrez cette discussion dans OpenBot sur votre iPhone.",
  "uiBlock.health.onPhoneWrite": "Pour enregistrer ces entrées, ouvrez cette discussion dans OpenBot sur votre iPhone.",
  "uiBlock.health.decline": "Ne pas partager",
  "uiBlock.health.declineSave": "Ne pas enregistrer",
  "uiBlock.health.type.steps": "Pas",
  "uiBlock.health.type.distance": "Distance de marche et de course",
  "uiBlock.health.type.activeEnergy": "Énergie active",
  "uiBlock.health.type.heartRate": "Fréquence cardiaque",
  "uiBlock.health.type.restingHeartRate": "Fréquence cardiaque au repos",
  "uiBlock.health.type.heartRateVariability": "Variabilité de la fréquence cardiaque",
  "uiBlock.health.type.sleep": "Sommeil",
  "uiBlock.health.type.workouts": "Entraînements",
  "uiBlock.health.type.weight": "Poids",
  "uiBlock.health.type.bodyFat": "Masse grasse",
  "uiBlock.health.type.water": "Eau",
  "uiBlock.health.type.caffeine": "Caféine",
  "uiBlock.health.type.dietaryEnergy": "Énergie alimentaire",
  "uiBlock.health.type.protein": "Protéines",
  "uiBlock.health.type.carbohydrates": "Glucides",
  "uiBlock.health.type.fat": "Lipides",
  "uiBlock.health.type.mindfulMinutes": "Minutes de pleine conscience",
} as const satisfies PartialTranslation<typeof source>;
