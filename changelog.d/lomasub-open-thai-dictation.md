### Added

- Dictation: you can select Lomasub Open, a speech model for Thai, in Settings > Voice. It recognizes
  Thai only. Its download is 299 MB, and it is smaller and faster than Whisper large-v3 turbo. In the
  [Lomasub Open benchmark](https://huggingface.co/lomasub/lomasub-open), it made the fewest errors of
  the 12 open Thai models that were tested on TVSpeech and GigaSpeech2, and 3 to 4 times fewer errors
  than Whisper large-v3 turbo. A server admin can also select it as the speech model of a joined
  server. The server must also be on this version.

### Changed

- On a computer that uses Thai, Lomasub Open is now the dictation model when you did not select a
  model in Settings > Voice. Before, it was Whisper large-v3 turbo. OpenBot downloads Lomasub Open at
  your next dictation.
