### Fixed

- On Windows, when Computer Use cannot click because Windows has no active window (for example, the
  Remote Desktop window is minimized or closed, or Windows is locked), the agent now stops and tells
  you to keep the Remote Desktop window open and Windows unlocked, then try again. Before, the agent
  tried again and could report a bug.
