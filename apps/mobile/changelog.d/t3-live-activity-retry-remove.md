### Fixed

- After you move your Live Activity to a different server, the app now tries again to stop the
  updates from the old server until that server confirms it. Before, when the first try failed, both
  servers could send updates, and the Live Activity could update two times as often.
