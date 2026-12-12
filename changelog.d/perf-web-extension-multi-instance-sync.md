### Changed

- The web client opens a server that is connected in the background immediately. It uses the open connection again and does not connect or check the server version again. The server that you leave stays connected in the background, so you can go back to it immediately.
- The web client gets the agent changes of background servers through sync. It reads only the changed agents and not the full agent list. Servers without sync still read the full list.
- The web client and the browser extension do not read the same data two times when a server is synced: the web client does not read again when its window gets focus, and the extension waits for the first sync before its first load.
