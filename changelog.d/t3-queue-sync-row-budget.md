### Fixed

- The queue of an agent with many long finished messages stays live on the phone and in other clients. Before, the queue became too large to sync, so its live updates stopped and the server logged "Sync entity is too large." The server must also be on the new version for this fix.
