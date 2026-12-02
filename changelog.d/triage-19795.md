### Fixed

- OpenCode Go models no longer stay missing from the model picker after an OpenCode start. When
  OpenCode first lists only its free models and the next read of its list fails, OpenBot now tries
  the list again, and it does not move agents off their Go model because of that partial list.
