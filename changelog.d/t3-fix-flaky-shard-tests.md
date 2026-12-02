### Fixed

- Undo of an agent's change to its instructions file no longer brings back only a part of the file. Before, when the file changed while OpenBot read it at the start of a turn, Undo could restore cut-off text.
