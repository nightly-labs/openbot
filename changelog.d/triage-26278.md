### Fixed

- When an agent tags a member in a WhatsApp group, WhatsApp now notifies that member. Before, a tag
  of a member that WhatsApp shows only by a private ID showed as a phone number such as `@+200…`, and
  the member got no notification. Now OpenBot finds the member in the group, by phone number or by
  ID, and sends the tag in the form that the group uses. A number that is not a member of the group
  stays as text. On a joined server, the server must also be on the new version.
