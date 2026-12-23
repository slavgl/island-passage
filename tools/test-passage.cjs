const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const source=fs.readFileSync(require.resolve('../dist/game.js'),'utf8')
test('the northern speed restriction needs a bank on both sides of the ferry',()=>{
 const ctx={sin:Math.sin,cos:Math.cos,dry:x=>x>100}
 vm.runInNewContext(source.slice(source.indexOf('function tightPass('),source.indexOf('function frame(now)')),ctx)
 assert.equal(ctx.tightPass(0,-5400,0),false)
 ctx.dry=x=>Math.abs(x)>200
 assert.equal(ctx.tightPass(0,-5400,0),true)
 assert.equal(ctx.tightPass(0,-5400,Math.PI),true)
 assert.equal(ctx.tightPass(0,-5400,Math.PI/2),false)
 assert.equal(ctx.tightPass(0,-12000,0),false)
})

test('traffic thinning retains the catamaran and hides unused wakes',()=>{
 const traffic=['Motorboat','Catamaran','Fishing boat'].map(kind=>({kind,v:8300,body:{},wake:{}}))
 const ctx={mission:true,traffic,shuffled:a=>a.slice(),restingLanes:[]}
 vm.runInNewContext(source.slice(source.indexOf('function thinChannelTraffic('),source.indexOf('function arrangeTraffic(')),ctx)
 ctx.thinChannelTraffic()
 assert.deepEqual(traffic.map(s=>s.kind),['Catamaran'])
 assert.ok(ctx.restingLanes.every(([,s])=>!s.wake.visible&&!s.body.visible))
})

test('motion previews are bounded, skip review and discard incompatible crops',()=>{
 let aspect=1.5,n=0
 const canvas={getContext:()=>({drawImage(){}}),toDataURL:()=>++n}
 const ctx={document:{createElement:()=>canvas},printAspect:()=>aspect,innerHeight:800,
  crop:{getBoundingClientRect:()=>({height:200})},R:{domElement:{width:800,height:1600}}}
 vm.runInNewContext(source.slice(source.indexOf('function sampleMotion('),source.indexOf('let motionTimer')),ctx)
 const shot={ready:true,motion:0}
 for(let i=0;i<30;i++){shot.motion+=.15;ctx.sampleMotion(shot)}
 assert.equal(shot.frames.length,16)
 assert.equal(shot.frames[0],15)
 shot.reviewing=true;shot.motion+=1;ctx.sampleMotion(shot)
 assert.equal(n,30)
 shot.reviewing=false;aspect=2.5;ctx.sampleMotion(shot)
 assert.equal(shot.frames.length,1)
 assert.equal(canvas.width/canvas.height,2.5)
})

test('mobile sailing stays sharp at 30 Hz, backs off under load and recovers',()=>{
 let ratio
 const screen={
  handheld:true,opening:false,innerWidth:426,innerHeight:784,devicePixelRatio:3,
  min:Math.min,max:Math.max,abs:Math.abs,
  R:{getPixelRatio:()=>ratio,setPixelRatio:value=>{ratio=value}}
 }
 vm.runInNewContext(source.slice(source.indexOf('function displayRatio('),source.indexOf('function resize(')),screen)
 const initial=ratio=screen.displayRatio()
 for(let i=0;i<450;i++)screen.adaptResolution(1000/30+(i%2?1:-1))
 assert.equal(ratio,initial)
 for(let i=0;i<420;i++)screen.adaptResolution(45)
 assert.ok(ratio>=1&&ratio<initial)
 for(let i=0;i<3400;i++)screen.adaptResolution(16)
 assert.equal(ratio,initial)
})
const startIncident=source.slice(source.indexOf('function planRescue('),source.indexOf('function updateIncident('))

// A straight stretch of open water with no traffic. Exercise every incident
// order, including the night substitution for a fog event.
function voyage(sequence,sceneKey,level='challenging',roll=0){
 const hazard=()=>({body:{visible:false,position:{set(){}},rotation:{},userData:{repaint(){}},getObjectByName:()=>({})}})
 const difficultyLevels={standard:{},challenging:{},relaxed:{}}
 const context={
  difficultyLevels,difficulty:difficultyLevels[level],mission:true,
  sailing:{},logbook:{started:true,sequence,requests:0,events:0,elapsed:120},t:30,leg:2,goal:5,
  sceneKey,weather:{rainfall:{value:0},mistLevel:{value:0}},
  yaw:0,x:0,z:0,speed:20,glimpse:null,route:[[0,0],[0,-5000]],traffic:[],
  timber:hazard(),trouble:hazard(),muted:true,tell(){},course:()=>0,
  berthFrame:()=>({distance:5000}),dry:()=>false,hitsPier:()=>false,
  inFerryLane:()=>false,blocked:()=>false,
  PI:Math.PI,max:Math.max,min:Math.min,cos:Math.cos,sin:Math.sin
 }
 vm.runInNewContext(startIncident,context)
 context.plan={rescue:context.planRescue(level,roll),rescueFraction:.35}
 return context
}
test('One rescue draw per scheduled voyage, including night substitutions',()=>{
 for(const [level,odds] of [['standard',.25],['challenging',.5]]){
  for(const scene of ['night','sunset'])for(let i=0;i<3;i++){
   for(const roll of [0,odds-.0001,odds,.9999]){
    const trip=voyage(i,scene,level,roll)
    for(let j=0;j<3;j++){
     assert.ok(trip.startIncident())
     assert.equal(trip.incident.ship===trip.trouble,roll<odds&&j===0)
     if(trip.incident.ship)trip.incident.ship.body.visible=false
     trip.incident=null
    }
    assert.equal(trip.logbook.requests,Number(roll<odds))
   }
  }
 }
})
test('An unsafe placement does not spend the rescue call',()=>{
 const trip=voyage(1,'night')
 trip.blocked=()=>true
 assert.equal(trip.startIncident(),false)
 assert.equal(trip.logbook.requests,0)
 trip.blocked=()=>false
 assert.ok(trip.startIncident())
 assert.equal(trip.incident.ship,trip.trouble)
})

test('Cruise wake has two symmetric arms, troughs and finite reach',()=>{
 const context={
  abs:Math.abs,min:Math.min,max:Math.max,cos:Math.cos,
  linerWake:{x:0,y:0,z:0,w:-1},linerPower:{value:2}
 }
 const line=prefix=>source.split('\n').find(s=>s.startsWith(prefix))
 vm.runInNewContext([line('const smooth='),line('const linerFrequency='),
  source.slice(source.indexOf('function crossingWave('),source.indexOf('const seaUniforms='))
 ].join('\n'),context)
 const wave=context.crossingWave
 for(const sign of [-1,1]){
  const crest=sign*(34+300*.33)
  assert.equal(wave(crest,300),2)
  assert.ok(wave(crest+sign*87,300)<0)
  assert.equal(wave(crest,-300),0)
  assert.equal(wave(crest,2200),0)
  assert.equal(wave(crest+sign*300,300),0)
 }
 context.linerPower.value=0
 assert.equal(wave(133,300),0)
})

test('Roam Around waits three minutes before an SOS',()=>{
 for(const [level,odds] of [['standard',.25],['challenging',.5]]){
  for(const roll of [odds-.01,odds]){
   const trip=voyage(0,'night',level,roll)
   Object.assign(trip,{mission:false,leg:1,goal:Infinity,route:[[0,0]]})
   trip.logbook.elapsed=179.99
   if(roll<odds)assert.equal(trip.startIncident(),false)
   trip.logbook.elapsed=180
   assert.ok(trip.startIncident())
   assert.equal(trip.incident.ship===trip.trouble,roll<odds)
   assert.equal(trip.logbook.requests,Number(roll<odds))
  }
 }
})

test('Relaxed Roam Around waits three minutes even on the normal incident rotation',()=>{
 const trip=voyage(0,'sunset','relaxed',0)
 Object.assign(trip,{mission:false,leg:1,goal:Infinity,route:[[0,0]]})
 trip.logbook.elapsed=179
 assert.equal(trip.startIncident(),false)
 trip.logbook.elapsed=180
 assert.ok(trip.startIncident())
 assert.equal(trip.incident.ship,trip.trouble)
})


test('Tsawwassen SOS needs elapsed time and route progress in either direction',()=>{
 for(const reverse of [false,true]){
  const trip=voyage(0,'sunset')
  trip.sailing.fast=true
  trip.route=[[0,0],[0,2000],[0,17000],[0,38000],[0,40000]]
  if(reverse)trip.route.reverse()
  trip.goal=4
  const at=d=>trip.z=reverse?40000-d:d
  at(2200)
  trip.logbook.elapsed=200
  assert.equal(trip.startIncident(),false)
  at(14000)
  trip.logbook.elapsed=89.9
  assert.equal(trip.rescueReady(),false)
  trip.logbook.elapsed=90
  assert.equal(trip.rescueReady(),true)
  trip.plan.rescueFraction=.4
  assert.equal(trip.rescueReady(),false)
  at(16000)
  assert.equal(trip.rescueReady(),true)
  trip.leg=trip.goal
  assert.equal(trip.rescueReady(),false)
 }
})


function crossingSchedule(roll){
 const sailing={},events=[]
 const context={
  sailing,sailings:[sailing],mission:true,t:0,logbook:{started:false,elapsed:0,events:0},
  Math:Object.assign(Object.create(Math),{random:()=>roll}),abs:Math.abs,max:Math.max,min:Math.min,
  difficulty:{interval:23,crossing:75,recovery:7},difficultyLevels:{},
  route:Array(6).fill([0,-5000]),leg:3,goal:5,course:()=>0,angleDiff:()=>0,
  x:0,z:0,turn:0,yaw:0,rad:Math.PI/180,speed:0,intro:0,secured:false,
  berthFrame:()=>({distance:5000}),highlight:null,incidentUntil:0,incident:null,
  traffic:[],glimpse:null,pod:[],frenzy:null,plan:{},answerShip:null,hornAt:-10,
  weather:{rainfall:{value:0}},recent:[],shuffled:a=>a.slice(),
  flight:{body:{visible:false}},plane:{body:{}},guard:{body:{}},
  flyBy(){context.flight.body.visible=true;events.push(['flight',context.t])},
  surface(){context.pod.push({});events.push(['pod',context.t]);return true},
  startOrcaRun:()=>false,rescueReady:()=>true,
  startIncident(){events.push(['rescue',context.t]);return true}
 }
 vm.runInNewContext(source.slice(source.indexOf('let previousLead'),source.indexOf('function updateLife(')),context)
 function at(time){
  context.t=time
  context.logbook.elapsed=Math.max(0,time-120)
  context.scheduleEncounter()
 }
 return {context,events,at}
}
test('Deltaport trims only the mainland jetty and clears the southern berth end',()=>{
 const regions=fs.readFileSync(require.resolve('../dist/regions.js'),'utf8')
 const port=regions.slice(regions.indexOf('const deltaPort='),regions.indexOf('function buildDeltaport'))
 const trim=source.slice(source.indexOf('function fitSouthApron'),source.indexOf('for(const ring of coast)for(const point of ring)fitSouthApron'))
 const {fitSouthApron,deltaPort:d}=vm.runInNewContext(port+'\n'+trim+'\n;({fitSouthApron,deltaPort})',{abs:Math.abs,cos:Math.cos,sin:Math.sin})
 const coast=vm.runInNewContext(fs.readFileSync(require.resolve('../dist/coast.js'),'utf8').split(';')[0]+';coast')
 let changed=0
 for(const ring of coast)for(const [x,z] of ring){
  const p=[x,z]
  fitSouthApron(p,1)
  if(x===p[0]&&z===p[1])continue
  changed++
  assert.ok(ring===coast[0])
  assert.ok((p[0]-d.x)*Math.cos(d.angle)-(p[1]-d.z)*Math.sin(d.angle)>=-d.length/2)
 }
 assert.ok(changed>0)
})

test('A routine pass allows a non-crossing sighting on long first legs',()=>{
 const {context:c,events,at}=crossingSchedule(.1)
 c.logbook.started=true
 c.speed=18
 c.leg=1
 at(120);at(130);at(145)
 c.flight.body.visible=false
 c.traffic=[{body:{position:{x:350,z:10}}}]
 c.closestPass=()=>200
 at(151)
 assert.deepEqual(events,[['flight',130],['pod',151]])
})

test('Waiting at the terminal does not consume the quiet departure window',()=>{
 for(const roll of [.1,.8]){
  const {context,events,at}=crossingSchedule(roll)
  at(0);at(119)
  context.logbook.started=true;context.speed=16
  context.leg=1
  at(120);at(129.5)
  assert.deepEqual(events,[])
  at(130)
  assert.deepEqual(events,[[roll<.35?'flight':'pod',130]])
  context.leg=3
  at(185)
  context.flight.body.visible=false;context.pod.length=0
  at(192)
  assert.equal(events.length,1)
  at(194)
  assert.deepEqual(events[1],[roll<.35?'pod':'flight',194])
 }
})
test('A rescue waits for a flyby and goes before queued wildlife',()=>{
 const {context,events,at}=crossingSchedule(.1)
 context.logbook.started=true;context.speed=16
 at(120);at(129)
 context.plan.rescue=true
 at(138)
 assert.equal(events.length,0)
 context.plan.rescue=false
 at(145)
 context.plan.rescue=true
 at(171)
 assert.deepEqual(events,[['flight',145]])
 context.flight.body.visible=false
 at(172)
 assert.deepEqual(events[1],['rescue',172])
})

test('Slow departure uses voyage time and falls back to a flyby in confined water',()=>{
 const {context,events,at}=crossingSchedule(.8)
 context.logbook.started=true
 context.leg=1
 context.surface=()=>false
 at(120)
 context.speed=5
 at(126);at(129.5)
 assert.deepEqual(events,[])
 at(130)
 assert.deepEqual(events,[['flight',130]])
})
test('Danger at departure still postpones the first sighting',()=>{
 const {context,events,at}=crossingSchedule(.1)
 context.logbook.started=true;context.speed=9
 at(120);context.highlight={danger:true};at(130)
 context.highlight=null;at(136)
 assert.deepEqual(events,[])
 at(137)
 assert.deepEqual(events,[['flight',137]])
})
