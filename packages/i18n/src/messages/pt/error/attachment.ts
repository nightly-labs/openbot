import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/attachment";

export const messages = {
  "error.attachment.notFound": "Anexo não encontrado.",
  "error.attachment.fileTooLarge": "Um dos arquivos passa do limite de 100 MB.",
  "error.attachment.namedFileTooLarge": "{name} excede o limite de 100 MB.",
  "error.attachment.emptyFile":
    "{name} está vazio ou o OpenBot não consegue lê-lo. Salve o arquivo de novo e anexe-o novamente.",
  "error.attachment.totalTooLarge": "Os anexos passam do limite total de 250 MB.",
  "error.attachment.unavailable": "Este arquivo deixou de estar disponível.",
  "error.attachment.noApp":
    "Nenhum app deste computador abriu este arquivo. Baixe o arquivo e abra-o pelo gerenciador de arquivos.",
  "error.attachment.tooMany": "Selecione no máximo {limit} arquivos.",
  "error.attachment.mediaUnsupported":
    "Este servidor não oferece suporte a anexos MP3 ou MOV. Atualize o OpenBot no computador anfitrião e tente de novo.",
  "error.attachment.emlUnsupported":
    "Este servidor não oferece suporte a anexos EML. Atualize o OpenBot no computador anfitrião e tente de novo.",
  "error.attachment.zipUnsupported":
    "Este servidor não oferece suporte a anexos ZIP. Atualize o OpenBot no computador anfitrião e tente novamente.",
  "error.attachment.mp4Unsupported":
    "Este servidor não oferece suporte a anexos MP4. Atualize o OpenBot no computador anfitrião e tente novamente.",
  "error.attachment.svgUnsupported":
    "Este servidor não oferece suporte a anexos SVG. Atualize o OpenBot no computador anfitrião e tente novamente.",
  "error.attachment.previewTooLarge": "O arquivo passa do limite de 100 MB.",
} as const satisfies PartialTranslation<typeof source>;
