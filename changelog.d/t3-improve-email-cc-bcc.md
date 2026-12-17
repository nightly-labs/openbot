### Changed

- Email: To, Cc and Bcc now show each address as a chip. Select the × on a chip to remove that person, or select the address to edit it. Backspace in an empty field removes the last address.
- Email: the Cc and Bcc rows now always show in a new email and in a reply. Before, they were hidden behind "Add Cc" and "Add Bcc". On a joined server, the Bcc row needs the server on v0.91.0 or later.
- Email: a pasted list of addresses now becomes chips, also when it has names (`Jane Doe <jane@example.com>`), new lines, semicolons or `mailto:` links. An address that is already in the field is not added again, and an incorrect address shows in red.
