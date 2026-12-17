### Fixed

- Dictation and voice conversations with the local Whisper large-v3 turbo model no longer put a
  repeated phrase into your message, such as "NEGKAWA BORIHAN KONG RING, NEGKAWA BORIHAN KONG RING, …".
  This can happen when Whisper does not know the language, for example Lao. OpenBot now tells you that
  it could not understand the recording, as it already did for longer repeats. A video transcript skips
  such a part. A joined server must also be on this version.
