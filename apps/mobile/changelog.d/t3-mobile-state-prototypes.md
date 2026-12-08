### Changed

- Failures, confirmations and missing phone permissions now use one look across the app. A failed action opens a sheet with its error code and a Copy button, a delete asks in a sheet with a red button, and a blocked camera, microphone, photos, notifications or location access opens a sheet with Open Settings.
- A screen or list that does not load now shows the same message with Try again everywhere. Before, some screens had no way to try again.
- A feature that is not available now says why: your role does not allow it, the server needs an update, or the server is offline. Before, one message covered all three.
- When a server is offline, its status now says that you see a saved copy, with Try now to connect again.
- A message that was not sent now shows Retry and Edit under it. Before, they were only in the long-press menu.
- Notices from an agent, such as a usage limit or a sign-in that ended, now sit at the right side of the chat with one action under them.

### Fixed

- When your session ended, the app went back to sign-in with no message. It now says that the session has ended.
- A server that was reconnecting showed "Offline". It now shows "Reconnecting" with the attempt.
- When the members of a server did not load, a member page said that the member was gone. It now shows the failure with Try again.
- On a server without pinned messages, the pins page showed a load failure. It now says that the server needs an update.
- A failed reaction showed the text of a failed copy.
