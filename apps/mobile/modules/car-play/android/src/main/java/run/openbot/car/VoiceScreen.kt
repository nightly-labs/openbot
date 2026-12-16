package run.openbot.car

import androidx.activity.OnBackPressedCallback
import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.model.Action
import androidx.car.app.model.Header
import androidx.car.app.model.MessageTemplate
import androidx.car.app.model.Template

private const val BUTTON_LIMIT = 2

internal class VoiceScreen(carContext: CarContext, initial: CarScreen) : Screen(carContext) {
  private var current = initial

  val session: String
    get() = current.session

  val title: String
    get() = current.title

  init {
    carContext.onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        CarHost.voiceBack(this@VoiceScreen)
      }
    })
  }

  fun update(next: CarScreen) {
    if (next == current) return
    current = next
    invalidate()
  }

  override fun onGetTemplate(): Template {
    val screen = current
    val state = screen.activeState
    val builder = MessageTemplate.Builder(screen.message.ifEmpty { screen.title })
      .setHeader(Header.Builder().setTitle(screen.title).setStartHeaderAction(Action.BACK).build())
    val icon = state?.let { CarHost.icon(it.picture, it.symbol) }
    if (screen.loading || icon == null) builder.setLoading(true) else builder.setIcon(icon)
    state?.buttons?.take(BUTTON_LIMIT)?.forEach { button ->
      builder.addAction(
        Action.Builder()
          .setTitle(button.title)
          .setEnabled(button.enabled)
          .setOnClickListener {
            CarHost.send(mapOf("type" to "button", "session" to screen.session, "button" to button.id))
          }
          .build(),
      )
    }
    return builder.build()
  }
}
