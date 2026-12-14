### Added

- In a voice conversation, OpenBot can send your recording together with its transcript to a model
  that can hear audio. The model hears your voice, so it can correct errors in the transcript. When
  the transcription fails, OpenBot sends only the recording.
- To turn this on, open Server settings > Providers, open the provider, and turn on "Send voice as
  audio". It is off by default. The switch shows only for a provider that has a model that can hear
  audio: ChatGPT (GPT-6.3 Astra) and Gemini.
- This also works with an agent on a joined server, on the desktop app and in the web client. An
  admin of the server sets the switch. The server must also be on the new version.
