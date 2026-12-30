"use strict";
// libretro-database (CC BY-SA 4.0): its hacks lists, and No-Intro names by CRC32 for the original games.
//   node scripts/import-libretro.js <a clone with metadat/hacks and metadat/no-intro>
const fs = require("fs"), path = require("path");
const { writeRecords, byId, parseDat } = require("./lib.js");
const systems = require("./systems.js");
const dir = process.argv[2];
if (!dir) { console.error("usage: import-libretro.js <clone>"); process.exit(2); }
const low = (s) => (/^([0-9a-f]{8}|[0-9a-f]{40})$/i.test(s || "") ? s.toLowerCase() : undefined); // a mistyped hash is left out
const hacks = [], roms = [];
for (const [system, s] of Object.entries(systems)) {
  const read = (kind) => { const f = path.join(dir, "metadat", kind, s.libretro + ".dat"); return fs.existsSync(f) ? parseDat(fs.readFileSync(f, "utf8")) : []; };
  for (const g of read("hacks")) {
    if (!g.rom || !low(g.rom.crc)) continue;
    hacks.push({ id: `${system}/${low(g.rom.crc)}`, system, name: g.name, description: g.description, version: g.version, author: g.developer, page: g.patch || g.homepage,
      rom: g.rom.name, crc32: low(g.rom.crc), sha1: low(g.rom.sha1), size: Number(g.rom.size) });
  }
  for (const g of read("no-intro")) if (g.rom && low(g.rom.crc)) roms.push({ id: `${system}/${low(g.rom.crc)}`, name: g.name });
}
if (hacks.length < 50 || roms.length < 5000) throw new Error(`too few: ${hacks.length} hacks, ${roms.length} games`);
const once = (a) => [...new Map(a.map((r) => [r.id, r])).values()].sort(byId);
writeRecords("sources/libretro.json", { source: "libretro" }, once(hacks));
writeRecords("sources/no-intro.json", { source: "no-intro" }, once(roms));
console.log("libretro", hacks.length, "hacks,", roms.length, "games");
