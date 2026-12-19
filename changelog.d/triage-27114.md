### Fixed

- Let an agent go on to the next page of a chat history search. Before, a routine that reviews
  your chats could stop with "History is unavailable for this request" when it asked for the next
  page, and it did not finish its review. Now the next page works with only the cursor of the last
  answer, also when the agent writes the search words in other case. When a call is still wrong,
  the agent gets a message that tells it what to change. On a joined server, the server must also
  be on the new version.
