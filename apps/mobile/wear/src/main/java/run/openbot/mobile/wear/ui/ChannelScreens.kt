package run.openbot.mobile.wear.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchChannel

val WatchChannel.activityLine: String?
  get() = listOfNotNull(author, updated).filter { it.isNotEmpty() }.takeIf { it.isNotEmpty() }?.joinToString(" · ")

@Composable
fun ChannelStateCapsule(channel: WatchChannel) {
  val updated = channel.updated
  when {
    channel.isWorking -> Capsule(watchText(TextKey.STATE_WORKING), R.drawable.ui_more_horiz, WatchTones.stateTint(channel.color))
    !updated.isNullOrEmpty() -> Capsule(updated, R.drawable.ui_tag, WatchTones.Secondary)
  }
}

@Composable
fun ChannelPage(channel: WatchChannel, nav: NavHostController) {
  val store = LocalStore.current
  val state = LocalWatchState.current
  val text = watchText
  var messageFits by remember { mutableStateOf<Boolean?>(null) }
  val dictate = rememberDictateTo(ComposeTarget.Channel(channel.key), nav)
  LaunchedEffect(channel.unread ?: 0, messageFits) {
    if (channel.message == null || messageFits == true) store.markRead(channel)
  }
  ColorBackdrop(channel.color) {
    WatchScreen(
      edgeButton = {
        EdgeButton(
          onClick = dictate,
          buttonSize = EdgeButtonSize.Medium,
          enabled = state.canAct,
          colors = tintedColors(WatchTones.hex(channel.color)),
        ) {
          WatchIcon(R.drawable.ui_mic, size = 24.dp)
        }
      },
    ) { spec ->
      if (state.showsConnectionNote) roundItem(spec) { ConnectionNote() }
      roundItem(spec) { ChannelAvatar(channel, 44.dp) }
      roundItem(spec) {
        Text(
          channel.name,
          style = MaterialTheme.typography.titleMedium,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
          textAlign = TextAlign.Center,
        )
      }
      roundItem(spec) { ChannelStateCapsule(channel) }
      val message = channel.message
      if (message != null) {
        item(key = "message") {
          PreviewCard(
            spec,
            message,
            lines = 3,
            onOpen = { nav.go(RouteKind.ChannelDetail, channel.key) },
            onFits = { messageFits = it },
          )
        }
        item {
          ActionButton(spec, text(TextKey.LISTEN), R.drawable.ui_volume_up, { nav.go(RouteKind.ChannelListen, channel.key) })
        }
      } else {
        roundItem(spec) { Note(text(TextKey.REPLY_NONE)) }
      }
    }
  }
}

@Composable
fun ChannelDetailScreen(channel: WatchChannel) {
  val store = LocalStore.current
  LaunchedEffect(channel.unread ?: 0) { store.markRead(channel) }
  val lines = rememberTextLines()
  ColorBackdrop(channel.color) {
    WatchScreen { spec ->
      roundItem(spec) { DetailTitle(channel.name) }
      roundItem(spec) { ChannelAvatar(channel, 36.dp) }
      roundItem(spec) { ChannelStateCapsule(channel) }
      channel.message?.let { message -> longText(spec, lines, "message", message) }
    }
  }
}
