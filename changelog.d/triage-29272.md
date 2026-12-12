### Fixed

- With "Status reactions" off for a WhatsApp number, OpenBot now sends no reaction at all to a
  message. Before, it still sent an empty reaction at the end of each request. The other person
  got it as a reaction event, and a menu chatbot answered it again and again. A 👀 that OpenBot
  put on a message before you turned the setting off still goes at the end of that request. On a
  joined server, the server must also be on the new version.
