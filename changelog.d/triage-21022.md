### Fixed

- A relative link, such as `../notes/plan.md`, in a Markdown file that you open from an agent's folder
  now opens the file next to that Markdown file. Before, OpenBot looked for the link from the root of
  the agent's folder and showed "Nothing exists at … in the agent workspace".
- A relative link in a Markdown file that you open from a chat attachment now tells you why it cannot
  open and what to do: an attachment does not keep the folder of its original file. Before, it showed
  only "Nothing exists at … in the agent workspace".
