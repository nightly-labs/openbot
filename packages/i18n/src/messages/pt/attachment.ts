import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "Abrir o arquivo",
  "attachment.preview": "Pré-visualizar {name}",
  "attachment.notFound": "Arquivo não localizado",
  "attachment.download": "Baixar {name}",
  "attachment.downloadProgress": "{received} de {total}",
  "attachment.stopDownload": "Parar o download de {name}, {percent}%",
  "attachment.downloadFailed": "Falha no download",
  "attachment.retryDownload": "Baixar {name} de novo",
  "attachment.open": "Abrir {name}",
  "attachment.loadMedia": "Reproduzir {name}",
  "attachment.showPicture": "Mostrar {name}",
  "attachment.previewUnavailable": "A visualização está indisponível.",
  "attachment.error.preview": "Falha ao visualizar {name}. Tente de novo.",
  "attachment.error.download": "Falha ao baixar os anexos. Tente de novo.",
  "attachment.error.open": "Falha ao abrir ou salvar este anexo. Tente de novo.",
  "attachment.error.openFile": "Falha ao abrir este arquivo. Tente de novo.",
  "attachment.error.fileFallback": "Arquivo",
  "attachment.error.fileNotFound":
    "Não encontramos “{name}” neste caminho. O arquivo pode ter sido movido ou excluído.",
  "attachment.error.linkBesideOriginal":
    "Este link é relativo ao arquivo original, e um anexo não guarda a pasta dele. Peça ao agente para enviar também o arquivo vinculado ou abra o arquivo original na pasta do agente.",
  "attachment.error.previewFile": "Falha ao visualizar “{name}”. Tente de novo.",
} as const satisfies PartialTranslation<typeof source>;
