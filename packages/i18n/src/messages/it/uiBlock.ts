import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.waiting": "Tocca a te",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.health.summary": "Salute · {types}",
  "uiBlock.health.onPhoneRead": "Per condividere questi dati, apri questa chat in OpenBot sul tuo iPhone.",
  "uiBlock.health.onPhoneWrite": "Per salvare queste voci, apri questa chat in OpenBot sul tuo iPhone.",
  "uiBlock.health.decline": "Non condividere",
  "uiBlock.health.declineSave": "Non salvare",
  "uiBlock.health.type.steps": "Passi",
  "uiBlock.health.type.distance": "Distanza camminata e corsa",
  "uiBlock.health.type.activeEnergy": "Energia attiva",
  "uiBlock.health.type.heartRate": "Frequenza cardiaca",
  "uiBlock.health.type.restingHeartRate": "Frequenza cardiaca a riposo",
  "uiBlock.health.type.heartRateVariability": "Variabilità della frequenza cardiaca",
  "uiBlock.health.type.sleep": "Sonno",
  "uiBlock.health.type.workouts": "Allenamenti",
  "uiBlock.health.type.weight": "Peso",
  "uiBlock.health.type.bodyFat": "Massa grassa",
  "uiBlock.health.type.water": "Acqua",
  "uiBlock.health.type.caffeine": "Caffeina",
  "uiBlock.health.type.dietaryEnergy": "Energia alimentare",
  "uiBlock.health.type.protein": "Proteine",
  "uiBlock.health.type.carbohydrates": "Carboidrati",
  "uiBlock.health.type.fat": "Grassi",
  "uiBlock.health.type.mindfulMinutes": "Minuti di consapevolezza",
} as const satisfies PartialTranslation<typeof source>;
