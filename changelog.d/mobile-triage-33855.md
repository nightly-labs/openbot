### Fixed

- Stop the false "the agent stopped before…" notice after a long, complete answer with many links,
  such as a list or table from Notion. Before, the automatic finish check got only the first part of
  such an answer, so it continued the agent again, also on the phone. Secrets in the answer stay
  hidden from the check. Update the server too, when your agent runs on a joined server.
