package run.openbot.mobile.wear.ui

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.CircularProgressIndicator
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale
import kotlinx.coroutines.launch
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.TextKey

@Composable
fun StartingScreen() {
  ScreenScaffold {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
  }
}

@Composable
fun FirstRunScreen() {
  ScreenScaffold {
    Column(
      Modifier.fillMaxSize(),
      verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterVertically),
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      WatchIcon(R.drawable.ui_smartphone, tint = MaterialTheme.colorScheme.primary, size = 36.dp)
      Text("OpenBot", style = MaterialTheme.typography.titleMedium)
    }
  }
}

@Composable
private fun StatusContent(@DrawableRes icon: Int, title: String, detail: String) {
  WatchIcon(icon, tint = WatchTones.Secondary, size = 30.dp)
  Text(title, style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
  Note(detail)
}

@Composable
fun OfflineScreen() {
  val store = LocalStore.current
  val state = LocalWatchState.current
  val text = watchText
  val scope = LocalActionScope.current
  WatchScreen(
    edgeButton = {
      EdgeButton(
        onClick = { scope.launch { store.refresh() } },
        buttonSize = EdgeButtonSize.Small,
        enabled = state.connected,
      ) {
        Text(text(TextKey.RETRY))
      }
    },
  ) { spec ->
    roundItem(spec) {
      Column(
        Modifier.fillMaxWidth().padding(top = 8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
      ) {
        StatusContent(
          R.drawable.ui_mobile_off,
          text(TextKey.OFFLINE_TITLE),
          text(if (state.phoneNeedsUnlock) TextKey.OFFLINE_UNLOCK else TextKey.OFFLINE_DETAIL),
        )
      }
    }
  }
}

@Composable
fun LockedScreen() {
  val text = watchText
  WatchScreen { spec ->
    roundItem(spec) {
      Column(
        Modifier.fillMaxWidth().padding(top = 8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
      ) {
        StatusContent(R.drawable.ui_lock, text(TextKey.LOCKED_TITLE), text(TextKey.LOCKED_DETAIL))
      }
    }
  }
}

@Composable
fun EmptyAgents() {
  Column(
    Modifier.fillMaxWidth().padding(vertical = 8.dp),
    verticalArrangement = Arrangement.spacedBy(8.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    WatchIcon(R.drawable.ui_group, tint = WatchTones.Secondary, size = 28.dp)
    Text(watchText(TextKey.EMPTY), style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
  }
}

@Composable
fun MissingScreen(@DrawableRes icon: Int) {
  ScreenScaffold {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
      WatchIcon(icon, tint = WatchTones.Secondary, size = 32.dp)
    }
  }
}

@Composable
fun ConnectionNote() {
  val state = LocalWatchState.current
  val text = watchText
  if (state.serversOffline) {
    Column(
      Modifier.fillMaxWidth()
        .background(WatchTones.Orange.copy(alpha = 0.25f), RoundedCornerShape(14.dp))
        .padding(horizontal = 12.dp, vertical = 8.dp),
      verticalArrangement = Arrangement.spacedBy(2.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        WatchIcon(R.drawable.ui_cloud_off, size = 14.dp)
        Text(
          text(TextKey.DISCONNECTED_TITLE),
          style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
        )
      }
      Text(
        text(TextKey.DISCONNECTED_DETAIL),
        style = MaterialTheme.typography.bodyExtraSmall,
        color = WatchTones.Secondary,
        textAlign = TextAlign.Center,
      )
    }
    return
  }
  val updatedAt = state.updatedAtMs
  if (!state.showsAge || updatedAt == null) return
  Column(
    Modifier.fillMaxWidth(),
    verticalArrangement = Arrangement.spacedBy(2.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
      WatchIcon(
        if (state.connected) R.drawable.ui_schedule else R.drawable.ui_mobile_off,
        tint = WatchTones.Secondary,
        size = 12.dp,
      )
      Text(
        ageText(updatedAt.toLong(), state.language, state.connected),
        style = MaterialTheme.typography.bodyExtraSmall,
        color = WatchTones.Secondary,
        textAlign = TextAlign.Center,
      )
    }
    val error = state.refreshError
    if (state.connected && error != null) {
      Text(error, style = MaterialTheme.typography.bodyExtraSmall, color = WatchTones.Orange, textAlign = TextAlign.Center)
    }
  }
}

@Composable
private fun ageText(updatedAtMs: Long, language: String, connected: Boolean): String {
  val text = watchText
  val locale = Locale.forLanguageTag(language.replace('_', '-'))
  val zone = ZoneId.systemDefault()
  val moment = Instant.ofEpochMilli(updatedAtMs).atZone(zone)
  val formatter =
    if (moment.toLocalDate() == LocalDate.now(zone)) {
      DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT)
    } else {
      DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM, FormatStyle.SHORT)
    }
  val updated = text(TextKey.UPDATED, mapOf("time" to formatter.withLocale(locale).format(moment)))
  return if (connected) updated else "${text(TextKey.OFFLINE_TITLE)} · $updated"
}

