### Fixed

- The usage ring and the usage popover in the desktop app now show the plan quota of an account
  when one of its models reached a usage limit. Before, a limit on one model set the full account to
  0%, also when the account still had quota, for example a Gemini account with free Gemini Models
  quota and a limit on a Claude model. The phone and the web client showed the quota. The model with
  the limit still shows in its own row at 0% with its reset time, and in the model picker.
