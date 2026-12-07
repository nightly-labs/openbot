### Fixed

- A Node.js warning from a provider no longer shows as the provider's last error. Before, a warning
  that did not stop Pi, such as "(Use `node --trace-warnings ...` to show where the warning was
  created)", showed after "Last error" in Server settings > Providers while Pi worked. OpenBot now
  writes these warnings only to its log.
