### Fixed

- When Claude's safety rules blocked a channel lead's routing of a message, the channel showed only
  "The channel lead could not route this message. Choose a member or try again." Trying again did
  not help, because earlier channel messages can cause the same block each time. The message now
  says that the model blocked the request, and tells you how to continue: choose a member with
  Reassign, or cancel the task, start a new conversation in Channel settings, and send the request
  again with different words. On a joined server, the server must also be on the new version.
