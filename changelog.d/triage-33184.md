### Fixed

- On Windows, a slow check of a downloaded update no longer shows "The update download stopped.
  Check the internet connection". OpenBot now waits up to 5 minutes after the last byte. When the
  check does not finish in that time, it says so, and **Retry download** waits for the same
  download again. When the check finishes later, the update becomes ready to install.
