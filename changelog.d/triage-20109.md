### Fixed

- The context meter of a Devin agent said "This agent does not compact its context.", although Devin
  compacts the chat by itself. This also applies to a custom agent that runs the `devin` command. Now
  the meter says "The provider manages automatic compaction.", and it does not show a full context as
  a warning. Other custom agents do not change. For an agent on a joined server, the server must
  also be on the new version.
