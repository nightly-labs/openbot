### Fixed

- Show a plain message when Google limits Gmail, Google Drive, Google Docs, Google Sheets, Google
  Slides or Google Calendar for a while. Before, the agent showed Google's technical quota text with
  a project number. Now it says that Google limited the app for now and that you can try again later.

### Changed

- Give each Google account that uses the OpenBot Google sign-in a fair daily limit for each Google
  app, so that one very busy agent or routine does not stop the app for other people. Normal use
  does not reach it. When an account reaches it, the agent says so, and the app works again the
  next day. The limit also counts the calls made before a restart of OpenBot. An account that signs
  in with its own Google sign-in app has no OpenBot limit.
- Agents use fewer Gmail searches, which are the most expensive Gmail calls, so the daily limits
  last longer.
