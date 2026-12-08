### Fixed

- Chat pictures, videos and files load faster, on this computer and on a joined server. OpenBot now checks the contents of an attached file once and not again on each read while the file stays the same. A video on a joined server no longer reads the full file again for each part that it sends. For a joined server, the server must also be on the new version.
- On a Retina screen, a single picture in a chat now shows its small copy, not the full original, so it shows sooner.
- On a joined server, small files and picture copies (192 KB or smaller) now come back in the answer to their request, with no separate transfer. Each one needs one exchange with the server, not three, so a chat with many pictures shows them sooner. The server must also be on the new version.
- In the web app, small picture copies no longer wait behind videos and large files, and the pictures that you scrolled to last load first.
