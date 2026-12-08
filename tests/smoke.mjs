import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const html=fs.readFileSync("index.html","utf8");
const js=fs.readFileSync("assets/app.js","utf8");
const css=fs.readFileSync("assets/style.css","utf8");
const csv=fs.readFileSync("assets/final-420-nail-sequence.csv","utf8").trim();
new vm.Script(js,{filename:"assets/app.js"});

const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,"HTML contains duplicate IDs");
const idSet=new Set(ids);
const refs=[...js.matchAll(/\$\("([^"]+)"\)/g)].map(m=>m[1]);
const missing=[...new Set(refs.filter(id=>!idSet.has(id)))];
assert.deepEqual(missing,[],"JavaScript references missing HTML IDs");

for(const path of ["assets/style.css","assets/app.js","assets/final-420-nail-sequence.csv","manifest.webmanifest","sw.js","assets/icon.svg"]) {
  assert.ok(fs.existsSync(path),`Missing required app asset: ${path}`);
}
assert.match(html,/<meta name="viewport"/);
assert.match(html,/<link rel="manifest"/);
assert.match(css,/prefers-reduced-motion/);
assert.match(js,/rf983-string-art-projects-v2/);
assert.ok(js.includes("final-420-nail-sequence.csv"),"App loads the supplied fixed sequence CSV");
assert.match(js,/no route optimisation performed/);
assert.match(js,/function openTiledTemplate\(\)/);
assert.ok(idSet.has("printTiledTemplate"),"A4 tiled template control is present");

assert.match(html,/id="pins" type="range" min="420" max="420" step="1" value="420" disabled/);
assert.match(html,/id="lines" type="range" min="5000" max="5000" step="1" value="5000" disabled/);

const rows=csv.split(/\r?\n/);
assert.equal(rows[0],"Step,From nail,To nail","Sequence CSV header is correct");
assert.equal(rows.length,5001,"Sequence contains exactly 5,000 connections");
const route=rows.slice(1).map((line,index)=>{
  const values=line.split(",").map(Number);
  assert.equal(values.length,3,`Malformed CSV row at step ${index+1}`);
  assert.equal(values[0],index+1,`Step numbering error at ${index+1}`);
  assert.ok(Number.isInteger(values[1])&&values[1]>=1&&values[1]<=420,`Invalid starting nail at step ${index+1}`);
  assert.ok(Number.isInteger(values[2])&&values[2]>=1&&values[2]<=420,`Invalid ending nail at step ${index+1}`);
  return values;
});
assert.equal(route[0][1],1,"Sequence starts at nail 1");
for(let i=1;i<route.length;i++)assert.equal(route[i][1],route[i-1][2],`Route continuity error at step ${i+1}`);
console.log("RF983 fixed-sequence smoke checks passed.");
console.log(`Checked ${ids.length} unique HTML IDs, ${refs.length} JavaScript references, and all ${route.length} ordered connections.`);
