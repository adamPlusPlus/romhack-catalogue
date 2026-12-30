"use strict";
// Cheats made for one ROM hack, for cheats/<system>.json: node scripts/import-cheats.js
// sources/cheats-by-hand.json holds what people add; each further source is a function in SITES that answers the same
// records. A site is only added when its terms allow reading it, and is read once a month, one page at a time.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const SITES = [];

async function main() {
  const all = JSON.parse(fs.readFileSync(path.join(root, "sources/cheats-by-hand.json"), "utf8"));
  for (const site of SITES) all.push(...await site());
  const by = {};
  for (const { system, ...r } of all) (by[system] = by[system] || []).push(r);
  for (const system of Object.keys(by)) {
    by[system].sort((a, b) => (a.hack + a.source < b.hack + b.source ? -1 : 1));
    fs.writeFileSync(path.join(root, `cheats/${system}.json`), JSON.stringify({ format: 1, system, records: by[system] }, null, 1) + "\n");
    console.log(`${system}: ${by[system].length} hacks, ${by[system].reduce((n, r) => n + r.cheats.length, 0)} cheats`);
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
