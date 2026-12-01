### Fixed

- After a reset outside OpenBot, such as a plan upgrade or a reset in the ChatGPT account, held
  messages and routines start again within one hour. Before, a model that the provider refused a
  second time stayed held until the old reset time, which could be days away.
