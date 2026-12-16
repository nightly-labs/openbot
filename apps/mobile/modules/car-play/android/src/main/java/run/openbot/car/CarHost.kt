package run.openbot.car

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.car.app.CarContext
import androidx.car.app.CarToast
import androidx.car.app.ScreenManager
import androidx.car.app.model.CarColor
import androidx.car.app.model.CarIcon
import androidx.core.graphics.drawable.IconCompat
import run.openbot.speech.CarMicrophone

internal object CarHost {
  private val main = Handler(Looper.getMainLooper())
  @Volatile private var context: CarContext? = null
  var snapshot: CarSnapshot? = null
    private set
  private var screen: CarScreen? = null
  private var home: HomeScreen? = null
  private var servers: ServerListScreen? = null
  private var voice: VoiceScreen? = null
  private var options: OptionsScreen? = null
  private var commandSink: ((String) -> Unit)? = null
  private var stateSink: ((Boolean) -> Unit)? = null
  private val waiting = mutableListOf<String>()
  private val pictures = HashMap<String, Bitmap>()

  val connected: Boolean
    get() = context != null

  fun listen(commands: ((String) -> Unit)?, state: ((Boolean) -> Unit)?) {
    main.post {
      commandSink = commands
      stateSink = state
      if (commands != null) {
        val pending = waiting.toList()
        waiting.clear()
        pending.forEach(commands)
      }
    }
  }

  fun connect(carContext: CarContext): HomeScreen {
    context = carContext
    servers = null
    voice = null
    options = null
    CarMicrophone.use { CarAudioMicrophone(carContext) }
    HeadlessReact.carConnected(carContext.applicationContext)
    stateSink?.invoke(true)
    return HomeScreen(carContext).also { home = it }
  }

  fun disconnect() {
    context = null
    screen = null
    home = null
    servers = null
    voice = null
    options = null
    pictures.clear()
    CarMicrophone.use(null)
    CarSpeech.stop()
    HeadlessReact.carDisconnected()
    stateSink?.invoke(false)
  }

  fun update(text: String) {
    main.post {
      val next = CarJson.snapshot(text) ?: return@post
      if (next == snapshot) return@post
      snapshot = next
      home?.invalidate()
      servers?.invalidate()
    }
  }

  fun show(text: String?) {
    main.post {
      screen = text?.let(CarJson::screen)
      syncScreens()
    }
  }

  fun alert(text: String) {
    main.post {
      val car = context ?: return@post
      val title = CarJson.alert(text)?.titles?.firstOrNull() ?: return@post
      CarToast.makeText(car, title, CarToast.LENGTH_LONG).show()
    }
  }

  fun send(values: Map<String, String>) {
    val text = CarJson.command(values)
    val sink = commandSink
    if (sink != null) sink(text) else waiting.add(text)
  }

  fun openServers() {
    val car = context ?: return
    if (servers != null) return
    val list = ServerListScreen(car)
    servers = list
    car.getCarService(ScreenManager::class.java).push(list)
  }

  fun serversClosed(list: ServerListScreen) {
    if (servers === list) servers = null
  }

  fun voiceBack(shown: VoiceScreen) {
    if (voice !== shown) return
    voice = null
    options = null
    screen = null
    send(mapOf("type" to "back", "session" to shown.session))
    shown.screenManager.popToRoot()
  }

  fun optionsBack(shown: OptionsScreen) {
    if (options !== shown) return
    options = null
    send(mapOf("type" to "sheet", "session" to shown.session, "sheet" to shown.sheetId, "option" to ""))
    shown.screenManager.pop()
  }

  fun optionChosen(shown: OptionsScreen, option: String) {
    if (options !== shown) return
    options = null
    send(mapOf("type" to "sheet", "session" to shown.session, "sheet" to shown.sheetId, "option" to option))
    shown.screenManager.pop()
  }

  private fun syncScreens() {
    val car = context ?: return
    val manager = car.getCarService(ScreenManager::class.java)
    val next = screen
    val shown = voice
    if (next == null) {
      if (shown != null) {
        voice = null
        options = null
        manager.popToRoot()
      }
      return
    }
    val current = if (shown == null || shown.session != next.session) {
      options = null
      if (shown != null) manager.popToRoot()
      servers?.let { manager.remove(it) }
      servers = null
      VoiceScreen(car, next).also {
        voice = it
        manager.push(it)
      }
    } else {
      shown.also { it.update(next) }
    }
    val sheet = next.sheet
    val open = options
    if (sheet == null) {
      if (open != null) {
        options = null
        if (manager.top === open) manager.pop() else manager.remove(open)
      }
      return
    }
    if (open != null && open.sheetId == sheet.id) return
    if (open != null) manager.remove(open)
    options = OptionsScreen(car, current.session, current.title, sheet).also { manager.push(it) }
  }

  fun icon(picture: String?, symbol: String?): CarIcon? {
    val car = context ?: return null
    picture?.let(::bitmap)?.let { return CarIcon.Builder(IconCompat.createWithBitmap(it)).build() }
    val resource = when (symbol) {
      null -> return null
      "person.2.fill" -> R.drawable.openbot_car_channels
      "bolt.fill" -> R.drawable.openbot_car_workflows
      "server.rack" -> R.drawable.openbot_car_server
      "checkmark.circle.fill" -> R.drawable.openbot_car_check
      else -> R.drawable.openbot_car_person
    }
    return CarIcon.Builder(IconCompat.createWithResource(car, resource)).setTint(CarColor.DEFAULT).build()
  }

  fun tabIcon(resource: Int): CarIcon? {
    val car = context ?: return null
    return CarIcon.Builder(IconCompat.createWithResource(car, resource)).setTint(CarColor.DEFAULT).build()
  }

  private fun bitmap(uri: String): Bitmap? {
    pictures[uri]?.let { return it }
    val path = Uri.parse(uri).path ?: uri
    val decoded = BitmapFactory.decodeFile(path) ?: return null
    pictures[uri] = decoded
    return decoded
  }
}
