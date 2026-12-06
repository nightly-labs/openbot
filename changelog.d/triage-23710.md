### Fixed

- When a Grok model refuses a request, the chat and the routine run now say that the model refused
  it and what to do next. Before, they showed an internal `403 Forbidden: permission-denied` error.
