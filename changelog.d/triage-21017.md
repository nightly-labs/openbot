### Fixed

- In a WhatsApp direct chat, OpenBot no longer posts "Working on it…" and then deletes it when the
  agent decides not to answer. Before, each message that the agent did not answer left a "This
  message was deleted" bubble, for example on a number only for OpenBot or in your "Message yourself"
  chat. Now no WhatsApp chat gets a "Working on it…", waiting or busy message: the 👀 and ✅ reactions
  show the progress, and only the answer is posted. A "stop" reply still stops a request. Because of
  this, the "Working on it…" switch of a WhatsApp number no longer shows. A server that answers in
  WhatsApp must also be on the new version.
