### Fixed

- A Claude agent's reply that reached Claude's output limit now shows as one complete reply. Before,
  when Claude continued the reply after a short thinking step, the chat showed a first part that
  stopped in the middle of a word, and the rest as a separate reply that started in the middle of
  that word. A post to a chat app got only the second part.
