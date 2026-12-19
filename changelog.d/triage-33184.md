### Fixed

- A slow step after the last byte of an update download, such as the signature check on Windows,
  no longer shows "The update download stopped. Check the internet connection". OpenBot now waits
  up to 5 minutes for this step. When it does not finish in that time, OpenBot says so, and
  **Retry download** waits for the same download again. When the step finishes later, the update
  becomes ready to install.
