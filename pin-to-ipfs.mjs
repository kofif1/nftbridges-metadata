// Pin the TBNFT metadata directory to IPFS via Pinata (V3 API) and report
// the CID.
//
// Usage:
//   1. Put your Pinata JWT in ./.env as:  PINATA_JWT=eyJ...
//      The key needs the V3 "Files: Write" permission. This file is
//      gitignored, so the secret never gets committed.
//   2. node pin-to-ipfs.mjs
//
// What it does:
//   - Uploads every *.json in this directory as a single public IPFS
//     folder (CIDv1) via Pinata's V3 uploads API.
//   - Prints the directory CID.
//   - Probes public gateways with BOTH possible layouts (<CID>/5.json and
//     <CID>/tbnft/5.json) to discover the real resolution path and
//     recommend the exact on-chain base URL.
//
// No dependencies beyond Node 18+ (uses global fetch / FormData / Blob).

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

// --- load JWT from .env (minimal parser, no dep) ---------------------------
function loadEnv() {
  const envPath = join(__dirname, ".env");
  if (!existsSync(envPath)) {
    console.error("ERROR: no .env file found at", envPath);
    console.error("Create it with a single line:  PINATA_JWT=eyJ...");
    process.exit(1);
  }
  const txt = readFileSync(envPath, "utf8");
  for (const line of txt.split("\n")) {
    const m = line.match(/^\s*PINATA_JWT\s*=\s*(.+?)\s*$/);
    if (m) {
      const v = m[1].replace(/^["']|["']$/g, "");
      if (v === "PASTE_YOUR_PINATA_JWT_HERE" || v === "") {
        console.error("ERROR: .env still has the placeholder. Paste your real JWT.");
        process.exit(1);
      }
      return v;
    }
  }
  console.error("ERROR: PINATA_JWT not found in .env");
  process.exit(1);
}

const JWT = loadEnv();

// --- collect the metadata files --------------------------------------------
// Files are uploaded under a folder name so Pinata returns one directory CID.
const ROOT = "tbnft";
const files = readdirSync(__dirname)
  .filter((f) => f.endsWith(".json"))
  .sort();

if (files.length === 0) {
  console.error("ERROR: no .json files to pin in", __dirname);
  process.exit(1);
}

console.log(`Uploading ${files.length} files:`, files.join(", "));

const form = new FormData();
for (const f of files) {
  const buf = readFileSync(join(__dirname, f));
  // Folder upload: each file's name carries the folder prefix.
  form.append("file", new Blob([buf], { type: "application/json" }), `${ROOT}/${f}`);
}
form.append("network", "public");
form.append("name", "nftbridges-metadata (TBNFT)");

// --- upload (Pinata V3) -----------------------------------------------------
const res = await fetch("https://uploads.pinata.cloud/v3/files", {
  method: "POST",
  headers: { Authorization: `Bearer ${JWT}` },
  body: form,
});

if (!res.ok) {
  const body = await res.text();
  console.error(`ERROR: Pinata responded ${res.status}`);
  console.error(body);
  process.exit(1);
}

const out = await res.json();
const cid = out?.data?.cid;
if (!cid) {
  console.error("ERROR: no CID in response:", JSON.stringify(out));
  process.exit(1);
}
console.log("\n=== UPLOADED ===");
console.log("Directory CID:", cid);
if (out.data.size != null) console.log("Size         :", out.data.size, "bytes");

// --- probe gateways to confirm the resolution path --------------------------
const gateways = [
  { name: "ipfs.io", base: (c) => `https://ipfs.io/ipfs/${c}/` },
  { name: "dweb.link", base: (c) => `https://${c}.ipfs.dweb.link/` },
  { name: "pinata public", base: (c) => `https://gateway.pinata.cloud/ipfs/${c}/` },
];
// Two possible layouts: files at CID root, or nested under the folder name.
const layouts = [
  { label: "root", suffix: "" },
  { label: `nested/${ROOT}`, suffix: `${ROOT}/` },
];

console.log("\n=== gateway probe (fetching <base>5.json) ===");
let working = null;
for (const g of gateways) {
  for (const lay of layouts) {
    const url = `${g.base(cid)}${lay.suffix}5.json`;
    try {
      const r = await fetch(url, { method: "GET" });
      const ok = r.ok;
      console.log(`${ok ? "OK " : "xx "} ${g.name.padEnd(16)} [${lay.label.padEnd(12)}] ${url} -> ${r.status}`);
      if (ok && !working) working = { gateway: g, layout: lay };
    } catch (e) {
      console.log(`xx  ${g.name.padEnd(16)} [${lay.label.padEnd(12)}] ${url} -> ${e.message}`);
    }
  }
}

console.log("\n=== RESULT ===");
console.log("Directory CID:", cid);
if (working) {
  const base = `${working.gateway.base(cid)}${working.layout.suffix}`;
  console.log("Resolves via :", working.gateway.name, `(layout: ${working.layout.label})`);
  console.log("ON-CHAIN BASE:", base);
  console.log(`  token uri  : ${base}5.json`);
  console.log(`  collection : ${base}collection.json`);
} else {
  console.log("No gateway resolved yet. Newly pinned content can take a minute to");
  console.log("propagate; re-run the probe shortly. The CID above is final.");
}
