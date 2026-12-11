### Fixed

- A routine that is turned off no longer sends many old runs to the chat when OpenBot starts. When
  OpenBot cannot send a routine run, the run now shows as failed with a plain reason, and the
  routine runs again at its next time. At start, a routine run that was made but not sent follows
  the routine's "If OpenBot was closed at the scheduled time" setting: with "Run once when OpenBot
  opens", only the newest run is sent, one time, with the routine's current instruction; with "Skip
  this run", or when a repeating routine is off, the old runs are cancelled.
