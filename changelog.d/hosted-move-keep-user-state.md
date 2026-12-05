### Fixed

- A move of a hosted server to the machine of a bigger plan no longer stops on a folder that the server mounts from another computer, such as an rclone or sshfs mount. Before, the move failed and the server was offline for a short time.
- A hosted server that moves to a bigger machine now keeps its files in `/tmp`, its rclone cache and its own background programs. The programs stop cleanly before the move, and the `@reboot` lines of its crontab run again on the new machine.
