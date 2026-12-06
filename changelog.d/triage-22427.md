### Fixed

- When OpenBot does not use a Bitwarden login in "Shared with OpenBot" for a site, the agent now tells you
  which login and why: "Master password re-prompt" is on, its Match detection is "Starts with", "Exact" or
  "Regular expression", or its website starts with `http://`. Before, the agent said that no login was saved
  for the site and told you to add the address of the sign-in page to the login, which did not help.
