import { readFileSync } from "node:fs";

const PE_SIGNATURE = 0x00004550;
const PE32_PLUS_MAGIC = 0x20b;
const IMPORT_DIRECTORY = 1;
const DELAY_IMPORT_DIRECTORY = 13;
const IMPORT_DESCRIPTOR = { size: 20, nameField: 12 };
const DELAY_IMPORT_DESCRIPTOR = { size: 32, nameField: 4 };
const REDISTRIBUTABLE_DLL = /^(vcruntime\d+|msvcp\d+|concrt\d+|vccorlib\d+|libgcc_s|libstdc\+\+|libwinpthread)/i;

export function isRedistributableDll(name: string): boolean {
  return REDISTRIBUTABLE_DLL.test(name);
}

export function readWindowsImportedDlls(path: string): string[] {
  const image = readFileSync(path);
  const header = image.readUInt32LE(0x3c);
  if (image.readUInt32LE(header) !== PE_SIGNATURE) throw new Error(`${path} is not a Windows executable.`);
  const sectionCount = image.readUInt16LE(header + 6);
  const optionalHeaderSize = image.readUInt16LE(header + 20);
  const optionalHeader = header + 24;
  const isPe32Plus = image.readUInt16LE(optionalHeader) === PE32_PLUS_MAGIC;
  const directoryCount = image.readUInt32LE(optionalHeader + (isPe32Plus ? 108 : 92));
  const directories = optionalHeader + (isPe32Plus ? 112 : 96);
  const sections = Array.from({ length: sectionCount }, (_, index) => {
    const entry = optionalHeader + optionalHeaderSize + index * 40;
    return {
      address: image.readUInt32LE(entry + 12),
      rawSize: image.readUInt32LE(entry + 16),
      offset: image.readUInt32LE(entry + 20),
    };
  });

  const fileOffset = (address: number): number => {
    const section = sections.find(
      (candidate) => address >= candidate.address && address < candidate.address + candidate.rawSize,
    );
    const offset = section ? address - section.address + section.offset : -1;
    if (offset < 0 || offset >= image.length) throw new Error(`${path} has an import entry outside its sections.`);
    return offset;
  };

  const dllNames = (directory: number, descriptor: { size: number; nameField: number }): string[] => {
    if (directory >= directoryCount) return [];
    const tableAddress = image.readUInt32LE(directories + directory * 8);
    if (tableAddress === 0) return [];
    const names: string[] = [];
    for (let entry = fileOffset(tableAddress); ; entry += descriptor.size) {
      const nameAddress = image.readUInt32LE(entry + descriptor.nameField);
      if (nameAddress === 0) return names;
      const start = fileOffset(nameAddress);
      const end = image.indexOf(0, start);
      if (end === -1) throw new Error(`${path} has an import name with no end.`);
      names.push(image.toString("latin1", start, end));
    }
  };

  return [
    ...dllNames(IMPORT_DIRECTORY, IMPORT_DESCRIPTOR),
    ...dllNames(DELAY_IMPORT_DIRECTORY, DELAY_IMPORT_DESCRIPTOR),
  ];
}
