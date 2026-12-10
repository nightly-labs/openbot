export function splitDroppedItems(transfer: DataTransfer | null): { files: File[]; folderNames: string[] } {
  const files: File[] = [];
  const folderNames: string[] = [];
  for (const item of transfer?.items ?? []) {
    if (item.kind !== "file") continue;
    const file = item.getAsFile();
    if (!file) continue;
    if (item.webkitGetAsEntry()?.isDirectory === true) folderNames.push(file.name);
    else files.push(file);
  }
  return { files, folderNames };
}
