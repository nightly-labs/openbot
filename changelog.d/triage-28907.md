### Fixed

- When OpenBot finds the models of an Ollama server, it now asks Ollama which models can read
  images, and fills in "Accepts" for each model. Before, each Ollama model was set to accept images,
  also a model that reads only text, such as gpt-oss. So the message box did not tell you that the
  agent cannot see the image that you attached, and the agent said only after the message that it
  could not read the image. **For an Ollama provider that you added before, open it in the provider
  settings, click "Find models" or "Find again", and save it.**
