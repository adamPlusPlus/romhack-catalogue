"use strict";
// What is wrong with a curator's list, in words: [] when it is fine. ids: Map of every hack id in the catalogue.
module.exports = function (l, id, ids) {
  const bad = [], str = (v, max) => typeof v === "string" && v.trim() && v.length <= max, web = (v) => typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v);
  if (!/^[a-z0-9-]{1,60}$/.test(id)) bad.push("the file name takes only a-z, 0-9 and dashes");
  if (!l || l.format !== 1) return bad.concat("format must be 1");
  if (l.id !== id) bad.push(`id must be "${id}", like the file name`);
  if (!str(l.name, 80)) bad.push("name is missing or over 80 letters");
  if (!l.curator || !str(l.curator.name, 60)) bad.push("curator.name is missing or over 60 letters");
  if (l.curator && l.curator.url !== undefined && !web(l.curator.url)) bad.push("curator.url must be an https link");
  if (l.about !== undefined && !str(l.about, 400)) bad.push("about is over 400 letters");
  if (!Array.isArray(l.items) || !l.items.length || l.items.length > 500) return bad.concat("items: 1 to 500 hacks");
  l.items.forEach((x, i) => {
    const at = `item ${i + 1}: `;
    if (x.hack !== undefined) { if (ids && !ids.has(x.hack)) bad.push(at + `no hack "${x.hack}" in the catalogue`); }
    else { if (!str(x.title, 160)) bad.push(at + "needs a hack id, or a title"); if (!web(x.page)) bad.push(at + "needs an https page"); if (!str(x.system, 20)) bad.push(at + "needs a system"); }
    if (x.note !== undefined && !str(x.note, 300)) bad.push(at + "note is over 300 letters");
  });
  return bad;
};
