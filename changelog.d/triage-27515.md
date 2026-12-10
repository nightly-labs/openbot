### Fixed

- On Linux, when OpenBot runs as an AppImage and your shell is zsh, Python and other programs that
  an agent starts get their correct name again. Before, Python gave the AppImage as its own path, so
  a test that started Python again started a second OpenBot and failed with no output.
