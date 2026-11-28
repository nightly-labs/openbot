### Security

- On a server, a member who can only view an agent can no longer rename it, change its picture or
  move it to a different sidebar section from the profile editor, start a profile draft with its
  model, or move it in the sidebar. Before, the server did not check these requests, so the change
  applied for all users. A member also can no longer change the sidebar order with an agent that is
  closed to them.
- On a server, the number of search results and the next-page link no longer count the messages
  and files of agents that are closed to the member. Before, a member could find text from a closed
  agent's chat from the result count. The server must also be on this version.
