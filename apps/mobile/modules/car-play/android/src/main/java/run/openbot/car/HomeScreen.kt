package run.openbot.car

import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.constraints.ConstraintManager
import androidx.car.app.model.Action
import androidx.car.app.model.CarColor
import androidx.car.app.model.Header
import androidx.car.app.model.CarIcon
import androidx.car.app.model.ItemList
import androidx.car.app.model.ListTemplate
import androidx.car.app.model.MessageTemplate
import androidx.car.app.model.Row
import androidx.car.app.model.SectionedItemList
import androidx.car.app.model.Tab
import androidx.car.app.model.TabContents
import androidx.car.app.model.TabTemplate
import androidx.car.app.model.Template
import androidx.core.graphics.drawable.IconCompat

private const val APP_NAME = "OpenBot"
private const val AGENTS_TAB = "agents"
private const val CHANNELS_TAB = "channels"
private const val WORKFLOWS_TAB = "workflows"
private const val ROW_LIMIT = 12

internal class HomeScreen(carContext: CarContext) : Screen(carContext) {
  private var activeTab = AGENTS_TAB

  override fun onGetTemplate(): Template {
    val snapshot = CarHost.snapshot
      ?: return MessageTemplate.Builder(APP_NAME).setHeader(header()).setLoading(true).build()
    if (snapshot.state != "ready") {
      val text = (snapshot.labels.emptyTitle.take(1) + snapshot.labels.emptyDetail.take(1)).joinToString(" ")
      return MessageTemplate.Builder(text.ifEmpty { APP_NAME }).setHeader(header()).build()
    }
    val labels = snapshot.labels
    val builder = TabTemplate.Builder(object : TabTemplate.TabCallback {
      override fun onTabSelected(tabContentId: String) {
        activeTab = tabContentId
        invalidate()
      }
    }).setHeaderAction(Action.APP_ICON)
    listOf(
      Triple(AGENTS_TAB, labels.agents, R.drawable.openbot_car_agents),
      Triple(CHANNELS_TAB, labels.channels, R.drawable.openbot_car_channels),
      Triple(WORKFLOWS_TAB, labels.workflows, R.drawable.openbot_car_workflows),
    ).forEach { (id, title, icon) ->
      builder.addTab(Tab.Builder().setContentId(id).setTitle(title).setIcon(tabIcon(icon)).build())
    }
    val content = when (activeTab) {
      CHANNELS_TAB -> rows(snapshot.channels, snapshot.scope, labels.channelsEmpty.firstOrNull())
      WORKFLOWS_TAB -> rows(
        snapshot.workflows,
        snapshot.scope,
        (labels.workflowsEmpty.take(1) + labels.workflowsDetail.take(1)).joinToString(" "),
      )
      else -> agents(snapshot)
    }
    return builder.setActiveTabContentId(activeTab).setTabContents(TabContents.Builder(content).build()).build()
  }

  private fun header(): Header = Header.Builder().setTitle(APP_NAME).setStartHeaderAction(Action.APP_ICON).build()

  private fun limit(): Int {
    val manager = carContext.getCarService(ConstraintManager::class.java)
    return minOf(ROW_LIMIT, manager.getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_LIST))
  }

  private fun tabIcon(resource: Int): CarIcon =
    CarIcon.Builder(IconCompat.createWithResource(carContext, resource)).setTint(CarColor.DEFAULT).build()

  private fun agents(snapshot: CarSnapshot): Template {
    var left = limit()
    val builder = ListTemplate.Builder()
    var sections = 0
    snapshot.server?.let { server ->
      val list = ItemList.Builder().addItem(row(server) { CarHost.openServers() }).build()
      builder.addSectionedList(SectionedItemList.create(list, snapshot.labels.servers))
      sections += 1
      left -= 1
    }
    for (section in snapshot.agentSections) {
      val shown = section.rows.take(maxOf(0, left))
      if (shown.isEmpty()) continue
      left -= shown.size
      val list = ItemList.Builder()
      shown.forEach { list.addItem(row(it) { open(it) }) }
      builder.addSectionedList(SectionedItemList.create(list.build(), section.header ?: snapshot.labels.agents))
      sections += 1
    }
    if (sections > 0) return builder.build()
    val empty = (snapshot.labels.emptyTitle.take(1) + snapshot.labels.emptyDetail.take(1)).joinToString(" ")
    return builder.setSingleList(ItemList.Builder().setNoItemsMessage(empty.ifEmpty { APP_NAME }).build()).build()
  }

  private fun rows(items: List<CarRow>, scope: String?, empty: String?): Template {
    val list = ItemList.Builder()
    items.take(limit()).forEach { list.addItem(row(it) { open(it) }) }
    if (items.isEmpty()) list.setNoItemsMessage(empty?.ifEmpty { null } ?: APP_NAME)
    val builder = ListTemplate.Builder()
    if (scope != null && items.isNotEmpty()) {
      builder.addSectionedList(SectionedItemList.create(list.build(), scope))
    } else {
      builder.setSingleList(list.build())
    }
    return builder.build()
  }

  private fun open(item: CarRow) {
    CarHost.send(mapOf("type" to "row", "command" to item.command))
  }

  private fun row(item: CarRow, onClick: () -> Unit): Row {
    val builder = Row.Builder().setTitle(item.title)
    item.detail?.takeIf { it.isNotEmpty() }?.let { builder.addText(it) }
    CarHost.icon(item.picture, item.symbol)?.let { builder.setImage(it) }
    builder.setOnClickListener { onClick() }
    return builder.build()
  }
}
