### Fixed

- A PDF that needs a password no longer breaks a chat. Before, the agent opened it, the model could not read it, and OpenBot started a new session with a message about an unreadable image. Now OpenBot finds a PDF that needs a password when it is attached and tells the agent not to open it, so the agent asks you for a copy without the password. When the model cannot read a file in a chat, the message now names files and PDFs with a password, not only images. A server must also be on this version.
