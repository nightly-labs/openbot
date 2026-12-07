package run.openbot.mobile.wear.tile

import run.openbot.mobile.wear.art.BuddyBadge
import run.openbot.mobile.wear.art.BuddyMood
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchText
import run.openbot.mobile.wear.data.ComplicationAgent
import run.openbot.mobile.wear.data.ComplicationData
import run.openbot.mobile.wear.data.ComplicationServer
import run.openbot.mobile.wear.data.ComplicationWait

data class TileServerChip(val name: String, val next: ComplicationServer)

data class TileApproval(val wait: ComplicationWait, val where: String?, val canAllow: Boolean, val armedAt: Long)

data class TileContent(
  val data: ComplicationData,
  val text: WatchText,
  val screen: TileScreen,
  val agent: ComplicationAgent?,
  val approval: TileApproval?,
  val pending: TileClick.Decide?,
  val outcome: TileOutcome?,
  val chip: TileServerChip?,
) {
  val mood: BuddyMood get() = BuddyMood.of(data)
  val badge: BuddyBadge? get() = BuddyBadge.of(data)
  val label: String? get() = data.text.takeIf { data.isReady && it.isNotEmpty() }
  val asksQuestion: Boolean get() = agent?.wait?.isQuestion == true

  companion object {
    const val BRAND = "OpenBot"

    fun of(
      data: ComplicationData,
      text: WatchText,
      screen: TileScreen,
      servers: List<ComplicationServer>,
      shownServer: ComplicationServer?,
      now: Long,
    ): TileContent {
      val agent = data.agent?.takeIf { data.isReady }
      val wait = agent?.wait?.takeIf { it.isApproval }
      val approval =
        wait?.let {
          val where = whereLine(it, text)
          TileApproval(it, where, TileApprovalFit.canAllow(it, where, screen), TileActions.armedAt(it.requestId, now))
        }
      val chip =
        if (data.isReady && servers.size > 1 && shownServer != null) {
          val index = servers.indexOfFirst { it.id == shownServer.id }
          TileServerChip(shownServer.name, servers[(index + 1) % servers.size])
        } else {
          null
        }
      return TileContent(
        data = data,
        text = text,
        screen = screen,
        agent = agent,
        approval = approval,
        pending = agent?.let { TileActions.pending(it.key) },
        outcome = TileActions.outcome(now),
        chip = chip,
      )
    }

    fun whereLine(wait: ComplicationWait, text: WatchText): String? {
      val path = wait.where?.takeIf { it.isNotEmpty() } ?: return null
      val template = text.optional(TextKey.APPROVAL_WHERE)?.takeIf { "{path}" in it } ?: return path
      return template.replace("{path}", path)
    }
  }
}
