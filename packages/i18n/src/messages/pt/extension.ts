import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Configurações",
  "extension.chat.queued": "Na fila",
  "extension.chat.sendNowFailed": "Não foi possível enviar a mensagem agora. O agente vai recebê-la quando terminar.",
  "extension.browser.shareTabs": "Compartilhar abas do navegador",
  "extension.browser.shareTabsDescription":
    "Permite que agentes vejam títulos e endereços das abas abertas sem parâmetros de consulta e perguntem antes de usar uma aba.",
  "extension.signIn.withApp": "Enviar para meus apps OpenBot",
  "extension.signIn.appDescription": "Enviamos um pedido de entrada ao OpenBot no seu computador e no seu celular.",
  "extension.signIn.email": "E-mail",
  "extension.signIn.approveTitle": "Aprove no seu dispositivo",
  "extension.signIn.approveBody": "Abra o OpenBot em um dos seus dispositivos e escolha este número.",
  "extension.signIn.number": "Número {value}",
  "extension.signIn.deniedTitle": "Pedido negado",
  "extension.signIn.deniedBody": "Alguém negou no app OpenBot. Ninguém entrou.",
  "extension.signIn.blockedTitle": "Número errado",
  "extension.signIn.blockedBody": "Alguém escolheu outro número no app OpenBot. Ninguém entrou.",
  "extension.signIn.expiredTitle": "Pedido expirado",
  "extension.signIn.expiredBody": "Ninguém respondeu em 5 minutos. Ninguém entrou.",
  "extension.signIn.rateLimited": "Pedidos de entrada demais. Tente novamente em {minutes} min.",
} as const satisfies PartialTranslation<typeof source>;
