package run.openbot.speech

import android.Manifest
import android.content.ComponentCallbacks2
import android.content.Context
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.PlaybackParams
import android.media.audiofx.AcousticEchoCanceler
import android.net.Uri
import android.os.Build
import android.view.inputmethod.InputMethodManager
import android.view.inputmethod.InputMethodSubtype
import com.k2fsa.sherpa.onnx.GenerationConfig
import com.k2fsa.sherpa.onnx.OfflineTts
import com.k2fsa.sherpa.onnx.OfflineTtsConfig
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsSupertonicModelConfig
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.typedarray.Uint8Array
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Locale
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/** One part of a reply that waits to play. A null id is the signal that ends the playback thread. */
private class SpeechPart(val id: String?, val samples: FloatArray, val sampleRate: Int, val generation: Int)

private class WrittenPart(val id: String, val end: Long, val duration: Long, val generation: Int)

private val REPLY_GAIN_LIMIT = 10f.pow(7f / 20f)
private val REPLY_PEAK_LIMIT = 10f.pow(-1f / 20f)
private const val NEAR_SILENT_PEAK = 0.01f

private fun withReplyGain(samples: FloatArray): FloatArray {
  var peak = 0f
  for (sample in samples) {
    if (!sample.isFinite()) return samples
    peak = max(peak, abs(sample))
  }
  if (peak < NEAR_SILENT_PEAK) return samples
  val gain = min(REPLY_GAIN_LIMIT, REPLY_PEAK_LIMIT / peak)
  if (gain <= 1f) return samples
  return FloatArray(samples.size) { samples[it] * gain }
}

private class SpeechModelException : CodedException("ERR_SPEECH_MODEL", "The speech model could not load.", null)

private class CapturePermissionException : CodedException("ERR_CAPTURE_PERMISSION", "Microphone access is off.", null)

private class SpeakerModelException : CodedException("ERR_SPEAKER_MODEL", "The speaker model is not loaded.", null)

private class SpeakerEmbeddingException : CodedException("ERR_SPEAKER_EMBEDDING", "The voice was too short.", null)

private class CaptureException : CodedException("ERR_CAPTURE", "The microphone could not start.", null)

/** Outputs that the user connected for a call: a call plays there and not on the loudspeaker. */
private val CALL_HEADSETS = setOf(
  AudioDeviceInfo.TYPE_WIRED_HEADSET,
  AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
  AudioDeviceInfo.TYPE_USB_HEADSET,
  AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
  AudioDeviceInfo.TYPE_BLE_HEADSET,
)

private fun keyboardLocale(subtype: InputMethodSubtype): Locale {
  if (subtype.languageTag.isNotEmpty()) return Locale.forLanguageTag(subtype.languageTag)
  @Suppress("DEPRECATION")
  val legacy = subtype.locale
  return Locale.forLanguageTag(legacy.split('_').take(2).joinToString("-"))
}

/** A path from a `file://` URI, as the app's file system API names its files, or a plain path. */
private fun pathOf(location: String): String =
  if (location.startsWith("file:")) Uri.parse(location).path ?: location else location

/**
 * Reads replies aloud with Supertonic 3 through sherpa-onnx, and plays speech audio. One thread
 * synthesizes the parts of a reply in order, and another plays them, so the next part is synthesized
 * while one plays. A stop makes the parts that wait or play stale.
 */
class SpeechModule : Module() {
  private val synthesis = Executors.newSingleThreadExecutor()
  private val parts = LinkedBlockingQueue<SpeechPart>()
  private val generation = AtomicInteger(0)
  private var tts: OfflineTts? = null
  private var loadedDirectory: String? = null
  private var ttsThreads = 1
  @Volatile private var track: AudioTrack? = null
  @Volatile private var playingParts = false
  /** The speed of every part. 1 is normal speed; the pitch stays the same. */
  @Volatile private var speed = 1f
  @Volatile private var paused = false
  @Volatile private var conversationCall = false
  private var trackCall = false
  private var playback: Thread? = null
  /** The audio mode before GPT live voice set the call mode; null while no call runs. */
  private var callModeBefore: Int? = null
  private var callBluetoothScoStarted = false
  /** Only the recognition executor reads and writes it. */
  private var recognizer: OfflineSpeechRecognizer? = null
  private var recognizerSource: RecognizerSource? = null
  private var memoryCallbacks: ComponentCallbacks2? = null
  private var memoryContext: Context? = null
  private var speakerModel: SpeakerModel? = null
  private val recognition = Executors.newSingleThreadExecutor()
  private val captureExecutor = Executors.newSingleThreadExecutor()
  private val capture = SpeechCapture(
    executor = captureExecutor,
    recognition = recognition,
    recognizer = { recognizer ?: reloadedRecognizer() },
    send = { name, body -> sendEvent(name, body) },
    interrupt = {
      pausePlayback()
      sendEvent("onInterruption", emptyMap<String, Any?>())
    },
    assets = { appContext.reactContext?.assets },
    replyInHeadphones = { replyInHeadphones() },
  )

  private fun audioManager(): AudioManager? =
    appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager

  private fun replyInHeadphones(): Boolean {
    val audio = audioManager() ?: return false
    val outputs = audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS).map { it.type }
    return outputs.any { it in CALL_HEADSETS || it == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP }
  }

  private fun pausePlayback() {
    paused = true
    try {
      track?.pause()
    } catch (error: IllegalStateException) {
    }
  }

  override fun definition() = ModuleDefinition {
    Name("OpenBotSpeech")

    Events(
      "onSpeechStart",
      "onSpeechDone",
      "onSpeechError",
      "onCaptureLevel",
      "onCaptureAudio",
      "onCaptureText",
      "onCaptureEnd",
      "onInterruption",
    )

    OnCreate {
      playback = Thread({ playLoop() }, "openbot-speech-playback").apply { start() }
      val callbacks = object : ComponentCallbacks2 {
        override fun onTrimMemory(level: Int) {
          if (level >= ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN) freeIdleModels()
        }

        override fun onConfigurationChanged(newConfig: Configuration) = Unit

        @Deprecated("Deprecated in Java")
        override fun onLowMemory() = freeIdleModels()
      }
      appContext.reactContext?.applicationContext?.let {
        it.registerComponentCallbacks(callbacks)
        memoryCallbacks = callbacks
        memoryContext = it
      }
    }

    /** Loads Supertonic 3 from a downloaded model directory. The same directory keeps the loaded model. */
    AsyncFunction("load") { location: String, threads: Int, promise: Promise ->
      synthesis.execute {
        val directory = pathOf(location)
        if (loadedDirectory == directory && tts != null) {
          promise.resolve(null)
          return@execute
        }
        tts?.release()
        tts = null
        loadedDirectory = null
        try {
          tts = supertonicOf(directory, threads)
          loadedDirectory = directory
          ttsThreads = threads
          promise.resolve(null)
        } catch (error: Throwable) {
          promise.reject(SpeechModelException())
        }
      }
    }

    /**
     * The directory for downloaded voice models. It is in the app's files, because the app's file
     * system API writes only there and in the cache. Auto Backup leaves it out: the app's backup rules,
     * from expo-secure-store, include only shared preferences. A model is over the backup quota of the
     * whole app, and the phone can download it again.
     */
    Function("modelRoot") {
      val context = appContext.reactContext ?: throw SpeechModelException()
      val root = File(context.filesDir, "voice").apply { mkdirs() }
      Uri.fromFile(root).toString()
    }

    /** Loads Parakeet from a downloaded model directory. The same directory keeps the loaded model. */
    AsyncFunction("loadRecognizer") { location: String, threads: Int, promise: Promise ->
      loadRecognizer(location, RecognizerModel.PARAKEET, threads, promise)
    }

    /** Loads Qwen3-ASR from a downloaded model directory. The same directory keeps the loaded model. */
    AsyncFunction("loadQwenRecognizer") { location: String, threads: Int, promise: Promise ->
      loadRecognizer(location, RecognizerModel.QWEN3_ASR, threads, promise)
    }

    AsyncFunction("loadWhisperRecognizer") { location: String, threads: Int, promise: Promise ->
      loadRecognizer(location, RecognizerModel.WHISPER, threads, promise)
    }

    AsyncFunction("loadZipformerRecognizer") { location: String, threads: Int, promise: Promise ->
      loadRecognizer(location, RecognizerModel.ZIPFORMER, threads, promise)
    }

    AsyncFunction("loadSenseVoiceRecognizer") { location: String, threads: Int, promise: Promise ->
      loadRecognizer(location, RecognizerModel.SENSE_VOICE, threads, promise)
    }

    /** Frees the recognizer, such as before its files are deleted. */
    AsyncFunction("unloadRecognizer") { promise: Promise ->
      recognition.execute {
        recognizer?.release()
        recognizer = null
        recognizerSource = null
        promise.resolve(null)
      }
    }

    AsyncFunction("loadSpeakerModel") { location: String, threads: Int, promise: Promise ->
      recognition.execute {
        val model = SpeakerModel.load(pathOf(location), threads)
        if (model == null) {
          promise.reject(SpeakerModelException())
          return@execute
        }
        val previous = speakerModel
        speakerModel = model
        captureExecutor.execute {
          capture.useSpeakerModel(model)
          previous?.release()
        }
        promise.resolve(null)
      }
    }

    AsyncFunction("unloadSpeakerModel") { promise: Promise ->
      recognition.execute {
        val model = speakerModel
        speakerModel = null
        captureExecutor.execute {
          capture.useSpeakerModel(null)
          model?.release()
        }
        promise.resolve(null)
      }
    }

    AsyncFunction("speakerEmbedding") { pcm: Uint8Array, promise: Promise ->
      val bytes = ByteArray(pcm.byteLength).also { pcm.read(it, 0, pcm.byteLength) }
      recognition.execute {
        val model = speakerModel
        if (model == null) {
          promise.reject(SpeakerModelException())
          return@execute
        }
        val shorts = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
        val samples = FloatArray(shorts.remaining()) { shorts.get(it) / 32_768f }
        val embedding = profileEmbedding(model, capture.speechOnlySamples(samples), CAPTURE_SAMPLE_RATE * 3 / 2)
        if (embedding == null) promise.reject(SpeakerEmbeddingException())
        else promise.resolve(embedding.map { it.toDouble() })
      }
    }

    Function("setVoiceProfile") { embedding: List<Double>?, threshold: Double ->
      val profile = embedding?.let { values -> unitVector(FloatArray(values.size) { values[it].toFloat() }) }
      captureExecutor.execute { capture.useVoiceProfile(profile, threshold.toFloat()) }
    }

    AsyncFunction("startCapture") { mode: String, promise: Promise ->
      val context = appContext.reactContext
      if (context?.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
        promise.reject(CapturePermissionException())
        return@AsyncFunction
      }
      captureExecutor.execute {
        try {
          capture.start(if (mode == "stream" || mode == "monitor") mode else "transcribe")
          promise.resolve(null)
        } catch (error: Throwable) {
          capture.cancel()
          promise.reject(CaptureException())
        }
      }
    }

    /** Closes the microphone, sends the text of the speech that is left, then `onCaptureEnd`. */
    Function("finishCapture") {
      captureExecutor.execute { capture.finish() }
    }

    /** Closes the microphone and drops the speech that was not sent. */
    Function("cancelCapture") {
      captureExecutor.execute { capture.cancel() }
    }

    AsyncFunction("keyboardLanguage") {
      val keyboard = appContext.reactContext?.getSystemService(InputMethodManager::class.java)
      val subtype = keyboard?.currentInputMethodSubtype ?: return@AsyncFunction null
      if (subtype.mode != "keyboard") return@AsyncFunction null
      keyboardLocale(subtype).toLanguageTag().takeUnless { it == "und" }
    }

    /**
     * GPT live voice: WebRTC plays the reply as a call, which Android puts on the earpiece. The call
     * mode keeps echo cancellation on, and the reply goes to the loudspeaker, or to a headset that is
     * connected. `false` gives the audio back to the mode from before the call.
     */
    Function("setCallAudio") { active: Boolean -> callAudio(active) }

    Function("setConversation") { active: Boolean, voiceProcessing: Boolean ->
      val call = active && voiceProcessing && AcousticEchoCanceler.isAvailable() && !CarMicrophone.active
      if (call != conversationCall) {
        conversationCall = call
        callAudio(call)
      }
      captureExecutor.execute { capture.converse(active, call) }
    }

    Function("conversationDuplex") { conversationCall || replyInHeadphones() || CarMicrophone.active }

    Function("pausePlayback") { pausePlayback() }

    Function("resumePlayback") {
      paused = false
      try {
        track?.let { if (it.playState == AudioTrack.PLAYSTATE_PAUSED) it.play() }
      } catch (error: IllegalStateException) {
      }
    }

    /** Frees the model, such as before its files are deleted. */
    AsyncFunction("unload") { promise: Promise ->
      synthesis.execute {
        tts?.release()
        tts = null
        loadedDirectory = null
        promise.resolve(null)
      }
    }

    /** Reads one part of a reply with Supertonic 3 and plays it after the parts before it. */
    Function("speak") { id: String, text: String, language: String, speaker: Int, steps: Int ->
      val own = generation.get()
      synthesis.execute {
        if (own != generation.get()) return@execute
        val voice = tts ?: reloadedTts()
        if (voice == null) {
          sendEvent("onSpeechError", mapOf("id" to id, "code" to "model-not-loaded"))
          return@execute
        }
        val audio = try {
          voice.generateWithConfig(
            text,
            GenerationConfig(
              silenceScale = 0.2f,
              speed = 1f,
              sid = speaker,
              numSteps = steps,
              extra = mapOf("lang" to language),
            ),
          )
        } catch (error: Throwable) {
          null
        }
        if (audio == null || audio.samples.isEmpty()) {
          sendEvent("onSpeechError", mapOf("id" to id, "code" to "inference-failed"))
          return@execute
        }
        if (own == generation.get()) parts.put(SpeechPart(id, withReplyGain(audio.samples), audio.sampleRate, own))
      }
    }

    /** Plays little-endian 16-bit mono PCM, such as a reply part from ElevenLabs, after the parts before it. */
    Function("playPcm") { id: String, pcm: Uint8Array, sampleRate: Int ->
      // The typed array belongs to JavaScript: copy it before this call returns.
      val bytes = ByteArray(pcm.byteLength)
      pcm.read(bytes, 0, pcm.byteLength)
      val shorts = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
      val samples = FloatArray(shorts.remaining()) { shorts.get(it) / 32768f }
      parts.put(SpeechPart(id, samples, sampleRate, generation.get()))
    }

    /** Plays every part at this speed, also the part that plays now. */
    Function("setSpeed") { value: Double ->
      speed = value.toFloat()
      try {
        track?.let { applySpeed(it) }
      } catch (error: IllegalStateException) {
        // The playback thread released the track; the next track takes the speed.
      }
    }

    /** Stops the part that plays and drops the parts that wait. */
    Function("stop") {
      generation.incrementAndGet()
      paused = false
      parts.clear()
      track?.let {
        it.pause()
        it.flush()
      }
    }

    OnDestroy {
      memoryCallbacks?.let { memoryContext?.unregisterComponentCallbacks(it) }
      memoryCallbacks = null
      memoryContext = null
      if (conversationCall) {
        conversationCall = false
        callAudio(false)
      }
      generation.incrementAndGet()
      parts.clear()
      parts.put(SpeechPart(null, FloatArray(0), 0, -1))
      synthesis.execute {
        tts?.release()
        tts = null
      }
      synthesis.shutdown()
      captureExecutor.execute { capture.cancel() }
      captureExecutor.shutdown()
      recognition.execute {
        recognizer?.release()
        recognizer = null
      }
      recognition.shutdown()
    }
  }

  private fun callAudio(active: Boolean) {
    val audio = audioManager() ?: return
    if (active) {
      if (callModeBefore == null) callModeBefore = audio.mode
      audio.mode = AudioManager.MODE_IN_COMMUNICATION
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val devices = audio.availableCommunicationDevices
        val output = devices.firstOrNull { it.type in CALL_HEADSETS }
          ?: devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
        if (output != null) audio.setCommunicationDevice(output)
      } else {
        val outputs = audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS).map { it.type }
        val headset = outputs.any { it in CALL_HEADSETS }
        val bluetoothOnly = AudioDeviceInfo.TYPE_BLUETOOTH_SCO in outputs &&
          outputs.none { it in CALL_HEADSETS && it != AudioDeviceInfo.TYPE_BLUETOOTH_SCO }
        @Suppress("DEPRECATION")
        audio.isSpeakerphoneOn = !headset
        if (bluetoothOnly && !callBluetoothScoStarted) {
          callBluetoothScoStarted = true
          @Suppress("DEPRECATION")
          audio.startBluetoothSco()
          @Suppress("DEPRECATION")
          audio.isBluetoothScoOn = true
        }
      }
    } else {
      val before = callModeBefore ?: return
      callModeBefore = null
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        audio.clearCommunicationDevice()
      } else {
        @Suppress("DEPRECATION")
        audio.isSpeakerphoneOn = false
        if (callBluetoothScoStarted) {
          callBluetoothScoStarted = false
          @Suppress("DEPRECATION")
          audio.isBluetoothScoOn = false
          @Suppress("DEPRECATION")
          audio.stopBluetoothSco()
        }
      }
      audio.mode = before
    }
  }

  /** Loads a recognizer on the recognition executor. The same directory and model keep the loaded one. */
  private fun loadRecognizer(location: String, model: RecognizerModel, threads: Int, promise: Promise) {
    recognition.execute {
      val directory = pathOf(location)
      if (recognizer?.directory == directory && recognizer?.model == model) {
        promise.resolve(null)
        return@execute
      }
      recognizer?.release()
      recognizer = null
      recognizerSource = null
      try {
        recognizer = OfflineSpeechRecognizer(directory, model, threads)
        recognizerSource = RecognizerSource(directory, model, threads)
        promise.resolve(null)
      } catch (error: Throwable) {
        promise.reject(SpeechModelException())
      }
    }
  }

  private fun freeIdleModels() {
    captureExecutor.offer {
      if (capture.inUse || CarMicrophone.active) return@offer
      synthesis.offer {
        if (parts.isNotEmpty() || playingParts) return@offer
        tts?.release()
        tts = null
      }
      recognition.offer {
        recognizer?.release()
        recognizer = null
      }
    }
  }

  private fun ExecutorService.offer(task: () -> Unit) {
    try {
      execute(task)
    } catch (error: RejectedExecutionException) {
    }
  }

  private fun reloadedRecognizer(): OfflineSpeechRecognizer? {
    val source = recognizerSource ?: return null
    return try {
      OfflineSpeechRecognizer(source.directory, source.model, source.threads).also { recognizer = it }
    } catch (error: Throwable) {
      recognizerSource = null
      null
    }
  }

  private fun supertonicOf(directory: String, threads: Int): OfflineTts {
    val file = { name: String -> File(directory, name).absolutePath }
    val config = OfflineTtsConfig(
      model = OfflineTtsModelConfig(
        supertonic = OfflineTtsSupertonicModelConfig(
          durationPredictor = file("duration_predictor.int8.onnx"),
          textEncoder = file("text_encoder.int8.onnx"),
          vectorEstimator = file("vector_estimator.int8.onnx"),
          vocoder = file("vocoder.int8.onnx"),
          ttsJson = file("tts.json"),
          unicodeIndexer = file("unicode_indexer.bin"),
          voiceStyle = file("voice.bin"),
        ),
        numThreads = threads,
        debug = false,
        provider = "cpu",
      ),
      maxNumSentences = 1,
    )
    return OfflineTts(config = config)
  }

  private fun reloadedTts(): OfflineTts? {
    val directory = loadedDirectory ?: return null
    return try {
      supertonicOf(directory, ttsThreads).also { tts = it }
    } catch (error: Throwable) {
      loadedDirectory = null
      null
    }
  }

  private fun playLoop() {
    while (true) {
      val part = if (written.isEmpty()) parts.take() else parts.poll(20, TimeUnit.MILLISECONDS)
      if (part != null) {
        val id = part.id ?: break
        if (part.generation == generation.get()) {
          try {
            write(id, part)
          } catch (error: Throwable) {
            written.clear()
            val failed = track
            track = null
            failed?.release()
            sendEvent("onSpeechError", mapOf("id" to id, "code" to "playback-failed"))
          }
        }
      }
      advance()
      playingParts = written.isNotEmpty()
    }
    track?.release()
    track = null
  }

  private var trackRate = 0
  private val written = ArrayDeque<WrittenPart>()
  private var writtenEnd = 0L
  private var partDeadline = 0L
  private var lastAdvance = 0L

  // The head counts from the last flush: `stop` flushes the track, also while no part plays.
  private fun head(audio: AudioTrack): Long = audio.playbackHeadPosition.toLong() and 0xffffffffL

  private fun write(id: String, part: SpeechPart) {
    dropStale()
    if (written.isNotEmpty() && !trackFits(part.sampleRate)) drain()
    if (part.generation != generation.get()) return
    val audio = trackFor(part.sampleRate)
    val first = written.isEmpty()
    if (first) writtenEnd = head(audio)
    writtenEnd += part.samples.size
    val next = WrittenPart(id, writtenEnd, part.samples.size * 1_000_000_000L / part.sampleRate, part.generation)
    written.addLast(next)
    if (first) startPart(next)
    if (audio.playState != AudioTrack.PLAYSTATE_PLAYING && !paused) audio.play()
    var offset = 0
    // Non-blocking: a write to a track that `stop` paused would otherwise wait for ever.
    while (offset < part.samples.size && part.generation == generation.get()) {
      val count = audio.write(part.samples, offset, part.samples.size - offset, AudioTrack.WRITE_NON_BLOCKING)
      check(count >= 0) { "AudioTrack write failed: $count" }
      if (count == 0) {
        Thread.sleep(10)
        advance()
      }
      offset += count
    }
  }

  private fun startPart(part: WrittenPart) {
    lastAdvance = System.nanoTime()
    partDeadline = lastAdvance + part.duration * 4 / 3 + 2_000_000_000L
    sendEvent("onSpeechStart", mapOf("id" to part.id))
  }

  private fun advance() {
    dropStale()
    val now = System.nanoTime()
    if (paused) partDeadline += now - lastAdvance
    lastAdvance = now
    val audio = track ?: return
    while (true) {
      val first = written.firstOrNull() ?: return
      if (head(audio) < first.end && System.nanoTime() <= partDeadline) return
      written.removeFirst()
      sendEvent("onSpeechDone", mapOf("id" to first.id))
      written.firstOrNull()?.let { startPart(it) }
    }
  }

  private fun dropStale() {
    if (written.firstOrNull()?.let { it.generation != generation.get() } == true) written.clear()
  }

  private fun drain() {
    while (written.isNotEmpty()) {
      Thread.sleep(20)
      advance()
    }
  }

  private fun trackFits(sampleRate: Int): Boolean =
    track != null && trackRate == sampleRate && trackCall == conversationCall

  private fun trackFor(sampleRate: Int): AudioTrack {
    val current = track
    val call = conversationCall
    if (current != null && trackRate == sampleRate && trackCall == call) {
      return current
    }
    current?.release()
    val minimum = AudioTrack.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT)
    val created = AudioTrack.Builder()
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(if (call) AudioAttributes.USAGE_VOICE_COMMUNICATION else AudioAttributes.USAGE_ASSISTANT)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build(),
      )
      .setAudioFormat(
        AudioFormat.Builder()
          .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
          .setSampleRate(sampleRate)
          .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
          .build(),
      )
      .setBufferSizeInBytes(minimum * 4)
      .setTransferMode(AudioTrack.MODE_STREAM)
      .build()
    applySpeed(created)
    track = created
    trackRate = sampleRate
    trackCall = call
    return created
  }

  private fun applySpeed(audio: AudioTrack) {
    audio.playbackParams = PlaybackParams().setSpeed(speed).setPitch(1f)
  }
}

private data class RecognizerSource(val directory: String, val model: RecognizerModel, val threads: Int)
