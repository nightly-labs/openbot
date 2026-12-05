### Security

- Hide saved Vault passwords and keys in the replies of all agents in the chat. Before, only Pi
  agents hid them, so a Codex, Claude, Gemini or other agent that repeated a saved value showed it
  in the chat, on other members' screens and on phones. This includes values with spaces, such as a
  card number in groups. The value stays hidden after a restart, and
  the reply no longer shows two times after a restart.
- Tell agents to give a saved password to a program from its file, not as a command argument, so
  that the password does not show in the command output.
