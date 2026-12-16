package run.openbot.car

import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.model.Action
import androidx.car.app.model.Header
import androidx.car.app.model.ItemList
import androidx.car.app.model.ListTemplate
import androidx.car.app.model.Row
import androidx.car.app.model.Template
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner

internal class ServerListScreen(carContext: CarContext) : Screen(carContext) {
  init {
    lifecycle.addObserver(object : DefaultLifecycleObserver {
      override fun onDestroy(owner: LifecycleOwner) {
        CarHost.serversClosed(this@ServerListScreen)
      }
    })
  }

  override fun onGetTemplate(): Template {
    val snapshot = CarHost.snapshot
    val list = ItemList.Builder()
    snapshot?.servers?.forEach { server ->
      val row = Row.Builder().setTitle(server.title)
      server.detail?.takeIf { it.isNotEmpty() }?.let { row.addText(it) }
      CarHost.icon(server.picture, server.symbol)?.let { row.setImage(it) }
      row.setOnClickListener {
        CarHost.send(mapOf("type" to "row", "command" to server.command))
        screenManager.pop()
      }
      list.addItem(row.build())
    }
    val header = Header.Builder().setStartHeaderAction(Action.BACK)
    snapshot?.labels?.servers?.let { header.setTitle(it) }
    return ListTemplate.Builder().setHeader(header.build()).setSingleList(list.build()).build()
  }
}
