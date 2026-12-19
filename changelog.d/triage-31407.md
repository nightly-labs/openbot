### Fixed

- When an image or video model that uses OpenBot credits sends back a file that is not an image or a
  video, such as a web page, the generation now fails and uses no credits. Before, OpenBot took the
  credits and saved the web page as a broken picture.
