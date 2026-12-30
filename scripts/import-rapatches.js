"use strict";
// RetroAchievements' patch archive (github.com/RetroAchievements/RAPatches): what each patch fits and makes, read from
// the patch itself. The patches are looked at, never copied into this catalogue.
//   node scripts/import-rapatches.js <a clone, blobless is enough>
// A file seen before (same git blob) is not read again.
const { execFileSync, spawn } = require("child_process");
const { readJson, writeRecords, byId, unzip, formatOf, realFormat, patchFacts } = require("./lib.js");
const systems = require("./systems.js");
const dir = process.argv[2];
if (!dir) { console.error("usage: import-rapatches.js <clone>"); process.exit(2); }
const VERSION = 2; // raise it to read every file again
const KINDS = { Hacks: "hack", Cosmetic: "hack", Translation: "translation", Fix: "improvement", Improvement: "improvement", "MSU-1": "improvement" };

/** git cat-file --batch, one file at a time */
function reader() {
  const p = spawn("git", ["-C", dir, "cat-file", "--batch"], { stdio: ["pipe", "pipe", "inherit"] });
  const it = p.stdout[Symbol.asyncIterator](); let buf = Buffer.alloc(0);
  const more = async () => { const r = await it.next(); if (r.done) throw new Error("git stopped"); return r.value; };
  return { async read(sha) {
    p.stdin.write(sha + "\n");
    let nl; while ((nl = buf.indexOf(10)) < 0) buf = Buffer.concat([buf, await more()]);
    const head = buf.subarray(0, nl).toString().split(" "); buf = buf.subarray(nl + 1);
    if (head[1] === "missing") throw new Error("missing " + sha);
    const want = Number(head[2]) + 1, parts = [buf]; let have = buf.length;
    while (have < want) { const c = await more(); parts.push(c); have += c.length; }
    buf = Buffer.concat(parts); const out = buf.subarray(0, want - 1); buf = Buffer.from(buf.subarray(want)); return out;
  }, end() { p.stdin.end(); } };
}
function look(name, data) {
  const own = formatOf(name);
  const files = own ? [{ name, size: data.length, data: () => data }] : unzip(data);
  const patches = [];
  for (const f of files) {
    const format = formatOf(f.name); if (!format || /(^|\/)(__MACOSX|\._)/.test(f.name)) continue;
    const d = f.data(), real = realFormat(d) || format; // a few carry another kind's extension
    const facts = patchFacts(real, d);
    if (facts) patches.push({ member: own ? undefined : f.name, format: real, ...facts });
  }
  return patches;
}
(async () => {
  const ra = Object.fromEntries(Object.entries(systems).filter(([, s]) => s.ra).map(([id, s]) => [s.ra, id]));
  const old = readJson("sources/rapatches.json", { records: [] });
  const kept = new Map(old.look === VERSION ? old.records.map((r) => [r.path + "|" + r.blob, r]) : []);
  const git = reader(), out = []; let read = 0, bad = 0;
  const tree = execFileSync("git", ["-C", dir, "ls-tree", "-r", "-z", "HEAD"], { maxBuffer: 1 << 28 }).toString().split("\0");
  for (const l of tree) {
    const m = /^\d+ blob ([0-9a-f]+)\t(.*)$/s.exec(l); if (!m) continue;
    const parts = m[2].split("/"), system = ra[parts[0]], kind = KINDS[parts[1]], file = parts[parts.length - 1];
    if (!system || !kind || !(/\.zip$/i.test(file) || formatOf(file))) continue;
    const have = kept.get(m[2] + "|" + m[1]); if (have) { out.push(have); continue; }
    let patches; read++;
    try { patches = look(file, await git.read(m[1])); } catch (e) { if (/missing|git stopped/.test(e.message)) throw e; bad++; console.warn("unreadable:", m[2], e.message); continue; }
    const n = /^(\d+)-(.+)\.[^.]+$/.exec(file);
    out.push({ id: m[2], path: m[2], blob: m[1], system, kind, folder: parts[1], game: parts.length > 3 ? parts[2] : undefined, ra: n ? Number(n[1]) : undefined, name: n ? n[2] : file.replace(/\.[^.]+$/, ""), patches });
  }
  git.end();
  if (old.records.length && out.length < old.records.length * 0.8) throw new Error(`only ${out.length} of ${old.records.length} left`);
  writeRecords("sources/rapatches.json", { source: "rapatches", look: VERSION }, out.sort(byId));
  console.log("rapatches", out.length, "read", read, "unreadable", bad);
})().catch((e) => { console.error(e); process.exit(1); });
