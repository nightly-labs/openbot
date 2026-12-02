### Added

- On iPhone, the new Talk to Agent shortcut starts a voice conversation with the agent that you
  chose in Settings > Shortcuts. You can put it on the Action Button. The app does not open: the
  Dynamic Island and the Lock Screen show the conversation. It uses your chosen speech recognition
  and reply voice. When you have not chosen an agent yet, it opens OpenBot on Settings > Shortcuts.
  This needs iOS 26 and the new app version from the App Store.
- The List Agents shortcut has a waveform button next to each agent. It starts a voice
  conversation with that agent in the same way.
- Whisper large-v3 turbo is a new speech recognition model on the phone, as on the desktop: about 100
  languages and high accuracy, but slow and 1.3 GB. It needs a phone with 8 GB of memory or more and
  the new app version from the App Store or Google Play.
- New speech recognition models: Parakeet Ultra (fewer errors than Parakeet v3 in the same 25
  European languages), Zipformer Thai (small and fast, Thai only) and SenseVoice Small (fast, for
  Chinese, Cantonese, Japanese, Korean and English) run on the phone. Groq Whisper large-v3 turbo runs
  in the cloud with your own Groq API key. They need the new app version from the App Store or Google
  Play.
- In a voice conversation, you can interrupt the agent: speak while it replies, and it stops and
  listens to you. A short sound does not stop the reply. Turn it off in Settings > Voice >
  Interrupt by speaking. This needs the new app version from the App Store or Google Play.
- In a voice conversation, a Send button shows while the agent hears you. Tap it to send what you
  said at once, for example when people near you talk as loud as you and the pause never comes.
- A short xylophone sound plays when a voice conversation starts and when you end it. Turn it off
  in Settings > Voice > Start and end sounds.
- Only my voice, in Settings > Voice: record your voice once, and a voice conversation then listens
  only to you. A TV or people near you no longer keep it listening or go into your message. The
  voice model (28 MB) downloads in Settings, and your voice profile stays only on the phone. This
  needs the new app version from the App Store or Google Play.

### Changed

- A voice conversation now listens to your voice and not to the room. People who talk farther from
  the phone no longer keep the conversation listening, and their words stay out of your message.
  On Android this needs a speech recognition model other than the phone's own recognizer. On
  iPhone, the echo canceller and the noise filter of iOS also run during the conversation.
- Settings > Voice is one page with no tabs. Speech recognition and Reply voice open a model list
  with search and a filter (all models, on the phone, cloud). Each model shows a short description,
  a grade for each of your languages, its speed and its size. You can download, stop, use and
  remove models there. Set your languages in the new Preferred languages setting: the models that
  know them well show first, as suggested. The grades are OpenBot's estimates.
- The API keys of ElevenLabs and Groq and the voice server are set up from the model page: tap a
  cloud model and then Set up. Settings > Voice no longer shows them.
- Settings > Shortcuts shows the agent of the shortcuts at the top. Tap its picture to change the
  agent on a page with search. The page also lists the shortcuts of OpenBot and where you can use
  them: the Action Button, Siri and the Shortcuts app.
