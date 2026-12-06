### Fixed

- When OpenBot draws on the CPU (software rendering, for example after a GPU failure on Linux or in a virtual machine), the chat no longer fades its top and bottom edges. The fade made each scroll step draw the full chat again, so scrolling used much more CPU.
