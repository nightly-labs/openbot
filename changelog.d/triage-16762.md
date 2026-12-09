### Fixed

- Shared tables work again after the drive with the OpenBot data folder disconnects for a short time, for example an external USB drive that sleeps. Before, each agent call to the shared tables failed with "database disk image is malformed" until OpenBot restarted, but the file was not damaged. OpenBot now opens the file again and runs the call once more. A file that is really damaged still gives the error, and OpenBot does not change it.
