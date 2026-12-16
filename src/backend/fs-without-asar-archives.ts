import { promises as nodeFsPromises } from "node:fs";
import { createRequire } from "node:module";

export const fsPromisesWithoutAsarArchives: typeof nodeFsPromises = process.versions.electron
  ? createRequire(import.meta.url)("original-fs").promises
  : nodeFsPromises;
