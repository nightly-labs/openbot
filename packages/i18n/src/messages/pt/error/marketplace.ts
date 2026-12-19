import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "O fuso horário local não é válido.",
  "error.marketplace.installedAgentMissing": "O agente instalado já não existe.",
  "error.marketplace.differentListing": "Este agente local foi instalado a partir de outro agente do marketplace.",
  "error.marketplace.marketplaceAvatarInvalid": "O avatar do agente do marketplace é inválido.",
  "error.marketplace.shareCardInvalid": "O cartão de compartilhamento não é válido.",
  "error.marketplace.cannotPublish": "Não é possível publicar este agente.",
  "error.marketplace.templateName": {
    one: "Dê ao agente um nome de 1 a {count} caractere.",
    other: "Dê ao agente um nome de 1 a {count} caracteres.",
  },
  "error.marketplace.templateRole": {
    one: "A função tem mais de {count} caracteres. Encurte-a.",
    other: "A função tem mais de {count} caracteres. Encurte-a.",
  },
  "error.marketplace.templateNoInstructions": "Inclua instruções neste agente antes de publicá-lo.",
  "error.marketplace.templateInstructions": {
    one: "As instruções têm mais de {count} caracteres. Encurte-as.",
    other: "As instruções têm mais de {count} caracteres. Encurte-as.",
  },
  "error.marketplace.templateAvatar":
    "O avatar deste agente não é válido. Escolha-o de novo nas configurações do agente.",
  "error.marketplace.templateSkills": {
    one: "Um agente pode publicar até {count} habilidade. Remova o excedente.",
    other: "Um agente pode publicar até {count} habilidades. Remova algumas delas.",
  },
  "error.marketplace.templateLocalSkills": {
    one: "Um agente pode publicar até {count} habilidade local. Remova o excedente.",
    other: "Um agente pode publicar até {count} habilidades locais. Remova algumas delas.",
  },
  "error.marketplace.templateSkill":
    "A habilidade “{name}” não pode ser publicada. Verifique o nome e o SKILL.md dela.",
  "error.marketplace.templateRoutines": {
    one: "Um agente pode publicar até {count} rotina. Remova o excedente.",
    other: "Um agente pode publicar até {count} rotinas. Remova algumas delas.",
  },
  "error.marketplace.templateRoutine": {
    one: "A rotina “{name}” precisa de um nome de até {count} caracteres e de uma instrução.",
    other: "A rotina “{name}” precisa de um nome de até {count} caracteres e de uma instrução.",
  },
  "error.marketplace.templateRoutineNoName": "sem nome",
  "error.marketplace.templateTooLarge":
    "Este agente é grande demais para ser publicado. Encurte as instruções, habilidades ou rotinas dele.",
  "error.marketplace.linkInvalid": "O link do agente não é válido.",
  "error.marketplace.changedSinceOpened":
    "Este agente mudou depois que você o abriu. Abra o link de novo para revisar a nova versão.",
  "error.marketplace.avatarInvalid": "O avatar do agente não é válido.",
  "error.marketplace.secretInName": "Remova o segredo ou o endereço de e-mail do nome antes de publicar.",
  "error.marketplace.secretInTitle": "Remova o segredo ou o endereço de e-mail do título antes de publicar.",
  "error.marketplace.secretInInstructions":
    "Remova o segredo ou o endereço de e-mail das instruções antes de publicar.",
  "error.marketplace.secretInRoutine": "Remova o segredo ou o endereço de e-mail da rotina “{name}” antes de publicar.",
  "error.marketplace.secretInSkill":
    "Remova o segredo ou o endereço de e-mail da habilidade “{name}” antes de publicar.",
  "error.marketplace.savedSecretInName":
    "Uma palavra no nome é uma senha ou outro segredo que o OpenBot guarda, ou contém um. Altere essa palavra ou esse segredo e publique de novo.",
  "error.marketplace.savedSecretInTitle":
    "Uma palavra no título é uma senha ou outro segredo que o OpenBot guarda, ou contém um. Altere essa palavra ou esse segredo e publique de novo.",
  "error.marketplace.savedSecretInInstructions":
    "Uma palavra nas instruções é uma senha ou outro segredo que o OpenBot guarda, ou contém um. Altere essa palavra ou esse segredo e publique de novo.",
  "error.marketplace.savedSecretInRoutine":
    'Uma palavra na rotina "{name}" é uma senha ou outro segredo que o OpenBot guarda, ou contém um. Altere essa palavra ou esse segredo e publique de novo.',
  "error.marketplace.savedSecretInSkill":
    'Uma palavra na habilidade "{name}" é uma senha ou outro segredo que o OpenBot guarda, ou contém um. Altere essa palavra ou esse segredo e publique de novo.',
  "error.marketplace.submissionInvalid": "Confira os campos do envio e tente de novo.",
  "error.marketplace.submissionPrivate": "Remova segredos e endereços de e-mail antes de enviar.",
  "error.marketplace.submissionConflict": "Atualize seus envios antes de fazer outra alteração.",
  "error.marketplace.submissionVersion": "Informe uma versão superior à publicada.",
  "error.marketplace.listingLimit":
    "Você pode enviar até 5 itens de cada tipo. Abra um envio anterior para enviar uma nova versão.",
  "error.marketplace.submissionLimit": "Você atingiu o limite de envios. Tente novamente mais tarde.",
  "error.marketplace.submissionUnavailable": "O serviço de análise não está disponível. Tente novamente mais tarde.",
  "error.marketplace.catalogLoadFailed": "Não foi possível carregar o marketplace. Tente novamente.",
  "error.marketplace.templateUnreadable":
    "Não foi possível ler este agente compartilhado. O proprietário dele pode tê-lo removido.",
} as const satisfies PartialTranslation<typeof source>;
