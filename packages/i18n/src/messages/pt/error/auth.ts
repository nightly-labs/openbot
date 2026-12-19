import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable":
    "O OpenBot não conseguiu acessar o serviço de conta. Verifique se a API está em execução e tente novamente.",
  "error.auth.sessionTimeout":
    "O OpenBot não respondeu a tempo. Verifique sua conexão com a internet e tente novamente.",
  "error.auth.networkBlocked":
    "Um firewall ou proxy desta rede impediu o OpenBot de acessar {host}. Peça ao administrador da rede para permitir {host} e tente novamente.",
  "error.auth.signInFirst": "Faça login no OpenBot primeiro.",
  "error.auth.signInRequired": "É preciso entrar.",
  "error.auth.chatColorUnavailable":
    "O serviço de contas ainda não oferece suporte a cores de chat. Tente de novo mais tarde.",
  "error.auth.accountChangedDuringRegister": "A conta conectada mudou enquanto este servidor era registrado.",
  "error.auth.hostCredentialUnavailable":
    "A credencial do computador anfitrião remoto está indisponível. Registre o computador anfitrião de novo.",
  "error.auth.codeNotVerified": "Não foi possível verificar o código de login.",
  "error.auth.serviceError": "O serviço de conta retornou um erro.",
  "error.auth.serviceUnreachable":
    "O OpenBot não conseguiu acessar o serviço de contas. Verifique sua conexão e tente novamente.",
  "error.auth.serviceTimeout": "O serviço de contas não respondeu a tempo. Tente novamente.",
  "error.auth.serviceStatus": "O serviço de contas retornou um erro ({status}). Tente novamente mais tarde.",
  "error.auth.invalidHostedServer": "O serviço de conta retornou um servidor hospedado inválido.",
  "error.auth.invalidServerClaim": "O serviço de contas retornou um código de servidor inválido.",
  "error.auth.invalidAccountDeletion": "O serviço de contas retornou um status de exclusão de conta inválido.",
  "error.auth.codeNotSent": "O OpenBot não conseguiu enviar o código de login.",
  "error.auth.emailUndeliverable":
    "O e-mail para este endereço foi devolvido. Verifique o endereço ou use outro e-mail.",
  "error.auth.hostedServerSessionProtected":
    "Não é possível desconectar a sessão deste servidor. Para excluir o servidor, abra Faturamento.",
  "error.auth.deliveryTimeout":
    "O OpenBot não conseguiu confirmar a entrega a tempo. O código ainda pode chegar; verifique a entrega antes de enviar de novo.",
  "error.auth.deliveryInterrupted":
    "A conexão foi encerrada antes de o OpenBot confirmar o envio. Confira a entrega para não enviar outro código.",
  "error.auth.deliveryUnknown":
    "O OpenBot não conseguiu confirmar se o código de acesso foi enviado. Verifique a entrega antes de enviar de novo.",
} as const satisfies PartialTranslation<typeof source>;
