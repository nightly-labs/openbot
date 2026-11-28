### Security

- The crypto wallet relay now lets only the owner of a wallet action sign it or read its status.
  Before, a signed-in user who knew the request ID of another user's wallet action could read its
  status through the relay.
- The crypto wallet relay now limits how many requests one owner can send each minute, and how many
  new wallets all users can make each minute.

### Fixed

- The limit of 10 new crypto wallets each day for one owner now also applies when many requests
  come at the same time. Before, parallel requests could make more wallets than the limit.
