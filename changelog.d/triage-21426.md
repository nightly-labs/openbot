### Fixed

- After an agent ran a script on a site, its reload of a page that came from a sent form, such as a
  password page after the email step, no longer waits until it times out, and it never sends the form
  again. In a chat, the agent then asks you to type the password; a routine reports that you must sign in.
