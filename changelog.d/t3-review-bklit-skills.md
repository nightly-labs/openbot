### Added

- Refresh one Dashboard card from its header. The host runs the saved update command or returns the last saved value. Refresh does not call an agent. Update a joined server to use this button.
- Move the pointer across a small chart on a Dashboard number card to see each date and value. You can also use the arrow keys. Ask an agent to add an area, a line or bars to the card. Update a joined server to add dates and units.
- Ask an agent to show how each item changed a balance, compare ranges with box plots, or put bars and a line on one chart. Agents can also show goals, events and forecasts in chat and on the Dashboard. On a joined server, update the server to give agents the new chart instructions.
- Select part of a long chart to see it in detail. Select Show all to return to the full period.
- Select Data table in a Dashboard card or Markdown report to read values, goals and forecasts. Long tables show 50 rows per page. When you return to the chart, it keeps the selected range.

### Changed

- An agent now gives each new Dashboard card an update command, so Refresh can read the source again. When there is no live source, the agent saves the values in a file in its workspace and reads that file. When an agent changes a card that has no command, OpenBot tells it to add one. The command is small and does not call a model, so an update uses no tokens. When an update needs a model, the agent makes a routine that writes the file in the background, and the card reads that file.
- Charts in chat, on the Dashboard and in published reports now start with indigo and gold. The colors adjust to light and dark mode. A thin border separates a line from the bars it crosses.
- Each Dashboard card shows its own update time. Move the pointer over the title or use Tab to see the time, agent and original request. The refresh and warning icons also show the time. The Cards tab shows the number of cards.
- Dashboard reports now use the same backgrounds, borders and spacing as Cards. Each number has its label above it.

### Fixed

- Large Dashboards open faster. Cards fit narrow windows and keep their saved size when you widen the window.
- The refresh icon and warning on a Dashboard card stay in place when the card controls appear.
- Cards with four numbers use less space between columns in narrow windows to keep more digits visible.
- Opening a chat no longer loads Dashboard cards to decide which buttons to show on the page rail.
- Escape closes the More menu after you pin or unpin Dashboard, even when the pointer is over another page button.
- Bar charts show more category names when one name is much longer than the others.
- In the chart legend, a filled dot now shows a visible series. An empty dot shows a hidden series.
- The first and last values in line and area charts no longer fade into the background.
- In a published pie chart, a category with a zero value no longer changes the colors of the next slices.
- A timeline no longer scrolls the Dashboard away from the first card when it opens.
- The window could stop responding when you opened or resized the Dashboard after viewing charts in chat. You can now return to the same chart in the chat.
