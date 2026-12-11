### Fixed

- Show an error at the API key field of a custom provider when the key has a space or a hidden
  character that a key cannot contain. A header value with a character that HTTP does not allow
  also shows an error. Before, the app saved such a key, and each chat with the provider then
  failed.
