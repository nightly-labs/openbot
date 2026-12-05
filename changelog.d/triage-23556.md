### Fixed

- An OpenCode agent at its OpenCode Go 5 hour, weekly or monthly limit, or at a workspace usage
  limit, now handles the limit as for other plans. With "Ask before switching" on, it holds your
  message and asks which model to use. With no backup model, the message waits for the limit to
  end. Before, most of these limits showed an error and stopped the message, because OpenCode 2.2
  changed the text of its limit errors.
