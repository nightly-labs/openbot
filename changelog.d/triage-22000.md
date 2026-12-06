### Fixed

- An agent with automatic backup models now continues on its backup model when a payment error,
  such as a provider spending limit, stops a turn after the agent started the work. Before, the
  chat or the routine run stopped with the provider error, and you had to choose another model.
  When the agent runs on a joined server, the server must also be on this version.
