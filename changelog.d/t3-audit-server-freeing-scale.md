### Fixed

- A hosted server that the provider did not let us delete no longer stops the deletion of other hosted servers. Before, the same failed servers were tried again at each check, and the servers after them stayed.
- When one check of hosted servers fails, such as a payment provider error, the other checks still run. Before, one failure stopped all the checks of that run, so servers were not stopped, started or deleted on time.
