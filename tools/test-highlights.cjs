const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const src=fs.readFileSync(require.resolve('../dist/highlights.js'),'utf8')
const cuts=vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0]+';highlightCuts')
const sailing=()=>Array.from({length:101},(_,at)=>({at,speed:18,near:[]}))
test('a crossing without photos or sightings has seven distinct chronological views',()=>{
 const shots=cuts(sailing())
 assert.equal(shots.length,7)
 assert.equal(shots[0].style,'departure')
 assert.equal(shots.at(-1).style,'arrival')
 assert.equal(new Set(shots.map(c=>c.style)).size,7)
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
  flight:null,birds:[],coastScenes:[],traffic:[],trouble:{body:{visible:false}},pod:[]}
 vm.runInNewContext('let book,samples=[],interval=.25,clip;'+src.slice(src.indexOf('function sample('),src.indexOf('function prepare(')),ctx)
 for(const [elapsed,night] of [[0,0],[1,.25],[2,.7],[3,1],[1.5,.4]]){
  ctx.logbook.elapsed=elapsed;ctx.conditions=[night,1-night];ctx.sample()
 }
 assert.deepEqual(Array.from(vm.runInNewContext('samples',ctx),f=>f.conditions[0]),[0,.25,.4])
})

test('replay data survives a fresh fleet, scene transitions, and missing ships',async()=>{
 const ctx={Blob}
 vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0],ctx)
 const ferry={kind:'Ferry',length:82},yacht={kind:'Superyacht',length:50}
 ferry.body=ferry // a live model is not serializable
 const pos={x:5,y:2,z:6},near=[{id:ferry,pos},{id:yacht,pos},
  {id:'orca/4',wild:true,pos,scale:pos,q:[0,0,0,1],flex:pos}]
 const frames=[{at:1,conditions:[.3,.7],near},{at:2,conditions:[.5,.5],near}]
 const blob=ctx.encodeReel(frames,[1,2,3,4],.2)
 class Vector3{copy(p){return Object.assign(this,p)}}
 class Quaternion{fromArray(q){this.w=q[3];return this}}
 const other={kind:'Ferry',length:49},match={kind:'Ferry',length:82}
 const reel=ctx.decodeReel(await blob.text(),[other,match],null,{Vector3,Quaternion})
 assert.equal(reel.frames[1].near.length,2)
 assert.equal(reel.frames[0].near[0].id,match)
 assert.equal(reel.frames[1].near[0].id,match)
 assert.ok(reel.frames[0].near[1].pos instanceof Vector3)
 assert.equal(reel.frames[0].near[1].q.w,1)
 assert.equal(reel.frames[0].conditions[1],.7)
 assert.equal(reel.sky[3],4)
})
test('older trips use the actual track and never fabricate encounters',()=>{
 const ctx={}
 vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0],ctx)
 const trip={elapsed:90,path:[[0,0],[100,0],[100,0],[100,200]],scene:'morning'}
 const track=ctx.scenicTrack(trip,{morning:[1]})
 assert.equal(track.length,3)
 assert.equal(track[1].at,30)
 assert.equal(track.at(-1).speed,0)
 assert.ok(track.every(f=>f.sceneKey==='morning'&&!f.near.length))
 assert.equal(ctx.scenicTrack({...trip,path:[[0,0],[100,100,true]]},{}).length,0)
})

test('the 35-second edit follows elapsed scene time and avoids repeating the same subject',()=>{
 const ctx={}
 vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0]+';this.timeline=shotTimes',ctx)
 assert.deepEqual(Array.from(ctx.timeline),[0,5,9,14,18,23,28,35])
 assert.equal(ctx.mainScene([{at:0,sceneKey:'morning'},{at:1,sceneKey:'morning'},{at:2,sceneKey:'night'},{at:15,sceneKey:'storm'}]),'night')
 const journal=[{name:'Pod of orcas',src:'a',video:{}},{name:'Sea otter',src:'b'}]
 assert.equal(ctx.featurePhoto(journal,[{subject:{kind:'orca'}}]),journal[1])
 assert.equal(ctx.featurePhoto([]),undefined)
 const shots=cuts(sailing(),journal[1])
 assert.equal(shots[4].photo,journal[1])
 assert.equal(shots.length,7)
})
test('a rescue and wildlife come before optional traffic when the journal has a photo',()=>{
 const trip=sailing()
 const rescue={rescue:true,size:40,distance:90}
 const whale={wild:true,pos:{y:21},distance:120}
 trip[20].near.push({air:true,distance:220})
 trip[40].near.push(rescue)
 trip[75].near.push(whale)
 const shots=cuts(trip,{name:'Bear',src:'a'})
 assert.ok(shots.some(c=>c.subject===rescue))
 assert.ok(shots.some(c=>c.subject===whale))
 assert.ok(shots.some(c=>c.style==='summit'))
})
test('the saved reel retains aircraft and eagle poses without needing a matching boat',async()=>{
 const ctx={Blob}
 vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0],ctx)
 const pos={x:7,y:12,z:15}
 const near=[{id:'air/Seaplane',air:true,pos},{id:'eagle',eagle:true,q:[0,0,0,1],pos}]
 const blob=ctx.encodeReel([{at:2,near},{at:4,near}],[0,0,0,0],0)
 class Vector3{copy(p){return Object.assign(this,p)}}
 class Quaternion{fromArray(q){this.w=q[3];return this}}
 const replay=ctx.decodeReel(await blob.text(),[],null,{Vector3,Quaternion})
 assert.equal(replay.frames[0].near[0].pos.y,12)
 assert.equal(replay.frames[1].near[1].q.w,1)
})
const {reelTrail,wildlifeWindow}=vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0]+';({reelTrail,wildlifeWindow})')
test('a sparse past voyage keeps a full wake across a route point',()=>{
 const frames=[0,4,8,12].map(t=>({t,x:0,z:-60*t,yaw:0,speed:20}))
 const a=reelTrail(frames,1,7.99,20),b=reelTrail(frames,2,8.01,20)
 assert.equal(a.length,112)
 assert.equal(b.length,a.length)
 assert.ok(a.every((p,i)=>Math.abs(b[i].z-p.z+1.2)<1e-6))
})
test('the wildlife shot includes approach, airborne motion and re-entry',()=>{
 const frames=Array.from({length:25},(_,i)=>({at:i/4,near:[{id:1,pos:{y:Math.max(0,24-(i-12)**2)},splash:i>=17}]}))
 const o=frames[12].near[0],cut=wildlifeWindow(frames,0,12,24,o)
 assert.ok(cut.from<1.75&&cut.to>5)
 assert.equal(cut.from+(cut.to-cut.from)*cut.impact,4.25)
 assert.equal(wildlifeWindow(frames,0,12,15,o),null)
})
test('reel sizing reserves full HD for capable wide displays',()=>{
 const ctx={}
 vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0],ctx)
 assert.equal(ctx.reelWidth(390,8,true),960)
 assert.equal(ctx.reelWidth(1440,4,false),1280)
 assert.equal(ctx.reelWidth(1440,8,false),1920)
})
test('a third distinct encounter can accompany a journal portrait',()=>{
 const frames=sailing()
 for(const [at,kind] of [[17,'orca'],[35,'orca'],[56,'dolphin']]){
  frames[at].near.push({kind,wild:true,pos:{y:at===17?21:15},distance:120})
 }
 frames[75].near.push({kind:'Seaplane',air:true,distance:350})
 const shots=cuts(frames,{name:'Black bears',src:'a'})
 assert.deepEqual(Array.from(shots.filter(c=>c.subject),c=>c.subject.kind),['orca','dolphin','Seaplane'])
 assert.equal(shots.length,7)
})
test('music swell follows the recorded breach rather than a fixed shot',()=>{
 const ctx={}
 vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0],ctx)
 const leap={subject:{wild:true,pos:{y:18}},from:20,at:21,to:24}
 assert.equal(ctx.reelPeak([{},leap,{}]),6)
 assert.equal(ctx.reelPeak([{},{},{},leap]),15)
})
test('a background eagle cannot claim the departure camera or interrupt a scenic cut',()=>{
 const include=vm.runInNewContext(src.split('globalThis.voyageHighlights=')[0]+';includeReelActor')
 const eagle={id:'eagle',eagle:true},boat={id:{}}
 const orca={id:'orca/1',wild:true,kind:'orca'}
 for(const subject of [undefined,null]){
  assert.equal(include(subject,eagle),false)
  assert.equal(include(subject,{id:'plane',air:true}),false)
  assert.equal(include(subject,{id:'shore',land:true}),false)
  assert.equal(include(subject,orca),false)
  assert.equal(include(subject,boat),true)
 }
 assert.equal(include(eagle,{...eagle}),true)
 assert.equal(include(eagle,boat),false)
 assert.equal(include(boat,eagle),false)
 assert.equal(include(orca,{...orca,id:'orca/2'}),true)
 assert.equal(include(orca,{wild:true,kind:'whale'}),false)
})
