### Fixed

- On a Linux Wayland desktop such as Hyprland, Sway or KDE Plasma, the agent cursor now shows again where
  an agent clicks or scrolls in another app, also when OpenBot runs as a native Wayland app. No window frame
  shows there, and the cursor can show in desktop screenshots. On a Wayland desktop that cannot show the
  cursor, such as GNOME, the agent tells you so when you ask to see it.
