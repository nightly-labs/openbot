### Fixed

- A Grok agent can use its apps, such as Notion, in the first message of a chat, also after OpenBot
  opens again. Before, the agent often said that the app was still connecting. Now the first message
  of a Grok chat waits up to 10 seconds for its apps to connect.
