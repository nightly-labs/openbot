### Changed

- Agents now try to solve a CAPTCHA themselves on a task that you asked for, also in a routine.
  They ask you to take over the browser only when the check stays after 3 tries. Before, every
  CAPTCHA stopped the task until you took over, and a routine stopped at the same check each time.
  No page data goes to a CAPTCHA solver service. On a joined server, the server must also have
  this version.
