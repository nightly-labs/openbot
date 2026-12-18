### Fixed

- When an agent moves to its backup model because of a known error of its own model, the note in the chat now tells why. For example, it says that the reply was longer than the Max output of a custom endpoint. The reason stays in the chat when the backup model also fails.
