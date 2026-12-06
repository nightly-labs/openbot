### Fixed

- When the live view of a page on a joined server cannot start, for example during a browser takeover,
  it no longer shows "The host stream socket failed.". It shows "The live view of this page failed."
  and a **Try again** button that opens the live view again. The server log now records the cause.
