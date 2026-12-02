### Fixed

- On Windows, when an update cannot replace the earlier version, OpenBot opens again on the earlier
  version and shows "Install failed" with Restart. Before, OpenBot closed and did not come back, and
  the next start did not say that the update failed. An automatic update does not try the failed
  version again.
- A Windows update now closes the last OpenBot process before it replaces the files. Before, the
  update could fail with "Failed to uninstall old application files" when only one OpenBot process
  was still open.
