### Fixed

- On a Linux Wayland desktop, also when OpenBot runs through XWayland, "Ask about the screen" and agent
  screen captures no longer open the system screen sharing dialog each time. OpenBot now asks the
  desktop for a screenshot, so GNOME asks one time for permission. When the desktop has no screenshot
  service, does not take the screenshot, or the screen layout is unclear, OpenBot uses the screen
  sharing dialog as before. When that also fails after a refusal, OpenBot tells you where to allow
  screenshots.
