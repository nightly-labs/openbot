package run.openbot.mobile.wear.ui

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnScope
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonColors
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.Card
import androidx.wear.compose.material3.CardDefaults
import androidx.wear.compose.material3.Icon
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.ListHeaderDefaults
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.SurfaceTransformation
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import kotlinx.coroutines.delay
import run.openbot.mobile.wear.R
import run.openbot.mobile.wear.core.AgentStateKind
import run.openbot.mobile.wear.core.AgentStateStyle
import run.openbot.mobile.wear.core.AgentStateTint
import run.openbot.mobile.wear.core.WatchAgent

const val ARM_DELAY_MS = 600L

@Composable
fun WatchIcon(@DrawableRes icon: Int, modifier: Modifier = Modifier, tint: Color = Color.Unspecified, size: Dp = 24.dp) {
  val painter = painterResource(icon)
  if (tint == Color.Unspecified) {
    Icon(painter = painter, contentDescription = null, modifier = modifier.size(size))
  } else {
    Icon(painter = painter, contentDescription = null, modifier = modifier.size(size), tint = tint)
  }
}

@DrawableRes
fun AgentStateKind.icon(): Int =
  when (this) {
    AgentStateKind.Approval -> R.drawable.ui_verified_user
    AgentStateKind.Question -> R.drawable.ui_help
    AgentStateKind.Takeover -> R.drawable.ui_public
    AgentStateKind.Working -> R.drawable.ui_more_horiz
    AgentStateKind.Idle -> R.drawable.ui_moon
  }

fun AgentStateStyle.color(agent: WatchAgent, working: Color? = null): Color =
  when (tint) {
    AgentStateTint.Attention -> WatchTones.Orange
    AgentStateTint.Secondary -> WatchTones.Secondary
    AgentStateTint.Working -> working ?: WatchTones.stateTint(agent.color)
  }

fun onTint(tint: Color): Color = if (WatchTones.luminance(tint) > 0.6f) Color.Black else Color.White

@Composable
fun tintedColors(tint: Color): ButtonColors {
  val content = onTint(tint)
  return ButtonDefaults.buttonColors(
    containerColor = tint,
    contentColor = content,
    secondaryContentColor = content,
    iconColor = content,
  )
}

@Composable
fun tonalColors(content: Color = Color.Unspecified): ButtonColors =
  if (content == Color.Unspecified) {
    ButtonDefaults.filledTonalButtonColors()
  } else {
    ButtonDefaults.filledTonalButtonColors(contentColor = content, iconColor = content)
  }

@Composable
fun rememberArmed(id: String): Boolean {
  var armedId by remember { mutableStateOf<String?>(null) }
  LaunchedEffect(id) {
    armedId = null
    delay(ARM_DELAY_MS)
    armedId = id
  }
  return armedId == id
}

@Composable
fun WatchScreen(
  edgeButton: (@Composable BoxScope.() -> Unit)? = null,
  content: TransformingLazyColumnScope.(TransformationSpec) -> Unit,
) {
  val state = rememberTransformingLazyColumnState()
  val spec = rememberTransformationSpec()
  val list: @Composable BoxScope.(PaddingValues) -> Unit = { padding ->
    TransformingLazyColumn(
      state = state,
      contentPadding = padding,
      verticalArrangement = Arrangement.spacedBy(4.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      content(spec)
    }
  }
  if (edgeButton == null) {
    ScreenScaffold(scrollState = state, content = list)
  } else {
    ScreenScaffold(scrollState = state, edgeButton = edgeButton, content = list)
  }
}

fun Modifier.fitsRound(scope: TransformingLazyColumnItemScope, spec: TransformationSpec): Modifier =
  with(scope) {
    this@fitsRound.transformedHeight(scope, spec).graphicsLayer {
      with(spec) { applyContainerTransformation(scrollProgress) }
    }
  }

@Composable
fun TransformingLazyColumnItemScope.roundTextModifier(spec: TransformationSpec): Modifier =
  Modifier.fitsRound(this, spec)
    .minimumVerticalContentPadding(ListHeaderDefaults.minimumTopListContentPadding, ListHeaderDefaults.minimumBottomListContentPadding)

@Composable
fun TransformingLazyColumnItemScope.listButtonModifier(spec: TransformationSpec): Modifier =
  Modifier.fillMaxWidth().transformedHeight(this, spec).minimumVerticalContentPadding(ButtonDefaults.minimumVerticalListContentPadding)

fun TransformingLazyColumnScope.roundItem(spec: TransformationSpec, key: Any? = null, content: @Composable () -> Unit) {
  item(key = key) {
    Box(Modifier.fillMaxWidth().then(roundTextModifier(spec)), contentAlignment = Alignment.Center) { content() }
  }
}

@Composable
fun TransformingLazyColumnItemScope.ActionButton(
  spec: TransformationSpec,
  title: String,
  @DrawableRes icon: Int?,
  onClick: () -> Unit,
  enabled: Boolean = true,
  colors: ButtonColors = tonalColors(),
  secondary: String? = null,
) {
  Button(
    onClick = onClick,
    modifier = listButtonModifier(spec),
    enabled = enabled,
    colors = colors,
    transformation = SurfaceTransformation(spec),
    icon = icon?.let { { WatchIcon(it, size = 20.dp) } },
    secondaryLabel = secondary?.let { { Text(it, maxLines = 1, overflow = TextOverflow.Ellipsis) } },
    label = { Text(title, maxLines = 2, overflow = TextOverflow.Ellipsis) },
  )
}

@Composable
fun TransformingLazyColumnItemScope.SectionHeader(spec: TransformationSpec, title: String, color: Color = Color.Unspecified) {
  ListHeader(
    modifier =
      Modifier.fillMaxWidth()
        .transformedHeight(this, spec)
        .minimumVerticalContentPadding(ListHeaderDefaults.minimumTopListContentPadding, ListHeaderDefaults.minimumBottomListContentPadding),
    transformation = SurfaceTransformation(spec),
    contentColor = if (color == Color.Unspecified) MaterialTheme.colorScheme.onSurface else color,
  ) {
    Text(title, maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
  }
}

@Composable
fun TransformingLazyColumnItemScope.PreviewCard(
  spec: TransformationSpec,
  text: String,
  lines: Int,
  onOpen: () -> Unit,
  monospaced: Boolean = false,
  onFits: ((Boolean) -> Unit)? = null,
) {
  val fits by rememberUpdatedState(onFits)
  Card(
    onClick = onOpen,
    modifier = Modifier.fillMaxWidth().transformedHeight(this, spec).minimumVerticalContentPadding(CardDefaults.minimumVerticalListContentPadding),
    colors = CardDefaults.cardColors(containerColor = WatchTones.Card, contentColor = Color.White),
    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
    transformation = SurfaceTransformation(spec),
  ) {
    Text(
      text = text,
      modifier = Modifier.fillMaxWidth(),
      style =
        if (monospaced) {
          MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace)
        } else {
          MaterialTheme.typography.bodyMedium
        },
      maxLines = lines,
      overflow = TextOverflow.Ellipsis,
      onTextLayout = { layout -> fits?.invoke(!layout.hasVisualOverflow) },
    )
  }
}

@Composable
fun Capsule(title: String, @DrawableRes icon: Int, tint: Color) {
  Row(
    modifier = Modifier.background(tint.copy(alpha = 0.2f), CircleShape).padding(horizontal = 8.dp, vertical = 3.dp),
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(4.dp),
  ) {
    WatchIcon(icon, tint = tint, size = 12.dp)
    Text(
      title,
      color = tint,
      style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
    )
  }
}

@Composable
fun StateCapsule(agent: WatchAgent) {
  val style = AgentStateStyle.of(agent, watchText)
  Capsule(style.title, style.kind.icon(), style.color(agent))
}

@Composable
fun UnreadBadge(count: Int, compact: Boolean = false) {
  val palette = LocalPalette.current
  Box(
    modifier =
      Modifier.defaultMinSize(minWidth = 16.dp, minHeight = 16.dp)
        .background(palette?.badge ?: WatchTones.Blue, CircleShape)
        .padding(horizontal = if (compact) 4.dp else 6.dp, vertical = if (compact) 0.dp else 1.dp),
    contentAlignment = Alignment.Center,
  ) {
    Text(
      text = if (count > 99) "99+" else count.toString(),
      color = palette?.onBadge ?: Color.White,
      fontSize = if (compact) 10.sp else 11.sp,
      fontWeight = FontWeight.Bold,
      maxLines = 1,
    )
  }
}

@Composable
fun Note(text: String, color: Color = WatchTones.Secondary, modifier: Modifier = Modifier) {
  Text(
    text = text,
    modifier = modifier.fillMaxWidth(),
    color = color,
    style = MaterialTheme.typography.bodySmall,
    textAlign = TextAlign.Center,
  )
}
