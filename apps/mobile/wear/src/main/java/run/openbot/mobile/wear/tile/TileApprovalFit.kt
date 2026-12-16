package run.openbot.mobile.wear.tile

import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import kotlin.math.ceil
import run.openbot.mobile.wear.data.ComplicationWait

data class TileScreen(val widthDp: Float, val heightDp: Float, val fontScale: Float)

data class TileTextStyle(val sizeSp: Float, val lineSp: Float, val weight: Int)

object TileApprovalGeometry {
  const val TOP_RATIO = 0.11f
  const val BOTTOM_RATIO = 0.12f
  const val TEXT_WIDTH_RATIO = 0.76f
  const val HEADER_WIDTH_RATIO = 0.6f
  const val BUTTONS_WIDTH_RATIO = 0.64f
  const val HEADER_DP = 16f
  const val HEADER_GAP_DP = 4f
  const val TEXT_GAP_DP = 2f
  const val BUTTON_GAP_DP = 6f
  const val BUTTON_DP = 32f
  const val TITLE_LINES = 2
  const val BODY_LINES = 4
  val TITLE = TileTextStyle(14f, 16f, Typeface.BOLD)
  val BODY = TileTextStyle(12f, 14f, Typeface.NORMAL)
  val WHERE = TileTextStyle(10f, 12f, Typeface.NORMAL)

  fun textWidth(screen: TileScreen): Float = screen.widthDp * TEXT_WIDTH_RATIO

  fun textHeight(screen: TileScreen): Float =
    screen.heightDp * (1 - TOP_RATIO - BOTTOM_RATIO) - HEADER_DP - HEADER_GAP_DP - BUTTON_GAP_DP - BUTTON_DP
}

object TileApprovalFit {
  const val TITLE_LIMIT = 40
  const val BODY_LIMIT = 80
  const val WHERE_LIMIT = 40
  private const val WIDTH_MARGIN = 0.86f
  private const val LETTER_SPACING_SP = 0.4f
  private const val LINE_BREAKS = "\n"

  fun canAllow(wait: ComplicationWait, where: String?, screen: TileScreen): Boolean {
    if (!wait.isApproval || !wait.whole) return false
    val title = wait.title.orEmpty()
    val body = wait.body.orEmpty()
    if (title.length > TITLE_LIMIT || body.length > BODY_LIMIT || (wait.where?.length ?: 0) > WHERE_LIMIT) return false
    if (!plain(title) || !plain(body) || !plain(wait.where.orEmpty()) || LINE_BREAKS in title) return false
    val width = TileApprovalGeometry.textWidth(screen) * WIDTH_MARGIN
    val titleLines = lines(title, TileApprovalGeometry.TITLE, width, screen.fontScale)
    val bodyLines = if (body.isEmpty()) 0 else lines(body, TileApprovalGeometry.BODY, width, screen.fontScale)
    val whereLines = if (where.isNullOrEmpty()) 0 else lines(where, TileApprovalGeometry.WHERE, width, screen.fontScale)
    if (titleLines > TileApprovalGeometry.TITLE_LINES || bodyLines + whereLines > TileApprovalGeometry.BODY_LINES || whereLines > 1) return false
    val height =
      (titleLines * TileApprovalGeometry.TITLE.lineSp + bodyLines * TileApprovalGeometry.BODY.lineSp + whereLines * TileApprovalGeometry.WHERE.lineSp) *
        screen.fontScale + TileApprovalGeometry.TEXT_GAP_DP
    return height <= TileApprovalGeometry.textHeight(screen)
  }

  fun width(text: String, style: TileTextStyle, fontScale: Float): Float = ceil(paint(style, fontScale).measureText(text))

  private fun lines(text: String, style: TileTextStyle, width: Float, fontScale: Float): Int =
    StaticLayout.Builder.obtain(text, 0, text.length, paint(style, fontScale), width.toInt())
      .setAlignment(Layout.Alignment.ALIGN_NORMAL)
      .setIncludePad(false)
      .build()
      .lineCount

  private fun paint(style: TileTextStyle, fontScale: Float): TextPaint =
    TextPaint(TextPaint.ANTI_ALIAS_FLAG).apply {
      typeface = Typeface.create(Typeface.SANS_SERIF, style.weight)
      textSize = style.sizeSp * fontScale
      letterSpacing = LETTER_SPACING_SP / style.sizeSp
    }

  private fun plain(text: String): Boolean {
    var index = 0
    while (index < text.length) {
      val point = text.codePointAt(index)
      val type = Character.getType(point)
      val hidden =
        (type == Character.CONTROL.toInt() && point != '\n'.code) ||
          type == Character.FORMAT.toInt() ||
          type == Character.SURROGATE.toInt() ||
          type == Character.PRIVATE_USE.toInt() ||
          type == Character.UNASSIGNED.toInt() ||
          type == Character.LINE_SEPARATOR.toInt() ||
          type == Character.PARAGRAPH_SEPARATOR.toInt()
      if (hidden) return false
      index += Character.charCount(point)
    }
    return true
  }
}
