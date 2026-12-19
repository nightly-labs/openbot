import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Ses modeli indirilemedi. Yeniden deneyin.",
  "error.voice.downloadUnreachable":
    "OpenBot, ses modelini indirmek için huggingface.co adresine bağlanamadı. İnternet bağlantısını ve proxy ayarlarını kontrol edin, sonra tekrar deneyin.",
  "error.voice.downloadDiskSpace": "Ses modeli için yeterli boş disk alanı yok. Yer açın, sonra tekrar deneyin.",
  "error.voice.downloadDamaged": "İndirilen ses modeli bozuk. Tekrar deneyin.",
  "error.voice.downloadUnavailable": "huggingface.co şu anda ses modelini gönderemiyor. Daha sonra tekrar deneyin.",
  "error.voice.downloadStopped": "Ses modelinin indirilmesi durduruldu.",
  "error.voice.removeBusy": "Ses dökümü bitene kadar bekleyin, sonra modeli kaldırın.",
  "error.voice.removeFailed": "Ses modeli kaldırılamadı. Tekrar deneyin.",
  "error.voice.runtimeUnavailable": "Yerel ses yazıya dökme bu platformda kullanılamıyor.",
  "error.voice.modelUnavailable": "Ses modeli şu anda kullanılamıyor.",
  "error.voice.transcriptionTimedOut": "Ses yazıya dökme zaman aşımına uğradı.",
  "error.voice.prepareRequired":
    "Yerel ses yazıya dökme kullanılamıyor. `bun run voice:prepare` komutunu çalıştırıp OpenBot'u yeniden başlatın.",
  "error.voice.runtimeLoadFailed":
    "Yerel ses yazıya dökme başlatılamadı. OpenBot'u güncelleyin veya Ayarlar → Ses bölümünde bir bulut dikte modeli ya da bir ses sunucusu seçin.",
  "error.voice.transcriptionFailed": "OpenBot bu kaydı yazıya dökemedi.",
  "error.voice.notUnderstood":
    "OpenBot bu kaydı anlayamadı. Yeniden konuşun veya Ayarlar → Ses bölümünde dili ve konuşma tanıma modelini kontrol edin.",
  "error.voice.videoModelMissing": "Ayarlar → Ses bölümünde kayıtlar için bir konuşma tanıma modeli ayarlanmamış.",
  "error.voice.videoModelMissingServer":
    "Bu sunucuda bir konuşma tanıma modeli ayarlanmamış. Bir sahip veya yönetici, sunucu ayarlarındaki Konuşma tanıma bölümünden bir model ayarlayabilir.",
  "error.voice.cloud.keyRequired": "{provider} API anahtarınızı Ayarlar → Ses bölümünde ekleyin.",
  "error.voice.cloud.keyRejected":
    "{provider} API anahtarını kabul etmedi. Anahtarı Ayarlar → Ses bölümünde kontrol edin.",
  "error.voice.cloud.quotaExceeded": "{provider} kotanız doldu.",
  "error.voice.cloud.rateLimited": "{provider} meşgul. Biraz sonra yeniden deneyin.",
  "error.voice.cloud.termsRequired": "ElevenLabs hesabınızda ElevenLabs koşullarını kabul edin, sonra yeniden deneyin.",
  "error.voice.cloud.streamEnded": "Dikte aktarımı sona erdi. Yeniden kaydedin.",
  "error.voice.cloud.tooLong": "Kayıt çok uzun.",
  "error.voice.cloud.keySaveFailed": "{provider} API anahtarı kaydedilemedi.",
  "error.voice.speech.runtimeUnavailable": "Yerel konuşma sentezi bu platformda kullanılamıyor.",
  "error.voice.speech.modelRequired": "Konuşma modelini Ayarlar → Ses bölümünden indirin.",
  "error.voice.speech.timedOut": "Yanıtı sesli okuma zaman aşımına uğradı.",
  "error.voice.speech.failed": "OpenBot yanıtı sesli okuyamadı.",
  "error.voice.speech.providerFailed": "{provider} sesi göndermedi. Tekrar deneyin.",
  "error.voice.speech.providerRefused": "{provider} sesi oluşturmayı reddetti: {reason}",
  "error.voice.speech.providerUnreachable": "{provider} sağlayıcısına bağlanılamadı. Bağlantıyı kontrol edin.",
  "error.voice.recordingNotKept": "OpenBot ses kaydını saklayamadı.",
  "error.voice.live.timedOut": "Codex canlı ses zamanında başlamadı. Tekrar dene.",
  "error.voice.live.failed": "Canlı ses durdu: {reason}",
  "error.voice.live.disconnected": "Canlı ses bağlantısı kesildi.",
  "error.voice.live.connectionLost": "Canlı ses bağlantısı koptu. Yeniden başlatmak için mikrofonun sesini açın.",
  "error.voice.live.startFailed":
    "Canlı ses başlatılamadı. Daha sonra yeniden deneyin veya sesle konuşmak için Ayarlar'dan canlı sesi kapatın. Neden: {reason}",
  "error.voice.live.hostFailed":
    "Sunucu canlı sesi başlatamadı. Sunucu eski bir OpenBot sürümü kullanıyorsa, sahibinden o bilgisayardaki OpenBot'u güncellemesini isteyin, sonra yeniden deneyin. Ya da sesle konuşmak için Ayarlar'dan canlı sesi kapatın.",
  "error.voice.live.signIn": "Canlı sesi kullanmak için ChatGPT hesabınızla Codex'e giriş yapın.",
  "error.voice.live.chooseAccount":
    "Bu ChatGPT hesabı canlı sesi kullanamaz. Ayarlar → Ses bölümünde planı sesi içeren bir hesap seçin.",
  "error.voice.live.unavailable": "OpenAI canlı sesi başlatamadı. Sorun OpenAI tarafında. Daha sonra yeniden deneyin.",
  "error.voice.live.refused":
    "OpenAI canlı sesi başlatmayı reddetti. Daha sonra yeniden deneyin veya sesle konuşmak için Ayarlar'dan canlı sesi kapatın.",
  "error.voice.live.off": "Codex canlı ses kapalı. Ayarlar → Ses bölümünden açın.",
  "error.voice.geminiLive.off": "Gemini canlı ses kapalı. Ayarlar → Ses bölümünden açın.",
  "error.voice.geminiLive.serverKeyRequired":
    "Bu sunucuda Gemini API anahtarı yok. Sahibi veya bir yönetici, Sunucu ayarları → Ajan varsayılanları bölümünden ekler.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google bu sunucunun Gemini API anahtarını kabul etmedi. Sahibi veya bir yönetici, Sunucu ayarları → Ajan varsayılanları bölümünden değiştirir.",
  "error.voice.geminiLive.unavailable": "Bu Gemini API anahtarı Gemini 4 Live'ı kullanamıyor.",
  "error.voice.geminiLive.failed": "Gemini canlı ses başlatılamadı: {reason}",
  "error.voice.geminiLive.badAnswer": "Google, OpenBot'un okuyamadığı bir yanıt gönderdi. Tekrar deneyin.",
  "error.voice.geminiLive.connectionLost":
    "Gemini canlı ses bağlantısı koptu. Yeniden başlatmak için mikrofonun sesini açın.",
  "error.voice.server.routeOff": "Ses sunucusu bunun için ayarlanmamış. Ayarlar → Ses bölümünü kontrol edin.",
  "error.voice.server.keyRefused": "{host} API anahtarını reddetti.",
  "error.voice.server.invalidAnswer": "{host} OpenAI uyumlu bir yanıt göndermedi.",
  "error.voice.server.invalidAudio":
    "{host}, OpenBot'un oynatamadığı bir ses gönderdi. WAV gönderen bir sunucu kullanın.",
  "error.voice.server.tooLarge": "{host} yanıtı çok büyük.",
  "error.voice.server.modelUnsupported":
    "{host}, {model} ile yazıya dökemiyor. Ayarlar → Ses bölümünde ses sunucusu için başka bir dikte modeli seçin.",
  "error.voice.host.preparing": "Sunucu konuşma tanıma modelini indiriyor. Birkaç dakika sonra tekrar deneyin.",
  "error.voice.host.notSetUp":
    "Bu sunucuda konuşma tanıma ayarlanmamış. Sahibinden bunu Ayarlar → Ses bölümünden ayarlamasını isteyin.",
  "error.voice.host.invalidRecording": "Kayıt geçerli değil. Yeniden kaydedin.",
  "error.voice.host.tooLong": "Kayıt çok uzun. En fazla 2 dakika konuşun.",
} as const satisfies PartialTranslation<typeof source>;
