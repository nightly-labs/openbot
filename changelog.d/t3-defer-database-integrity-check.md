### Fixed

- OpenBot now closes its database before it quits when the quit takes too long, for example during
  an update. Before, the next start checked the whole database again, and with a large database no
  window showed for some minutes.

### Changed

- When OpenBot must check the database at start, it now shows a small "Checking the database"
  window while the check runs. Before, no window showed until the check was done.
