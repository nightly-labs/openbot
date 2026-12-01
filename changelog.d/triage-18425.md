### Fixed

- When Google says that your account has no license for a Gemini model ("You do not have a valid
  license of this product"), an agent with backup models set to "Automatic" now stays on its backup
  model. The chat says "Google says that your account cannot use {model}. Switched to {backup}. To
  try it again, select it." The toast for the switch also says that Google refused the model. Before, the chat said only "Provider error. Switched to {backup}.", and
  after 10 minutes the agent went back to the refused model, so the model seemed to change back by
  itself. To try the model again, select it in the agent's settings, or sign in to the account
  again. On a joined server, the server must also be on this version.
