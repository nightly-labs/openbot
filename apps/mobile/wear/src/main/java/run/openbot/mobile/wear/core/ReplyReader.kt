package run.openbot.mobile.wear.core

import android.content.Context
import android.media.AudioAttributes
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class ReplyReader(context: Context) {
  private val mutableSpeaking = MutableStateFlow(false)
  private val mutableFinished = MutableStateFlow(false)
  private var ready = false
  private var pending: Pair<String, String>? = null
  private var utterance: String? = null
  private val speech: TextToSpeech

  val speaking: StateFlow<Boolean> = mutableSpeaking.asStateFlow()
  val finished: StateFlow<Boolean> = mutableFinished.asStateFlow()

  init {
    speech =
      TextToSpeech(context.applicationContext) { status ->
        ready = status == TextToSpeech.SUCCESS
        val waiting = pending
        pending = null
        if (ready && waiting != null) speak(waiting.first, waiting.second)
        if (!ready && waiting != null) mutableSpeaking.value = false
      }
    speech.setAudioAttributes(
      AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ASSISTANT)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build(),
    )
    speech.setOnUtteranceProgressListener(
      object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String?) = Unit

        override fun onDone(utteranceId: String?) {
          if (utteranceId != utterance) return
          mutableSpeaking.value = false
          mutableFinished.value = true
        }

        override fun onStop(utteranceId: String?, interrupted: Boolean) {
          if (utteranceId == utterance) mutableSpeaking.value = false
        }

        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String?) {
          if (utteranceId == utterance) mutableSpeaking.value = false
        }
      },
    )
  }

  fun read(reply: String, language: String) {
    if (reply.isEmpty() || mutableSpeaking.value) return
    mutableSpeaking.value = true
    mutableFinished.value = false
    if (!ready) {
      pending = reply to language
      return
    }
    speak(reply, language)
  }

  private fun speak(reply: String, language: String) {
    val locale = Locale.forLanguageTag(language.replace('_', '-'))
    if (speech.isLanguageAvailable(locale) >= TextToSpeech.LANG_AVAILABLE) speech.setLanguage(locale)
    val id = UUID.randomUUID().toString()
    utterance = id
    speech.speak(reply, TextToSpeech.QUEUE_FLUSH, null, id)
  }

  fun stop() {
    pending = null
    if (speech.isSpeaking) speech.stop()
    mutableSpeaking.value = false
  }

  fun shutdown() {
    stop()
    speech.shutdown()
  }
}
