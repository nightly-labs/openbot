### Security

- The crypto wallet relay of the account service refuses a request that names two wallets or two
  payment requests. Before, it checked the owner of the first one only, and the wallet service
  could act on the second.
