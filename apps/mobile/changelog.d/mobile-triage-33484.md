### Fixed

- A file message that cannot upload no longer sends the whole file again each time the app connects
  to the server. After 3 tries that stop partway while the app is open, or when the file cannot be
  read ("The file changed or is not available. Select it again."), the message stays "Not sent"
  until you tap Retry. Before, a large recording on a weak connection started again from the
  beginning at each reconnect and used mobile data without end.
