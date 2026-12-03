CREATE TABLE host_truth_differences (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (day, kind)
);

CREATE TABLE host_truth_sweep (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  cursor TEXT NOT NULL,
  passes INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
