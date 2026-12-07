### Fixed

- When an agent got a teammate's result and ended its turn with no answer, OpenBot now tells the agent
  in the second run that its last turn had no answer, so the agent gives you the result. Before, the
  second run sent the same result again with no note, the agent often ended empty again, and the chat
  showed "received the results from its teammates, then ended the turn with no answer".
