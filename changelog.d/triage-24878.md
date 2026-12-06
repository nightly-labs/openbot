### Fixed

- On a Linux desktop that cannot show see-through windows (X11 with no compositor, for example XFCE with display compositing off), the Dynamic Island no longer shows. Before, it showed as a black rectangle at the top of the screen, with black blocks around it when it grew and shrank. Settings > Dynamic Island now says why, and tells you to turn on desktop effects (a compositor) and restart OpenBot. The Agent dock already moved into the OpenBot window in this case.
