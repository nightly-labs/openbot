package run.openbot.car

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale

internal object CarSpeech {
  private val main = Handler(Looper.getMainLooper())
  private var engine: TextToSpeech? = null
  private var ready = false
  private var waiting: (() -> Unit)? = null
  private var token: String? = null
  private var focus: AudioFocusRequest? = null
  private var audio: AudioManager? = null
  private var finished: ((String, Boolean) -> Unit)? = null

  private val attributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ASSISTANT)
    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
    .build()

  fun listen(sink: ((String, Boolean) -> Unit)?) {
    finished = sink
  }

  fun speak(context: Context, next: String, text: String, language: String) {
    main.post {
      stopNow()
      token = next
      val speech = engine ?: create(context.applicationContext)
      if (!ready) {
        waiting = { say(speech, next, text, language) }
        return@post
      }
      say(speech, next, text, language)
    }
  }

  fun stop() {
    main.post { stopNow() }
  }

  fun shutdown() {
    main.post {
      stopNow()
      engine?.shutdown()
      engine = null
      ready = false
      waiting = null
    }
  }

  private fun create(context: Context): TextToSpeech {
    audio = context.getSystemService(AudioManager::class.java)
    val created = TextToSpeech(context) { status ->
      main.post {
        ready = status == TextToSpeech.SUCCESS
        val pending = waiting
        waiting = null
        if (ready) {
          pending?.invoke()
        } else {
          engine?.shutdown()
          engine = null
          token?.let { complete(it, false) }
        }
      }
    }
    created.setAudioAttributes(attributes)
    created.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
      override fun onStart(utteranceId: String) = Unit

      override fun onDone(utteranceId: String) {
        main.post { complete(utteranceId, true) }
      }

      @Deprecated("Deprecated in Java")
      override fun onError(utteranceId: String) {
        main.post { complete(utteranceId, false) }
      }

      override fun onStop(utteranceId: String, interrupted: Boolean) {
        main.post { complete(utteranceId, false) }
      }
    })
    engine = created
    return created
  }

  private fun say(speech: TextToSpeech, next: String, text: String, language: String) {
    if (token != next) return
    speech.language = Locale.forLanguageTag(language)
    takeFocus()
    val result = speech.speak(text, TextToSpeech.QUEUE_FLUSH, Bundle(), next)
    if (result != TextToSpeech.SUCCESS) complete(next, false)
  }

  private fun takeFocus() {
    if (focus != null) return
    val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
      .setAudioAttributes(attributes)
      .build()
    audio?.requestAudioFocus(request)
    focus = request
  }

  private fun releaseFocus() {
    val request = focus ?: return
    focus = null
    audio?.abandonAudioFocusRequest(request)
  }

  private fun stopNow() {
    val current = token ?: return
    token = null
    waiting = null
    engine?.stop()
    releaseFocus()
    finished?.invoke(current, false)
  }

  private fun complete(id: String, done: Boolean) {
    if (token != id) return
    token = null
    releaseFocus()
    finished?.invoke(id, done)
  }
}
