### Fixed

- When Gemini says "There was a network issue connecting to the server", OpenBot now shows "Gemini lost its connection to Google. Send your message again." and treats it as a connection problem, so a backup model can take over the message. Before, it showed Gemini's raw text and no backup model took over.
