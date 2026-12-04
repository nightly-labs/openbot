### Fixed

- On Hyprland, OpenBot no longer leaves an empty window with a border on the screen when you close
  its window to the background. That window also no longer takes the keyboard focus. OpenBot keeps
  agent browser pages drawn in this small window while the main window is hidden. On Hyprland,
  OpenBot now removes the border, shadow, blur and focus of this window and makes it 1x1 px. The
  window on the same workspace that had the focus gets it back.
