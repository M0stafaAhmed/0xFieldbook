import assert from "node:assert/strict";
import fs from "node:fs";
const pages=fs.readdirSync("dist",{recursive:true}).filter(p=>p.endsWith("index.html"));
assert.equal(pages.length,45);
const groups=new Set();
for(const p of pages){
  const html=fs.readFileSync("dist/"+p,"utf8");
  assert.match(html,/<title>[^<]*0xFieldbook<\/title>/);
  assert.match(html,/href="\/fieldbook-mark.svg"/);
  const section=html.match(/data-fieldbook-section="([^"]+)"/)?.[1];
  assert.ok(section,p);groups.add(section);
  if(section!=="home") assert.match(html,/class="fieldbook-section-band"/);
  assert.match(html,/data-theme-controls/);
  const menus=[...html.matchAll(/<ul class="fieldbook-nav-list">/g)];
  assert.equal(menus.length,2,p+" shared navigation instances");
  assert.doesNotMatch(html,/<li\b[^>]*class="sidebar-group-item"[^>]*data-section="search"/,p+" duplicate search menu entry");
  assert.equal((html.match(/<a\b[^>]*class="search-link"[^>]*>/g)||[]).length,1,p+" toolbar search");
  assert.equal((html.match(/<button\b[^>]*data-back-to-top\b[^>]*>/g)||[]).length,1,p+" back-to-top control");
  assert.match(html,/<button\b[^>]*data-back-to-top\b[^>]*aria-label="Back to top"[^>]*hidden[^>]*>/,p+" accessible initially hidden control");
}
assert.deepEqual([...groups].sort(),["exam","home","lessons","machines","methodology","poc-library","search","timeline"]);
const home=fs.readFileSync("dist/index.html","utf8");
for(const text of ["Investigate. Validate. Document.","OSCP Exam — Penetration Testing","IT GATE Academy OSCP-Style Examination","All ten user/root flags are marked obtained and submitted based on participant confirmation."]){assert.ok(home.includes(text),text);}
for(const route of ["/machines/ve-01","/machines/ea-01","/machines/me-01","/machines/ha-01","/machines/in-01","/methodology","/lessons","/poc-library","/exam","/timeline"]){assert.ok(home.includes('href="'+route+'"'),route);}
assert.ok(fs.existsSync("dist/fieldbook-mark.svg"));
console.log("Fieldbook UI checks passed: 45 routes, eight identities, original homepage examination copy and destinations, theme controls and favicon.");
