### Fixed

- Ask about the screen now works on a Linux Wayland desktop with more than one monitor, such as
  Hyprland, when the monitor under the pointer has a different shape from the other monitors.
  Before, it always failed with "The screen capture failed. Try again." When OpenBot cannot tell
  which monitor the system captured, it now says so, and suggests that you attach a screenshot to
  the chat instead.
