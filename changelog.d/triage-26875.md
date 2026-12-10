### Fixed

- Keep a backup model on another account usable when the first account reaches its usage limit.
  Before, if the backup used the same model, a limit of the first account could block the backup
  account too. The backup then showed "0% left" and was not in the list of models to send to.
- For an agent on a joined server, the server must also be on this version for this fix.
