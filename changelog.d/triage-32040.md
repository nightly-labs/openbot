### Fixed

- A long side thread no longer freezes the window while its agent writes. Before, each small piece of the reply made the app process the full thread again, so a thread with about 1,000 messages could stop the window for minutes. The app now shows new text once per screen update and processes again only the message that changed. This also applies to the side panel, the Tasks page and the web client.
