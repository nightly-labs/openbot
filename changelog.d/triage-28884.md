### Fixed

- The Chrome extension stays signed in when your server ends or refuses its connection, for example
  when its remote session is ended, your access to the server changes, or the server gets a new key.
  Before, the side panel signed you out and showed "Sign in to OpenBot", and an agent could not use
  your shared Chrome until you signed in again. Now the side panel connects again by itself, and it
  signs you out only when your OpenBot sign-in itself has ended.
- The extension sign-in screen is now fully translated. Before, some of its text was in English in
  the other languages.
