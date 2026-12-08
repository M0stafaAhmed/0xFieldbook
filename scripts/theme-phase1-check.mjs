import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const script = fs.readFileSync("public/theme.js", "utf8");
function fixture({preference="system", dark=false, reduced=false, supported=true, fail=false, storageFail=false}={}) {
  const el=()=>({dataset:{},listeners:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.listeners[k]=v;},getBoundingClientRect(){return {left:280,top:10,width:44,height:44}},matches(){return false;}});
  const root=el(), toggle=el(), auto=el(), control=el();
  root.dataset.themePreference=preference;
  control.querySelector=s=>s==="[data-theme-toggle]"?toggle:auto;
  const mq={matches:dark,addEventListener(k,f){this.change=f;}};
  const stored={}, anim=[];
  const document={documentElement:root,querySelector:()=>control};
  if(supported) document.startViewTransition=cb=>{cb();return {ready:fail?Promise.reject(Error("fixture")):Promise.resolve(),finished:Promise.resolve(),skipTransition(){}}};
  root.animate=(frames,options)=>{anim.push({frames,options});return {finished:Promise.resolve()}};
  const window=el();
  vm.runInNewContext(script,{document,window,innerWidth:360,innerHeight:800,Math,String,matchMedia:q=>q.includes("reduced")?{matches:reduced}:mq,localStorage:{setItem(k,v){if(storageFail)throw Error("denied");stored[k]=v;}}});
  return {root,toggle,auto,mq,stored,anim,window};
}
const settle=()=>new Promise(r=>setImmediate(r));
const f=fixture();
assert.equal(f.root.dataset.theme,"light");
assert.equal(f.auto.attrs["aria-pressed"],"true");
f.toggle.listeners.click(); await settle();
assert.equal(f.root.dataset.theme,"dark");
assert.equal(f.stored["0xfieldbook-theme"],"dark");
assert.equal(f.anim.length,1);
assert.equal(f.anim[0].options.duration,600);
assert.match(f.anim[0].frames.clipPath[1],/circle\(\d+px at 302px 32px\)/);
assert.ok(!("themeTransitioning" in f.root.dataset));
f.toggle.listeners.click(); await settle();
assert.equal(f.root.dataset.theme,"light");
assert.equal(f.anim.length,2);
f.auto.listeners.click(); await settle();
assert.equal(f.auto.attrs["aria-pressed"],"true");
f.mq.matches=true; f.mq.change(); assert.equal(f.root.dataset.theme,"dark");
f.window.listeners.storage({key:"0xfieldbook-theme",newValue:"light"}); assert.equal(f.root.dataset.theme,"light");
f.window.listeners.storage({key:"0xfieldbook-theme",newValue:"invalid"}); assert.equal(f.root.dataset.theme,"dark");
for(const options of [{reduced:true},{supported:false},{fail:true},{storageFail:true}]){
  const x=fixture(options); x.toggle.listeners.click();await settle();assert.equal(x.root.dataset.theme,"dark");assert.ok(!("themeTransitioning" in x.root.dataset));if(options.reduced||options.supported===false)assert.equal(x.anim.length,0);
}
const rapid=fixture(); rapid.toggle.listeners.click(); rapid.toggle.listeners.click(); await settle(); assert.equal(rapid.anim.length,1); assert.equal(rapid.root.dataset.theme,"dark");
console.log("Phase 1 theme-state fixtures passed: both directions, persistence, system, storage, reduced motion, unsupported API, rejected transition, storage denied, rapid click.");
const init=fs.readFileSync("src/layouts/BaseLayout.astro","utf8").match(/<script is:inline>([\s\S]*?)<\/script>/)[1];
for(const [stored,dark,expected] of [["light",true,"light"],["dark",false,"dark"],["invalid",true,"dark"],[null,false,"light"]]){
  const root={dataset:{}};vm.runInNewContext(init,{document:{documentElement:root},localStorage:{getItem:()=>stored},matchMedia:()=>({matches:dark})});assert.equal(root.dataset.theme,expected);
}
const denied={dataset:{}};vm.runInNewContext(init,{document:{documentElement:denied},localStorage:{getItem(){throw Error("denied")}},matchMedia:()=>({matches:true})});assert.equal(denied.dataset.theme,"dark");
console.log("Pre-paint preference fixtures passed.");
const pages=fs.existsSync("dist/index.html")?fs.readdirSync("dist",{recursive:true}).filter(p=>p.endsWith("index.html")):[];
if(pages.length){
  for(const p of pages){const html=fs.readFileSync("dist/"+p,"utf8");assert.match(html,/data-theme-controls/);assert.match(html,/0xfieldbook-theme/);assert.match(html,/src="\/theme.js"/);}
  assert.equal(pages.length,45);
  console.log("Verified theme initialization and controls across all 45 built pages.");
}
