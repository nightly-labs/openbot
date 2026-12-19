### Fixed

- When an agent gives work to a channel from its own chat with a recipient that is not a member, it
  now gets the reason and can correct the request. Before, a ChatGPT agent saw only "dynamic tool
  request failed" and tried the same request again. Nothing is posted to the channel in both cases.
