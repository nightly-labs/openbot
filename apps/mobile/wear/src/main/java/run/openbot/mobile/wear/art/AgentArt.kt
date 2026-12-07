package run.openbot.mobile.wear.art

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import androidx.core.graphics.createBitmap
import androidx.core.graphics.withSave
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.Locale
import run.openbot.mobile.wear.core.WatchAvatarFiles
import run.openbot.mobile.wear.core.WatchColors
import run.openbot.mobile.wear.data.ComplicationAgent

object AgentArt {
  private const val PICTURE_SCALE = 1.25f
  private const val INITIAL_SCALE = 0.45f
  private const val PNG_QUALITY = 100
  private const val PEEK_ROTATION = -8f
  private const val BADGE_CENTER = 0.2f
  private const val BADGE_RADIUS = 0.17f
  private const val BADGE_TEXT = 1.15f
  private const val BADGE_TEXT_SMALL = 0.85f
  private const val BADGE_LIMIT = 99
  private val CARD_STOPS = floatArrayOf(0f, 0.45f, 1f)
  private val CARD_ALPHAS = floatArrayOf(0.62f, 0.46f, 0.3f)
  private const val BUDDY_ALPHA = 0.35f

  fun picture(agent: ComplicationAgent, side: Int): Bitmap {
    val square = square(agent, side)
    val output = createBitmap(side, side)
    val size = side.toFloat()
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = BitmapShader(square, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) }
    Canvas(output).drawCircle(size / 2, size / 2, size / 2, paint)
    square.recycle()
    return output
  }

  fun peek(agent: ComplicationAgent, side: Int, visible: Float): Bitmap {
    val margin = side * 0.08f
    val width = (margin + side * visible).toInt().coerceAtLeast(1)
    val height = (side + margin * 2).toInt()
    val output = createBitmap(width, height)
    val picture = picture(agent, side)
    Canvas(output).withSave {
      rotate(PEEK_ROTATION, margin + side / 2f, height / 2f)
      drawBitmap(picture, margin, margin, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
      if (agent.isUnread) drawUnreadBadge(this, agent.unread, margin + side * BADGE_CENTER, margin + side * BADGE_CENTER, side * BADGE_RADIUS)
    }
    picture.recycle()
    return output
  }

  private fun drawUnreadBadge(canvas: Canvas, count: Int, x: Float, y: Float, radius: Float) {
    val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = WatchColors.BLUE }
    canvas.drawCircle(x, y, radius, fill)
    val label = if (count > BADGE_LIMIT) "$BADGE_LIMIT+" else count.toString()
    val text =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        textAlign = Paint.Align.CENTER
        textSize = radius * if (label.length > 2) BADGE_TEXT_SMALL else BADGE_TEXT
      }
    canvas.drawText(label, x, y - (text.descent() + text.ascent()) / 2f, text)
  }

  fun cardBackground(color: String?, width: Int, height: Int): Bitmap {
    val output = createBitmap(width, height)
    val canvas = Canvas(output)
    val tint = WatchColors.parse(color)
    val paint = Paint()
    canvas.drawColor(Color.BLACK)
    if (tint != null) {
      val colors = IntArray(CARD_ALPHAS.size) { withAlpha(tint, CARD_ALPHAS[it]) }
      paint.shader = LinearGradient(0f, 0f, 0f, height.toFloat(), colors, CARD_STOPS, Shader.TileMode.CLAMP)
    } else {
      paint.shader =
        LinearGradient(0f, 0f, 0f, height.toFloat(), withAlpha(BuddyArt.BOTTOM, BUDDY_ALPHA), Color.BLACK, Shader.TileMode.CLAMP)
    }
    canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), paint)
    return output
  }

  private fun withAlpha(color: Int, alpha: Float): Int = Color.argb((alpha * 255).toInt(), Color.red(color), Color.green(color), Color.blue(color))

  private fun square(agent: ComplicationAgent, side: Int): Bitmap {
    val output = createBitmap(side, side)
    val canvas = Canvas(output)
    val size = side.toFloat()
    val source = file(agent)?.let { decode(it, side) }
    if (source != null) {
      val crop = minOf(source.width, source.height) / PICTURE_SCALE
      val left = (source.width - crop) / 2
      val top = (source.height - crop) / 2
      canvas.drawBitmap(
        source,
        Rect(left.toInt(), top.toInt(), (left + crop).toInt(), (top + crop).toInt()),
        RectF(0f, 0f, size, size),
        Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG),
      )
      source.recycle()
    } else {
      canvas.drawColor(WatchColors.parse(agent.color) ?: BuddyArt.BOTTOM)
      val text =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
          color = Color.WHITE
          textSize = size * INITIAL_SCALE
          typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
          textAlign = Paint.Align.CENTER
        }
      canvas.drawText(initial(agent.name), size / 2, size / 2 - (text.descent() + text.ascent()) / 2, text)
    }
    return output
  }

  fun fingerprint(agent: ComplicationAgent): String {
    val file = file(agent)
    val parts = listOf(agent.picture.orEmpty(), file?.length() ?: 0L, file?.lastModified() ?: 0L, agent.color, initial(agent.name), if (agent.isUnread) agent.unread else 0)
    return Integer.toHexString(parts.hashCode())
  }

  fun png(bitmap: Bitmap): ByteArray =
    ByteArrayOutputStream().use { stream ->
      bitmap.compress(Bitmap.CompressFormat.PNG, PNG_QUALITY, stream)
      stream.toByteArray()
    }

  private fun file(agent: ComplicationAgent): File? = agent.picture?.let(WatchAvatarFiles::file)?.takeIf { it.isFile }

  private fun initial(name: String): String {
    val trimmed = name.trim()
    if (trimmed.isEmpty()) return ""
    return String(Character.toChars(trimmed.codePointAt(0))).uppercase(Locale.getDefault())
  }

  private fun decode(file: File, side: Int): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.path, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
    var sample = 1
    while (minOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= side) sample *= 2
    return BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample })
  }
}
