### Fixed

- When the Chrome extension cannot connect to api.openbot.run, its sign-in screen now shows a small
  notice above the form. Before, it showed only "Failed to fetch", or "Service unavailable" with
  "Check that the API is running". When the browser does not let the extension access
  api.openbot.run, the notice says "Chrome blocks OpenBot" and has an "Allow" button. Accept the
  browser prompt, and the extension tries again. When the network blocks api.openbot.run, the notice
  says "Cannot reach OpenBot" and has "Try again". Click the title to see what to check.
