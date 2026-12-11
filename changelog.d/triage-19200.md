### Fixed

- Dictation with Whisper large-v3 turbo no longer fills the message with one repeated syllable, such as
  "อา อา อา", when you speak English words or "ah" sounds while the dictation language is set to a
  different language, such as Thai. When this happens, OpenBot now finds the language again for that
  part of the recording and writes what you said. If it still cannot, it keeps only one copy of the
  repeated syllable. If you dictate on a joined server, the server must also be on this version.
