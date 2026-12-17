### Fixed

- An agent on a custom Azure OpenAI or Azure AI Foundry endpoint with a GPT-6 model, such as GPT-6.3 Astra, now answers with the reasoning effort that you select. Before, each turn failed with "The 'configuration_update' item type is not supported with this model", also the first turn of a new chat, because the effort change went to Azure in a form that it does not accept. Chats that failed in this way work again. A joined server must also be on the new version.
