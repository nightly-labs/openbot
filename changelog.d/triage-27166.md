### Fixed

- Stop the automatic follow-ups that make an agent read the same result again and again. Before,
  after an agent saved a routine with a long instruction, OpenBot could ask it up to many times to
  read the routine back, because the automatic check could not see the long result. The check now
  sees the start of the result, and a Claude agent that only repeats the same read stops after one
  more turn. On a joined server, the server must also be on the new version.
