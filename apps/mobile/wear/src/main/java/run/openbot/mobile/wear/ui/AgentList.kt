package run.openbot.mobile.wear.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonColors
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.SurfaceTransformation
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.AgentKey
import run.openbot.mobile.wear.core.AgentStateStyle
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchAgent
import run.openbot.mobile.wear.core.WatchAgentState
import run.openbot.mobile.wear.core.WatchChannel
import run.openbot.mobile.wear.core.WatchReadySnapshot
import run.openbot.mobile.wear.core.WatchText
import run.openbot.mobile.wear.core.isEmpty

private const val PINNED_COLUMNS = 2

sealed interface ListEntry {
  val id: String
  val serverId: String
  val server: String
  val folder: String?
  val position: Int

  data class Agent(val agent: WatchAgent) : ListEntry {
    override val id: String get() = "agent-${agent.serverId}-${agent.id}"
    override val serverId: String get() = agent.serverId
    override val server: String get() = agent.server
    override val folder: String? get() = agent.folder
    override val position: Int get() = agent.position ?: Int.MAX_VALUE
  }

  data class Channel(val channel: WatchChannel) : ListEntry {
    override val id: String get() = "channel-${channel.serverId}-${channel.id}"
    override val serverId: String get() = channel.serverId
    override val server: String get() = channel.server
    override val folder: String? get() = channel.folder
    override val position: Int get() = channel.position ?: Int.MAX_VALUE
  }
}

data class AgentGroup(val id: String, val title: String, val entries: List<ListEntry>) {
  val pinned: Boolean get() = id == PINNED_ID

  companion object {
    const val PINNED_ID = "pinned"
  }
}

private fun byPosition(entries: List<ListEntry>): List<ListEntry> = entries.sortedBy { it.position }

private fun folderTitle(entry: ListEntry, manyServers: Boolean): String {
  val folder = entry.folder
  if (folder.isNullOrEmpty()) return entry.server
  return if (manyServers) "${entry.server} · $folder" else folder
}

private val WatchAgent.hasUnread: Boolean get() = (unread ?: 0) > 0
private val WatchChannel.hasUnread: Boolean get() = (unread ?: 0) > 0

fun agentGroups(snapshot: WatchReadySnapshot, text: WatchText): List<AgentGroup> {
  val channels = snapshot.channels.orEmpty()
  val pinned =
    byPosition(
      snapshot.agents.filter { it.isPinned }.map(ListEntry::Agent) + channels.filter { it.isPinned }.map(ListEntry::Channel),
    )
  val others = snapshot.agents.filter { !it.isPinned }
  val otherChannels = channels.filter { !it.isPinned }
  val waiting = others.filter { it.state == WatchAgentState.Waiting }
  val unread =
    byPosition(
      others.filter { it.state != WatchAgentState.Waiting && it.hasUnread }.map(ListEntry::Agent) +
        otherChannels.filter { it.hasUnread }.map(ListEntry::Channel),
    )
  val rest =
    byPosition(
      others.filter { it.state != WatchAgentState.Waiting && !it.hasUnread }.map(ListEntry::Agent) +
        otherChannels.filter { !it.hasUnread }.map(ListEntry::Channel),
    )
  val result = mutableListOf<AgentGroup>()
  if (pinned.isNotEmpty()) result += AgentGroup(AgentGroup.PINNED_ID, text(TextKey.PINNED), pinned)
  if (unread.isNotEmpty()) result += AgentGroup("unread", text(TextKey.UNREAD), unread)
  if (waiting.isNotEmpty()) result += AgentGroup("waiting", text(TextKey.NEEDS_YOU), waiting.map(ListEntry::Agent))
  val manyServers = rest.map { it.serverId }.toSet().size > 1
  val folders = linkedMapOf<String, Pair<String, MutableList<ListEntry>>>()
  for (entry in rest) {
    val id = "folder-${entry.serverId}-${entry.folder.orEmpty()}"
    folders.getOrPut(id) { folderTitle(entry, manyServers) to mutableListOf() }.second += entry
  }
  folders.forEach { (id, folder) -> result += AgentGroup(id, folder.first, folder.second) }
  return result
}

@Composable
fun AgentListPage(snapshot: WatchReadySnapshot, open: (RouteKind, AgentKey) -> Unit) {
  val state = LocalWatchState.current
  val text = watchText
  val palette = LocalPalette.current
  val groups = agentGroups(snapshot, text)
  WatchScreen { spec ->
    if (snapshot.isEmpty) {
      if (state.showsConnectionNote) roundItem(spec) { ConnectionNote() }
      roundItem(spec) { EmptyAgents() }
      return@WatchScreen
    }
    if (state.showsConnectionNote) roundItem(spec, key = "note") { ConnectionNote() }
    groups.forEach { group ->
      item(key = "header-${group.id}") { SectionHeader(spec, group.title, palette?.label ?: Color.Unspecified) }
      if (group.pinned) {
        val rows = group.entries.chunked(PINNED_COLUMNS)
        rows.forEachIndexed { index, row ->
          item(key = "pinned-$index") { PinnedRow(spec, row, open) }
        }
      } else {
        group.entries.forEach { entry ->
          item(key = "${group.id}-${entry.id}") {
            when (entry) {
              is ListEntry.Agent -> AgentRow(spec, entry.agent) { open(RouteKind.Agent, entry.agent.key) }
              is ListEntry.Channel -> ChannelRow(spec, entry.channel) { open(RouteKind.Channel, entry.channel.key) }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun rowColors(): ButtonColors {
  val themed = LocalPalette.current != null
  return if (themed) {
    ButtonDefaults.buttonColors(
      containerColor = WatchTones.RowTheme,
      contentColor = Color.White,
      secondaryContentColor = WatchTones.Secondary,
      iconColor = Color.White,
    )
  } else {
    ButtonDefaults.filledTonalButtonColors()
  }
}

@Composable
private fun TransformingLazyColumnItemScope.AgentRow(spec: TransformationSpec, agent: WatchAgent, onClick: () -> Unit) {
  val palette = LocalPalette.current
  val style = AgentStateStyle.of(agent, watchText)
  val tint = style.color(agent, if (palette == null) WatchTones.Blue else WatchTones.Working)
  EntryRow(
    spec = spec,
    name = agent.name,
    unread = agent.unread ?: 0,
    onClick = onClick,
    picture = { AgentAvatar(agent, ButtonDefaults.LargeIconSize) },
    status = { RowStatus(style.title, style.kind.icon(), tint) },
  )
}

@Composable
private fun TransformingLazyColumnItemScope.ChannelRow(spec: TransformationSpec, channel: WatchChannel, onClick: () -> Unit) {
  val palette = LocalPalette.current
  val line = channel.activityLine
  EntryRow(
    spec = spec,
    name = channel.name,
    unread = channel.unread ?: 0,
    onClick = onClick,
    picture = { ChannelAvatar(channel, ButtonDefaults.LargeIconSize) },
    status =
      when {
        channel.isWorking -> {
          {
            RowStatus(
              watchText(TextKey.STATE_WORKING),
              R.drawable.ui_more_horiz,
              if (palette == null) WatchTones.Blue else WatchTones.Working,
            )
          }
        }
        line != null -> {
          { RowStatus(line, R.drawable.ui_tag, WatchTones.Secondary) }
        }
        else -> null
      },
  )
}

@Composable
private fun RowStatus(title: String, icon: Int, tint: Color) {
  Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
    WatchIcon(icon, tint = tint, size = 12.dp)
    Text(title, color = tint, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.labelSmall)
  }
}

@Composable
private fun TransformingLazyColumnItemScope.EntryRow(
  spec: TransformationSpec,
  name: String,
  unread: Int,
  onClick: () -> Unit,
  picture: @Composable () -> Unit,
  status: (@Composable () -> Unit)?,
) {
  Button(
    onClick = onClick,
    modifier = listButtonModifier(spec),
    colors = rowColors(),
    transformation = SurfaceTransformation(spec),
    contentPadding = ButtonDefaults.ButtonWithLargeIconContentPadding,
    icon = { picture() },
    secondaryLabel = status?.let { { it() } },
    label = {
      Text(
        name,
        modifier = Modifier.weight(1f),
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        style = MaterialTheme.typography.labelMedium,
      )
      if (unread > 0) UnreadBadge(unread)
    },
  )
}

@Composable
private fun TransformingLazyColumnItemScope.PinnedRow(
  spec: TransformationSpec,
  entries: List<ListEntry>,
  open: (RouteKind, AgentKey) -> Unit,
) {
  Row(
    Modifier.fillMaxWidth().then(roundTextModifier(spec)).padding(vertical = 2.dp),
    horizontalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterHorizontally),
  ) {
    entries.forEach { entry ->
      when (entry) {
        is ListEntry.Agent ->
          PinnedCell(entry.agent.name, entry.agent.unread ?: 0, { open(RouteKind.Agent, entry.agent.key) }) {
            AgentAvatar(entry.agent, 40.dp, stateIcon = true)
          }
        is ListEntry.Channel ->
          PinnedCell(entry.channel.name, entry.channel.unread ?: 0, { open(RouteKind.Channel, entry.channel.key) }) {
            ChannelAvatar(entry.channel, 40.dp)
          }
      }
    }
  }
}

@Composable
private fun PinnedCell(name: String, unread: Int, onClick: () -> Unit, picture: @Composable () -> Unit) {
  Column(
    Modifier.width(52.dp).clip(RoundedCornerShape(12.dp)).clickable(onClick = onClick).padding(vertical = 2.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.spacedBy(3.dp),
  ) {
    Box {
      picture()
      if (unread > 0) {
        Box(Modifier.align(Alignment.TopEnd).offset(5.dp, (-3).dp)) { UnreadBadge(unread, compact = true) }
      }
    }
    Text(
      name,
      style = MaterialTheme.typography.labelSmall,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
      textAlign = TextAlign.Center,
      modifier = Modifier.fillMaxWidth(),
    )
  }
}
