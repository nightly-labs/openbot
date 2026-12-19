import { defineMessages } from "../../../message";

export const messages = defineMessages("error.voice", {
  "error.voice.downloadFailed": "Could not download the voice model. Try again.",
  "error.voice.downloadUnreachable":
    "Could not connect to huggingface.co to download the voice model. Check the internet connection and the proxy settings, then try again.",
  "error.voice.downloadDiskSpace":
    "There is not enough free disk space for the voice model. Free some space, then try again.",
  "error.voice.downloadDamaged": "The voice model download was damaged. Try again.",
  "error.voice.downloadUnavailable": "huggingface.co cannot send the voice model now. Try again later.",
  "error.voice.downloadStopped": "Voice model download was stopped.",
  "error.voice.removeBusy": "Wait until the voice transcription ends, then remove the model.",
  "error.voice.removeFailed": "Could not remove the voice model. Try again.",
  "error.voice.runtimeUnavailable": "Local voice transcription is not available on this platform.",
  "error.voice.modelUnavailable": "The voice model is unavailable.",
  "error.voice.transcriptionTimedOut": "Voice transcription timed out.",
  "error.voice.prepareRequired":
    "Local voice transcription is unavailable. Run `bun run voice:prepare` and restart OpenBot.",
  "error.voice.runtimeLoadFailed":
    "Local voice transcription could not start. Update OpenBot, or choose a cloud dictation model or a voice server in Settings → Voice.",
  "error.voice.transcriptionFailed": "OpenBot could not transcribe this recording.",
  "error.voice.notUnderstood":
    "OpenBot could not understand this recording. Speak again, or check the language and the speech recognition model in Settings → Voice.",
  "error.voice.videoModelMissing": "No speech recognition model for recordings is set up in Settings → Voice.",
  "error.voice.videoModelMissingServer":
    "No speech recognition model is set up on this server. An owner or an admin can set up a model in the server settings, in Speech recognition.",
  "error.voice.videoModelLiveOnly":
    "ElevenLabs works only for live dictation, so it cannot transcribe videos. In Settings → Voice → Speech recognition, choose a model on this computer, or a Groq model with your Groq API key.",
  "error.voice.videoModelLiveOnlyServer":
    "This server uses ElevenLabs for speech recognition. ElevenLabs works only for live dictation, so it cannot transcribe videos. An owner or an admin can choose a model in the server settings, in Speech recognition.",
  "error.voice.cloud.keyRequired": "Add your {provider} API key in Settings → Voice.",
  "error.voice.cloud.keyRejected": "{provider} did not accept the API key. Check the key in Settings → Voice.",
  "error.voice.cloud.quotaExceeded": "Your {provider} quota is used up.",
  "error.voice.cloud.rateLimited": "{provider} is busy. Try again in a moment.",
  "error.voice.cloud.termsRequired": "Accept the ElevenLabs terms in your ElevenLabs account, then try again.",
  "error.voice.cloud.streamEnded": "The dictation stream ended. Record again.",
  "error.voice.cloud.tooLong": "The recording is too long.",
  "error.voice.cloud.keySaveFailed": "Could not save the {provider} API key.",
  "error.voice.speech.runtimeUnavailable": "Local speech is not available on this platform.",
  "error.voice.speech.modelRequired": "Download the speech model in Settings → Voice.",
  "error.voice.speech.timedOut": "Reading the reply aloud timed out.",
  "error.voice.speech.failed": "OpenBot could not read the reply aloud.",
  "error.voice.speech.providerFailed": "{provider} did not send the audio. Try again.",
  "error.voice.speech.providerRefused": "{provider} refused to make the audio: {reason}",
  "error.voice.speech.providerUnreachable": "Could not connect to {provider}. Check the connection.",
  "error.voice.recordingNotKept": "OpenBot could not keep the voice recording.",
  "error.voice.live.timedOut": "Codex live voice did not start in time. Try again.",
  "error.voice.live.failed": "Live voice stopped: {reason}",
  "error.voice.live.disconnected": "Live voice disconnected.",
  "error.voice.live.connectionLost": "Live voice lost its connection. Unmute the microphone to start it again.",
  "error.voice.live.startFailed":
    "Live voice could not start. Try again later, or turn off live voice in Settings to talk by voice. Reason: {reason}",
  "error.voice.live.hostFailed":
    "The server could not start live voice. If it runs an older OpenBot version, ask its owner to update OpenBot on that computer, then try again. Or turn off live voice in Settings to talk by voice.",
  "error.voice.live.signIn": "Sign in to Codex with your ChatGPT account to use live voice.",
  "error.voice.live.chooseAccount":
    "This ChatGPT account cannot use live voice. In Settings → Voice, choose an account whose plan includes voice.",
  "error.voice.live.unavailable":
    "OpenAI could not start live voice. The problem is on OpenAI's side. Try again later.",
  "error.voice.live.refused":
    "OpenAI refused to start live voice. Try again later, or turn off live voice in Settings to talk by voice.",
  "error.voice.live.off": "Codex live voice is off. Turn it on in Settings → Voice.",
  "error.voice.geminiLive.off": "Gemini live voice is off. Turn it on in Settings → Voice.",
  "error.voice.geminiLive.serverKeyRequired":
    "This server has no Gemini API key. An owner or admin adds it in Server settings → Agent defaults.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google did not accept the Gemini API key of this server. An owner or admin changes it in Server settings → Agent defaults.",
  "error.voice.geminiLive.unavailable": "This Gemini API key cannot use Gemini 4 Live.",
  "error.voice.geminiLive.failed": "Gemini live voice could not start: {reason}",
  "error.voice.geminiLive.badAnswer": "Google sent an answer that OpenBot cannot read. Try again.",
  "error.voice.geminiLive.connectionLost":
    "Gemini live voice lost its connection. Unmute the microphone to start it again.",
  "error.voice.server.routeOff": "The voice server is not set up for this. Check Settings → Voice.",
  "error.voice.server.keyRefused": "{host} refused the API key.",
  "error.voice.server.invalidAnswer": "{host} did not send an OpenAI-compatible answer.",
  "error.voice.server.invalidAudio": "{host} sent audio that OpenBot cannot play. Use a server that sends WAV.",
  "error.voice.server.tooLarge": "The answer from {host} is too large.",
  "error.voice.server.modelUnsupported":
    "{host} cannot transcribe with {model}. In Settings → Voice, choose a different dictation model for the voice server.",
  "error.voice.host.preparing": "The server is downloading its speech recognition model. Try again in a few minutes.",
  "error.voice.host.notSetUp":
    "Speech recognition is not set up on this server. Ask its owner to set it up in Settings → Voice.",
  "error.voice.host.invalidRecording": "The recording is not valid. Record again.",
  "error.voice.host.tooLong": "The recording is too long. Speak for 2 minutes or less.",
});
