### Fixed

- A routine that was due while OpenBot restarted to install an update now runs when OpenBot starts again. Before, OpenBot skipped it with "OpenBot did not start the routine at the scheduled time. OpenBot does not know why." This also applies to servers that install updates. When the restart takes more than 30 minutes, the routine follows its "If OpenBot was closed at the scheduled time" setting as before.
