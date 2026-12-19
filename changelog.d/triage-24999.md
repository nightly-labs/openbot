### Fixed

- A routine or workflow run of a Claude agent no longer waits 30 seconds each time when one of its apps (MCP servers) stays down. After a run waited for that app and it did not connect, the next runs start at once. OpenBot waits for that app again after 30 seconds, then after 1, 2, 4 and 8 minutes, and then every 10 minutes, until the app connects. Chats do not change.
