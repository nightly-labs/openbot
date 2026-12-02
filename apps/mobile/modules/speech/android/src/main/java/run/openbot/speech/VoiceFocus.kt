package run.openbot.speech

import android.content.res.AssetManager
import com.k2fsa.sherpa.onnx.SileroVadModelConfig
import com.k2fsa.sherpa.onnx.SpeakerEmbeddingExtractor
import com.k2fsa.sherpa.onnx.SpeakerEmbeddingExtractorConfig
import com.k2fsa.sherpa.onnx.Vad
import com.k2fsa.sherpa.onnx.VadModelConfig
import kotlin.math.max
import kotlin.math.sqrt

internal class SpeechDetector private constructor(private val vad: Vad) {
  fun hears(frame: FloatArray): Boolean {
    vad.acceptWaveform(frame)
    val detected = vad.isSpeechDetected()
    while (!vad.empty()) vad.pop()
    return detected
  }

  fun reset() = vad.reset()

  fun release() = vad.release()

  companion object {
    fun load(assets: AssetManager?): SpeechDetector? {
      if (assets == null) return null
      return try {
        val config = VadModelConfig(
          sileroVadModelConfig = SileroVadModelConfig(
            model = "silero_vad.onnx",
            threshold = 0.5f,
            minSilenceDuration = 0.1f,
            minSpeechDuration = 0.1f,
            windowSize = 512,
            maxSpeechDuration = 30f,
          ),
          sampleRate = CAPTURE_SAMPLE_RATE,
          numThreads = 1,
          provider = "cpu",
          debug = false,
        )
        SpeechDetector(Vad(assets, config))
      } catch (error: Throwable) {
        null
      }
    }
  }
}

internal class VoiceFocus {
  var userLevel: Double? = null
    private set
  private val recent = ArrayDeque<Double>()

  fun hearsUser(db: Double, noise: Double, speech: Boolean, margin: Double, learn: Boolean): Boolean {
    val voiced = speech && db >= noise + SPEECH_ABOVE_NOISE
    if (!voiced) {
      recent.clear()
      decay(noise)
      return false
    }
    recent.addLast(db)
    if (recent.size > LEARN_FRAMES) recent.removeFirst()
    val level = userLevel
    val user = if (level == null) learn else db >= level - margin
    if (user && learn && recent.size == LEARN_FRAMES) {
      val smoothed = recent.average()
      userLevel = if (level == null) {
        smoothed
      } else {
        level + (smoothed - level) * (if (smoothed > level) RISE_RATE else FALL_RATE)
      }
    }
    if (!user) decay(noise)
    return user
  }

  private fun decay(noise: Double) {
    val level = userLevel ?: return
    userLevel = max(level - DECAY_PER_FRAME, noise + LEVEL_ABOVE_NOISE)
  }

  companion object {
    const val LISTENING_MARGIN = 10.0
    const val REPLY_MARGIN = 6.0
    private const val SPEECH_ABOVE_NOISE = 6.0
    private const val DECAY_PER_FRAME = 0.03
    private const val LEVEL_ABOVE_NOISE = 10.0
    private const val LEARN_FRAMES = 3
    private const val RISE_RATE = 0.2
    private const val FALL_RATE = 0.05
  }
}

internal class SpeechGate {
  private val lead = ArrayDeque<FloatArray>()
  private var tail = 0

  fun pass(frame: FloatArray, user: Boolean): List<FloatArray> {
    if (user) {
      val frames = lead.toList() + listOf(frame)
      lead.clear()
      tail = TAIL_FRAMES
      return frames
    }
    if (tail > 0) {
      tail -= 1
      return listOf(frame)
    }
    lead.addLast(frame)
    if (lead.size > LEAD_FRAMES) lead.removeFirst()
    return emptyList()
  }

  fun open() {
    lead.clear()
    tail = TAIL_FRAMES
  }

  fun reset() {
    lead.clear()
    tail = 0
  }

  private companion object {
    const val LEAD_FRAMES = 3
    const val TAIL_FRAMES = 5
  }
}

internal class InterruptionWatch {
  private var frames = 0
  private val window = ArrayDeque<Boolean>()
  private val kept = ArrayDeque<FloatArray>()
  private var mark: Int? = null

  val fired: Boolean
    get() = mark != null

  fun hear(frame: FloatArray, user: Boolean): Boolean {
    kept.addLast(frame)
    if (kept.size > KEPT_FRAMES) {
      kept.removeFirst()
      mark = mark?.let { max(0, it - 1) }
    }
    frames += 1
    if (mark != null || frames <= GRACE_FRAMES) return false
    window.addLast(user)
    if (window.size > WINDOW_FRAMES) window.removeFirst()
    if (window.count { it } < TRIGGER_FRAMES) return false
    mark = max(0, kept.size - LEAD_FRAMES - WINDOW_FRAMES)
    return true
  }

  fun speech(): List<FloatArray> {
    val start = mark ?: return emptyList()
    return kept.toList().drop(start)
  }

  private companion object {
    const val GRACE_FRAMES = 8
    const val WINDOW_FRAMES = 5
    const val TRIGGER_FRAMES = 4
    const val KEPT_FRAMES = 40
    const val LEAD_FRAMES = 6
  }
}

internal class SpeakerModel private constructor(private val extractor: SpeakerEmbeddingExtractor) {
  @Synchronized
  fun embedding(samples: FloatArray): FloatArray? {
    if (samples.isEmpty()) return null
    val stream = extractor.createStream()
    return try {
      stream.acceptWaveform(samples, CAPTURE_SAMPLE_RATE)
      stream.inputFinished()
      if (!extractor.isReady(stream)) null else unitVector(extractor.compute(stream))
    } finally {
      stream.release()
    }
  }

  @Synchronized
  fun release() = extractor.release()

  companion object {
    fun load(path: String, threads: Int): SpeakerModel? = try {
      SpeakerModel(
        SpeakerEmbeddingExtractor(
          config = SpeakerEmbeddingExtractorConfig(
            model = path,
            numThreads = max(1, threads),
            debug = false,
            provider = "cpu",
          ),
        ),
      )
    } catch (error: Throwable) {
      null
    }
  }
}

internal fun unitVector(values: FloatArray): FloatArray? {
  val length = sqrt(values.fold(0f) { total, value -> total + value * value })
  if (length <= 0f) return null
  return FloatArray(values.size) { values[it] / length }
}

internal fun similarity(left: FloatArray, right: FloatArray): Float {
  if (left.size != right.size) return -1f
  var total = 0f
  for (index in left.indices) total += left[index] * right[index]
  return total
}

internal class SpeakerCheck(
  private val model: SpeakerModel,
  private val profile: FloatArray,
  private val threshold: Float,
) {
  enum class State { IDLE, PENDING, ACCEPTED, REJECTED }

  var state = State.IDLE
    private set
  private val held = mutableListOf<Pair<FloatArray, Boolean>>()
  private val speech = ArrayDeque<FloatArray>()
  private var speechSamples = 0
  private var heldSpeech = 0
  private var quiet = 0
  private var sinceCheck = 0

  fun reset() {
    state = State.IDLE
    held.clear()
    speech.clear()
    speechSamples = 0
    heldSpeech = 0
    quiet = 0
    sinceCheck = 0
  }

  fun pass(frame: FloatArray, user: Boolean): List<Pair<FloatArray, Boolean>> {
    if (user) {
      quiet = 0
      speech.addLast(frame)
      speechSamples += frame.size
      while (speechSamples - speech.first().size >= KEPT_SAMPLES) speechSamples -= speech.removeFirst().size
    } else {
      quiet += 1
    }
    val runEnded = quiet >= RUN_END_FRAMES
    return when (state) {
      State.IDLE -> {
        if (!user) return listOf(frame to false)
        state = State.PENDING
        held.add(frame to true)
        heldSpeech = 1
        emptyList()
      }
      State.PENDING -> {
        held.add(frame to user)
        if (user) heldSpeech += 1
        if (heldSpeech >= DECISION_FRAMES || (runEnded && heldSpeech >= SHORTEST_FRAMES)) {
          val matches = check()
          state = when {
            runEnded -> State.IDLE
            matches -> State.ACCEPTED
            else -> State.REJECTED
          }
          sinceCheck = 0
          release(matches)
        } else if (runEnded) {
          state = State.IDLE
          release(true)
        } else {
          emptyList()
        }
      }
      State.ACCEPTED -> {
        if (user) {
          sinceCheck += 1
          if (sinceCheck >= RECHECK_FRAMES) {
            sinceCheck = 0
            if (!check()) {
              state = State.REJECTED
              return listOf(frame to false)
            }
          }
        }
        if (runEnded) endRun()
        listOf(frame to user)
      }
      State.REJECTED -> {
        if (user) {
          sinceCheck += 1
          if (sinceCheck >= RECHECK_FRAMES) {
            sinceCheck = 0
            if (check()) {
              state = State.ACCEPTED
              return listOf(frame to true)
            }
          }
        }
        if (runEnded) endRun()
        listOf(frame to false)
      }
    }
  }

  private fun check(): Boolean {
    val joined = FloatArray(speechSamples)
    var offset = 0
    for (part in speech) {
      part.copyInto(joined, offset)
      offset += part.size
    }
    val embedding = model.embedding(joined) ?: return true
    return similarity(embedding, profile) >= threshold
  }

  private fun release(matches: Boolean): List<Pair<FloatArray, Boolean>> {
    val out = held.map { (frame, user) -> frame to (matches && user) }
    held.clear()
    heldSpeech = 0
    if (state == State.IDLE) clearSpeech()
    return out
  }

  private fun endRun() {
    state = State.IDLE
    clearSpeech()
    sinceCheck = 0
  }

  private fun clearSpeech() {
    speech.clear()
    speechSamples = 0
  }

  private companion object {
    const val DECISION_FRAMES = 10
    const val SHORTEST_FRAMES = 3
    const val RECHECK_FRAMES = 15
    const val RUN_END_FRAMES = 4
    const val KEPT_SAMPLES = 24_000
  }
}

internal fun profileEmbedding(model: SpeakerModel, speech: FloatArray, window: Int): FloatArray? {
  var sum: FloatArray? = null
  var start = 0
  while (start + window / 2 <= speech.size) {
    val end = minOf(start + window, speech.size)
    model.embedding(speech.copyOfRange(start, end))?.let { vector ->
      sum = sum?.let { total -> FloatArray(total.size) { total[it] + vector[it] } } ?: vector
    }
    start += window
  }
  return (sum ?: model.embedding(speech))?.let(::unitVector)
}

internal fun speechOnly(samples: FloatArray, detector: SpeechDetector?): FloatArray {
  if (detector == null) return samples
  try {
    return speechFrames(samples, detector)
  } finally {
    detector.release()
  }
}

private fun speechFrames(samples: FloatArray, detector: SpeechDetector): FloatArray {
  val kept = ArrayList<FloatArray>()
  var start = 0
  while (start + FRAME_SAMPLES <= samples.size) {
    val frame = samples.copyOfRange(start, start + FRAME_SAMPLES)
    if (detector.hears(frame)) kept.add(frame)
    start += FRAME_SAMPLES
  }
  if (kept.size < 5) return samples
  val joined = FloatArray(kept.size * FRAME_SAMPLES)
  kept.forEachIndexed { index, frame -> frame.copyInto(joined, index * FRAME_SAMPLES) }
  return joined
}
