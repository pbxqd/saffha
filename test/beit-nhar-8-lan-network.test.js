import assert from "node:assert/strict";
import test from "node:test";

import {
  copyLanUrl,
  createLanNetworkInfo,
  discoverLanAddresses,
  isPrivateLanIpv4,
  normalizeVisitorPath,
  selectLanAddress,
} from "../src/beit-nhar-8/lan-network.js";

test("accepts only RFC1918 IPv4 addresses", () => {
  for (const address of ["10.0.0.4", "172.16.0.2", "172.31.255.254", "192.168.100.20"]) {
    assert.equal(isPrivateLanIpv4(address), true, address);
  }
  for (const address of ["127.0.0.1", "169.254.1.2", "172.32.0.1", "8.8.8.8", "::1", "999.1.1.1"]) {
    assert.equal(isPrivateLanIpv4(address), false, address);
  }
});

test("filters virtual interfaces, deduplicates, and prefers physical interfaces", () => {
  const addresses = discoverLanAddresses({
    vmnet8: [{ family: "IPv4", internal: false, address: "192.168.64.1" }],
    utun3: [{ family: "IPv4", internal: false, address: "10.8.0.2" }],
    en1: [{ family: "IPv4", internal: false, address: "192.168.100.20" }],
    eth0: [{ family: 4, internal: false, address: "10.0.0.8" }],
    custom0: [
      { family: "IPv4", internal: false, address: "172.20.0.3" },
      { family: "IPv4", internal: false, address: "192.168.100.20" },
    ],
    lo0: [{ family: "IPv4", internal: true, address: "127.0.0.1" }],
  });
  assert.deepEqual(addresses, [
    { name: "en1", address: "192.168.100.20" },
    { name: "eth0", address: "10.0.0.8" },
    { name: "custom0", address: "172.20.0.3" },
  ]);
});

test("builds selectable phone URLs and the exact LAN startup command", () => {
  const info = createLanNetworkInfo({
    networkInterfaces: {
      en0: [{ family: "IPv4", internal: false, address: "192.168.100.20" }],
      en2: [{ family: "IPv4", internal: false, address: "10.0.0.7" }],
    },
    port: 4300,
    lanEditorEnabled: false,
  });
  assert.deepEqual(info.addresses, [
    {
      name: "en0",
      address: "192.168.100.20",
      url: "http://192.168.100.20:4300/beit-nhar-8/",
    },
    {
      name: "en2",
      address: "10.0.0.7",
      url: "http://10.0.0.7:4300/beit-nhar-8/",
    },
  ]);
  assert.equal(info.bindHost, "0.0.0.0");
  assert.equal(info.localhostUrl, "http://localhost:4300/beit-nhar-8/?edit=1");
  assert.equal(info.lanCommand, "PORT=4300 BN8_LAN_EDITOR=1 npm run dev");
});

test("returns a safe empty candidate list when no LAN interface is usable", () => {
  const info = createLanNetworkInfo({
    networkInterfaces: {
      lo0: [{ family: "IPv4", internal: true, address: "127.0.0.1" }],
      docker0: [{ family: "IPv4", internal: false, address: "172.17.0.1" }],
    },
    port: 4173,
  });
  assert.deepEqual(info.addresses, []);
  assert.equal(info.lanCommand, "BN8_LAN_EDITOR=1 npm run dev");
});

test("selects another LAN candidate and safely falls back", () => {
  const addresses = [
    { name: "en0", address: "192.168.1.10", url: "http://192.168.1.10:4173/beit-nhar-8/" },
    { name: "wlan0", address: "10.0.0.8", url: "http://10.0.0.8:4173/beit-nhar-8/" },
  ];

  assert.equal(selectLanAddress(addresses, 1), addresses[1]);
  assert.equal(selectLanAddress(addresses, 99), addresses[0]);
  assert.equal(selectLanAddress([], 0), null);
});

test("copies the exact selected phone URL", async () => {
  const selectedUrl = "http://192.168.100.20:4173/beit-nhar-8/";
  let copiedValue = null;
  const copied = await copyLanUrl(selectedUrl, {
    async writeText(value) {
      copiedValue = value;
    },
  });

  assert.equal(copied, true);
  assert.equal(copiedValue, selectedUrl);
});

test("normalizes editor queries and URL fragments to the clean visitor path", () => {
  for (const input of [
    "/beit-nhar-8/?edit=1",
    "/beit-nhar-8/?edit=1&other=value",
    "/beit-nhar-8/?edit=1#editor-panel",
    "http://192.168.100.20:4173/beit-nhar-8/?edit=1&other=value#editor-panel",
  ]) {
    assert.equal(normalizeVisitorPath(input), "/beit-nhar-8/", input);
  }
});

test("createLanNetworkInfo strips query parameters and fragments from phone URLs", () => {
  const info = createLanNetworkInfo({
    networkInterfaces: {
      en0: [{ family: "IPv4", internal: false, address: "192.168.100.20" }],
    },
    port: 4173,
    visitorPath: "/beit-nhar-8/?edit=1&other=value#editor-panel",
  });

  assert.equal(info.addresses[0].url, "http://192.168.100.20:4173/beit-nhar-8/");
});
