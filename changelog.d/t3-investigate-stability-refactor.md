### Fixed

- A server with many agents and a long queue now chooses the next turn faster. Before, OpenBot copied
  every agent and read the full delivery history of each agent each time it checked the queue, so
  the app and joined devices could stop responding for some seconds.
- A server with many agents now opens chats, marks them read and sends chat updates with less work.
  Before, each page read checked the full mailbox and counted the unread messages again, and each
  update read the state of all agents and all conversations, so the app and joined devices could
  stop responding for some seconds.
- The message search index of an upgraded server now fills in its own task at start. Before, it
  filled only during thread compaction, and after an error it stopped for 6 hours.
- A server with many provider accounts in a pool now checks which accounts are ready with less
  work. Before, OpenBot copied the model list of every account for each pool account that it
  checked, so the app and joined devices could stop responding for some seconds.
- An agent can now change its profile when one of its saved backup models uses a provider account
  that is not on the server. Before, OpenBot refused the full change. A new backup model with an
  unknown account is still refused.
- When you remove a provider account, OpenBot now also removes it from the backup models of each
  agent, and an agent that waits to go back to that account goes back to the provider's own sign-in.
  Before, these agents kept a backup model that could not run.
- The app and the web client now ask a joined server for its provider accounts again only after the
  last request is done. Before, on a busy server with many agents, each agent or provider update
  started a new request while the last one still ran, so the server got more work and the account
  list did not update.
- A server now has 90 seconds to stop, and the hosted service waits 120 seconds. Before, a busy
  server with many agents could pass the 30 second limit, and the next start then checked the full
  database, which can take many minutes.
- OpenBot now logs a warning when the saved turn limit or agent task limit is not valid. Before, it
  used the default without a message.
