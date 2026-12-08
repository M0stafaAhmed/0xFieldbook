// Generate presentation-only light variants. Original SVGs and vault sources are never written.
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
const root = "dist";
const originalDir = join(root, "diagrams");
const outputDir = join(root, "diagram-themes", "light");
const colorAttribute = /\b(fill|stroke|stop-color|color|flood-color)="(#[0-9a-fA-F]{6})"/g;
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
const luminance = hex => rgb(hex).map(x => x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
const contrast = (a,b) => {const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
function hsl(hex){
  const [r,g,b]=rgb(hex), max=Math.max(r,g,b), min=Math.min(r,g,b), d=max-min, l=(max+min)/2;
  let h=0;const s=d?d/(1-Math.abs(2*l-1)):0;
  if(d) h=(max===r?(g-b)/d+(g<b?6:0):max===g?(b-r)/d+2:(r-g)/d+4)*60;
  return {h,s,l};
}
function hexFromHsl(h,s,l){
  const a=s*Math.min(l,1-l);
  const f=n=>{const k=(n+h/30)%12;return l-a*Math.max(-1,Math.min(k-3,9-k,1));};
  return "#"+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,"0")).join("");
}
const shared = new Map(Object.entries({
  "#15171c":"#f3f2ee","#1c1f26":"#faf9f6","#242832":"#e9e8e3",
  "#e8e9ec":"#292e35","#9aa0ad":"#505a65","#8b93a1":"#59646e",
  "#d4922a":"#8b570e","#4fb3bf":"#176b77","#4fae6c":"#286a43",
  "#3a3f4a":"#7b807b","#4b5565":"#66717c"
}));
function palette(attribute,raw){
  const hex=raw.toLowerCase();
  if(shared.has(hex))return shared.get(hex);
  const {h,s,l}=hsl(hex);
  const lum=luminance(hex);
  // Light surfaces are warm neutral or softly tinted. Dark lines remain discernible.
  if(lum<0.11){
    if(attribute==="stroke")return hexFromHsl(h,Math.min(s,.35),.40);
    return hexFromHsl(s<.18?45:h,Math.min(s,.22),Math.max(.88, .98-l*.25));
  }
  // Retain the hue of accent colors; neutral text stays neutral. Choose a
  // dark ink with at least 4.5:1 contrast against the raised light surface.
  let lightness=s<.18?.34:Math.min(.36,.23+l*.16);
  let output=hexFromHsl(h,Math.min(.8,s),lightness);
  while(contrast(output,"#e9e8e3")<4.5 && lightness>.05){
    lightness-=.01;output=hexFromHsl(h,Math.min(.8,s),lightness);
  }
  return output;
}
const names=(await readdir(originalDir)).filter(x=>x.endsWith(".svg")).sort();
assert.ok(names.length,"No original diagrams found");
await mkdir(outputDir,{recursive:true});
const assets=new Set(names);
let transformed=0;
for(const name of names){
  const original=await readFile(join(originalDir,name),"utf8");
  let count=0;
  // Replace only SVG presentation attributes inside opening tags; text,
  // paths, viewBox, IDs, links, titles and captions remain byte-identical.
  const variant=original.replace(/<[^!?/][^>]*>/g,tag=>tag.replace(colorAttribute,(_,a,c)=>{count++;return a+'="'+palette(a,c)+'"';}));
  assert.ok(count>0,"No supported color attributes: "+name);
  const normal=x=>x.replace(/<[^!?/][^>]*>/g,tag=>tag.replace(colorAttribute,(_,a)=>a+'="COLOR"'));
  assert.equal(normal(variant),normal(original),"Unexpected non-color change: "+name);
  await writeFile(join(outputDir,name),variant);
  transformed++;
}
const assetRef=/\b(src|srcset)="\/diagrams\/([A-Za-z0-9_-]+\.svg)"/g;
const markup=/<picture\b[^>]*>[\s\S]*?<\/picture>|<img\b[^>]*>/gi;
const pages=(await readdir(root,{recursive:true})).filter(p=>p.endsWith(".html"));
let pairs=0;
for(const page of pages){
  const path=join(root,page), html=await readFile(path,"utf8");
  const result=html.replace(markup,tag=>{
    const refs=[...tag.matchAll(assetRef)];
    if(!refs.length)return tag;
    for(const m of refs)assert.ok(assets.has(m[2]),"Unknown diagram asset "+m[2]);
    const dark=tag.replace(/^<(picture|img)\b/i,'<$1 data-theme-image="dark"');
    const light=tag.replace(assetRef,(_,a,name)=>a+'="/diagram-themes/light/'+name+'"')
      .replace(/^<(picture|img)\b/i,'<$1 data-theme-image="light" data-pagefind-ignore="all"');
    pairs++;
    return dark+light;
  });
  if(result!==html)await writeFile(path,result);
}
assert.ok(pairs>0,"No diagram images matched in built documents");
console.log("Theme variants generated:",transformed,"SVGs;",pairs,"paired figures. Originals preserved; only color presentation attributes changed.");
