import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/billing";

export const messages = {
  "error.billing.lifecycleFailed": "Não foi possível mudar o plano do servidor. Atualize a Cobrança e tente de novo.",
  "error.billing.confirmMismatch": "Digite o nome do servidor para excluí-lo.",
  "error.billing.restartBusy": "O servidor não pode reiniciar agora. Tente de novo em um minuto.",
  "error.billing.restartUnavailable": "Este servidor não pode reiniciar por aqui. Fale com o suporte.",
  "error.billing.planRequired": "O plano deste servidor terminou. Renove-o para iniciar o servidor.",
  "error.billing.planSoldOut": "Este plano está esgotado. Escolha outro plano.",
  "error.billing.storageUnavailable": "Este armazenamento não está disponível para este servidor.",
  "error.billing.storagePaymentFailed":
    "O pagamento do armazenamento falhou. Atualize a forma de pagamento e tente novamente.",
  "error.billing.planChangeUnavailable": "Esta mudança de plano não está disponível para este servidor.",
  "error.billing.planPaymentFailed":
    "O pagamento do novo plano falhou. Atualize a forma de pagamento e tente novamente.",
  "error.billing.planQuoteExpired": "O preço mudou. Confira o novo preço e tente novamente.",
  "error.billing.licenseExists": "Esta conta já tem uma licença. Altere os usuários dela em vez disso.",
  "error.billing.licenseCurrency": "A licença precisa usar a moeda dos seus outros planos.",
  "error.billing.planCurrency": "Um novo plano precisa usar a moeda dos seus outros planos.",
  "error.billing.licenseUsersInUse": "A licença não pode ter menos usuários do que as pessoas que a usam agora.",
  "error.billing.licensePaymentFailed":
    "O pagamento dos usuários adicionados falhou. Atualize a forma de pagamento e tente novamente.",
  "error.billing.licensePaymentConfirmation":
    "Seu banco precisa confirmar o pagamento dos usuários adicionados. Atualize o OpenBot e tente novamente.",
  "error.billing.licenseUnavailable": "As licenças não estão disponíveis agora.",
  "error.billing.googleAppsHostRequired": "Só um servidor OpenBot pode comprar chamadas de apps do Google.",
  "error.billing.googleAppsRequestInvalid": "A solicitação de chamadas de apps do Google é inválida.",
  "error.billing.googleAppsMonthInvalid":
    "Você só pode comprar chamadas de apps do Google para este mês ou o mês passado.",
  "error.billing.googleAppsBlockReleased":
    "Esta compra de chamadas de apps do Google foi interrompida. Envie de novo com um novo ID de solicitação.",
  "error.billing.mediaContentRefused":
    "A verificação de segurança do modelo recusou o prompt ou as imagens. Ela costuma recusar pessoas reais, personagens famosos, marcas, violência e conteúdo adulto. Altere-os e tente de novo. Nenhum crédito foi usado.",
  "error.billing.licenseOneUser": "Esta licença é para 1 usuário. Mude para Team para adicionar usuários.",
  "error.billing.licensePlanChange": "Esta licença não pode mudar para esse plano. Cancele-a e compre o novo plano.",
  "error.billing.noLicense": "Esta conta não tem licença.",
  "error.billing.countryRequired":
    "Informe o país de cobrança antes de pagar. Atualize o OpenBot para fazer isso e tente novamente.",
  "error.billing.detailsInvalid": "Verifique o país e o número de IVA. O número de IVA deve ser do país escolhido.",
  "error.billing.vatIdInvalid":
    "O sistema de IVA da UE não conhece este número de IVA. Verifique o número ou continue sem número de IVA.",
  "error.billing.vatUnavailable": "O pagamento não está disponível agora. Tente mais tarde.",
  "error.billing.invalidRequest": "A solicitação de cobrança é inválida.",
  "error.billing.invalidResponse": "A resposta de cobrança é inválida.",
  "error.billing.notStripePage": "A página de cobrança não é uma página do Stripe.",
  "error.billing.customServerOfferMissing": "Este servidor não tem um plano para pagar.",
  "error.billing.checkoutUnavailable": "O pagamento não pode começar agora. Tente novamente em um minuto.",
} as const satisfies PartialTranslation<typeof source>;
