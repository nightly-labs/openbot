### Fixed

- GitHub now connects on a computer that reaches the internet only through a system proxy.
  "Connect GitHub", the GitHub tools of agents and the GitHub steps of routines now use the proxy
  settings of the computer. Before, the connection stopped with "fetch failed". When the proxy
  refuses the connection, the app now shows the plain "cannot reach GitHub" message.
