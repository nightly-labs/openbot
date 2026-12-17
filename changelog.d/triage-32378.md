### Fixed

- OpenCode: when the model provider closes the connection before it answers, which occurs more often in very long chats with OpenCode Go, the chat now tells you to wait a few minutes and send your message again, or to start a new chat or add a backup model. Before, it showed only the raw provider error "websocket_connection_limit_reached".
