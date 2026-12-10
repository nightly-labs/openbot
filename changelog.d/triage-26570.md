### Fixed

- An agent can now use a reference picture whose file name does not match its format, for example a WebP picture saved as `.jpg`, to make an image or a video with OpenBot credits. Before, each request failed with "The generation settings do not match this model." A file that is not a PNG, JPEG or WebP picture now gets a clear message.
