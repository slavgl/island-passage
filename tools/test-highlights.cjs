const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const src=fs.readFileSync(require.resolve('../dist/highlights.js'),'utf8')
const cuts=vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0]+';highlightCuts')
const sailing=()=>Array.from({length:101},(_,at)=>({at,speed:18,near:[]}))
test('a crossing without photos or sightings has six distinct chronological views',()=>{
 const shots=cuts(sailing())
 assert.equal(shots.length,6)
 assert.equal(shots[0].style,'departure')
 assert.equal(shots.at(-1).style,'arrival')
 assert.equal(new Set(shots.map(c=>c.style)).size,6)
 assert.ok(shots.every((c,i)=>!i||shots[i-1].at<c.at))
})
test('choose a breach and move the vessel shot to a different part of the crossing',()=>{
 const frames=sailing()
 const orca={wild:true,pos:{y:13},distance:200}
 const cat={size:42,distance:330}
 frames[30].near.push({size:155,distance:110})
 frames[32].near.push(orca)
 frames[67].near.push(cat)
 const shots=cuts(frames)
 assert.ok(shots.some(s=>s.subject===orca))
 assert.ok(shots.some(s=>s.subject===cat))
 assert.ok(shots.some(s=>s.style==='summit'))
 assert.ok(shots.some(s=>s.style==='chase'))
})
test('a rewind drops future positions and preserves the intermediate sky before the switch',()=>{
 const ctx={logbook:{},x:12,z:0,t:0,yaw:0,speed:10,power:1,heel:0,sceneKey:'sunset',conditions:[0,1],nightTime:0,rainbowAt:0,
  traffic:[],trouble:{body:{visible:false}},pod:[]}
 vm.runInNewContext('let book,samples=[],interval=.25,clip;'+src.slice(src.indexOf('function sample('),src.indexOf('function prepare(')),ctx)
 for(const [elapsed,night] of [[0,0],[1,.25],[2,.7],[3,1],[1.5,.4]]){
  ctx.logbook.elapsed=elapsed;ctx.conditions=[night,1-night];ctx.sample()
 }
 assert.deepEqual(Array.from(vm.runInNewContext('samples',ctx),f=>f.conditions[0]),[0,.25,.4])
})
