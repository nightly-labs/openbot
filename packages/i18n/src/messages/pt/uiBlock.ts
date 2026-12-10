import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.waiting": "Aguardando você",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.health.summary": "Saúde · {types}",
  "uiBlock.health.onPhoneRead": "Para compartilhar estes dados, abra este chat no OpenBot no seu iPhone.",
  "uiBlock.health.onPhoneWrite": "Para salvar estes registros, abra este chat no OpenBot no seu iPhone.",
  "uiBlock.health.decline": "Não compartilhar",
  "uiBlock.health.declineSave": "Não salvar",
  "uiBlock.health.type.steps": "Passos",
  "uiBlock.health.type.distance": "Distância de caminhada e corrida",
  "uiBlock.health.type.activeEnergy": "Energia ativa",
  "uiBlock.health.type.heartRate": "Frequência cardíaca",
  "uiBlock.health.type.restingHeartRate": "Frequência cardíaca em repouso",
  "uiBlock.health.type.heartRateVariability": "Variabilidade da frequência cardíaca",
  "uiBlock.health.type.sleep": "Sono",
  "uiBlock.health.type.workouts": "Treinos",
  "uiBlock.health.type.weight": "Peso",
  "uiBlock.health.type.bodyFat": "Gordura corporal",
  "uiBlock.health.type.water": "Água",
  "uiBlock.health.type.caffeine": "Cafeína",
  "uiBlock.health.type.dietaryEnergy": "Energia alimentar",
  "uiBlock.health.type.protein": "Proteína",
  "uiBlock.health.type.carbohydrates": "Carboidratos",
  "uiBlock.health.type.fat": "Gordura",
  "uiBlock.health.type.mindfulMinutes": "Minutos de mindfulness",
} as const satisfies PartialTranslation<typeof source>;
