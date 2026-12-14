### Fixed

- In a voice conversation with the local Whisper large-v3 turbo model, OpenBot no longer sends a message
  that is only one letter or syllable repeated many times, such as "ეეეე…". This can happen when
  Whisper does not understand the speech, for example Georgian speech. OpenBot now sends nothing and
  tells you that it could not understand the recording. A "Voice settings" button opens the dictation
  settings, where you can check the language and the speech recognition model. Dictation shows the same
  message. In a long recording, OpenBot keeps the parts that it understood. A video transcript skips
  such a part, continues, and says that some speech could not be understood. In the web client, the
  message tells you that an owner or an admin of the server can choose another model. Groq Whisper does
  not change. The server must also be on this version for the web client and for videos that an agent
  on the server reads.
