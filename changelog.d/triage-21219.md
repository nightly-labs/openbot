### Fixed

- An agent that gets a teammate's result for your request no longer stops with no answer to you. Before,
  when the agent did some steps on the result and then ended its turn with no text, the chat stayed at
  its "waiting" message, with no notice. Now OpenBot checks the work against your request: the agent
  continues and gives you the result, or the chat says that it did some steps but did not answer. A
  teammate update that wants no answer stays quiet. The server must also be on the new version.
