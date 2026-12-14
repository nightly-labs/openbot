### Fixed

- Agents with automatic backup models go back to their own model only when OpenBot has proof that the
  usage limit ended: a fresh usage reading, a newer turn that worked, the stated reset time, or a usage
  reset or new sign-in by you. Before, a usage reading that failed or took longer than 10 seconds
  counted as "limit ended", and the agent went back, failed and switched again. A limit with no reset
  time now holds the model for 10 minutes, then 20, 40 and up to 4 hours while it continues. When the
  provider cannot show usage, the agent goes back for one try and the chat says so.
- The agent no longer waits for the usage check before it works on the backup model.
- After a restart, an agent on its backup model goes back only on proof. When the provider cannot
  show usage, the agent tries its own model after 10 minutes, not at once.
