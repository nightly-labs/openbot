package run.openbot.car

import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import androidx.car.app.CarContext
import androidx.car.app.media.CarAudioRecord
import run.openbot.speech.ExternalMicrophone

internal class CarAudioMicrophone(private val context: CarContext) : ExternalMicrophone {
  private val record = CarAudioRecord.create(context)
  private val audio = context.getSystemService(AudioManager::class.java)
  private var focus: AudioFocusRequest? = null
  @Volatile private var open = false

  override fun start() {
    val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ASSISTANT)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build(),
      )
      .setOnAudioFocusChangeListener { change ->
        if (change == AudioManager.AUDIOFOCUS_LOSS) stop()
      }
      .build()
    if (audio?.requestAudioFocus(request) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) focus = request
    record.startRecording()
    open = true
  }

  override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
    if (!open) return -1
    return try {
      record.read(buffer, offset, minOf(length, CarAudioRecord.AUDIO_CONTENT_BUFFER_SIZE))
    } catch (error: IllegalStateException) {
      -1
    }
  }

  override fun stop() {
    if (!open) return
    open = false
    try {
      record.stopRecording()
    } catch (error: IllegalStateException) {
    }
    focus?.let { audio?.abandonAudioFocusRequest(it) }
    focus = null
  }
}
