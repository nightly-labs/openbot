### Fixed

- The bare address `https://openbot.site/` now opens the OpenBot home page at once. Before, it
  waited about 20 seconds and showed a Cloudflare 522 error, and agents read this as "site hosting
  is down" although published sites and publishing worked.
