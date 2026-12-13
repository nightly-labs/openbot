import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "Página protegida",
  "status.site.passwordPrompt": "Esta página precisa de uma senha.",
  "status.site.passwordLabel": "Senha da página",
  "status.site.open": "Abrir",
  "status.site.wrongPassword": "A senha não está correta.",
  "status.site.unsupported": "Este navegador não pode abrir esta página.",
  "status.site.showPassword": "Mostrar a senha",
  "status.site.hidePassword": "Ocultar a senha",
  "status.site.encryptedNote": "Esta página está criptografada. Só a senha pode abri-la.",
  "status.site.publishDashboard": "Publicar a versão mais recente de “{title}” para qualquer pessoa com o link?",
  "status.site.publishLockedDashboard": "Publicar a versão mais recente de “{title}” com senha?",
  "status.site.stopDashboard": "Parar de publicar “{title}”?",
  "status.site.deleteDashboard": "Excluir “{title}” para todos os membros? Não é possível desfazer esta ação.",
} as const satisfies PartialTranslation<typeof source>;
