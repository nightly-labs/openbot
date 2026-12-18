### Fixed

- Say why the mail server refused an email when you send it from the Email page or the send card in
  a chat: the From address, a recipient, the email itself, or a busy server. Before, each refusal
  said "The mail server refused the request. Try again later.", also when a new try could not help.
  When the server does not confirm an email after OpenBot sent it, OpenBot now says that the email
  can already be sent, so you do not send it two times. The web client and a desktop joined to a
  server show the new text when the server also has this version.
