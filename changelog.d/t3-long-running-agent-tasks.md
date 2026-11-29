### Added

- A "Keep working" button on the line that shows that an agent stopped before the end of a
  request. It sends a message that tells the agent to go on from where it stopped. It also works
  on a joined server and in the web client.

### Changed

- Agents keep working on long requests, such as a list of many items, while each turn makes
  progress. Before, an agent stopped after a few automatic continuations, and you had to tell it to
  go on. An agent now stops when 3 turns in a row make no progress, or after 30 automatic
  continuations.
- The finish check continues a request when the agent did fewer items than the request asked for,
  or when it asks whether to go on with work that you already asked for.
- A short reply style no longer makes agents do less work.
- Agents choose small details, such as a name or a file format, themselves and say what they chose.
  They ask you only when your answer changes the result. When an agent stops after some work to ask
  about such a detail, OpenBot tells it to choose and go on. When an agent is not sure how much to
  do, it does more of the work that you asked for, not less.
- The line that says an agent stopped with open steps in its plan now also shows when the agent
  gave an answer in its last turn.
- When you send a message after that line, the agent continues the open steps of the stopped plan
  automatically. Before, these steps did not start an automatic continuation.
