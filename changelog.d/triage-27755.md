### Fixed

- On Windows, the agent dock sets the keyboard state of its window only when a chat or a menu opens
  or closes, not on each pointer move. This can stop the dock chat from closing by itself right
  after you open it. A click on another app still closes a chat that is not pinned.
