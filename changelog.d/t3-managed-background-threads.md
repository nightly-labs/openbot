### Changed

- An agent now keeps background work in its own threads. When you ask for work in the background,
  or for work that keeps the chat free, the agent starts a thread that you see in its thread tabs and
  in the Threads list. When you add to the same topic later, the agent sends it to the same thread
  and does not start a new one. Before, Claude agents often used a short helper that you could not
  open again.
- When a thread that the agent started finishes, its answer now shows in the main chat at once, as a
  reply from the agent. Before, the agent first read the answer and then wrote a summary, which took
  more time and used one more model turn. When the agent starts more than one thread for the same
  request, it still combines their answers into one reply. Your phone gets one notification for
  the answer, as for a reply in the main chat, also when you turned thread replies off.
- When a thread fails or stops, the update that it sends to the main chat now shows the name of the
  thread. Click the name to open the thread.
- A thread that the agent started now goes back for more work at most once, and only for work that
  is not done. It does not go back to change the form of its answer. This makes its answer come
  sooner.
