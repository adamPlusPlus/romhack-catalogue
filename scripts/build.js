"use strict";
// sources/*.json -> v1/: one file per system, the curator lists, and index.json last. The same input gives the same
// bytes, so a file's version only moves when its records do. Format: FORMAT.md.
const fs = require("fs"), path = require("path");
const { ROOT, sha256, readJson, writeRecords, byId, formatOf } = require("./lib.js");
const systems = require("./systems.js");
const SOURCES = require("./sources.js");
const SMW = "b19ed489", SMW_TITLE = "Super Mario World";
const today = process.env.CATALOGUE_DATE || new Date().toISOString().slice(0, 10);

const releases = readJson("sources/no-intro.json", { records: [] }).records;
const roms = new Map(releases.map((r) => [r.id, r.name]));
const clean = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === null || o[k] === "" || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; return o; };
const text = (s) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
const link = (u) => { try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href : undefined; } catch (e) { return undefined; } };
const plain = (s) => text(s).normalize("NFKD").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
const slug = (s) => text(s).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
const gameTitle = (name) => name && name.replace(/\s*\([^()]*\)/g, "").replace(/\s*\[[^\]]*\]/g, "").trim();
const versionIn = (file) => { const m = /(?:^|[\s_(\-v])v?(\d+(?:[._]\d+)+[a-z]?|(?<=v)\d+)(?=$|[\s_)\-.])/i.exec(file.replace(/\.(zip|7z|bps|ips|ups|xdelta)$/i, "")); return m ? m[1].replace(/_/g, ".") : undefined; };
/** The original game: its No-Intro title, by the original most of the patches fit. */
const base = (system, title, crcs) => {
  const n = new Map(); for (const c of crcs) n.set(c, (n.get(c) || 0) + 1);
  const list = [...n.keys()].sort((a, b) => n.get(b) - n.get(a)).map((c) => clean({ name: roms.get(`${system}/${c}`), crc32: c }));
  const first = plain(title).slice(0, 4), named = list.filter((r) => r.name), best = named.find((r) => plain(r.name).startsWith(first)) || named[0];
  return { title: gameTitle((best || {}).name) || title, roms: list };
};

const all = []; // { system, ...record }
const add = (system, r) => { r.versions = r.versions.map((v) => clean(v)); all.push({ system, ...clean(r) }); };

for (const h of readJson("sources/romhackingcom.json", { records: [] }).records) {
  if (!h.base) continue;
  const page = `https://romhacking.com/hack/${encodeURIComponent(h.id)}`;
  add("n64", { id: "rhdc:" + h.id, title: text(h.title), kind: "hack", authors: h.authors.map(text), tags: [h.category, ...(h.tags || [])].filter(Boolean).map(text).slice(0, 12), page, mature: h.mature,
    base: base("n64", h.base.title, [h.base.crc32]),
    versions: h.versions.slice().reverse().map((v) => ({ name: versionIn(v.file), patch: clean({ url: link(v.url), format: formatOf(v.file) || undefined, archive: /\.zip$/i.test(v.file) ? "zip" : /\.7z$/i.test(v.file) ? "7z" : undefined }), base: [h.base.crc32], result: v.sha1 ? { sha1: v.sha1.toLowerCase() } : undefined })),
    sources: [{ id: "romhackingcom", page }] });
}
for (const h of readJson("sources/smwcentral.json", { records: [] }).records) {
  const page = `https://www.smwcentral.net/?p=section&a=details&id=${h.id}`;
  add("snes", { id: "smwc:" + h.id, title: text(h.title), kind: "hack", authors: h.authors.map(text), tags: [...[].concat(h.type || []), h.difficulty, ...(h.tags || [])].filter(Boolean).map(text).slice(0, 12), page,
    exits: h.exits || undefined, demo: h.demo, warnings: h.warnings, mature: (h.warnings || []).some((w) => /sexual|suggestive/.test(w)) || undefined, base: base("snes", SMW_TITLE, [SMW]),
    versions: [{ name: text(h.version), patch: { url: link(h.url), archive: "zip" }, base: [SMW] }], sources: [{ id: "smwcentral", page }] });
}
/** The archive's folder ("LoZ - Ocarina of Time") -> the No-Intro title most patches in it are for. */
const folders = new Map();
/** "Densha de Go! 64 (Japan) (En) (v1.03)": the one release with exactly that title and region, or nothing. */
const byName = new Map();
for (const r of releases) if (!r.also && r.order !== "v64") byName.set(`${r.id.split("/")[0]}|${r.name}`, r.id.split("/")[1]);
const namedBase = (system, member) => { const m = /^(.*?\([^()]*\))/.exec(String(member || "").split("/").pop()); return m ? byName.get(`${system}|${m[1]}`) : undefined; };
{
  const votes = {};
  for (const f of readJson("sources/rapatches.json", { records: [] }).records) if (f.game && f.kind !== "translation") for (const p of f.patches) {
    const t = gameTitle(roms.get(`${f.system}/${p.base}`)); if (!t) continue;
    const v = (votes[f.system + "|" + f.game] = votes[f.system + "|" + f.game] || {}); v[t] = (v[t] || 0) + 1;
  }
  for (const [k, v] of Object.entries(votes)) folders.set(k, Object.entries(v).sort((a, b) => b[1] - a[1])[0][0]);
}
/** Two file names for one hack: "SM64-BeyondCursedMirror" and "SM64-BeyondtheCursedMirror". */
function alike(a, b) {
  const tail = (n) => plain(n.includes("-") ? n.slice(n.indexOf("-") + 1) : n), x = tail(a), y = tail(b);
  if (plain(a).endsWith(y) || plain(b).endsWith(x)) return true;
  const pairs = (t) => new Set([...t].slice(1).map((c, i) => t[i] + c)), p = pairs(x), q = pairs(y);
  return (2 * [...p].filter((c) => q.has(c)).length) / (p.size + q.size || 1) > 0.7;
}
{ // RAPatches. Its number is a RetroAchievements game: a hack with its own page there, or the original, whose number every
  // translation and fix of it carries. So files are versions of one hack only with the same kind, game and nearly the same name.
  const groups = new Map(), taken = new Set();
  for (const f of readJson("sources/rapatches.json", { records: [] }).records) {
    if (!f.patches.length) continue;
    const spot = [f.system, f.ra || "", f.folder, f.game || ""].join("|");
    let g = [...(groups.get(spot) || [])].find((x) => f.ra && (f.kind === "translation" || alike(x[0].name, f.name)));
    if (!g) { g = []; if (!groups.has(spot)) groups.set(spot, []); groups.get(spot).push(g); }
    g.push(f);
  }
  const named = [];
  for (const g of [...groups.values()].flat()) {
    const f = g[0], more = f.kind === "translation" && f.game ? slug(f.game) : slug(f.name);
    let id = !f.ra ? `rap:${f.system}-${slug(f.name)}` : f.folder === "Hacks" && !taken.has(`ra:${f.ra}`) ? `ra:${f.ra}` : `ra:${f.ra}-${more}`;
    for (let n = 2, was = id; taken.has(id); n++) id = `${was}-${n}`;
    taken.add(id); named.push([id, g]);
  }
  for (const [id, files] of named) {
    const f = files[0], versions = [], translation = f.kind === "translation";
    const crcs = files.flatMap((x) => x.patches.map((p) => p.base || namedBase(x.system, p.member || x.path))).filter(Boolean);
    const original = gameTitle(crcs.map((c) => roms.get(`${f.system}/${c}`)).find(Boolean));
    const game = translation || !f.game ? original : f.game, proper = translation ? original : folders.get(f.system + "|" + f.game) || game;
    const short = f.name.split("-")[0], said = [];
    for (const x of files) for (const p of x.patches) {
      const zip = /\.zip$/i.test(x.path), n = patchName(p.member || x.path, game, short);
      said.push(n);
      // an IPS or xdelta patch doesn't say what it fits: take it from the same patch as a BPS beside it, or from its name
      const stem = (m) => String(m).toLowerCase().replace(/\.[^.]+$/, ""), twin = p.base ? undefined : x.patches.find((o) => o.base && stem(o.member) === stem(p.member));
      const by = p.base || twin ? undefined : namedBase(f.system, p.member || x.path);
      versions.push({ name: n.version, patch: clean({ url: "https://raw.githubusercontent.com/RetroAchievements/RAPatches/main/" + x.path.split("/").map(encodeURIComponent).join("/"), format: p.format, archive: zip ? "zip" : undefined, member: zip ? p.member : undefined }),
        base: p.base || twin || by ? [p.base || (twin && twin.base) || by] : undefined, baseBy: by ? "name" : undefined, result: p.crc32 ? { crc32: p.crc32, size: p.size } : undefined });
    }
    versions.sort((a, b) => (b.name || "").localeCompare(a.name || "", "en", { numeric: true }));
    const lang = translation ? files.map((x) => x.game).find(Boolean) : undefined;
    // "Pokemon - FireRed Version - Radical Red" -> "Radical Red"
    if (original) for (const n of said) if (n.title.toLowerCase().startsWith(original.toLowerCase() + " - ")) n.title = n.title.slice(original.length + 3);
    let title = translation ? (original || said[0].title || nameFrom(f.name)) + (lang ? ` (${lang})` : "") : (said.find((n) => n.title) || {}).title || nameFrom(f.name);
    if (f.kind === "improvement" && game && !plain(title).includes(plain(game))) title = `${game}: ${title}`;
    const authors = [...new Set(said.flatMap((n) => (n.author || "").split(/\s*,\s*/)).filter((a) => a && !/^(unknown|various|hack|aftermarket|demo|beta|final|fix(ed)?|.*(MSU-1|OST|edition|version|update).*)$/i.test(a)))].slice(0, 6);
    const page = f.ra ? `https://retroachievements.org/game/${f.ra}` : "https://github.com/RetroAchievements/RAPatches/tree/main/" + f.path.split("/").slice(0, -1).map(encodeURIComponent).join("/");
    add(f.system, { id, title, kind: f.kind, language: lang, authors, page, base: base(f.system, proper || said[0].title || nameFrom(f.name), crcs), versions, sources: [{ id: "rapatches", page }] });
  }
}
/** "17530-PokemonUnbound.zip" -> "Pokemon Unbound" */
function nameFrom(n) {
  return text(n.replace(/[_-]+/g, " ").replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/(\d)([A-Z][a-z])/g, "$1 $2"));
}
/**
 * What a patch's own name says: "SMW - Some Title (v1.1) (Author).bps" -> { title, version, author }. The archive names
 * them all this way: the game or its short name, the title, then brackets for region, languages, version and author.
 */
function patchName(member, game, short) {
  const s = member.split("/").pop().replace(/\.[^.]+$/, ""), tags = [...s.matchAll(/\(([^()]*)\)/g)].map((m) => m[1].trim());
  const region = (t) => /^(USA|Europe|Japan|World|Asia|Korea|France|Germany|Spain|Italy|Australia|Brazil|China|Taiwan|Unl|NA|JP?|U|E|Rev \w+)(, ?\w+)*$/i.test(t) || /^([A-Z][a-z](-\w+)?)(,\s*[A-Z][a-z](-\w+)?)*$/.test(t);
  const ver = tags.map((t) => /^(?:v|ver\.? ?|version )?(\d[\w.\-]*)$/i.exec(t) || /^v(\d\S*)$/i.exec(t)).find(Boolean);
  const isVer = (t) => /^(?:v|ver\.? ?|version )?\d[\w.\-]*$/i.test(t) || /^v\d\S*$/i.test(t);
  const words = tags.filter((t) => t && !region(t) && !isVer(t));
  let stem = s.replace(/\s*\([^()]*\)/g, "").trim();
  const cut = stem.indexOf(" - ");
  if (game && plain(stem) === plain(game)) stem = words.length > 1 ? words.shift() : "";
  else if (game && plain(stem).startsWith(plain(game)) && stem.includes(" - ") && plain(stem.split(" - ").slice(game.split(" - ").length).join(" - ")).length > 2 && plain(stem.split(" - ").slice(0, game.split(" - ").length).join(" - ")) === plain(game)) stem = stem.split(" - ").slice(game.split(" - ").length).join(" - ");
  else if (cut > 0 && (/^[A-Z0-9&]{2,8}$/.test(stem.slice(0, cut)) || plain(stem.slice(0, cut)) === plain(short || ""))) stem = stem.slice(cut + 3);
  const last = tags[tags.length - 1];
  return { title: text(stem), version: ver ? ver[1] : undefined, author: words.length && last === words[words.length - 1] ? text(last) : undefined };
}
for (const h of readJson("sources/by-hand.json", { records: [] }).records) add(h.system, { ...h, system: undefined, sources: [clean({ id: "byhand", page: h.page })] });
{
  const groups = new Map();
  for (const h of readJson("sources/libretro.json", { records: [] }).records) { const k = h.system + "|" + h.name; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(h); }
  for (const hs of groups.values()) {
    const h = hs[0], m = /^(.*?)\s*\[(?:.* )?(Hack|T-\w+)\s+by\s+([^\])]+)[\])]$/i.exec(h.name), page = link(h.page);
    add(h.system, { id: "libretro:" + h.crc32, title: text(m ? m[1] : h.name), kind: m && /^T-/i.test(m[2]) ? "translation" : "hack", authors: [text(h.author || (m && m[3]))].filter(Boolean), page,
      base: { title: gameTitle(h.rom.replace(/\.\w+$/, "")), roms: [] },
      versions: hs.map((x) => ({ name: x.version || (/version \(([^)]+)\)/.exec(x.description || "") || [])[1], result: clean({ crc32: x.crc32, sha1: x.sha1, size: x.size || undefined }) })),
      sources: [clean({ id: "libretro", page })] });
  }
}

/** Two records are one hack when a version makes the same file, or when both change the same game and only they have that title. */
function merge(list) {
  const rank = (r) => ["rhdc", "smwc", "ra", "rap", "libretro", "hand"].indexOf(r.id.split(":")[0]);
  list.sort((a, b) => rank(a) - rank(b) || byId(a, b));
  const names = (r) => r.versions.flatMap((v) => (v.result ? [v.result.crc32 && "c" + v.result.crc32, v.result.sha1 && "s" + v.result.sha1].filter(Boolean) : []));
  const key = (r) => { let p = plain(r.title); if (/^pokemon/i.test((r.base || {}).title || "")) p = "pokemon" + p.replace(/^pokemon/, "").replace(/version$/, ""); return p.length >= 8 && r.base && r.base.title ? plain(r.base.title) + "|" + p : null; };
  const count = new Map(); // title -> source -> how many
  for (const r of list) { const k = key(r); if (k) { const s = r.sources[0].id, c = count.get(k) || {}; c[s] = (c[s] || 0) + 1; count.set(k, c); } }
  const byHash = new Map(), byTitle = new Map(), out = [];
  for (const r of list) {
    let into = null;
    for (const h of names(r)) if (byHash.has(h)) { into = byHash.get(h); break; }
    if (r.with) { into = out.find((x) => x.id === r.with); if (!into) throw new Error(`by-hand.json: no ${r.with}`); into.base = r.base; into.versions = [...r.versions, ...into.versions]; r.versions = []; delete r.with; }
    const k = key(r);
    if (!into && k && Object.values(count.get(k)).every((n) => n === 1) && byTitle.has(k)) into = byTitle.get(k);
    if (into && into.sources.some((s) => s.id === r.sources[0].id)) into = null; // one source's two records stay two
    if (into) {
      const have = new Set(names(into));
      for (const v of r.versions) { const ns = names({ versions: [v] }); if (!ns.length || !ns.some((n) => have.has(n))) into.versions.push(v); else {
        const same = into.versions.find((x) => names({ versions: [x] }).some((n) => ns.includes(n))); same.result = { ...v.result, ...same.result }; if (!same.name && v.name) same.name = v.name; } }
      if (r.base) { const c = new Set(into.base.roms.map((x) => x.crc32)); for (const x of r.base.roms) if (!c.has(x.crc32)) into.base.roms.push(x); }
      if (!into.authors && r.authors) into.authors = r.authors;
      if (r.id.startsWith("libretro:") && /^rap?:/.test(into.id) && into.kind === "hack") into.title = r.title; // written by hand, not from a file name
      into.sources.push(...r.sources);
    } else { out.push(r); into = r; if (k && !byTitle.has(k)) byTitle.set(k, r); }
    for (const h of names(r)) if (!byHash.has(h)) byHash.set(h, into);
  }
  for (const r of out) {
    const seen = new Set();
    r.versions = r.versions.filter((v) => { const k = v.result && v.result.crc32 && v.base ? v.base + ">" + v.result.crc32 : null; if (!k) return true; if (seen.has(k)) return false; seen.add(k); return true; });
    if (/^rap?:/.test(r.id) || r.sources.some((s) => s.id === "byhand")) r.versions.sort((a, b) => (b.name || "").localeCompare(a.name || "", "en", { numeric: true }));
  }
  return out.sort(byId);
}

/** A patch for an already patched game: say which hack that is. */
function nameHackBases(records) {
  const made = new Map();
  for (const r of records) for (const v of r.versions) if (v.result && v.result.crc32 && !made.has(v.result.crc32)) made.set(v.result.crc32, { id: r.id, name: v.name && !r.title.includes(v.name) ? `${r.title} ${v.name}` : r.title });
  for (const r of records) for (const x of r.base.roms || []) { const h = !x.name && made.get(x.crc32); if (h) { x.name = h.name; x.hack = h.id; } }
}
/** Every No-Intro release of each game that a record changes: { title: [{ name, crc32, order }] } */
function gamesOf(system, records) {
  const s = systems[system], mine = releases.filter((r) => r.id.startsWith(system + "/") && !r.also), out = {};
  const byTitle = new Map(), byCode = new Map(), push = (m, k, r) => { if (!m.has(k)) m.set(k, []); m.get(k).push(r); };
  const code = (r) => (s.code && r.serial ? r.serial.slice(...s.code) : null);
  for (const r of mine) { push(byTitle, gameTitle(r.name), r); if (code(r)) push(byCode, code(r), r); }
  for (const t of [...new Set(records.map((r) => r.base.title))].sort()) {
    const own = [t, ...((s.same || {})[t] || [])].flatMap((x) => byTitle.get(x) || []), set = new Set(own);
    for (const c of new Set(own.map(code).filter(Boolean))) for (const r of byCode.get(c)) if (!/\((Unl|Pirate|Aftermarket|Homebrew|Program)\)/.test(r.name) && !(s.not || []).some((x) => gameTitle(r.name) === x)) set.add(r);
    if (set.size) out[t] = [...set].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : byId(a, b))).map((r) => clean({ name: r.name, crc32: r.id.split("/")[1], order: r.order }));
  }
  return out;
}

const prev = readJson("v1/index.json", { version: 0, files: {}, lists: {} });
const writeOnly = (rel, d) => { fs.mkdirSync(path.dirname(path.join(ROOT, "v1", rel)), { recursive: true }); fs.writeFileSync(path.join(ROOT, "v1", rel), JSON.stringify(d) + "\n"); };
const index = { format: 1, version: prev.version || 0, updatedAt: prev.updatedAt || today, sources: SOURCES, files: {}, lists: {} };
const entry = (rel, old, more) => { const b = fs.readFileSync(path.join(ROOT, "v1", rel)), s = sha256(b); return { path: rel, version: old && old.sha256 === s ? old.version : ((old && old.version) || 0) + 1, sha256: s, bytes: b.length, ...more }; };
const ids = new Map();
for (const system of Object.keys(systems)) {
  const records = merge(all.filter((r) => r.system === system)).map(({ system: _, ...r }) => r);
  for (const r of records) ids.set(r.id, system);
  nameHackBases(records);
  writeRecords(`v1/hacks/${system}.json`, { format: 1, system, games: gamesOf(system, records) }, records);
  index.files[system] = entry(`hacks/${system}.json`, prev.files[system], { count: records.length });
}
fs.mkdirSync(path.join(ROOT, "v1/lists"), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, "lists")).filter((f) => f.endsWith(".json")).sort()) {
  const l = readJson("lists/" + f), id = f.slice(0, -5);
  const wrong = require("./check-list.js")(l, id, ids); if (wrong.length) throw new Error(`lists/${f}: ${wrong.join("; ")}`);
  fs.writeFileSync(path.join(ROOT, "v1/lists", f), JSON.stringify(l) + "\n");
  index.lists[id] = entry(`lists/${f}`, prev.lists[id], { name: l.name, curator: l.curator.name, count: l.items.length });
}
for (const f of fs.readdirSync(path.join(ROOT, "v1/lists"))) if (!index.lists[f.slice(0, -5)]) fs.unlinkSync(path.join(ROOT, "v1/lists", f));
for (const system of Object.keys(systems)) { // cheats/<system>.json, written by the cheats collector
  const c = readJson(`cheats/${system}.json`, null); if (!c) continue;
  const wrong = require("./check-cheats.js")(c, system, ids, SOURCES); if (wrong.length) throw new Error(`cheats/${system}.json: ${wrong.slice(0, 10).join("; ")}`);
  writeOnly(`cheats/${system}.json`, c);
  (index.cheats = index.cheats || {})[system] = entry(`cheats/${system}.json`, (prev.cheats || {})[system], { count: c.records.length });
}
const same = (i) => JSON.stringify([i.sources, i.files, i.lists, i.cheats]);
if (same(index) !== same(prev)) { index.version++; index.updatedAt = today; }
fs.writeFileSync(path.join(ROOT, "v1/index.json"), JSON.stringify(index, null, 1) + "\n");
console.log("version", index.version, Object.entries(index.files).map(([k, f]) => `${k} ${f.count} (${Math.round(f.bytes / 1024)} KB)`).join(", "), "lists", Object.keys(index.lists).length);
