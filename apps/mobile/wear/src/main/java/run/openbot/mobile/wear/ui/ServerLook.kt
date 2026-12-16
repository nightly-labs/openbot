package run.openbot.mobile.wear.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Matrix
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.min
import kotlin.math.roundToInt
import run.openbot.mobile.wear.core.WatchServer

enum class ServerLogoKind {
  Squircle,
  Cercle,
  Galet,
  Capsule,
  Carre,
  Losange,
  Triangle,
  Pentagone,
  Hexagone,
  Nuage;

  val corners: List<Offset>?
    get() =
      when (this) {
        Losange -> listOf(Offset(50f, 3f), Offset(97f, 50f), Offset(50f, 97f), Offset(3f, 50f))
        Triangle -> listOf(Offset(50f, 6f), Offset(96f, 90f), Offset(4f, 90f))
        Pentagone -> listOf(Offset(50f, 4f), Offset(96f, 38f), Offset(78f, 94f), Offset(22f, 94f), Offset(4f, 38f))
        Hexagone ->
          listOf(
            Offset(50f, 3f),
            Offset(92f, 27f),
            Offset(92f, 73f),
            Offset(50f, 97f),
            Offset(8f, 73f),
            Offset(8f, 27f),
          )
        else -> null
      }

  companion object {
    fun of(name: String?): ServerLogoKind = entries.firstOrNull { it.name.equals(name, ignoreCase = true) } ?: Squircle
  }
}

private const val CLOUD_PATH =
  "M19.35,10.04C18.67,6.59 15.64,4 12,4 9.11,4 6.6,5.64 5.35,8.04 2.34,8.36 0,10.91 0,14c0,3.31 2.69,6 6,6h13c2.76,0 5,-2.24 5,-5 0,-2.64 -2.05,-4.78 -4.65,-4.96z"
private const val GALET_TURN_DEGREES = -14f
private const val OFFLINE_SATURATION = 0.35f
private const val BACKDROP_LOGO_SHARE = 0.78f
private const val ROW_LOGO_SIDE = 72

val WatchServer.logo: ServerLogoKind get() = ServerLogoKind.of(shape)

fun logoPath(kind: ServerLogoKind, side: Float): Path {
  val unit = side / 100f
  val path = Path()
  kind.corners?.let { corners ->
    corners.forEachIndexed { index, point ->
      if (index == 0) path.moveTo(point.x * unit, point.y * unit) else path.lineTo(point.x * unit, point.y * unit)
    }
    path.close()
    return path
  }
  fun box(x: Float, y: Float, width: Float, height: Float) = Rect(x * unit, y * unit, (x + width) * unit, (y + height) * unit)
  when (kind) {
    ServerLogoKind.Cercle -> path.addOval(box(4f, 4f, 92f, 92f))
    ServerLogoKind.Capsule -> path.addRoundRect(RoundRect(box(2f, 24f, 96f, 52f), CornerRadius(26f * unit)))
    ServerLogoKind.Carre -> path.addRoundRect(RoundRect(box(6f, 6f, 88f, 88f), CornerRadius(12f * unit)))
    ServerLogoKind.Galet -> {
      path.addOval(box(3f, 14f, 94f, 76f))
      val turn = Matrix()
      turn.translate(50f * unit, 52f * unit)
      turn.rotateZ(GALET_TURN_DEGREES)
      turn.translate(-50f * unit, -52f * unit)
      path.transform(turn)
    }
    ServerLogoKind.Nuage -> {
      val cloud = PathParser().parsePathString(CLOUD_PATH).toPath()
      val scale = side / 24f
      val fit = Matrix()
      fit.scale(scale, scale)
      cloud.transform(fit)
      return cloud
    }
    else -> path.addRoundRect(RoundRect(box(4f, 4f, 92f, 92f), CornerRadius(30f * unit)))
  }
  return path
}

private fun desaturated(amount: Float): ColorFilter = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(amount) })

fun DrawScope.drawServerLogo(
  kind: ServerLogoKind,
  picture: ImageBitmap?,
  brush: Brush,
  side: Float,
  topLeft: Offset,
  online: Boolean = true,
) {
  translate(topLeft.x, topLeft.y) {
    if (picture != null) {
      val scale = min(side / picture.width, side / picture.height)
      val width = (picture.width * scale).roundToInt()
      val height = (picture.height * scale).roundToInt()
      drawImage(
        image = picture,
        dstOffset = IntOffset(((side - width) / 2).roundToInt(), ((side - height) / 2).roundToInt()),
        dstSize = IntSize(width, height),
        colorFilter = if (online) null else desaturated(OFFLINE_SATURATION),
      )
      return@translate
    }
    val path = logoPath(kind, side)
    drawPath(path, brush, colorFilter = if (online) null else desaturated(OFFLINE_SATURATION))
    if (kind != ServerLogoKind.Nuage) {
      drawPath(
        path,
        brush,
        style = Stroke(width = side * 0.06f, join = StrokeJoin.Round),
        colorFilter = if (online) null else desaturated(OFFLINE_SATURATION),
      )
    }
  }
}

fun logoFill(tint: Color, side: Float, top: Float = 0f): Brush =
  Brush.verticalGradient(listOf(tint, tint.copy(alpha = 0.35f)), startY = top, endY = top + side)

@Composable
fun serverPicture(server: WatchServer): ImageBitmap? {
  val store = LocalStore.current
  val revision = LocalWatchState.current.avatarRevision
  return remember(server.picture, revision) { store.picture(server)?.asImageBitmap() }
}

@Composable
fun serverTint(server: WatchServer, accent: String): Color {
  val store = LocalStore.current
  val revision = LocalWatchState.current.avatarRevision
  return remember(server.picture, server.color, accent, revision) { Color(store.tint(server, accent)) }
}

@Composable
fun ServerBadge(server: WatchServer, tint: Color, side: Dp = 24.dp) {
  val picture = serverPicture(server)
  Box(Modifier.size(side)) {
    Canvas(Modifier.size(side)) {
      drawServerLogo(server.logo, picture, Brush.linearGradient(listOf(tint, tint)), size.minDimension, Offset.Zero, server.online)
    }
    Box(
      Modifier.align(Alignment.BottomEnd)
        .offset(2.dp, 2.dp)
        .size(8.dp)
        .border(1.5.dp, Color.Black, CircleShape)
        .background(if (server.online) WatchTones.Green else WatchTones.Muted, CircleShape),
    )
  }
}

@Composable
fun ServerBackdrop(server: WatchServer, tint: Color, page: Int = 0) {
  val picture = serverPicture(server)
  BoxWithConstraints(Modifier.fillMaxSize().background(Color.Black).clipToBounds()) {
    val width = constraints.maxWidth.toFloat()
    val height = constraints.maxHeight.toFloat()
    Canvas(Modifier.fillMaxSize()) {
      drawRect(Brush.verticalGradient(listOf(tint.copy(alpha = 0.34f), Color.Black), startY = 0f, endY = height * 0.72f))
    }
    Canvas(Modifier.fillMaxSize().alpha(0.5f)) {
      val side = width * BACKDROP_LOGO_SHARE
      val left = width - side + side * 0.3f - page * width
      val top = height - side + side * 0.26f
      drawServerLogo(server.logo, picture, logoFill(tint, side, top), side, Offset(left, top))
    }
  }
}

fun Modifier.serverRowBackdrop(server: WatchServer, tint: Color, picture: ImageBitmap?, logoSide: Float): Modifier =
  drawBehind {
    val online = server.online
    val shown = if (online) tint else tint.desaturate()
    drawRect(Color(0xFF212121))
    drawRect(Brush.horizontalGradient(listOf(shown.copy(alpha = 0.45f), shown.copy(alpha = 0.12f))))
    val left = size.width - logoSide + logoSide * 0.3f
    val top = (size.height - logoSide) / 2 + logoSide * 0.2f
    drawContext.canvas.saveLayer(Rect(Offset.Zero, size), Paint().apply { alpha = 0.4f })
    drawServerLogo(server.logo, picture, logoFill(shown, logoSide, top), logoSide, Offset(left, top), online)
    drawContext.canvas.restore()
  }

private fun Color.desaturate(): Color {
  val gray = 0.2126f * red + 0.7152f * green + 0.0722f * blue
  return Color(
    red = gray + (red - gray) * OFFLINE_SATURATION,
    green = gray + (green - gray) * OFFLINE_SATURATION,
    blue = gray + (blue - gray) * OFFLINE_SATURATION,
    alpha = alpha,
  )
}

val ServerRowLogoSide: Dp = ROW_LOGO_SIDE.dp
