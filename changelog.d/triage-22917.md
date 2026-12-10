### Fixed

- On Hyprland, the Dynamic Island and the agent dock "Above other apps" now stay clear of a top bar or a side bar, such as Waybar or Quickshell. Before, the island opened under the top bar, because Hyprland does not always tell XWayland apps the space that a bar reserves. When a bar opens or closes, the island and the dock move at once.
