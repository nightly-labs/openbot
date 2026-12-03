### Fixed

- A provider download or update (for example Cursor or ChatGPT) now tries to connect again 2 more times when the
  connection does not open. Before, one slow or lost connection stopped the update at once and showed the web
  address with a technical error. When all tries fail, the provider now shows "A runtime file did not download.
  Check the internet connection, then try again." with **Retry**.
