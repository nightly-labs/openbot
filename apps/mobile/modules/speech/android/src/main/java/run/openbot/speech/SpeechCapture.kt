package run.openbot.speech

import android.annotation.SuppressLint
import android.content.res.AssetManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.util.Base64
import com.k2fsa.sherpa.onnx.FeatureConfig
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineQwen3AsrModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig
import com.k2fsa.sherpa.onnx.OfflineSenseVoiceModelConfig
import com.k2fsa.sherpa.onnx.OfflineTransducerModelConfig
import com.k2fsa.sherpa.onnx.OfflineWhisperModelConfig
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ExecutorService
import kotlin.math.abs
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/** The sample rate of the microphone audio for Parakeet and ElevenLabs. */
internal const val CAPTURE_SAMPLE_RATE = 16_000
/** One frame of the level meter and of the audio sent to JavaScript: 100 ms. */
internal const val FRAME_SAMPLES = 1_600
private const val CAR_READ_BYTES = 512
/** The loudness that counts as speech, as on desktop. */
private const val SPEECH_LOUDNESS = 0.3
/** Speech for this long starts a segment; silence for this long after it ends the segment. */
private const val SPEECH_START_FRAMES = 3
private const val SEGMENT_END_FRAMES = 7
/** A segment this long ends even while the user speaks, so one decode stays short. */
private const val MAXIMUM_SEGMENT_SAMPLES = 25 * CAPTURE_SAMPLE_RATE
/** Silence before speech is kept for this long, so the first word is not cut. */
private const val LEADING_SILENCE_SAMPLES = 4_800
/** How often the words of the current segment are recognized again while the user speaks. */
private const val INTERIM_FRAMES = 10
private const val RECOGNITION_PEAK = 0.7f
private const val MAXIMUM_RECOGNITION_GAIN = 10f

/** The speech models of the phone in sherpa-onnx. */
internal enum class RecognizerModel { PARAKEET, QWEN3_ASR, WHISPER, ZIPFORMER, SENSE_VOICE }

/**
 * A speech model of the phone in sherpa-onnx. Parakeet TDT 0.6B v3 is the speech recognizer of
 * desktop; Qwen3-ASR 0.6B also hears Chinese mixed with English. Both find the spoken language
 * themselves. Only the recognition executor uses it.
 */
internal class OfflineSpeechRecognizer(val directory: String, val model: RecognizerModel, threads: Int) {
  private val recognizer: OfflineRecognizer

  init {
    val file = { name: String -> File(directory, name).absolutePath }
    val modelConfig = when (model) {
      RecognizerModel.PARAKEET -> OfflineModelConfig(
        transducer = OfflineTransducerModelConfig(
          encoder = file("encoder.int8.onnx"),
          decoder = file("decoder.int8.onnx"),
          joiner = file("joiner.int8.onnx"),
        ),
        tokens = file("tokens.txt"),
        numThreads = threads,
        debug = false,
        provider = "cpu",
        modelType = "nemo_transducer",
      )
      // The tokenizer files are in the model directory itself. The export holds 512 positions: a
      // segment of 25 s takes about 330 of them, and its words fit in the rest.
      RecognizerModel.QWEN3_ASR -> OfflineModelConfig(
        qwen3Asr = OfflineQwen3AsrModelConfig(
          convFrontend = file("conv_frontend.onnx"),
          encoder = file("encoder.int8.onnx"),
          decoder = file("decoder.int8.onnx"),
          tokenizer = File(directory).absolutePath,
          maxTotalLen = 512,
          maxNewTokens = 256,
        ),
        numThreads = threads,
        debug = false,
        provider = "cpu",
      )
      RecognizerModel.WHISPER -> OfflineModelConfig(
        whisper = OfflineWhisperModelConfig(
          encoder = file("turbo-encoder.int8.onnx"),
          decoder = file("turbo-decoder.onnx"),
          language = "",
          task = "transcribe",
          tailPaddings = -1,
        ),
        tokens = file("turbo-tokens.txt"),
        numThreads = threads,
        debug = false,
        provider = "cpu",
      )
      RecognizerModel.ZIPFORMER -> OfflineModelConfig(
        transducer = OfflineTransducerModelConfig(
          encoder = file("encoder.int8.onnx"),
          decoder = file("decoder.onnx"),
          joiner = file("joiner.int8.onnx"),
        ),
        tokens = file("tokens.txt"),
        numThreads = threads,
        debug = false,
        provider = "cpu",
      )
      RecognizerModel.SENSE_VOICE -> OfflineModelConfig(
        senseVoice = OfflineSenseVoiceModelConfig(
          model = file("model.int8.onnx"),
          language = "",
          useInverseTextNormalization = true,
        ),
        tokens = file("tokens.txt"),
        numThreads = threads,
        debug = false,
        provider = "cpu",
      )
    }
    recognizer = OfflineRecognizer(
      config = OfflineRecognizerConfig(
        featConfig = FeatureConfig(sampleRate = CAPTURE_SAMPLE_RATE, featureDim = 80),
        modelConfig = modelConfig,
        decodingMethod = "greedy_search",
      ),
    )
  }

  fun decode(samples: FloatArray): String {
    if (samples.isEmpty()) return ""
    val stream = recognizer.createStream()
    if (model == RecognizerModel.WHISPER) stream.setOption("max_tokens_per_second", "15")
    return try {
      stream.acceptWaveform(samples, CAPTURE_SAMPLE_RATE)
      recognizer.decode(stream)
      recognizer.getResult(stream).text.trim()
    } finally {
      stream.release()
    }
  }

  fun release() = recognizer.release()
}

/** The samples of the current segment, without a copy for each frame. */
private class SampleBuffer {
  private var samples = FloatArray(16 * FRAME_SAMPLES)
  var size = 0
    private set

  fun append(frame: FloatArray) {
    if (size + frame.size > samples.size) samples = samples.copyOf(max(samples.size * 2, size + frame.size))
    frame.copyInto(samples, size)
    size += frame.size
  }

  /** Keeps only the newest `count` samples. */
  fun keepLast(count: Int) {
    if (size <= count) return
    samples.copyInto(samples, 0, size - count, size)
    size = count
  }

  fun toArray(): FloatArray = samples.copyOf(size)

  fun clear() {
    size = 0
  }
}

/** The loudness above the room noise, as the desktop voice conversation measures it, in dB. */
private class LoudnessMeter {
  private var noise = Double.POSITIVE_INFINITY
  private var peak = Double.NEGATIVE_INFINITY
  var level = -100.0
    private set

  val floor: Double
    get() = if (noise.isFinite()) noise else level

  /** From 0 (the room noise) to 1 (the loudest speech so far). */
  fun loudness(frame: FloatArray): Double {
    var sum = 0.0
    for (sample in frame) sum += sample.toDouble() * sample
    val db = 20 * log10(max(sqrt(sum / max(frame.size, 1)), 1e-5))
    level = db
    if (db > -90) {
      noise = if (db < noise) db else min(db, noise + 0.125)
      peak = max(db, peak - 0.06)
    }
    val range = max(12.0, peak - noise - 6)
    return min(1.0, max(0.0, (db - noise - 6) / range))
  }
}

/**
 * The microphone at 16 kHz mono. In `transcribe` mode it cuts the speech into segments at the user's
 * pauses and recognizes each one with the loaded recognizer; in `stream` mode it sends the audio. All state
 * belongs to `executor`; a reader thread hands it the frames.
 */
internal class SpeechCapture(
  private val executor: ExecutorService,
  private val recognition: ExecutorService,
  private val recognizer: () -> OfflineSpeechRecognizer?,
  private val send: (String, Map<String, Any?>) -> Unit,
  private val interrupt: () -> Unit,
  private val assets: () -> AssetManager?,
  private val replyInHeadphones: () -> Boolean,
) {
  private var conversation = false
  private var echoCancelling = false
  private var detector: SpeechDetector? = null
  private var focus = VoiceFocus()
  private val gate = SpeechGate()
  private var watch = InterruptionWatch()
  private var speakerModel: SpeakerModel? = null
  private var voiceProfile: Pair<FloatArray, Float>? = null
  private var speaker: SpeakerCheck? = null
  private var echoCanceller: AcousticEchoCanceler? = null
  private var noiseSuppressor: NoiseSuppressor? = null
  @Volatile var cancelsEcho = false
    private set
  private var headphones = false

  private var record: AudioRecord? = null
  private var external: ExternalMicrophone? = null
  private var reader: Thread? = null
  private var meter = LoudnessMeter()
  private val segment = SampleBuffer()
  private var loudFrames = 0
  private var quietFrames = 0
  private var spoke = false
  private var framesSinceInterim = 0
  private var interimRunning = false
  @Volatile private var session = 0
  @Volatile private var reading = 0
  var mode: String? = null
    private set

  val inUse: Boolean
    get() = mode != null || conversation

  class PermissionException : Exception()

  fun converse(active: Boolean, echoCancelling: Boolean) {
    conversation = active
    this.echoCancelling = active && echoCancelling
    if (active) {
      if (detector == null) detector = SpeechDetector.load(assets())
      focus = VoiceFocus()
      gate.reset()
    }
    buildSpeakerCheck()
  }

  fun useSpeakerModel(model: SpeakerModel?) {
    speakerModel = model
    buildSpeakerCheck()
  }

  fun useVoiceProfile(embedding: FloatArray?, threshold: Float) {
    voiceProfile = embedding?.let { it to threshold }
    buildSpeakerCheck()
  }

  private fun buildSpeakerCheck() {
    val model = speakerModel
    val profile = voiceProfile
    speaker = if (conversation && model != null && profile != null) SpeakerCheck(model, profile.first, profile.second) else null
  }

  fun speechOnlySamples(samples: FloatArray): FloatArray = speechOnly(samples, SpeechDetector.load(assets()))

  /** Runs on `executor`. The caller checked the microphone permission. */
  @SuppressLint("MissingPermission")
  fun start(mode: String) {
    val interrupted = if (this.mode == "monitor" && watch.fired) watch.speech() else emptyList()
    stopRecord()
    session += 1
    this.mode = mode
    reset()
    if (!conversation) meter = LoudnessMeter()
    val replying = conversation && mode == "monitor"
    val source = if (replying && echoCancelling) {
      MediaRecorder.AudioSource.VOICE_COMMUNICATION
    } else {
      MediaRecorder.AudioSource.VOICE_RECOGNITION
    }
    val car = CarMicrophone.open()
    if (car != null) {
      startCar(car, interrupted, replying)
      return
    }
    val minimum = AudioRecord.getMinBufferSize(CAPTURE_SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_FLOAT)
    val created = AudioRecord(
      source,
      CAPTURE_SAMPLE_RATE,
      AudioFormat.CHANNEL_IN_MONO,
      AudioFormat.ENCODING_PCM_FLOAT,
      max(minimum, FRAME_SAMPLES * 4 * 4),
    )
    if (created.state != AudioRecord.STATE_INITIALIZED) {
      created.release()
      this.mode = null
      throw IllegalStateException("The microphone could not start.")
    }
    if (source == MediaRecorder.AudioSource.VOICE_COMMUNICATION) attachEffects(created.audioSessionId)
    headphones = replying && replyInHeadphones()
    detector?.reset()
    gate.reset()
    speaker?.reset()
    watch = InterruptionWatch()
    created.startRecording()
    record = created
    if (conversation && mode != "monitor" && interrupted.isNotEmpty()) replay(interrupted)
    val own = reading
    reader = Thread({
      val frame = FloatArray(FRAME_SAMPLES)
      var filled = 0
      while (own == reading) {
        val count = created.read(frame, filled, FRAME_SAMPLES - filled, AudioRecord.READ_BLOCKING)
        if (count < 0) {
          executor.execute { if (own == reading) fail("interrupted") }
          break
        }
        filled += count
        if (filled == FRAME_SAMPLES) {
          val copy = frame.copyOf()
          filled = 0
          executor.execute { if (own == reading) handle(copy) }
        }
      }
    }, "openbot-speech-capture").apply { start() }
  }

  private fun startCar(car: ExternalMicrophone, interrupted: List<FloatArray>, replying: Boolean) {
    try {
      car.start()
    } catch (error: Throwable) {
      this.mode = null
      throw IllegalStateException("The car microphone could not start.")
    }
    headphones = replying
    detector?.reset()
    gate.reset()
    speaker?.reset()
    watch = InterruptionWatch()
    external = car
    if (conversation && mode != "monitor" && interrupted.isNotEmpty()) replay(interrupted)
    val own = reading
    reader = Thread({
      val bytes = ByteArray(CAR_READ_BYTES)
      val frame = FloatArray(FRAME_SAMPLES)
      var filled = 0
      var odd: Int? = null
      while (own == reading) {
        val count = car.read(bytes, 0, bytes.size)
        if (count < 0) {
          executor.execute { if (own == reading) fail("interrupted") }
          break
        }
        for (index in 0 until count) {
          val value = bytes[index].toInt() and 0xff
          val low = odd
          if (low == null) {
            odd = value
            continue
          }
          odd = null
          frame[filled] = ((value shl 8) or low).toShort() / 32_768f
          filled += 1
          if (filled == FRAME_SAMPLES) {
            val copy = frame.copyOf()
            filled = 0
            executor.execute { if (own == reading) handle(copy) }
          }
        }
      }
    }, "openbot-speech-car-capture").apply { start() }
  }

  private fun attachEffects(sessionId: Int) {
    echoCanceller = if (AcousticEchoCanceler.isAvailable()) {
      try {
        AcousticEchoCanceler.create(sessionId)?.apply { enabled = true }
      } catch (error: Throwable) {
        null
      }
    } else {
      null
    }
    noiseSuppressor = if (NoiseSuppressor.isAvailable()) {
      try {
        NoiseSuppressor.create(sessionId)?.apply { enabled = true }
      } catch (error: Throwable) {
        null
      }
    } else {
      null
    }
    cancelsEcho = echoCanceller?.enabled == true
  }

  private fun releaseEffects() {
    cancelsEcho = false
    echoCanceller?.release()
    echoCanceller = null
    noiseSuppressor?.release()
    noiseSuppressor = null
  }

  private fun replay(frames: List<FloatArray>) {
    gate.open()
    if (mode == "stream") {
      frames.forEach(::sendAudio)
      return
    }
    frames.forEach(segment::append)
    spoke = true
    loudFrames = SPEECH_START_FRAMES
  }

  /** Runs on `executor`. Recognizes the speech that is left, then sends the end after it. */
  fun finish() {
    val current = mode ?: return
    stopRecord()
    val own = session
    if (current == "transcribe") {
      if (spoke) commit()
      recognition.execute { executor.execute { if (own == session) end(null) } }
    } else {
      end(null)
    }
  }

  /** Runs on `executor`. No event follows. */
  fun cancel() {
    stopRecord()
    session += 1
    mode = null
    reset()
  }

  /** Runs on `executor`. The microphone stopped without a finish. */
  fun fail(code: String) {
    if (mode == null) return
    stopRecord()
    end(code)
  }

  private fun end(error: String?) {
    session += 1
    mode = null
    reset()
    send("onCaptureEnd", if (error == null) emptyMap() else mapOf("error" to error))
  }

  private fun reset() {
    segment.clear()
    loudFrames = 0
    quietFrames = 0
    spoke = false
    framesSinceInterim = 0
  }

  private fun stopRecord() {
    val car = external
    if (car != null) {
      external = null
      reading += 1
      car.stop()
      reader?.join(500)
      reader = null
      return
    }
    val current = record ?: return
    record = null
    reading += 1
    try {
      current.stop()
    } catch (error: IllegalStateException) {
      // It never started.
    }
    reader?.join(500)
    reader = null
    releaseEffects()
    current.release()
  }

  private fun handle(frame: FloatArray) {
    val loudness = meter.loudness(frame)
    var speaking = loudness >= SPEECH_LOUDNESS
    var frames = listOf(frame)
    if (conversation) {
      val speech = detector?.hears(frame) ?: speaking
      val replying = mode == "monitor"
      speaking = focus.hearsUser(
        db = meter.level,
        noise = meter.floor,
        speech = speech,
        margin = if (replying) VoiceFocus.REPLY_MARGIN else VoiceFocus.LISTENING_MARGIN,
        learn = !replying,
      )
      var passed = listOf(frame to speaking)
      speaker?.let { check ->
        passed = check.pass(frame, speaking)
        if (check.state == SpeakerCheck.State.REJECTED) speaking = false
      }
      if (replying) {
        send("onCaptureLevel", mapOf("level" to loudness * loudness, "speaking" to speaking))
        if (passed.any { (part, user) -> watch.hear(part, user && (cancelsEcho || headphones)) }) interrupt()
        return
      }
      frames = passed.flatMap { (part, user) -> gate.pass(part, user) }
      if (frames.isEmpty() && mode == "stream") frames = listOf(FloatArray(frame.size))
    }
    send("onCaptureLevel", mapOf("level" to loudness * loudness, "speaking" to speaking))
    if (mode == "monitor") return
    if (mode == "stream") {
      frames.forEach(::sendAudio)
      return
    }
    frames.forEach(segment::append)
    if (speaking) {
      loudFrames += 1
      quietFrames = 0
      if (loudFrames >= SPEECH_START_FRAMES) spoke = true
    } else {
      loudFrames = 0
      quietFrames += 1
    }
    if (!spoke) {
      if (segment.size > 2 * LEADING_SILENCE_SAMPLES) segment.keepLast(LEADING_SILENCE_SAMPLES)
      return
    }
    framesSinceInterim += 1
    if (quietFrames >= SEGMENT_END_FRAMES || segment.size >= MAXIMUM_SEGMENT_SAMPLES) {
      commit()
    } else if (framesSinceInterim >= INTERIM_FRAMES && !interimRunning) {
      interim()
    }
  }

  /** Recognizes the segment once more and sends it as final; the next words start a new segment. */
  private fun commit() {
    val samples = segment.toArray()
    val own = session
    reset()
    recognition.execute {
      val text = decode(samples)
      executor.execute { if (own == session) send("onCaptureText", mapOf("text" to text, "final" to true)) }
    }
  }

  /** Shows the words of the segment so far. One runs at a time, so a slow phone skips some. */
  private fun interim() {
    val samples = segment.toArray()
    val own = session
    framesSinceInterim = 0
    interimRunning = true
    recognition.execute {
      val text = decode(samples)
      executor.execute {
        interimRunning = false
        // A final text of this segment can be on its way already; it is sent after this one.
        if (own == session && mode == "transcribe") send("onCaptureText", mapOf("text" to text, "final" to false))
      }
    }
  }

  private fun decode(samples: FloatArray): String =
    try {
      recognizer()?.decode(atRecognitionLevel(samples)) ?: ""
    } catch (error: Throwable) {
      ""
    }

  private fun atRecognitionLevel(samples: FloatArray): FloatArray {
    var peak = 0f
    for (sample in samples) peak = max(peak, abs(sample))
    if (peak <= 0f) return samples
    val gain = min(MAXIMUM_RECOGNITION_GAIN, RECOGNITION_PEAK / peak)
    if (gain <= 1f) return samples
    return FloatArray(samples.size) { index -> samples[index] * gain }
  }

  private fun sendAudio(frame: FloatArray) {
    val bytes = ByteBuffer.allocate(frame.size * 2).order(ByteOrder.LITTLE_ENDIAN)
    for (sample in frame) bytes.putShort((max(-1f, min(1f, sample)) * 32_767).toInt().toShort())
    send("onCaptureAudio", mapOf("pcm" to Base64.encodeToString(bytes.array(), Base64.NO_WRAP)))
  }
}
