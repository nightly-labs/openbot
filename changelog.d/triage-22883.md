### Fixed

- When a custom provider has no saved API key and refuses a message, the chat now tells you that
  the provider needs an API key and where to add it. Before, the chat showed "Internal error:
  Authentication required", and OpenBot counted the error as a used-up usage limit.
