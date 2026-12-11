### Added

- Dashboard pages. Ask an agent to make a page, such as "Make a Dashboard page of what needs me
  today". A page is one Markdown document with number tiles, charts, tables, lists and buttons. Each
  page has its own tab above the cards.
- Ask a question about a page in the box at the bottom of the page. To change one part, click it
  first. The agent gets the part with your request and writes the page again.
- Select a button to mark a choice. Select it again to clear it. Select Send to give the agent
  your choices, comments and question together. You can change tabs and return to your draft.
  A message from an HTML page also waits for you to select Send.
- A page can refresh on a schedule through a routine. The page shows when the next update is.
- An agent can also write a Dashboard page as an HTML page, for example an interactive chart. Select
  text in it to ask the agent about that text.
- Owners and admins can select Publish to the web on a signed-in server with a free site slot.
  Anyone with the link can see an unprotected page. Buttons on a public report show the choices
  only. Charts that do not fit show as tables.
- The public copy stays the same when an agent edits the page. Select Update public page to send
  the new version. The link expires 30 days after the last upload. Members who can change the
  page can select Stop publishing. If removal fails, the private page stays available for a retry.
- A public Dashboard page looks like a report. The key numbers show in one band at the top, and the
  sections show as cards below them. Under the title, the page shows the date of its last change and
  its sources, in the language of the server. The bar above the page shows the OpenBot logo, the page
  title, Open in new tab and Made with OpenBot. Buttons at the end of a line show on the right of
  the text, and move together under it when the line is too narrow. A line of only buttons joins the
  line above it. A wide table scrolls in its card. Arabic and Hebrew pages show from right to left.
  If you published a report in the preview version, select Update public page once to restore the
  report at its original link.
- When an agent makes or changes a Dashboard page, a card for the page shows in the chat. Select Open
  to see the page in the Dashboard. An agent can also show a card for a page that it did not change.
  When the page was deleted, the Dashboard tells you so.
- When an agent names a Dashboard page in a reply, the name shows as a chip. Select the chip to open
  the page in the Dashboard. The preview of the chat in the list also shows the page name. The agent
  gives a web link only for a published page, and only when you ask for it.
- An owner or admin can ask an agent in a direct OpenBot chat to publish its own page.
  A scheduled update changes only the private page. Your approval settings apply when the agent
  publishes, stops publication or deletes a page.
- Set a password in the page options to encrypt the public copy before upload. Changing or
  removing the password also uploads the current page. The link stays the same. It can still
  contain words from an earlier public title.
- Give each Dashboard page its own icon. Select Icon in the page options. The icon shows in the page
  tab and in the list of pages. An agent gives each page that it makes the icon that fits its topic.
- Dashboard pages work on joined servers and in the web client. The server must also be on this
  version.

### Changed

- The Dashboard shows a summary line above the cards. It gives the number of cards, the agents that made them
  and the time of the last update. Each card shows its agent and when its data changed. The request
  that made the card shows when you hold the pointer on that line. Before, each card showed the full
  request under its title.
- Number cards on the Dashboard show the number larger. The move and options buttons of a card show
  only when you hold the pointer on the card.
- An empty Dashboard shows example requests that you can give to an agent.
- Stop publishing asks you to confirm first, because the public link stops working for all people
  who have it.
- The Dashboard is pinned on the left rail by default. To remove it, open More on the rail and select
  the pin next to Dashboard.

### Fixed

- While an agent reply streams in, a link, a button or a Dashboard page chip shows only when it is
  complete. Before, the start of the link, such as "[Weekly", showed for a moment.
- Show the full bar names in a horizontal bar chart when they are in Korean, Chinese or Japanese.
  Before, the start of each name was cut off.
- Fit the total in the center of a pie chart. Before, a long total with a unit, such as
  "15,344.2 M tokens", went outside the ring. Now the unit shows on its own line.
- Fit the legend of a pie chart in its Dashboard card. Before, the last rows of a long legend were
  cut off.
- Space the names under a line or bar chart evenly, and show all of them when they fit. Before, a
  chart of 5 days could skip the middle day.
- The Workflows tab row looks the same as the tab rows of the Dashboard and the chat. Before, a
  single workflow tab had no icon, it was lower than the other tabs, and its "+" button had a
  brighter color and a rounder hover box. A single Dashboard page tab also shows its icon now.
