package run.openbot.mobile.wear.art

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import androidx.core.graphics.createBitmap
import androidx.core.graphics.withSave
import run.openbot.mobile.wear.core.WatchColors
import run.openbot.mobile.wear.data.ComplicationData

enum class BuddyMood {
  Calm,
  Alert,
  Busy,
  Asleep,
  Away;

  companion object {
    fun of(data: ComplicationData): BuddyMood =
      when {
        data.isLocked -> Asleep
        !data.isReady -> Away
        data.count > 0 -> Alert
        data.workingCount > 0 -> Busy
        else -> Calm
      }
  }
}

data class BuddyBadge(val count: Int, val color: Int) {
  val label: String get() = if (count > BADGE_LIMIT) "$BADGE_LIMIT+" else count.toString()
  val labelColor: Int get() = if (color == WatchColors.ORANGE) Color.BLACK else Color.WHITE

  companion object {
    private const val BADGE_LIMIT = 99

    fun of(data: ComplicationData): BuddyBadge? {
      if (!data.isReady) return null
      if (data.count > 0) return BuddyBadge(data.count, WatchColors.ORANGE)
      if (data.unreadCount > 0) return BuddyBadge(data.unreadCount, WatchColors.BLUE)
      return null
    }
  }
}

object BuddyArt {
  val TOP: Int = Color.rgb(0.886f, 0.773f, 0.980f)
  val BOTTOM: Int = Color.rgb(0.682f, 0.576f, 0.792f)
  val INK: Int = Color.rgb(0.016f, 0f, 0.027f)

  private val LEFT =
    floatArrayOf(
      43.55f, 93.61f, 64.69f, 81.41f, 36.48f, 108.04f, 79.67f, 83.11f, 35.93f, 122.88f, 91.58f, 90.74f, 38.9f, 132.69f,
      97.66f, 98.76f, 42.44f, 138.88f, 100.43f, 105.4f, 46.9f, 143.83f, 101.97f, 112.04f, 55.08f, 149.51f, 101.83f,
      122.52f, 73.01f, 152.43f, 94.14f, 140.23f,
    )
  private val RIGHT =
    floatArrayOf(
      145.65f, 93.61f, 166.79f, 81.41f, 140.83f, 101.52f, 175.58f, 81.46f, 138.3f, 109.53f, 183.18f, 83.63f, 137.55f,
      117.43f, 189.67f, 87.33f, 139.67f, 129.39f, 197.88f, 95.78f, 142.92f, 136.32f, 201.52f, 102.48f, 149.03f, 143.86f,
      204.07f, 112.08f, 159.14f, 150.37f, 203.51f, 124.75f, 169.28f, 152.61f, 199.82f, 134.98f,
    )
  private val BOUNDS = RectF(31f, 76f, 209f, 158f)
  private const val LINE_WIDTH = 9.5f
  private const val AWAY_ALPHA = 128
  private const val ICON_ZOOM = 1.35f
  private const val DOT_ALPHA = 0.6f

  fun face(mood: BuddyMood, side: Int, badge: BuddyBadge? = null, details: Boolean = true): Bitmap =
    draw(side, mood) { canvas, size ->
      val paint = Paint(Paint.ANTI_ALIAS_FLAG)
      paint.shader = LinearGradient(0f, 0f, 0f, size, TOP, BOTTOM, Shader.TileMode.CLAMP)
      canvas.drawCircle(size / 2, size / 2, size / 2, paint)
      val shownBadge = badge?.takeIf { details && it.count > 0 }
      val center = size / 2
      eyes(canvas, mood, size, center, center + size * (if (shownBadge != null) -0.1f else -0.02f), INK)
      when {
        shownBadge != null -> badge(canvas, shownBadge, size, center, center + size * 0.27f)
        details && mood == BuddyMood.Busy -> dots(canvas, size, center, center + size * 0.26f, INK)
      }
    }

  fun eyes(mood: BuddyMood, side: Int, ink: Int = Color.WHITE): Bitmap =
    draw(side, mood) { canvas, size ->
      canvas.withSave {
        scale(ICON_ZOOM, ICON_ZOOM, size / 2, size / 2)
        eyes(this, mood, size, size / 2, size / 2 - size * 0.02f, ink)
      }
    }

  private fun draw(side: Int, mood: BuddyMood, content: (Canvas, Float) -> Unit): Bitmap {
    val bitmap = createBitmap(side, side)
    val canvas = Canvas(bitmap)
    val size = side.toFloat()
    if (mood == BuddyMood.Away) {
      val layer = canvas.saveLayerAlpha(0f, 0f, size, size, AWAY_ALPHA)
      content(canvas, size)
      canvas.restoreToCount(layer)
    } else {
      content(canvas, size)
    }
    return bitmap
  }

  private fun eyes(canvas: Canvas, mood: BuddyMood, side: Float, centerX: Float, centerY: Float, ink: Int) {
    if (mood == BuddyMood.Asleep) {
      closedEyes(canvas, RectF(centerX - side * 0.3f, centerY - side * 0.07f, centerX + side * 0.3f, centerY + side * 0.07f), ink)
      return
    }
    val x = centerX + if (mood == BuddyMood.Busy) side * 0.05f else 0f
    val frame = RectF(x - side * 0.33f, centerY - side * 0.15f, x + side * 0.33f, centerY + side * 0.15f)
    canvas.withSave {
      if (mood == BuddyMood.Alert) scale(1.12f, 1.12f, frame.centerX(), frame.centerY())
      openEyes(this, frame, ink)
    }
  }

  private fun openEyes(canvas: Canvas, rect: RectF, ink: Int) {
    val scale = minOf(rect.width() / BOUNDS.width(), rect.height() / BOUNDS.height())
    val dx = rect.centerX() - BOUNDS.centerX() * scale
    val dy = rect.centerY() - BOUNDS.centerY() * scale
    val path = Path()
    for (values in listOf(LEFT, RIGHT)) {
      for (index in values.indices step 2) {
        val px = values[index] * scale + dx
        val py = values[index + 1] * scale + dy
        if (index == 0) path.moveTo(px, py) else path.lineTo(px, py)
      }
    }
    canvas.drawPath(path, stroke(ink, LINE_WIDTH * scale))
  }

  private fun closedEyes(canvas: Canvas, rect: RectF, ink: Int) {
    val eye = rect.width() * 0.36f
    val gap = rect.width() - eye * 2
    val path = Path()
    for (start in listOf(rect.left, rect.left + eye + gap)) {
      path.moveTo(start, rect.centerY())
      path.quadTo(start + eye / 2, rect.centerY() + rect.height() * 0.9f, start + eye, rect.centerY())
    }
    canvas.drawPath(path, stroke(ink, rect.width() * 0.09f))
  }

  private fun badge(canvas: Canvas, badge: BuddyBadge, side: Float, centerX: Float, centerY: Float) {
    val text =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = badge.labelColor
        textSize = side * 0.24f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        textAlign = Paint.Align.CENTER
      }
    val width = maxOf(text.measureText(badge.label) + side * 0.16f, side * 0.36f)
    val height = side * 0.3f
    val pill = RectF(centerX - width / 2, centerY - height / 2, centerX + width / 2, centerY + height / 2)
    canvas.drawRoundRect(pill, height / 2, height / 2, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = badge.color })
    val baseline = centerY - (text.descent() + text.ascent()) / 2
    canvas.drawText(badge.label, centerX, baseline, text)
  }

  private fun dots(canvas: Canvas, side: Float, centerX: Float, centerY: Float, ink: Int) {
    val dot = side * 0.08f
    val spacing = side * 0.05f
    val paint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ink
        alpha = (DOT_ALPHA * 255).toInt()
      }
    val start = centerX - (dot * 3 + spacing * 2) / 2 + dot / 2
    for (index in 0 until 3) canvas.drawCircle(start + index * (dot + spacing), centerY, dot / 2, paint)
  }

  private fun stroke(ink: Int, width: Float): Paint =
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = ink
      style = Paint.Style.STROKE
      strokeWidth = width
      strokeCap = Paint.Cap.ROUND
      strokeJoin = Paint.Join.ROUND
    }
}
