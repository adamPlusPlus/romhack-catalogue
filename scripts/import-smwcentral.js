"use strict";
// SMW Central's Super Mario World hacks, from the JSON list the site answers programs with. One slow pass (about 60
// requests), only the list: the site's pages ask visitors to prove they are human, so they are never read here.
const { getJson, writeRecords, byId } = require("./lib.js");
const PAUSE = 6000;
(async () => {
  const out = [];
  for (let n = 1, last = 1; n <= last; n++) {
    const j = await getJson(`https://www.smwcentral.net/ajax.php?a=getsectionlist&s=smwhacks&u=0&n=${n}&o=date&d=asc`, PAUSE);
    if (!Array.isArray(j.data)) throw new Error("the list has changed shape");
    last = j.last_page;
    for (const h of j.data) {
      if (h.obsoleted_by) continue;
      const f = h.raw_fields || {};
      out.push({ id: String(h.id), title: h.name, authors: (h.authors || []).map((a) => a.name), version: f.version || undefined, url: h.download_url,
        type: f.type, difficulty: (h.fields || {}).difficulty, exits: f.length, demo: f.demo || undefined, sa1: f.sa1 || undefined,
        warnings: (f.warnings || []).length ? f.warnings : undefined, tags: h.tags });
    }
    if (n === last && out.length < j.total * 0.8) throw new Error(`only ${out.length} of ${j.total}`);
  }
  const seen = new Map(out.map((r) => [r.id, r]));
  writeRecords("sources/smwcentral.json", { source: "smwcentral" }, [...seen.values()].sort(byId));
  console.log("smwcentral", seen.size);
})().catch((e) => { console.error(e); process.exit(1); });
