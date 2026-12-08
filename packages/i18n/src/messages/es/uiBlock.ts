import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.waiting": "Esperándote",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.health.summary": "Salud · {types}",
  "uiBlock.health.onPhoneRead": "Para compartir estos datos, abre este chat en OpenBot en tu iPhone.",
  "uiBlock.health.onPhoneWrite": "Para guardar estos registros, abre este chat en OpenBot en tu iPhone.",
  "uiBlock.health.decline": "No compartir",
  "uiBlock.health.declineSave": "No guardar",
  "uiBlock.health.type.steps": "Pasos",
  "uiBlock.health.type.distance": "Distancia caminando y corriendo",
  "uiBlock.health.type.activeEnergy": "Energía activa",
  "uiBlock.health.type.heartRate": "Frecuencia cardiaca",
  "uiBlock.health.type.restingHeartRate": "Frecuencia cardiaca en reposo",
  "uiBlock.health.type.heartRateVariability": "Variabilidad de la frecuencia cardiaca",
  "uiBlock.health.type.sleep": "Sueño",
  "uiBlock.health.type.workouts": "Entrenamientos",
  "uiBlock.health.type.weight": "Peso",
  "uiBlock.health.type.bodyFat": "Grasa corporal",
  "uiBlock.health.type.water": "Agua",
  "uiBlock.health.type.caffeine": "Cafeína",
  "uiBlock.health.type.dietaryEnergy": "Energía de la dieta",
  "uiBlock.health.type.protein": "Proteínas",
  "uiBlock.health.type.carbohydrates": "Carbohidratos",
  "uiBlock.health.type.fat": "Grasas",
  "uiBlock.health.type.mindfulMinutes": "Minutos de mindfulness",
} as const satisfies PartialTranslation<typeof source>;
