export interface SpeechModelFile {
  name: string;
  url: string;
  bytes: number;
  sha256: string;
}

const PARAKEET_MODEL_REVISION = "2bda32ec70b097a55adaa07d9a7173915b43cc78";
const PARAKEET_MODEL_BASE_URL = `https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/${PARAKEET_MODEL_REVISION}`;

export const PARAKEET_MODEL_DIRECTORY = "parakeet-tdt-0.6b-v3-int8";

export const PARAKEET_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "encoder.int8.onnx",
    url: `${PARAKEET_MODEL_BASE_URL}/encoder.int8.onnx`,
    bytes: 652_184_281,
    sha256: "acfc2b4456377e15d04f0243af540b7fe7c992f8d898d751cf134c3a55fd2247",
  },
  {
    name: "decoder.int8.onnx",
    url: `${PARAKEET_MODEL_BASE_URL}/decoder.int8.onnx`,
    bytes: 11_845_275,
    sha256: "179e50c43d1a9de79c8a24149a2f9bac6eb5981823f2a2ed88d655b24248db4e",
  },
  {
    name: "joiner.int8.onnx",
    url: `${PARAKEET_MODEL_BASE_URL}/joiner.int8.onnx`,
    bytes: 6_355_277,
    sha256: "3164c13fc2821009440d20fcb5fdc78bff28b4db2f8d0f0b329101719c0948b3",
  },
  {
    name: "tokens.txt",
    url: `${PARAKEET_MODEL_BASE_URL}/tokens.txt`,
    bytes: 93_939,
    sha256: "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d",
  },
];

const PARAKEET_UNIFIED_MODEL_REVISION = "8c3a10fb13408c7a7054f6898958bf1c64a8d6c7";
const PARAKEET_UNIFIED_MODEL_BASE_URL = `https://huggingface.co/csukuangfj2/sherpa-onnx-nemo-parakeet-unified-en-0.6b-int8-non-streaming/resolve/${PARAKEET_UNIFIED_MODEL_REVISION}`;

export const PARAKEET_UNIFIED_MODEL_DIRECTORY = "parakeet-unified-en-0.6b-int8";

export const PARAKEET_UNIFIED_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "encoder.int8.onnx",
    url: `${PARAKEET_UNIFIED_MODEL_BASE_URL}/encoder.int8.onnx`,
    bytes: 654_040_552,
    sha256: "6716910b7a0833997fec7a410494c995d70124001a0e9b66d6370d6aced577e0",
  },
  {
    name: "decoder.int8.onnx",
    url: `${PARAKEET_UNIFIED_MODEL_BASE_URL}/decoder.int8.onnx`,
    bytes: 7_257_753,
    sha256: "a5e223392c90e75f8144cdb5eb95af7625db389e39edef2bd1a9c872b3298fe6",
  },
  {
    name: "joiner.int8.onnx",
    url: `${PARAKEET_UNIFIED_MODEL_BASE_URL}/joiner.int8.onnx`,
    bytes: 1_735_860,
    sha256: "869f43f7d24595c55581ad3bf249a935fb8a71389fbdaa7504b9f46f93140f8a",
  },
  {
    name: "tokens.txt",
    url: `${PARAKEET_UNIFIED_MODEL_BASE_URL}/tokens.txt`,
    bytes: 8_952,
    sha256: "dc0b4584ab2e4ddbf888425c076c61b736e7356a015250db7d307e6f1a8188ff",
  },
];

const QWEN3_ASR_MODEL_REVISION = "68818b2313fe77bd06f6a7c5068ff3ef59d02b8a";
const QWEN3_ASR_MODEL_BASE_URL = `https://huggingface.co/csukuangfj2/sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25/resolve/${QWEN3_ASR_MODEL_REVISION}`;

export const QWEN3_ASR_MODEL_DIRECTORY = "qwen3-asr-0.6b-int8-2026-03-25";

export const QWEN3_ASR_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "conv_frontend.onnx",
    url: `${QWEN3_ASR_MODEL_BASE_URL}/conv_frontend.onnx`,
    bytes: 44_148_281,
    sha256: "d22dc4423e0940e49884e903d2ea2f7e5567c14fc1aed97e4e26d6b8f208ef9e",
  },
  {
    name: "encoder.int8.onnx",
    url: `${QWEN3_ASR_MODEL_BASE_URL}/encoder.int8.onnx`,
    bytes: 182_491_662,
    sha256: "60748d3e6744a57c9c91e1b17424a6c2990567e8adceb0783940c03ed98fa9d9",
  },
  {
    name: "decoder.int8.onnx",
    url: `${QWEN3_ASR_MODEL_BASE_URL}/decoder.int8.onnx`,
    bytes: 755_914_231,
    sha256: "4f6885be5959ae26af3089d38ee7972c5fafbeeb1cf8d5e76eab6d8b61ca5771",
  },
  {
    name: "vocab.json",
    url: `${QWEN3_ASR_MODEL_BASE_URL}/tokenizer/vocab.json`,
    bytes: 2_776_833,
    sha256: "ca10d7e9fb3ed18575dd1e277a2579c16d108e32f27439684afa0e10b1440910",
  },
  {
    name: "merges.txt",
    url: `${QWEN3_ASR_MODEL_BASE_URL}/tokenizer/merges.txt`,
    bytes: 1_671_853,
    sha256: "8831e4f1a044471340f7c0a83d7bd71306a5b867e95fd870f74d0c5308a904d5",
  },
  {
    name: "tokenizer_config.json",
    url: `${QWEN3_ASR_MODEL_BASE_URL}/tokenizer/tokenizer_config.json`,
    bytes: 12_487,
    sha256: "4942d005604266809309cabc9f4e9cb89ce855d59b14681fdc0e1cc62ea26c4c",
  },
];

const WHISPER_TURBO_MODEL_REVISION = "2ca6ff69fc878651b770880507669577ac41c2ff";
const WHISPER_TURBO_MODEL_BASE_URL = `https://huggingface.co/csukuangfj/sherpa-onnx-whisper-turbo/resolve/${WHISPER_TURBO_MODEL_REVISION}`;

export const WHISPER_TURBO_MODEL_DIRECTORY = "whisper-turbo-int8";

export const WHISPER_TURBO_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "turbo-encoder.int8.onnx",
    url: `${WHISPER_TURBO_MODEL_BASE_URL}/turbo-encoder.int8.onnx`,
    bytes: 674_716_297,
    sha256: "b02dcdf54f348741e93fe732b67d933c8dcb6735655f710640143081db38878b",
  },
  {
    name: "turbo-decoder.onnx",
    url: `${WHISPER_TURBO_MODEL_BASE_URL}/turbo-decoder.onnx`,
    bytes: 636_209_532,
    sha256: "b24db5d90fa230c5eaa6b823d74862ced9e0d1dc3e01ec46601968e8db0e09ec",
  },
  {
    name: "turbo-tokens.txt",
    url: `${WHISPER_TURBO_MODEL_BASE_URL}/turbo-tokens.txt`,
    bytes: 816_730,
    sha256: "b34b360dbb493e781e479794586d661700670d65564001f23024971d1f2fa126",
  },
];

const PARAKEET_ULTRA_MODEL_REVISION = "b86784a3a5356cbd126f710b61cd90c5fe5898f1";
const PARAKEET_ULTRA_MODEL_BASE_URL = `https://huggingface.co/tpmaerk/parakeet-ultra-sherpa-onnx-int8/resolve/${PARAKEET_ULTRA_MODEL_REVISION}`;

export const PARAKEET_ULTRA_MODEL_DIRECTORY = "parakeet-ultra-int8";

export const PARAKEET_ULTRA_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "encoder.int8.onnx",
    url: `${PARAKEET_ULTRA_MODEL_BASE_URL}/encoder.int8.onnx`,
    bytes: 652_282_347,
    sha256: "f4d06712d32431b1718eceba2153c314ac4425e8fe708a3534f5e56c5ad53697",
  },
  {
    name: "decoder.int8.onnx",
    url: `${PARAKEET_ULTRA_MODEL_BASE_URL}/decoder.int8.onnx`,
    bytes: 11_845_275,
    sha256: "94373c6405c8149d1c9d1e9862514e0e3e88dab1c7de18fac9d5df9c6ba5efdd",
  },
  {
    name: "joiner.int8.onnx",
    url: `${PARAKEET_ULTRA_MODEL_BASE_URL}/joiner.int8.onnx`,
    bytes: 6_355_277,
    sha256: "8a71aaccfdba3d451775507a889afd2257d2e754463fd81095a8c8f290f924c2",
  },
  {
    name: "tokens.txt",
    url: `${PARAKEET_ULTRA_MODEL_BASE_URL}/tokens.txt`,
    bytes: 93_939,
    sha256: "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d",
  },
];

const ZIPFORMER_THAI_MODEL_REVISION = "e33c75c3e75fd0830acec75bc41f4e5d711bbec9";
const ZIPFORMER_THAI_MODEL_BASE_URL = `https://huggingface.co/yfyeung/icefall-asr-gigaspeech2-th-zipformer-2024-06-20/resolve/${ZIPFORMER_THAI_MODEL_REVISION}`;

export const ZIPFORMER_THAI_MODEL_DIRECTORY = "zipformer-thai-2024-06-20";

export const ZIPFORMER_THAI_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "encoder.int8.onnx",
    url: `${ZIPFORMER_THAI_MODEL_BASE_URL}/exp/encoder-epoch-12-avg-5.int8.onnx`,
    bytes: 154_671_320,
    sha256: "9ceb14519103b854bafb41b952ac0aaedc037825c9d5aa991a8849f93d8cfc7d",
  },
  {
    name: "decoder.onnx",
    url: `${ZIPFORMER_THAI_MODEL_BASE_URL}/exp/decoder-epoch-12-avg-5.onnx`,
    bytes: 5_165_084,
    sha256: "21ebb9302e1c72b352a4d14a4ae2cf0364dc741d1007dded5110e720b6e17ef4",
  },
  {
    name: "joiner.int8.onnx",
    url: `${ZIPFORMER_THAI_MODEL_BASE_URL}/exp/joiner-epoch-12-avg-5.int8.onnx`,
    bytes: 1_033_417,
    sha256: "6ee983924b39ed7d5a57a57963daeaaeafcfc2095f0eae5bb0446fbba34842cf",
  },
  {
    name: "tokens.txt",
    url: `${ZIPFORMER_THAI_MODEL_BASE_URL}/data/lang_bpe_2000/tokens.txt`,
    bytes: 39_142,
    sha256: "dd5fc99e7251a7dff28d459d812607c6dd4a3acfd248bdd8d869a5c251fc44f5",
  },
];

const LOMASUB_OPEN_MODEL_REVISION = "dbddd3ea9c46022ef552192d2c35de3c7db7a1cf";
const LOMASUB_OPEN_MODEL_BASE_URL = `https://huggingface.co/lomasub/lomasub-open-onnx/resolve/${LOMASUB_OPEN_MODEL_REVISION}`;

export const LOMASUB_OPEN_MODEL_DIRECTORY = "lomasub-open-int8";

export const LOMASUB_OPEN_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "turbo-encoder.int8.onnx",
    url: `${LOMASUB_OPEN_MODEL_BASE_URL}/encoder.int8.onnx`,
    bytes: 102_931_055,
    sha256: "3c5eeb3fde0c90c3b2a6e3f14aa0e100e8e2c7c7cafcc48af07ac8767b6a1e2e",
  },
  {
    name: "turbo-decoder.onnx",
    url: `${LOMASUB_OPEN_MODEL_BASE_URL}/decoder.int8.onnx`,
    bytes: 195_073_226,
    sha256: "2335e4a1ff1facc9140b9ee86f22223805c8ff47b31842059bff4a27ee75d5cd",
  },
  {
    name: "turbo-tokens.txt",
    url: `${LOMASUB_OPEN_MODEL_BASE_URL}/tokens.txt`,
    bytes: 929_249,
    sha256: "12ac9ded40445e34742114b62859ddbfe4c759b9a853c697f58ed1d18a82c7ae",
  },
];

const SENSE_VOICE_MODEL_REVISION = "2365baeacb507f821a0c8120fcee3d484dba7a07";
const SENSE_VOICE_MODEL_BASE_URL = `https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/${SENSE_VOICE_MODEL_REVISION}`;

export const SENSE_VOICE_MODEL_DIRECTORY = "sense-voice-small-int8-2024-07-17";

export const SENSE_VOICE_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "model.int8.onnx",
    url: `${SENSE_VOICE_MODEL_BASE_URL}/model.int8.onnx`,
    bytes: 239_233_841,
    sha256: "c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51",
  },
  {
    name: "tokens.txt",
    url: `${SENSE_VOICE_MODEL_BASE_URL}/tokens.txt`,
    bytes: 315_894,
    sha256: "f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc",
  },
];

const SUPERTONIC_MODEL_REVISION = "cca5a0e6c96e1d2c720986bf7e75fcc81dee3ae4";
const SUPERTONIC_MODEL_BASE_URL = `https://huggingface.co/csukuangfj2/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/resolve/${SUPERTONIC_MODEL_REVISION}`;

export const SUPERTONIC_MODEL_DIRECTORY = "supertonic-3-int8";

export const SUPERTONIC_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "duration_predictor.int8.onnx",
    url: `${SUPERTONIC_MODEL_BASE_URL}/duration_predictor.int8.onnx`,
    bytes: 3_700_147,
    sha256: "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db",
  },
  {
    name: "text_encoder.int8.onnx",
    url: `${SUPERTONIC_MODEL_BASE_URL}/text_encoder.int8.onnx`,
    bytes: 36_416_150,
    sha256: "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff",
  },
  {
    name: "vector_estimator.int8.onnx",
    url: `${SUPERTONIC_MODEL_BASE_URL}/vector_estimator.int8.onnx`,
    bytes: 78_400_833,
    sha256: "20cd86fa5c6effedfda0e7cffe5b0569ca401c440a0c3a1d72bf39286c0db3fd",
  },
  {
    name: "vocoder.int8.onnx",
    url: `${SUPERTONIC_MODEL_BASE_URL}/vocoder.int8.onnx`,
    bytes: 25_991_073,
    sha256: "e923d60f53f95eb1ce235f1dc33ec56d9c057823c96fa6f8acf98f32b0da6152",
  },
  {
    name: "unicode_indexer.bin",
    url: `${SUPERTONIC_MODEL_BASE_URL}/unicode_indexer.bin`,
    bytes: 262_144,
    sha256: "8402ca48e5189a8950138580b0fff64db6f072f24ac07cd54ba8b2fbb9883b30",
  },
  {
    name: "voice.bin",
    url: `${SUPERTONIC_MODEL_BASE_URL}/voice.bin`,
    bytes: 517_168,
    sha256: "67d5209b0ee8ce6c74105ffbe12fe6a7628aea3b4ba2fcb308a4a67938a93ce8",
  },
  {
    name: "tts.json",
    url: `${SUPERTONIC_MODEL_BASE_URL}/tts.json`,
    bytes: 8_253,
    sha256: "42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09",
  },
  {
    name: "LICENSE",
    url: `${SUPERTONIC_MODEL_BASE_URL}/LICENSE`,
    bytes: 1_070,
    sha256: "0dfe0d0ba84416fe3879d9a34f4909d8d0137c78d1e95834177b0414ac096fa2",
  },
];

export const SUPERTONIC_DENOISING_STEPS = 8;

const KOKORO_MODEL_REVISION = "1355334be009ccce397060ee639a874137a128fa";
const KOKORO_MODEL_BASE_URL = `https://huggingface.co/csukuangfj/kokoro-int8-multi-lang-v1_1/resolve/${KOKORO_MODEL_REVISION}`;

export const KOKORO_MODEL_DIRECTORY = "kokoro-int8-multi-lang-v1_1";

export const KOKORO_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    name: "model.int8.onnx",
    url: `${KOKORO_MODEL_BASE_URL}/model.int8.onnx`,
    bytes: 114_203_914,
    sha256: "05d793700b0b507f760c183c0e39bdd6a97b43d32fdc7bf7b54a5179f1b11222",
  },
  {
    name: "voices.bin",
    url: `${KOKORO_MODEL_BASE_URL}/voices.bin`,
    bytes: 53_790_720,
    sha256: "e64a5a581d8c2a350d848f51c3121657cd83aa07ed6109172177345874a7244c",
  },
  {
    name: "tokens.txt",
    url: `${KOKORO_MODEL_BASE_URL}/tokens.txt`,
    bytes: 1_111,
    sha256: "931ab2df2400cd65d580a22402024c2347ced8ae9ea300e545144b1aacc48e14",
  },
  {
    name: "lexicon-us-en.txt",
    url: `${KOKORO_MODEL_BASE_URL}/lexicon-us-en.txt`,
    bytes: 5_956_885,
    sha256: "7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14",
  },
  {
    name: "lexicon-zh.txt",
    url: `${KOKORO_MODEL_BASE_URL}/lexicon-zh.txt`,
    bytes: 2_120_131,
    sha256: "fea060803db3e59193987f1a3436f56917bda09f3b3595b6588e46ae60cebf93",
  },
  {
    name: "phone-zh.fst",
    url: `${KOKORO_MODEL_BASE_URL}/phone-zh.fst`,
    bytes: 88_630,
    sha256: "1ac2b6fa56b1442320c4de7db08353bab8963a2b57f365eebcdd3a2d3562f8d7",
  },
  {
    name: "date-zh.fst",
    url: `${KOKORO_MODEL_BASE_URL}/date-zh.fst`,
    bytes: 59_154,
    sha256: "eb8aa079ae3cb81d8f4404992f39d61a0cb990947512b5b8d1e54d1f6980e718",
  },
  {
    name: "number-zh.fst",
    url: `${KOKORO_MODEL_BASE_URL}/number-zh.fst`,
    bytes: 64_482,
    sha256: "743f402181fcfebf76cc2f0546b71fa26476e626fbe4e460fb7b4c3a7a8bd5bd",
  },
  {
    name: "LICENSE",
    url: `${KOKORO_MODEL_BASE_URL}/LICENSE`,
    bytes: 11_358,
    sha256: "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30",
  },
];
