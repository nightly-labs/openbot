### Fixed

- Agents now read long text from shared tables in full. Before, a text value longer than 2,000
  characters stopped with "…" and the result did not say so, so an agent could publish or save a cut
  document. Now a value of up to 32,000 characters comes back complete. A longer value is marked as
  cut, and the agent is told how to read the rest. On a joined server, the server must also be on
  the new version.
