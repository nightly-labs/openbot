### Fixed

- An agent that reads an email now gets the content of its HTML part when the plain-text part is only a short "view online" note, for example in a USPS Informed Delivery digest. Before, the agent got only the note, and sometimes MIME header lines, and said that the email had no content.
