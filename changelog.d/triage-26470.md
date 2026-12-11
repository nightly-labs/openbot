### Fixed

- Show an error at the API key field of a custom provider when the key has a space or a hidden
  character that a key cannot contain, such as a zero-width space from a copied web page. A header
  value with a character that HTTP does not allow also shows an error at its row. Before, OpenBot
  saved such a key, and each chat with the provider then failed with "Header 'Authorization' has
  invalid value". If you see that error now, enter the key again in Server settings > Providers. On
  a joined server, the server must also be on the new version for the check to apply to its saves.
