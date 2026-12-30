"use strict";
// Shared helpers for the importers and the build. Node 20+, no packages.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..");
const UA = "romhack-catalogue/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256 = (b) => crypto.createHash("sha256").update(b).digest("hex");
const hex8 = (n) => (n >>> 0).toString(16).padStart(8, "0");

/** One request at a time with a pause between; a "too many" answer waits as long as the site asks, then tries again. */
async function getJson(url, pauseMs) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(60000) });
    if (r.ok) { const j = await r.json(); await sleep(pauseMs); return j; }
    if (r.status !== 429 && r.status < 500) throw new Error(`HTTP ${r.status} for ${url}`);
    await sleep(Math.max(Number(r.headers.get("retry-after")) * 1000 || 0, 15000 * (i + 1)));
  }
  throw new Error(`no answer: ${url}`);
}

function readJson(f, d) { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch (e) { if (e.code === "ENOENT") return d; throw e; } }
/** Arrays of records one per line, so a refresh shows as a readable diff. */
function writeRecords(f, head, records) {
  const h = JSON.stringify(head).slice(0, -1);
  const body = h + (h.length > 1 ? "," : "") + '"records":[\n' + records.map((r) => JSON.stringify(r)).join(",\n") + "\n]}\n";
  fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, f), body);
}
function byId(a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }

const PATCH_EXT = { bps: "bps", ips: "ips", ups: "ups", xdelta: "xdelta", vcdiff: "xdelta", xdelta3: "xdelta" };
const formatOf = (name) => PATCH_EXT[String(name).split(".").pop().toLowerCase()] || null;

/** A zip's entries from its central directory: [{ name, size, data() }]. data() refuses more than `max` bytes. */
function unzip(buf, max = 128 * 1024 * 1024) {
  let e = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("not a zip");
  const out = [];
  let p = buf.readUInt32LE(e + 16);
  for (let n = buf.readUInt16LE(e + 10); n > 0; n--) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("bad zip directory");
    const flags = buf.readUInt16LE(p + 8), method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24);
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), at = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nl).toString(flags & 0x800 ? "utf8" : "latin1");
    if (!name.endsWith("/")) out.push({ name, size, data() {
      if (size > max) throw new Error("too big");
      const s = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), raw = buf.subarray(s, s + csize);
      if (method === 0) return raw;
      if (method === 8) return zlib.inflateRawSync(raw, { maxOutputLength: max });
      throw new Error("zip method " + method);
    } });
    p += 46 + nl + xl + cl;
  }
  return out;
}

/** The format by a patch's first bytes, or null. */
function realFormat(d) {
  const m = d.subarray(0, 5).toString("latin1");
  return m === "PATCH" ? "ips" : m.startsWith("BPS1") ? "bps" : m.startsWith("UPS1") ? "ups" : m.startsWith("\u00d6\u00c3\u00c4") ? "xdelta" : null;
}

/** What a patch says about itself: BPS and UPS end with the CRC32 of the original and of the result. */
function patchFacts(format, d) {
  const magic = d.subarray(0, 4).toString("latin1");
  if ((format === "bps" && magic === "BPS1") || (format === "ups" && magic === "UPS1")) {
    if (d.length < 18) return null;
    if (zlib.crc32 && zlib.crc32(d.subarray(0, d.length - 4)) !== d.readUInt32LE(d.length - 4)) return null; // damaged
    let p = 4; // both start with the source and target sizes, in the same variable-length numbers
    const num = () => { let v = 0, s = 1; for (;;) { const x = d[p++]; v += (x & 0x7f) * s; if (x & 0x80) return v; s *= 128; v += s; } };
    const baseSize = num(), size = num();
    return { base: hex8(d.readUInt32LE(d.length - 12)), baseSize, crc32: hex8(d.readUInt32LE(d.length - 8)), size };
  }
  return {};
}

/** clrmamepro DAT -> [{ name, description, ..., rom: { name, size, crc, md5, sha1 } }] */
function parseDat(text) {
  const games = []; let g = null;
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim();
    if (/^game \($/.test(l)) { g = {}; continue; }
    if (l === ")") { if (g) games.push(g); g = null; continue; }
    if (!g) continue;
    const m = /^(\w+)\s+(.*)$/.exec(l); if (!m) continue;
    if (m[1] === "rom") {
      const r = {}; const re = /(\w+)\s+(?:"((?:[^"\\]|\\.)*)"|(\S+))/g; let k;
      while ((k = re.exec(m[2].replace(/^\(\s*/, "")))) if (k[1] !== ")") r[k[1]] = k[2] !== undefined ? k[2] : k[3];
      if (!g.rom) g.rom = r;
    } else if (!(m[1] in g)) g[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return games;
}
module.exports = { ROOT, UA, sleep, sha256, hex8, getJson, readJson, writeRecords, byId, formatOf, realFormat, unzip, patchFacts, parseDat };
