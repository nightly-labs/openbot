### Fixed

- An agent can no longer add or remove an index on a shared table that another agent created. Before,
  another agent's index could stop the owner from adding rows or from removing a column. Agents also
  cannot create new views in the shared tables, because a view could stop the owner from changing its
  table. Agents can still join tables in a query, and any agent can remove a view that exists. On a
  joined server, the server must also be on this version.
