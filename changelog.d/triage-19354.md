### Fixed

- An agent on a server no longer gives "Only a person's message … can ask for an install command"
  when the server is signed out. It now says that the server is signed out and that the owner signs
  it in again with `openbot login` on the server (over SSH, in Docker, or on the setup page). Agents are also told not to sign out the server they run
  on when an install command says that a server is already signed in.
