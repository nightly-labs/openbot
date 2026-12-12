### Fixed

- Adding a Claude or Gemini API key now works on a computer that reaches the provider only through a proxy set in `HTTPS_PROXY`, `HTTP_PROXY` or `ALL_PROXY`. Before, the key check ignored the proxy and said that a valid key was not accepted.
