### Fixed

- The commands of a ChatGPT (Codex) agent trust the root certificates of your computer again, as the
  commands of other agents do. Before, since 0.70.0, a Python or other command in a Codex chat or
  routine could stop with "unable to get local issuer certificate" on a computer with extra root
  certificates, for example behind a company network that inspects HTTPS. Codex itself still reads
  the system certificates as before. A joined server must also be on this version.
