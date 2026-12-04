### Fixed

- Open OpenBot from `openbot://` invitation links on Linux. Before, the app could not register the
  links when it ran from an extracted AppImage, on XFCE, or with the standard `xdg-utils` 1.2, so a
  click on an invitation link did nothing and each start logged a warning.
