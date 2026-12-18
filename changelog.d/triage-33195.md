### Fixed

- On a Linux X11 desktop with no compositor (for example Xfce with compositing off), Computer Use no
  longer covers the whole screen in black while an agent works. These desktops cannot show see-through
  windows, so OpenBot does not draw the blue frame and its agent pointer there, as it already does for
  the agent dock.
