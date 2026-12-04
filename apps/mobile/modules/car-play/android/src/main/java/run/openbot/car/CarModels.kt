package run.openbot.car

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

internal data class CarRow(
  val command: String,
  val title: String,
  val detail: String?,
  val picture: String?,
  val symbol: String?,
  val unread: Boolean,
  val speaking: Boolean,
)

internal data class CarSection(val header: String?, val rows: List<CarRow>)

internal data class CarLabels(
  val agents: String,
  val channels: String,
  val workflows: String,
  val emptyTitle: List<String>,
  val emptyDetail: List<String>,
  val channelsEmpty: List<String>,
  val workflowsEmpty: List<String>,
  val workflowsDetail: List<String>,
  val servers: String,
)

internal data class CarSnapshot(
  val state: String,
  val labels: CarLabels,
  val server: CarRow?,
  val servers: List<CarRow>,
  val agentSections: List<CarSection>,
  val scope: String?,
  val channels: List<CarRow>,
  val workflows: List<CarRow>,
  val agentsBadge: Boolean,
  val channelsBadge: Boolean,
)

internal data class CarButton(val id: String, val title: String, val enabled: Boolean)

internal data class CarVoiceState(
  val id: String,
  val titles: List<String>,
  val picture: String?,
  val symbol: String?,
  val buttons: List<CarButton>,
)

internal data class CarSheetOption(val id: String, val title: String)

internal data class CarSheet(val id: String, val title: String?, val message: String?, val options: List<CarSheetOption>)

internal data class CarScreen(
  val session: String,
  val states: List<CarVoiceState>,
  val active: String,
  val sheet: CarSheet?,
  val title: String,
  val message: String,
  val loading: Boolean,
) {
  val activeState: CarVoiceState?
    get() = states.firstOrNull { it.id == active }
}

internal data class CarAlert(val titles: List<String>)

private fun JSONObject.text(name: String): String? = if (isNull(name)) null else optString(name)

private fun JSONArray.strings(): List<String> = (0 until length()).map { getString(it) }

private fun <T> JSONArray.objects(read: (JSONObject) -> T): List<T> = (0 until length()).map { read(getJSONObject(it)) }

private fun row(value: JSONObject) = CarRow(
  command = value.getString("command"),
  title = value.getString("title"),
  detail = value.text("detail"),
  picture = value.text("picture"),
  symbol = value.text("symbol"),
  unread = value.optBoolean("unread"),
  speaking = value.optBoolean("speaking"),
)

private fun labels(value: JSONObject) = CarLabels(
  agents = value.getString("agents"),
  channels = value.getString("channels"),
  workflows = value.getString("workflows"),
  emptyTitle = value.getJSONArray("emptyTitle").strings(),
  emptyDetail = value.getJSONArray("emptyDetail").strings(),
  channelsEmpty = value.getJSONArray("channelsEmpty").strings(),
  workflowsEmpty = value.getJSONArray("workflowsEmpty").strings(),
  workflowsDetail = value.getJSONArray("workflowsDetail").strings(),
  servers = value.getString("servers"),
)

private fun state(value: JSONObject) = CarVoiceState(
  id = value.getString("id"),
  titles = value.getJSONArray("titles").strings(),
  picture = value.text("picture"),
  symbol = value.text("symbol"),
  buttons = value.getJSONArray("buttons").objects { button ->
    CarButton(button.getString("id"), button.getString("title"), button.optBoolean("enabled", true))
  },
)

private fun sheet(value: JSONObject) = CarSheet(
  id = value.getString("id"),
  title = value.text("title"),
  message = value.text("message"),
  options = value.getJSONArray("options").objects { option ->
    CarSheetOption(option.getString("id"), option.getString("title"))
  },
)

internal object CarJson {
  fun snapshot(text: String): CarSnapshot? = parse(text) { value ->
    val badges = value.getJSONObject("badges")
    CarSnapshot(
      state = value.getString("state"),
      labels = labels(value.getJSONObject("labels")),
      server = if (value.isNull("server")) null else row(value.getJSONObject("server")),
      servers = value.getJSONArray("servers").objects(::row),
      agentSections = value.getJSONArray("agentSections").objects { section ->
        CarSection(section.text("header"), section.getJSONArray("rows").objects(::row))
      },
      scope = value.text("scope"),
      channels = value.getJSONArray("channels").objects(::row),
      workflows = value.getJSONArray("workflows").objects(::row),
      agentsBadge = badges.optBoolean("agents"),
      channelsBadge = badges.optBoolean("channels"),
    )
  }

  fun screen(text: String): CarScreen? = parse(text) { value ->
    CarScreen(
      session = value.getString("session"),
      states = value.getJSONArray("states").objects(::state),
      active = value.getString("active"),
      sheet = if (value.isNull("sheet")) null else sheet(value.getJSONObject("sheet")),
      title = value.getString("title"),
      message = value.getString("message"),
      loading = value.optBoolean("loading"),
    )
  }

  fun alert(text: String): CarAlert? = parse(text) { value -> CarAlert(value.getJSONArray("titles").strings()) }

  fun command(values: Map<String, String>): String = JSONObject(values.toSortedMap()).toString()

  private fun <T> parse(text: String, read: (JSONObject) -> T): T? =
    try {
      read(JSONObject(text))
    } catch (error: JSONException) {
      null
    }
}
