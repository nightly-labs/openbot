### Fixed

- When an agent asks for a login, a card or contact info for the Vault with a wrong value, for example
  an extra tab or no title, it now gets the reason and can correct the call, so the Vault form opens.
  Before, a ChatGPT agent saw only "dynamic tool request failed". The same fix applies when an agent
  lists, saves or deletes Vault items or lists the saved logins of a page.
