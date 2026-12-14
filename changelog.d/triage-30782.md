### Fixed

- In a voice conversation with the local Whisper large-v3 turbo model, OpenBot no longer sends a message
  that is only one letter or syllable repeated many times, such as "ეეეე…". This can happen when
  Whisper does not understand the speech, for example in Georgian. OpenBot now sends nothing, tells
  you that it could not understand the recording, and shows a "Choose language" button that opens the
  dictation language setting. Dictation shows the same message. In a long recording, OpenBot keeps the
  parts that it understood. A video transcript skips such a part, continues, and says that some speech
  could not be understood. Groq Whisper does not change. If you dictate on a joined server, the
  server must also be on this version.
