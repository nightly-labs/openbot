### Fixed

- Show the real size of a chat when compaction does not make it smaller and "Compact chats at" is
  below the model's context window. Before, the notice gave a share of OpenBot's compaction size as
  a share of the model's context window, for example 79% instead of 21%, and told you to select a
  model with a larger window. Now it gives the tokens that the chat uses and the size at which
  OpenBot compacts, and tells you to increase "Compact chats at".
