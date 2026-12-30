"use strict";
// Is v1/ whole? Every hash, count, id, link and checksum, plus the curators' lists. Exits 1 with the first 20 faults.
//   node scripts/check.js            the files
//   node scripts/check.js --lists    only lists/, for a pull request that adds one
const fs = require("fs"), path = require("path");
const { ROOT, sha256, readJson } = require("./lib.js");
const checkList = require("./check-list.js");
const bad = [], ids = new Map(), hex = (v, n) => typeof v === "string" && new RegExp(`^[0-9a-f]{${n}}$`).test(v);
const index = readJson("v1/index.json");
const file = (e) => { const b = fs.readFileSync(path.join(ROOT, "v1", e.path)); if (sha256(b) !== e.sha256 || b.length !== e.bytes) bad.push(e.path + ": not the file index.json names"); return JSON.parse(b); };
for (const [system, e] of Object.entries(index.files)) {
  const d = file(e);
  if (d.system !== system || d.records.length !== e.count) bad.push(e.path + ": wrong system or count");
  for (const [t, l] of Object.entries(d.games || {})) if (!l.length || l.some((x) => !x.name || !hex(x.crc32, 8))) bad.push(`${e.path}: games, ${t}`);
  for (const r of d.records) {
    const say = (m) => bad.push(`${r.id}: ${m}`);
    if (ids.has(r.id)) say("twice"); ids.set(r.id, system);
    if (!/^(rhdc|smwc|ra|rap|hand|libretro):\S+$/.test(r.id) || !r.title || !["hack", "translation", "improvement"].includes(r.kind)) say("id, title or kind");
    if (r.page && !/^https?:\/\//.test(r.page)) say("page");
    if (!r.base || !r.base.title) say("no original game");
    for (const x of (r.base || {}).roms || []) if (!hex(x.crc32, 8)) say("base crc32");
    if (!r.sources.length || r.sources.some((s) => !index.sources[s.id])) say("source");
    for (const v of r.versions || []) {
      if (v.patch && v.patch.url && !/^https:\/\//.test(v.patch.url)) say("patch link");
      if ((v.base || []).some((c) => !hex(c, 8))) say("version base");
      if (v.result && ((v.result.crc32 && !hex(v.result.crc32, 8)) || (v.result.sha1 && !hex(v.result.sha1, 40)))) say("result");
    }
  }
}
const only = process.argv.includes("--lists") ? null : index.lists;
for (const f of fs.readdirSync(path.join(ROOT, "lists")).filter((f) => f.endsWith(".json"))) {
  let l; try { l = readJson("lists/" + f); } catch (e) { bad.push(`lists/${f}: not JSON`); continue; }
  for (const m of checkList(l, f.slice(0, -5), ids)) bad.push(`lists/${f}: ${m}`);
}
if (only) for (const e of Object.values(only)) file(e);
for (const [system, e] of Object.entries(index.cheats || {})) for (const m of require("./check-cheats.js")(file(e), system, ids, index.sources)) bad.push(`${e.path}: ${m}`);
if (bad.length) { console.error(bad.slice(0, 20).join("\n") + (bad.length > 20 ? `\n… ${bad.length - 20} more` : "")); process.exit(1); }
console.log("fine:", ids.size, "hacks");
