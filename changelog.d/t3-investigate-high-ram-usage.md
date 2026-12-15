### Fixed

- OpenBot no longer keeps earlier copies of long replies in memory while an agent writes.
- An idle agent tab can now sleep after its last linked popup closes.
- Closing a tab while the browser is hidden no longer loads the next page.
- Repeated connections to a joined server no longer increase the memory that OpenBot uses for sync.

### Changed

- When desktop memory is low, idle agent tabs can sleep after 5 minutes. The usual delay is 15 minutes.
- The daily resource report now includes the peak and the 95th percentile of JavaScript heap use in the main process. It excludes heap contents.
