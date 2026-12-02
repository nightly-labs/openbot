### Fixed

- A linked WhatsApp number keeps receiving messages. Before, on some accounts the connection closed
  about every 50 minutes, and new messages could stop arriving while the number still showed
  "Connected". Often only a new link brought them back.
- The log now gives the reason when OpenBot cannot decrypt a WhatsApp message. Before, the log said
  only "failed to decrypt message".
