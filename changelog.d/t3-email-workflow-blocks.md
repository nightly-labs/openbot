### Added

- Workflows have a "New email" trigger. It starts a run when a new email comes to a mailbox of the
  Email page, with filters for the folder, the sender, a word in the subject and mail with files.
  The next steps can use `{{from}}`, `{{from_name}}`, `{{subject}}`, `{{text}}` and `{{files}}`.
- Workflows have an "Email" output. It replies in the thread of the email that started the run, or
  sends a new email to the addresses that you write. `To` can also use a value such as `{{from}}`.
  It can send the email or save it as a draft.
- Workflows have an "Answer new email" template. An agent writes a reply to each new email and
  saves it as a draft, so you check it before you send it. The agent does not guess or promise a
  later answer: it marks a missing answer with [...] for you to fill in.
- In "Add node", a search for a trigger or output type, such as "email" or "GitHub", finds the
  Trigger or Output step.
- An email workflow does not start on an automatic reply. A workflow that sends email also does
  not start on other automatic mail, so two workflows cannot answer each other without end.
- An owner or admin of a joined server can add email triggers and outputs from the desktop app and
  the web client. The server must also be on the new version.

### Changed

- The Email page is no longer experimental. It is on by default on each server. An owner or admin
  turns it off or on in Server Settings > General > Email. A server where Email was turned off
  stays off.
