### Fixed

- A Mistral chat that a newer Mistral Vibe saved now opens again on an older Vibe. Before, the chat
  showed "Invalid Unified session store" and each message failed. OpenBot now starts a new Vibe
  session for the chat and gives it the chat history.
