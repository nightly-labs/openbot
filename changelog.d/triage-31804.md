### Fixed

- A Dashboard page no longer breaks without a message when OpenBot hides part of it as a secret, for
  example a JSON field named "key" that a page script uses as an item ID. The agent now gets a clear
  refusal when it writes such a page, and writes it again with another field name. A page that was
  saved before this change stays as it is until the agent writes it again.
