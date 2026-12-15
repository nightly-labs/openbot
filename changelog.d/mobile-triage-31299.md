### Security

- In a shared channel, a member whose role has no access to one of its agents can no longer start,
  continue, stop, cancel or move that agent's work. The member also cannot send a message to that
  agent, make or test a channel routine while that agent leads the channel, or start a new channel
  conversation or a compaction while the channel holds that agent. Before, the server accepted these
  actions. Owners and admins are not changed. The server must also be on this version.
- That member no longer gets the hidden agent's tasks, or the brief and result that the agent gave
  to another agent, in the channel. The "Working" count of the channel does not count its work.
  Before, the channel sent them. The server must also be on this version.
- A channel save by that member keeps the hidden agent as the lead and as the browser agent. Before,
  the save could make another agent the lead or turn the browser agent off.
