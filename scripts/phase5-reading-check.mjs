import assert from "node:assert/strict";
import { readdir,readFile } from "node:fs/promises";
import { join } from "node:path";
const originals=(await readdir("public/diagrams")).filter(x=>x.endsWith(".svg")).sort();
const variants=(await readdir("dist/diagram-themes/light")).filter(x=>x.endsWith(".svg")).sort();
assert.deepEqual(variants,originals);
const stripPaint = s => s.replace(/<[^!?/][^>]*>/g,t=>t.replace(/\b(fill|stroke|stop-color|color|flood-color)="(#[0-9a-fA-F]{6})"/g,'$1="COLOR"'));
for(const f of originals){
  const src=await readFile(join("public/diagrams",f),"utf8");
  const output=await readFile(join("dist/diagrams",f),"utf8");
  const variant=await readFile(join("dist/diagram-themes/light",f),"utf8");
  assert.equal(src,output,"Original diagram modified: "+f);
  assert.equal(stripPaint(src),stripPaint(variant),"Non-paint SVG change: "+f);
  assert.notEqual(src,variant,"No visible variant generated: "+f);
}
const pages=(await readdir("dist",{recursive:true})).filter(p=>p.endsWith("index.html"));
let pairCount=0,codePages=0;
for(const f of pages){
  const html=await readFile(join("dist",f),"utf8");
  const dark=(html.match(/data-theme-image="dark"/g)||[]).length;
  const light=(html.match(/data-theme-image="light"/g)||[]).length;
  assert.equal(dark,light,f+" missing theme partner");
  pairCount+=dark;
  if(html.includes("--shiki-dark:") && html.includes("--shiki-light:"))codePages++;
}
assert.ok(pairCount>0);
assert.ok(codePages>0,"Dual syntax palettes not generated");
console.log("Phase 5 integrity passed:",originals.length,"original SVGs byte-identical;",variants.length,"color-only variants;",pairCount,"paired figures;",codePages,"pages with dual syntax palettes.");
