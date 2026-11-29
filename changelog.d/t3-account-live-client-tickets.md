### Changed

- A reconnect to a joined server can get its connection ticket over the open account connection,
  with no separate request. When the account service does not support it, the app uses the old
  request.
