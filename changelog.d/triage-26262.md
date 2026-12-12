### Fixed

- After an agent signs in with a saved password on a web app that does not load a new page, such
  as a company picker on the same address, the agent can again click items by their text and wait
  for text. Before, these actions stayed refused until the tab loaded a new page, so the agent got
  stuck. OpenBot still refuses them while the page shows the password, and screenshots and page
  scripts stay off as before. On a joined server, the server must also be on the new version.
