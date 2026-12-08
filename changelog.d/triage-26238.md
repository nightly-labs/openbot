### Fixed

- Signal machines can now hold about four times more HTTPS connections before they close new ones.
  This stops webhook, Slack, Telegram and GitHub deliveries, and app reconnects, from failing at the
  daily peak on a busy machine. It takes effect when each Signal machine gets the new nginx settings.
