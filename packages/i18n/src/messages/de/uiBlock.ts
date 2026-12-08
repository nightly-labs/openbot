import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.waiting": "Wartet auf dich",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.health.summary": "Apple Health · {types}",
  "uiBlock.health.onPhoneRead": "Öffne diesen Chat in OpenBot auf deinem iPhone, um diese Daten zu teilen.",
  "uiBlock.health.onPhoneWrite": "Öffne diesen Chat in OpenBot auf deinem iPhone, um diese Einträge zu speichern.",
  "uiBlock.health.decline": "Nicht teilen",
  "uiBlock.health.declineSave": "Nicht speichern",
  "uiBlock.health.type.steps": "Schritte",
  "uiBlock.health.type.distance": "Gehen + Laufen (Distanz)",
  "uiBlock.health.type.activeEnergy": "Aktive Energie",
  "uiBlock.health.type.heartRate": "Herzfrequenz",
  "uiBlock.health.type.restingHeartRate": "Ruheherzfrequenz",
  "uiBlock.health.type.heartRateVariability": "Herzfrequenzvariabilität",
  "uiBlock.health.type.sleep": "Schlaf",
  "uiBlock.health.type.workouts": "Trainings",
  "uiBlock.health.type.weight": "Gewicht",
  "uiBlock.health.type.bodyFat": "Körperfettanteil",
  "uiBlock.health.type.water": "Wasser",
  "uiBlock.health.type.caffeine": "Koffein",
  "uiBlock.health.type.dietaryEnergy": "Nahrungsenergie",
  "uiBlock.health.type.protein": "Protein",
  "uiBlock.health.type.carbohydrates": "Kohlenhydrate",
  "uiBlock.health.type.fat": "Fett",
  "uiBlock.health.type.mindfulMinutes": "Achtsamkeitsminuten",
} as const satisfies PartialTranslation<typeof source>;
