import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const html=fs.readFileSync("index.html","utf8");
const js=fs.readFileSync("assets/app.js","utf8");
const css=fs.readFileSync("assets/style.css","utf8");
const worker=fs.readFileSync("assets/generator-worker.js","utf8");
new vm.Script(js,{filename:"assets/app.js"});
new vm.Script(worker,{filename:"assets/generator-worker.js"});
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,"HTML contains duplicate IDs");
const idSet=new Set(ids);
const refs=[...js.matchAll(/\$\("([^"]+)"\)/g)].map(m=>m[1]);
const missing=[...new Set(refs.filter(id=>!idSet.has(id)))];
assert.deepEqual(missing,[],"JavaScript references missing HTML IDs");
for(const path of ["assets/style.css","assets/app.js","assets/generator-worker.js","manifest.webmanifest","sw.js","assets/icon.svg"])assert.ok(fs.existsSync(path),`Missing required app asset: ${path}`);
assert.match(html,/<meta name="viewport"/);
assert.match(html,/<link rel="manifest"/);
assert.match(css,/prefers-reduced-motion/);
assert.match(js,/rf983-string-art-projects-v2/);
assert.match(js,/new Worker\("\.\/assets\/generator-worker\.js"\)/);
assert.match(js,/function openTiledTemplate\(\)/);
assert.ok(idSet.has("printTiledTemplate"),"A4 tiled template control is present");
assert.ok(idSet.has("backgroundMode"),"Background cleanup selector is present");
assert.ok(idSet.has("localContrast")&&idSet.has("shadowLift")&&idSet.has("portraitPreset"),"Portrait controls are present");
assert.match(js,/Integral-image local contrast/);
assert.match(js,/function updateFocusLabels\(\)/);
assert.match(js,/Starting the dedicated thread-art engine/);
assert.match(html,/One photograph\. One carefully tuned string-art design/);




assert.match(html,/id="pins" type="range" min="80" max="480" step="10" value="420"/);
assert.match(js,/ctx\.globalAlpha=\.20/);
assert.match(worker,/type:"complete"/);
assert.match(worker,/type:"progress"/);
assert.match(worker,/if\(best<0\)\{/);
assert.match(worker,/globalGain=-Infinity/);
assert.match(worker,/Find the best remaining edge globally/);
assert.match(worker,/applyLine\(pins\[current\],pins\[start\],residual,n,coverage\);\s*current=start;/,"Global recovery advances the active nail before applying its selected edge");
assert.match(worker,/baseCoverage\*\(1-\.72\*\(k\/Math\.max\(1,max-1\)\)\)/);
assert.doesNotMatch(worker,/bestGain<\.005/);
assert.match(worker,/Math\.ceil\(Math\.max\(Math\.abs\(dx\),Math\.abs\(dy\)\)\)/);
console.log("RF983 String Art Studio static smoke checks passed.");
console.log(`Checked ${ids.length} unique HTML IDs and ${refs.length} JavaScript element references.`);
