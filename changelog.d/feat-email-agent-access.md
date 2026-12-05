### Added

- Give agents access to mail. An agent works in the mailbox the user picks
  for it in the agent settings, and a channel chooses its own Email setting:
  no email, every member with its own mailbox, one member only, or one
  dedicated mailbox for the channel. Agents read, organize, draft, download
  attachments and send mail with the `openbot.email_*` tools; sending follows
  the agent permissions, with an approval card under Ask first and
  Workspace only.
