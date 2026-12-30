"use strict";
// Romhacking.com (Super Mario 64 and its relatives) from the site's own API, one page at a time.
const { getJson, writeRecords, byId, hex8 } = require("./lib.js");
const API = "https://api.romhacking.com";
(async () => {
  const out = new Map();
  let next = "/v4/hacks?pageSize=100&mature=allow&sortBy=uploaded&sortOrder=asc", pages = 0;
  while (next && pages++ < 200) {
    const j = await getJson(API + next, 2000);
    if (!Array.isArray(j.results)) throw new Error("the list has changed shape");
    for (const h of j.results) {
      if (h.private || h.locked || !h.approved || h.archived) continue;
      const versions = (h.versions || []).filter((v) => v.approved && !v.archived && v.download && !v.download.secured)
        .map((v) => ({ file: v.download.fileName, url: API + v.download.directHref, sha1: v.patchedSha1 || undefined }));
      out.set(h.urlTitle, { id: h.urlTitle, title: h.title, authors: (h.authors || []).map((a) => a.username), tags: h.tags, category: h.category || undefined,
        mature: h.mature || undefined, base: h.baseRom ? { title: h.baseRom.gameName, variant: h.baseRom.variant, crc32: hex8(h.baseRom.crc32) } : undefined, versions });
    }
    next = j.results.length ? j.next : null;
  }
  if (out.size < 100) throw new Error("too few: " + out.size);
  writeRecords("sources/romhackingcom.json", { source: "romhackingcom" }, [...out.values()].sort(byId));
  console.log("romhackingcom", out.size, "in", pages, "pages");
})().catch((e) => { console.error(e); process.exit(1); });
