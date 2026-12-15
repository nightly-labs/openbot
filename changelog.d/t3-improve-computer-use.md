### Added

- When two or more agents use Computer Use at the same time, each window rim and cursor shows in the
  agent's color, and the cursor or the window rim shows the agent's name.
- The agent cursor now also shows when an agent clicks or types into a field or button of an app,
  not only when it clicks at a point on the screen.

### Changed

- The Computer Use agent cursor now looks the same as the agent cursor when you select part of the
  screen to ask about it, and it always shows the agent's name and color.
- Computer Use now uses cua-driver 0.73.7. Screenshots of a sleeping display, small dialog windows,
  typing into native text fields and apps that Computer Use opens work more reliably.
- The Computer Use window rim is now only a soft glow in the agent's color, with no sharp line at
  the window edge.

### Fixed

- An agent in a side thread no longer reports that Computer Use is broken. Computer Use works only
  in the agent's own chat, and the agent now says so. Before, it told you to check the Computer Use
  settings.
- When two agents type into the same app at the same time, the second one now waits for the first.
  Before, Computer Use refused it as busy, and the agent had to try again.
- When a Claude agent loads more tools, its step no longer says "Searching for current information…".
- The Computer Use agent cursor now moves more naturally. It turns without a stop when the agent
  clicks somewhere new during a move, it moves with a window that you drag, it fades out and in, and
  it shows a small ring where it clicks. It no longer draws over your windows that cover the window
  that the agent works in, and the ring now shows for each click, also a second click at the same
  place.
- Agents now leave your windows where they are while they use Computer Use. They work on a window in
  the background and do not bring it to the front unless the task needs it.
- The Computer Use window rim and cursor use less CPU while nothing on the screen changes.
