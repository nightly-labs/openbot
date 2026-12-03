package run.openbot.car

import androidx.activity.OnBackPressedCallback
import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.model.Action
import androidx.car.app.model.Header
import androidx.car.app.model.ItemList
import androidx.car.app.model.ListTemplate
import androidx.car.app.model.Row
import androidx.car.app.model.SectionedItemList
import androidx.car.app.model.Template

internal class OptionsScreen(
  carContext: CarContext,
  val session: String,
  private val name: String,
  private val sheet: CarSheet,
) : Screen(carContext) {
  val sheetId: String
    get() = sheet.id

  init {
    carContext.onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        CarHost.optionsBack(this@OptionsScreen)
      }
    })
  }

  override fun onGetTemplate(): Template {
    val list = ItemList.Builder()
    sheet.options.forEach { option ->
      list.addItem(
        Row.Builder()
          .setTitle(option.title)
          .setOnClickListener { CarHost.optionChosen(this, option.id) }
          .build(),
      )
    }
    val header = Header.Builder()
      .setTitle(sheet.title?.ifEmpty { null } ?: name)
      .setStartHeaderAction(Action.BACK)
      .build()
    val builder = ListTemplate.Builder().setHeader(header)
    val question = sheet.message?.ifEmpty { null }
    if (question != null) {
      builder.addSectionedList(SectionedItemList.create(list.build(), question))
    } else {
      builder.setSingleList(list.build())
    }
    return builder.build()
  }
}
