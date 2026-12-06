### Fixed

- On Windows, custom agents no longer fill the disk. Before, an agent that unpacks itself at each
  start (such as a PyInstaller program) left a copy of up to some hundred MB in the temporary folder
  each time OpenBot started or checked it. Now each start uses its own folder in the OpenBot data
  folder, and OpenBot removes it when the agent stops and at each launch. A custom agent does not
  start when the disk has less than 1 GB free, and says so. A custom agent that has its own `TMP`,
  `TEMP` or `TMPDIR` variable keeps that folder.
- To get back the disk space that earlier versions used, quit OpenBot and delete the `_MEI` folders
  in `%TEMP%`.
