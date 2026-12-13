### Fixed

- A server import could stop after it changed settings or added agents when the disk was full. OpenBot now checks the space for the extracted files before it starts the import.
- If an imported chat or channel was missing a file, the message could show a link that did not work. The import now keeps the text and reports the missing file.
- The desktop and web apps could request the server list repeatedly when a hosted plan ended without a deletion date.
- A channel refresh could keep a deleted message at the start of the loaded history.

### Security

- Updated the libraries that process diagrams and build archives to fix security issues.
