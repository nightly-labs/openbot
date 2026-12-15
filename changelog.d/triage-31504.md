### Fixed

- When the model of a channel lead does not start in time to route a message, for example when OpenCode
  does not list its models within 30 s, the channel now says "The lead's model did not start in time. Try
  again, or choose a member." Before, the channel showed only "Routing failed. Choose a member or try
  again." and a separate provider error notice. On a joined server, the server must also be on this
  version.
