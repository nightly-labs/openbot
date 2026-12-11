import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/app";

export const messages = {
  "error.app.externalLinkProtocol": "Somente links HTTP(S) podem ser abertos no navegador externo.",
  "error.app.notificationsUnsupported": "Este sistema não oferece suporte a notificações da área de trabalho.",
  "error.app.notificationSettingsMissing": "Este sistema não tem página de configurações de notificações.",
  "error.app.notReady": "O OpenBot ainda não está pronto.",
  "error.app.macSecureStorageUnavailable": "Não há armazenamento seguro disponível no macOS.",
  "error.app.secretStorageUnavailable": "Não há armazenamento de segredos disponível no sistema.",
  "error.app.remoteIdentityUnavailable": "Não foi possível obter a identidade do anfitrião remoto.",
  "error.app.iceServersMissing": "O Signal remoto ainda não forneceu servidores ICE.",
  "error.app.finishLocalTest": "Termine o teste local antes de trocar de tela.",
  "error.app.windowBlockedBySecuritySoftware":
    "Um software de segurança neste computador provavelmente parou a janela do OpenBot. No seu software de segurança, por exemplo o Kaspersky, adicione o OpenBot.exe como aplicativo confiável. Depois, abra o OpenBot de novo.",
} as const satisfies PartialTranslation<typeof source>;
