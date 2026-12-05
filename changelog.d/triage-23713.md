### Fixed

- When a short Gemini limit (a rate limit, "no capacity", or a quota with no reset time) stops a
  channel lead, the lead now goes back to its own model after the limit ends. Before, the lead
  stayed on its backup model and the chat said that the model "has no credits left". A spent credit
  balance still keeps the lead on its backup model.
