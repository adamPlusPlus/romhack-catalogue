"use strict";
// What is wrong with a system's cheats file, in words: [] when it is fine.
module.exports = function (d, system, ids, sources) {
  const bad = [], str = (v, max) => typeof v === "string" && v.trim() && v.length <= max;
  if (!d || d.format !== 1 || d.system !== system || !Array.isArray(d.records)) return ["format 1, the system and records are needed"];
  d.records.forEach((r, i) => {
    const say = (m) => bad.push(`${r.hack || "entry " + (i + 1)}: ${m}`);
    if (ids.get(r.hack) !== system) say("no such hack in this system");
    if (!sources[r.source]) say(`source "${r.source}" isn't in scripts/sources.js`);
    if (r.page !== undefined && !/^https?:\/\/\S+$/.test(r.page)) say("page");
    if ((r.crc32 || []).some((c) => !/^[0-9a-f]{8}$/.test(c))) say("crc32 is 8 lower case hex digits");
    if (!Array.isArray(r.cheats) || !r.cheats.length) return say("no cheats");
    const names = new Set(r.cheats.map((c) => c.desc));
    for (const c of r.cheats) {
      if (!str(c.desc, 200) || !str(c.code, 20000)) say("a cheat needs desc and code");
      if (!["gs", "ar", "cb", "raw"].includes(c.type)) say(`type "${c.type}"`);
      if (c.needs !== undefined && !names.has(c.needs)) say(`needs "${c.needs}", which isn't in its list`);
    }
  });
  return bad;
};
