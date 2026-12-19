import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Não foi possível baixar o modelo de voz. Tente de novo.",
  "error.voice.downloadUnreachable":
    "O OpenBot não conseguiu se conectar a huggingface.co para baixar o modelo de voz. Verifique a conexão com a internet e as configurações de proxy e tente novamente.",
  "error.voice.downloadDiskSpace":
    "Não há espaço livre em disco suficiente para o modelo de voz. Libere espaço e tente novamente.",
  "error.voice.downloadDamaged": "O download do modelo de voz está corrompido. Tente novamente.",
  "error.voice.downloadUnavailable":
    "huggingface.co não pode enviar o modelo de voz agora. Tente novamente mais tarde.",
  "error.voice.downloadStopped": "Download do modelo de voz interrompido.",
  "error.voice.removeBusy": "Aguarde o fim da transcrição de voz e depois remova o modelo.",
  "error.voice.removeFailed": "Não foi possível remover o modelo de voz. Tente novamente.",
  "error.voice.runtimeUnavailable": "A transcrição de voz local está indisponível nesta plataforma.",
  "error.voice.modelUnavailable": "O modelo de voz não está disponível.",
  "error.voice.transcriptionTimedOut": "A transcrição de voz excedeu o tempo limite.",
  "error.voice.prepareRequired":
    "A transcrição de voz local não está disponível. Execute `bun run voice:prepare` e reinicie o OpenBot.",
  "error.voice.runtimeLoadFailed":
    "Não foi possível iniciar a transcrição de voz local. Atualize o OpenBot ou escolha um modelo de ditado na nuvem ou um servidor de voz em Configurações → Voz.",
  "error.voice.transcriptionFailed": "O OpenBot não pôde transcrever esta gravação.",
  "error.voice.notUnderstood":
    "O OpenBot não entendeu esta gravação. Fale de novo ou verifique o idioma e o modelo de reconhecimento de fala em Configurações → Voz.",
  "error.voice.videoModelMissing":
    "Nenhum modelo de reconhecimento de fala para gravações está configurado em Configurações → Voz.",
  "error.voice.videoModelMissingServer":
    "Nenhum modelo de reconhecimento de fala está configurado neste servidor. Um proprietário ou um administrador pode configurar um modelo nas configurações do servidor, em Reconhecimento de fala.",
  "error.voice.videoModelLiveOnly":
    "A ElevenLabs funciona só para o ditado ao vivo, então não consegue transcrever vídeos. Em Configurações → Voz → Reconhecimento de voz, escolha um modelo neste computador ou um modelo da Groq com sua chave de API da Groq.",
  "error.voice.videoModelLiveOnlyServer":
    "Este servidor usa a ElevenLabs para o reconhecimento de fala. A ElevenLabs funciona só para o ditado ao vivo, então não consegue transcrever vídeos. Um proprietário ou um administrador pode escolher um modelo nas configurações do servidor, em Reconhecimento de fala.",
  "error.voice.cloud.keyRequired": "Adicione sua chave de API da {provider} em Configurações → Voz.",
  "error.voice.cloud.keyRejected": "A {provider} não aceitou a chave de API. Confira a chave em Configurações → Voz.",
  "error.voice.cloud.quotaExceeded": "Sua cota da {provider} acabou.",
  "error.voice.cloud.rateLimited": "A {provider} está ocupada. Tente novamente em instantes.",
  "error.voice.cloud.termsRequired": "Aceite os termos da ElevenLabs na sua conta da ElevenLabs e tente novamente.",
  "error.voice.cloud.streamEnded": "A transmissão do ditado terminou. Grave de novo.",
  "error.voice.cloud.tooLong": "A gravação é longa demais.",
  "error.voice.cloud.keySaveFailed": "Não foi possível salvar a chave de API da {provider}.",
  "error.voice.speech.runtimeUnavailable": "A voz local não está disponível nesta plataforma.",
  "error.voice.speech.modelRequired": "Baixe o modelo de voz em Configurações → Voz.",
  "error.voice.speech.timedOut": "A leitura da resposta em voz alta expirou.",
  "error.voice.speech.failed": "O OpenBot não conseguiu ler a resposta em voz alta.",
  "error.voice.speech.providerRefused": "{provider} recusou-se a criar o áudio: {reason}",
  "error.voice.recordingNotKept": "O OpenBot não conseguiu guardar a gravação de voz.",
  "error.voice.live.timedOut": "A voz ao vivo do Codex não começou a tempo. Tente novamente.",
  "error.voice.live.failed": "A voz ao vivo parou: {reason}",
  "error.voice.live.disconnected": "A voz ao vivo foi desligada.",
  "error.voice.live.connectionLost": "A voz ao vivo perdeu a conexão. Ative o microfone para iniciá-la de novo.",
  "error.voice.live.startFailed":
    "Não foi possível iniciar a voz ao vivo. Tente novamente mais tarde ou desative a voz ao vivo em Definições para falar por voz. Motivo: {reason}",
  "error.voice.live.hostFailed":
    "O servidor não conseguiu iniciar a voz ao vivo. Se ele usar uma versão antiga do OpenBot, peça ao proprietário para atualizar o OpenBot nesse computador e tente novamente. Ou desative a voz ao vivo em Definições para falar por voz.",
  "error.voice.live.signIn": "Inicie sessão no Codex com a sua conta ChatGPT para usar a voz ao vivo.",
  "error.voice.live.chooseAccount":
    "Esta conta ChatGPT não pode usar a voz ao vivo. Em Definições → Voz, escolha uma conta cujo plano inclua voz.",
  "error.voice.live.unavailable":
    "A OpenAI não conseguiu iniciar a voz ao vivo. O problema é da OpenAI. Tente novamente mais tarde.",
  "error.voice.live.refused":
    "A OpenAI recusou iniciar a voz ao vivo. Tente novamente mais tarde ou desative a voz ao vivo em Definições para falar por voz.",
  "error.voice.live.off": "A voz ao vivo do Codex está desativada. Ative-a em Definições → Voz.",
  "error.voice.geminiLive.off": "A voz ao vivo do Gemini está desativada. Ative-a em Configurações → Voz.",
  "error.voice.geminiLive.serverKeyRequired":
    "Este servidor não tem uma chave de API do Gemini. O proprietário ou um administrador a adiciona em Configurações do servidor → Padrões dos agentes.",
  "error.voice.geminiLive.serverKeyRejected":
    "O Google não aceitou a chave de API do Gemini deste servidor. O proprietário ou um administrador a altera em Configurações do servidor → Padrões dos agentes.",
  "error.voice.geminiLive.unavailable": "Esta chave de API do Gemini não pode usar o Gemini 4 Live.",
  "error.voice.geminiLive.failed": "Não foi possível iniciar a voz ao vivo do Gemini: {reason}",
  "error.voice.geminiLive.badAnswer": "O Google enviou uma resposta que o OpenBot não consegue ler. Tente novamente.",
  "error.voice.geminiLive.connectionLost":
    "A voz ao vivo do Gemini perdeu a conexão. Ative o microfone para iniciá-la de novo.",
  "error.voice.server.modelUnsupported":
    "{host} não consegue transcrever com {model}. Em Definições → Voz, escolha outro modelo de ditado para o servidor de voz.",
} as const satisfies PartialTranslation<typeof source>;
