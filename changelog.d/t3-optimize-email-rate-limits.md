### Added

- The Email page shows a toast with the progress of the first sync of a new mailbox, and a warning
  with the time of the next try when the email provider limits requests. A joined server must also
  be on the new version.

### Changed

- The Email page sends fewer IMAP requests: an account that you do not look at syncs every 5 minutes
  on one connection, the first sync loads at most 20 folders, the newest messages load without a
  full mailbox search, and a burst of new-mail events makes one load. After a restart, OpenBot
  does not download the messages that it saved again.

### Fixed

- When an email provider limits requests ("too many connections" or a throttle), OpenBot now waits
  before it connects again, from 1 to 15 minutes, and does not show a sign-in error.
