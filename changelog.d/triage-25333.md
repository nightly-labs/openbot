### Fixed

- A provider that starts slowly, for example Gemini on a busy computer, now stays in the model picker
  as "Connecting" while OpenBot waits to start it again. Before, it disappeared from the picker after
  each slow start and came back when the next start began.
