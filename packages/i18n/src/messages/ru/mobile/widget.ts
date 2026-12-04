import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Ждут вас",
  "mobile.widget.needsYou.inline": "Ждут вас: {number}",
  "mobile.widget.needsYou.clear": "Всё в порядке",
  "mobile.widget.needsYou.clearDetail": "Сейчас вас не ждёт ни один агент.",
  "mobile.widget.state.approval": "Одобрение",
  "mobile.widget.state.question": "Вопрос",
  "mobile.widget.state.takeover": "Браузер",
  "mobile.widget.state.working": "Работает",
  "mobile.widget.state.idle": "Свободен",
  "mobile.widget.updated": "Обновлено в {time}",
  "mobile.widget.agents.title": "Агенты",
  "mobile.widget.agents.empty": "Агентов пока нет. Добавьте агента в OpenBot.",
  "mobile.widget.agents.first": "Первый закреплённый агент",
  "mobile.widget.agents.waiting": "Ждут вас: {names}",
  "mobile.widget.chats.title": "Недавние чаты",
  "mobile.widget.chats.noReply": "Ответа пока нет.",
  "mobile.widget.routines.title": "Регламенты",
  "mobile.widget.routines.next": "Следующий регламент",
  "mobile.widget.routines.empty": "Нет запланированных регламентов.",
  "mobile.widget.routines.failed": "Последний запуск не удался: {name}",
  "mobile.widget.locked.title": "OpenBot заблокирован",
  "mobile.widget.locked.detail": "Откройте OpenBot и разблокируйте его, чтобы увидеть агентов.",
  "mobile.widget.signedOut.title": "Войдите в OpenBot",
  "mobile.widget.signedOut.detail": "Войдите, чтобы видеть здесь своих агентов.",
} as const satisfies PartialTranslation<typeof source>;
