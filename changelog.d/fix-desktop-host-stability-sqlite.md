### Fixed

- Keep healthy providers and their loaded threads active when another provider exits or restarts.
- Stop OpenBot data backups from failing on Linux, and checkpoint SQLite cleanly during concurrent shutdowns and OS sign-out.
- Prevent Team API upload slot leaks, oversized binary upload allocations, abandoned browser-view sessions, and shared loopback rate-limit lockouts.
- Reduce SQLite size and speed up conversation search with dedicated mailbox idempotency storage, message search indexing, missing query indexes, bounded event/history retention, and full POSIX process-group cleanup for ACP agents.
