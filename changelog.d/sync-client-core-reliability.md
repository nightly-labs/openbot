### Fixed

- A list or chat from a joined server now changes in one step when a large update comes in parts. Before, it could show half of the update for a moment, and a connection loss during a full reload could leave half of the old messages.
- A list from a joined server now stays marked as offline after the connection stops. Before, a late update could mark it as up to date again.
- A channel from a joined server now ignores a page with an incorrect start position. Before, the app could show that page.
