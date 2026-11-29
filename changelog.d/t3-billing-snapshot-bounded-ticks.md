### Fixed

- Stop the daily billing snapshot from blocking hosted servers. Before, the account service read all
  subscriptions from Stripe in one scheduled run, and one Stripe error made it try again every 5
  minutes, which could stop the hosted server checks in the same run.
