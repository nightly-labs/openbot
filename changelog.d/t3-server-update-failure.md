### Fixed

- A server with no GPU starts its GPU process on the CPU (SwiftShader) at once. Before, the GPU
  process tried the missing GPU first, and when it failed too many times, it did not start again.
  Then the server did not answer, and members saw "The host is offline" until it restarted, for
  example after an update.
