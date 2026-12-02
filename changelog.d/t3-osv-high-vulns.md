### Security

- OpenBot uses ws 8.23.0 for its WebSocket connections, also in the WhatsApp connector. Before, a
  peer that sent many pings could make OpenBot answer each one and use more and more memory
  (GHSA-37g9-w4hg-h9qr).
