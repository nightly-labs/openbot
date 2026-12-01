### Fixed

- The automatic memory review now obeys the agent's instruction file. When the instructions say not to
  keep some data, the review does not save it in memory. The review also obeys a request in the chat,
  such as "do not save any memories". Requests from other agents and routines do not count.
