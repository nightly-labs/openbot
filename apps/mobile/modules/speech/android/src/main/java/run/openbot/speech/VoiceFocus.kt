package run.openbot.speech

import android.content.res.AssetManager
import com.k2fsa.sherpa.onnx.SileroVadModelConfig
import com.k2fsa.sherpa.onnx.Vad
import com.k2fsa.sherpa.onnx.VadModelConfig
import kotlin.math.max

/**
 * Silero VAD in sherpa-onnx: tells speech from other sound, such as a door, music or traffic. The
 * build puts the model in the app's assets. Only the capture executor uses it.
 */
internal class SpeechDetector private constructor(private val vad: Vad) {
  /** True while the frame continues speech. The detector keeps no segments: the capture keeps the audio. */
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

/**
 * Tells the user's voice from the other voices in the room. The user speaks near the phone, so the
 * microphone gets the user louder than people who talk some meters away. The focus learns the level
 * of the user's speech and accepts only speech near that level.
 */
internal class VoiceFocus(userLevel: Double?) {
  /** In dBFS; null until the user spoke. */
  var userLevel: Double? = userLevel
    private set
  private val recent = ArrayDeque<Double>()

  /** One 100 ms frame. `learn` is false while a reply plays, so the echo does not change the level. */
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
    /** Speech this many dB below the user's level is another person. */
    const val LISTENING_MARGIN = 10.0
    /** While a reply plays, the rest of the echo is also near the phone: speech must be nearer to the user's level. */
    const val REPLY_MARGIN = 6.0
    private const val SPEECH_ABOVE_NOISE = 6.0
    /** The learned level goes down slowly, so a user who moves away from the phone is heard again. */
    private const val DECAY_PER_FRAME = 0.03
    private const val LEVEL_ABOVE_NOISE = 10.0
    /** Frames of speech in a row before the level can learn from them, so a short sound does not. */
    private const val LEARN_FRAMES = 3
    /** The level follows the user's typical speech, not the loudest word. */
    private const val RISE_RATE = 0.2
    private const val FALL_RATE = 0.05
  }
}

/**
 * Lets through only the audio of the user's speech: 300 ms before it, so the first word is complete,
 * and 500 ms after it, so the last word is complete. The rest does not reach the recognizer.
 */
internal class SpeechGate {
  private val lead = ArrayDeque<FloatArray>()
  private var tail = 0

  val isOpen: Boolean
    get() = tail > 0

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

/**
 * While a reply plays: finds the moment the user starts to speak to the agent. It waits a short time
 * after the start, so the echo canceller can adapt, then needs most of 500 ms of the user's voice. It
 * keeps the last seconds of audio, so the turn after the interruption starts with the first word.
 */
internal class InterruptionWatch {
  private var frames = 0
  private val window = ArrayDeque<Boolean>()
  private val kept = ArrayDeque<FloatArray>()
  private var mark: Int? = null

  val fired: Boolean
    get() = mark != null

  /** True once, for the frame that interrupts. */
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

  /** The audio from just before the interruption to now. */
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
