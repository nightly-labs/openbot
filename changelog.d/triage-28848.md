### Fixed

- An agent could stop with work not done after a reply that had only text, for example when it confirmed a
  mistake that you pointed out during a task. When the agent used tools in this request or in your previous
  one, OpenBot now checks that reply too, and the agent continues by itself when work remains. Chats with no
  tool work in this or your previous request still end at once. If you use a joined server, update the
  server to get this fix.
