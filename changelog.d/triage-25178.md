### Fixed

- An agent no longer tells you that a topic was never discussed when the topic is in an older part of
  a long chat. Before, a search of the chat history read only the 200 newest messages of each chat, and
  an empty result looked like "nothing found". Now one search reads up to 2,000 messages, and when it
  stops before the start of a chat, it tells the agent that the search is not finished.
