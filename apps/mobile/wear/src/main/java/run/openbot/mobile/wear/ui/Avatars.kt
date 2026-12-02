package run.openbot.mobile.wear.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.Text
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.AgentKey
import run.openbot.mobile.wear.core.AgentStateStyle
import run.openbot.mobile.wear.core.WatchAgent
import run.openbot.mobile.wear.core.WatchAgentState
import run.openbot.mobile.wear.core.WatchChannel

private const val PICTURE_SCALE = 1.25f
private const val CLUSTER_FACE = 0.63f
private const val CLUSTER_PITCH = 0.34f
private const val SHOWN_MEMBERS = 4

sealed interface Recipient {
  val name: String
  val server: String
  val color: String

  data class Agent(val agent: WatchAgent) : Recipient {
    override val name: String get() = agent.name
    override val server: String get() = agent.server
    override val color: String get() = agent.color
  }

  data class Channel(val channel: WatchChannel) : Recipient {
    override val name: String get() = channel.name
    override val server: String get() = channel.server
    override val color: String get() = channel.color
  }
}

@Composable
fun agentPicture(agent: WatchAgent): ImageBitmap? {
  val store = LocalStore.current
  val revision = LocalWatchState.current.avatarRevision
  return remember(agent.face, agent.avatar, revision) { store.picture(agent)?.asImageBitmap() }
}

@Composable
fun AgentAvatar(agent: WatchAgent, size: Dp, stateIcon: Boolean = false, modifier: Modifier = Modifier) {
  Box(modifier.size(size)) {
    val picture = agentPicture(agent)
    Box(Modifier.size(size).clip(CircleShape), contentAlignment = Alignment.Center) {
      if (picture != null) {
        Image(
          bitmap = picture,
          contentDescription = null,
          contentScale = ContentScale.Crop,
          modifier = Modifier.size(size).scale(PICTURE_SCALE),
        )
      } else {
        Box(Modifier.size(size).background(WatchTones.hex(agent.color)), contentAlignment = Alignment.Center) {
          Text(
            text = agent.name.take(1).uppercase(),
            color = Color.White,
            fontSize = with(LocalDensity.current) { (size * 0.45f).toSp() },
            fontWeight = FontWeight.SemiBold,
          )
        }
      }
    }
    if (stateIcon && agent.isBusy) {
      val style = AgentStateStyle.of(agent, watchText)
      val waiting = agent.wait != null || agent.state == WatchAgentState.Waiting
      val fill = if (waiting) WatchTones.Orange else WatchTones.stateTint(agent.color)
      val content = if (!waiting && WatchTones.luminance(fill) > 0.6f) Color.Black else Color.White
      Box(
        Modifier.align(Alignment.BottomEnd)
          .offset(3.dp, 3.dp)
          .size(size * 0.42f)
          .border(2.dp, Color.Black, CircleShape)
          .background(fill, CircleShape),
        contentAlignment = Alignment.Center,
      ) {
        WatchIcon(style.kind.icon(), tint = content, size = size * 0.26f)
      }
    }
  }
}

@Composable
fun ChannelAvatar(channel: WatchChannel, size: Dp) {
  val state = LocalWatchState.current
  val members = channel.members.mapNotNull { state.agent(AgentKey(channel.serverId, it)) }.take(SHOWN_MEMBERS)
  when {
    members.size > 1 -> {
      val face = size * CLUSTER_FACE
      val half = CLUSTER_PITCH / 2
      val cells =
        when (members.size) {
          2 -> listOf(-half to 0f, half to 0f)
          3 -> listOf(-half to -half, half to -half, 0f to half)
          else -> listOf(-half to -half, half to -half, -half to half, half to half)
        }
      Box(Modifier.size(size), contentAlignment = Alignment.Center) {
        members.zip(cells).forEach { (agent, cell) ->
          AgentAvatar(agent, face, modifier = Modifier.offset(size * cell.first, size * cell.second))
        }
      }
    }
    members.size == 1 -> AgentAvatar(members.first(), size)
    else ->
      Box(Modifier.size(size).background(WatchTones.hex(channel.color), CircleShape), contentAlignment = Alignment.Center) {
        WatchIcon(R.drawable.ui_tag, tint = Color.White, size = size * 0.5f)
      }
  }
}

@Composable
fun RecipientAvatar(recipient: Recipient, size: Dp) {
  when (recipient) {
    is Recipient.Agent -> AgentAvatar(recipient.agent, size)
    is Recipient.Channel -> ChannelAvatar(recipient.channel, size)
  }
}
