package run.openbot.mobile.wear.ui

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnScope
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffoldDefaults
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight

private val TEXT_INSET = 14.dp
private val PARAGRAPH_GAP = 6.dp
private val MEASURE_SLACK = 2.dp
private const val CACHED_TEXTS = 16

data class TextLine(val text: String, val paragraph: String?, val startsParagraph: Boolean)

class TextLines(
  private val measurer: TextMeasurer,
  private val widthPx: Int,
  val prose: TextStyle,
  val code: TextStyle,
) {
  private val cache = HashMap<Pair<String, Boolean>, List<TextLine>>()

  fun of(text: String, monospaced: Boolean): List<TextLine> {
    if (cache.size > CACHED_TEXTS) cache.clear()
    return cache.getOrPut(text to monospaced) { measured(text, if (monospaced) code else prose) }
  }

  private fun measured(text: String, style: TextStyle): List<TextLine> =
    text.lines().map(String::trimEnd).filter(String::isNotBlank).flatMapIndexed { paragraphIndex, paragraph ->
      val layout = measurer.measure(paragraph, style, constraints = Constraints(maxWidth = widthPx))
      (0 until layout.lineCount).map { line ->
        TextLine(
          paragraph.substring(layout.getLineStart(line), layout.getLineEnd(line, visibleEnd = true)),
          paragraph = paragraph.takeIf { line == 0 },
          startsParagraph = paragraphIndex > 0 && line == 0,
        )
      }
    }
}

@Composable
fun rememberTextLines(): TextLines {
  val measurer = rememberTextMeasurer()
  val screen = LocalConfiguration.current.screenWidthDp.dp
  val padding = ScreenScaffoldDefaults.contentPadding.calculateLeftPadding(LayoutDirection.Ltr)
  val widthPx = with(LocalDensity.current) { (screen - padding * 2 - TEXT_INSET * 2 - MEASURE_SLACK).roundToPx() }
  val prose = MaterialTheme.typography.bodyMedium
  val code = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace)
  return remember(measurer, widthPx, prose, code) { TextLines(measurer, widthPx, prose, code) }
}

fun TransformingLazyColumnScope.longText(
  spec: TransformationSpec,
  lines: TextLines,
  key: String,
  text: String,
  monospaced: Boolean = false,
) {
  val measured = lines.of(text, monospaced)
  val style = if (monospaced) lines.code else lines.prose
  items(measured.size, key = { index -> "$key-$index" }) { index -> LineItem(spec, measured[index], style) }
}

@Composable
private fun TransformingLazyColumnItemScope.LineItem(spec: TransformationSpec, line: TextLine, style: TextStyle) {
  Text(
    text = line.text,
    modifier =
      Modifier.fillMaxWidth()
        .fitsRound(this, spec)
        .clearAndSetSemantics { line.paragraph?.let { contentDescription = it } }
        .padding(start = TEXT_INSET, end = TEXT_INSET, top = if (line.startsParagraph) PARAGRAPH_GAP else 0.dp),
    color = Color.White,
    style = style,
  )
}

private fun Modifier.fitsRound(scope: TransformingLazyColumnItemScope, spec: TransformationSpec): Modifier =
  with(scope) {
    this@fitsRound.transformedHeight(scope, spec).graphicsLayer {
      with(spec) { applyContainerTransformation(scrollProgress) }
    }
  }
