package run.openbot.mobile.wear.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.ReplyReader
import run.openbot.mobile.wear.core.TextKey

private const val PULSE_MS = 700

@Composable
fun ListenScreen(recipient: Recipient, reply: String, onDone: () -> Unit) {
  val context = LocalContext.current
  val view = LocalView.current
  val language = LocalWatchState.current.language
  val text = watchText
  val reader = remember { ReplyReader(context) }
  val speaking by reader.speaking.collectAsStateWithLifecycle()
  val finished by reader.finished.collectAsStateWithLifecycle()
  DisposableEffect(reader) {
    view.keepScreenOn = true
    reader.read(reply, language)
    onDispose {
      view.keepScreenOn = false
      reader.shutdown()
    }
  }
  LaunchedEffect(finished) { if (finished) onDone() }
  val pulse by
    rememberInfiniteTransition(label = "listen")
      .animateFloat(
        initialValue = 1f,
        targetValue = 0.35f,
        animationSpec = infiniteRepeatable(tween(PULSE_MS, easing = LinearEasing), RepeatMode.Reverse),
        label = "pulse",
      )
  WatchScreen(
    edgeButton = {
      EdgeButton(
        onClick = {
          reader.stop()
          onDone()
        },
        buttonSize = EdgeButtonSize.Medium,
        colors = tintedColors(WatchTones.Red),
      ) {
        WatchIcon(R.drawable.ui_stop, size = 24.dp)
      }
    },
  ) { spec ->
    roundItem(spec) {
      Text(
        recipient.name,
        style = MaterialTheme.typography.titleSmall,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        textAlign = TextAlign.Center,
      )
    }
    roundItem(spec) { RecipientAvatar(recipient, 40.dp) }
    roundItem(spec) {
      Row(
        Modifier.padding(top = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
      ) {
        WatchIcon(
          R.drawable.ui_volume_up,
          modifier = Modifier.alpha(if (speaking) pulse else 1f),
          tint = MaterialTheme.colorScheme.primary,
          size = 18.dp,
        )
        Text(
          text(TextKey.LISTEN_READING),
          style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
        )
      }
    }
  }
}
