const ADDRESS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//iu;
const NEXT_ADDRESS = /,\s*(?=[a-z][a-z0-9+.-]*:\/\/)/iu;
const WEB_SCHEME = /^https?:\/\/$/iu;

function addressEnd(tail: string): number {
  const hostEnd = tail.search(/[/?#,]/u);
  return hostEnd >= 0 && tail[hostEnd] === "," ? hostEnd : tail.search(NEXT_ADDRESS);
}

export function vaultWebsiteAddresses(website: string): string[] {
  const addresses: string[] = [];
  let rest = website.trim();
  while (rest) {
    const start = ADDRESS_SCHEME.exec(rest)?.[0].length ?? 0;
    const end = addressEnd(rest.slice(start));
    if (end < 0) {
      addresses.push(rest);
      break;
    }
    const address = rest.slice(0, start + end).trim();
    if (address) addresses.push(address);
    rest = rest.slice(start + end + 1).trim();
  }
  return addresses;
}

export function vaultPrimaryWebsite(website: string): string {
  const addresses = vaultWebsiteAddresses(website);
  const isWeb = (address: string) => {
    const scheme = ADDRESS_SCHEME.exec(address)?.[0];
    return scheme === undefined || WEB_SCHEME.test(scheme);
  };
  return addresses.find(isWeb) ?? addresses[0] ?? "";
}
