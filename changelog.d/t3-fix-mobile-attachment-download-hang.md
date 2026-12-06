### Fixed

- A large attachment download on the phone or in the web client no longer fails with "Attachments must be 10 MB or smaller. Download fewer files at once." after the app went to the background during an earlier download of the same file. Before, the host sent the earlier transfer again after the reconnect, and it took the place of the new download. The fix needs the new version on the host and on the phone or web client.
