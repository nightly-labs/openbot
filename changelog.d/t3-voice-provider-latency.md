### Fixed

- Dictation with a local model that shows live text, such as Parakeet, now ends sooner after you stop
  a long recording. Before, each live text update read the full recording again, and Stop waited for
  that update and then read the full recording one more time. Now the live text keeps the finished
  parts and reads only the new audio, so the wait after Stop stays short also for a long recording.
  This also applies to the desktop app on a joined server.
