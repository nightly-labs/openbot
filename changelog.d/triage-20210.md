### Fixed

- When the Chrome extension cannot connect to api.openbot.run, its sign-in screen now says so in plain
  words and tells you what to check. Before, it showed only "Failed to fetch", or "Service unavailable"
  with "Check that the API is running". When the browser does not let the extension access
  api.openbot.run, the screen now shows "Allow access to api.openbot.run". Accept the browser prompt,
  and the extension tries again.
