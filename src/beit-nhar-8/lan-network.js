const PRIVATE_INTERFACE_PATTERN = /^(en|eth|wlan|wlp|enp|eno)/i;
const VIRTUAL_INTERFACE_PATTERN =
  /^(docker|br-|veth|vboxnet|vmnet|utun|tun|tap|zt|ham|llw|awdl|bridge|virbr|tailscale|wg)/i;

export function isPrivateLanIpv4(value) {
  const match = String(value || "").match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const [a, b, c, d] = match.slice(1).map(Number);
  if ([a, b, c, d].some((part) => part > 255)) return false;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

export function discoverLanAddresses(networkInterfaces) {
  const candidates = [];
  for (const [name, entries] of Object.entries(networkInterfaces || {})) {
    if (VIRTUAL_INTERFACE_PATTERN.test(name)) continue;
    for (const entry of entries || []) {
      const family = typeof entry.family === "number"
        ? (entry.family === 4 ? "IPv4" : String(entry.family))
        : entry.family;
      if (family !== "IPv4" || entry.internal || !isPrivateLanIpv4(entry.address)) continue;
      candidates.push({ name, address: entry.address });
    }
  }
  candidates.sort((left, right) => {
    const rank = (name) => PRIVATE_INTERFACE_PATTERN.test(name) ? 0 : 1;
    return rank(left.name) - rank(right.name) ||
      left.name.localeCompare(right.name) ||
      left.address.localeCompare(right.address, undefined, { numeric: true });
  });
  const seen = new Set();
  return candidates.filter(({ address }) => {
    if (seen.has(address)) return false;
    seen.add(address);
    return true;
  });
}

export function selectLanAddress(addresses, index = 0) {
  if (!Array.isArray(addresses) || addresses.length === 0) return null;
  const selectedIndex = Number.isInteger(index) && index >= 0 && index < addresses.length ? index : 0;
  return addresses[selectedIndex];
}

export function normalizeVisitorPath(input = "/beit-nhar-8/") {
  const url = new URL(String(input || "/beit-nhar-8/"), "http://localhost");
  const pathname = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  return pathname || "/beit-nhar-8/";
}

export async function copyLanUrl(text, clipboard, documentRef) {
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    try {
      const field = documentRef.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      documentRef.body.appendChild(field);
      field.select();
      const copied = documentRef.execCommand("copy");
      field.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

export function createLanNetworkInfo({
  networkInterfaces,
  port,
  editorPath = "/beit-nhar-8/?edit=1",
  visitorPath = "/beit-nhar-8/",
  lanEditorEnabled = false,
  bindHost = "0.0.0.0",
}) {
  const numericPort = Number(port);
  const phonePath = normalizeVisitorPath(visitorPath);
  const addresses = discoverLanAddresses(networkInterfaces).map(({ name, address }) => ({
    name,
    address,
    url: `http://${address}:${numericPort}${phonePath}`,
  }));
  const portPrefix = numericPort === 4173 ? "" : `PORT=${numericPort} `;
  return {
    port: numericPort,
    bindHost,
    localhostUrl: `http://localhost:${numericPort}${editorPath}`,
    addresses,
    lanEditorEnabled: !!lanEditorEnabled,
    lanCommand: `${portPrefix}BN8_LAN_EDITOR=1 npm run dev`,
  };
}
