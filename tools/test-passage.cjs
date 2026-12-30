const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const source=fs.readFileSync(require.resolve('../dist/game.js'),'utf8')
test('each voyage keeps its sunset composition across scene changes',()=>{
 const ctx={}
 vm.runInNewContext(source.slice(source.indexOf('const sunsetLooks='),source.indexOf('const skyPlan=')),ctx)
 const looks=Array.from({length:5},(_,i)=>ctx.sunsetLook(i/5))
 assert.equal(new Set(looks.map(v=>JSON.stringify(v))).size,5)
 for(let i=0;i<5;i++){
  assert.equal(ctx.sunsetLook((i+.999)/5),looks[i])
  assert.equal(looks[i].length,4)
  assert.ok(looks[i].every(Number.isFinite))
 }
 assert.equal(ctx.sunsetLook(1),looks[4])
})
test('woodland exposure distinguishes a hollow from a crest without moving the coast',()=>{
 const ctx={shores:[],accessRoads:[,,,,{a:20000}],deltaPort:{contains:()=>false},
  apronDistance:()=>1000,landingDistance:()=>1000}
 vm.runInNewContext('const {min,max,sin,cos,abs}=Math;'+
  source.slice(source.indexOf('const smooth='),source.indexOf('// Local metres'))+
  source.slice(source.indexOf('function shapeIsland('),source.indexOf('function face(')),ctx)
 const faces=[[0,1,4],[1,2,4],[2,3,4],[3,0,4]]
 function sample(h){
  const input=[[-40,1,-40],[40,1,-40],[40,1,40],[-40,1,40],[0,h,0]]
  const points=ctx.shapeIsland(input,faces)
  points.forEach((p,i)=>{
   assert.equal(p[0],input[i][0]);assert.equal(p[2],input[i][2])
   assert.ok(p.dry>=0&&p.dry<=1&&p.shade>=0&&p.shade<=1)
  })
  return points[4]
 }
 const hollow=sample(1),crest=sample(140)
 assert.ok(hollow.shade>crest.shade)
 assert.ok(crest.dry>hollow.dry)
})
test('Bigfoot is a rare departure draw and avoids every berth, including unrelated ports',()=>{
 const ctx={legends:[4000,8000,12000].map(x=>({origin:{x,z:0}})),
  terminals:[{point:[0,0]},{point:[8001,30]}],deltaPort:{x:16000,z:0}}
 vm.runInNewContext(source.slice(source.indexOf('function awayFromTerminals('),source.indexOf('// Use surveyed ledges')),ctx)
 for(let route=-1;route<5;route++)assert.equal(ctx.chooseLegend(route,.1),null)
 assert.equal(ctx.chooseLegend(0,.099),ctx.legends[0])
 assert.equal(ctx.chooseLegend(1,0),null)
 assert.equal(ctx.chooseLegend(4,0),ctx.legends[2])
 assert.equal(ctx.awayFromTerminals(15900,0,2000),false)
 assert.equal(ctx.awayFromTerminals(6900,0,2000),false)
})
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
 const ctx={sceneKey:'sunset',sightingMode:'balanced',mission:true,traffic,shuffled:a=>a.slice(),restingLanes:[]}
 vm.runInNewContext(source.slice(source.indexOf('function restLane('),source.indexOf('function arrangeTraffic(')),ctx)
 ctx.thinChannelTraffic()
 assert.deepEqual(traffic.map(s=>s.kind),['Catamaran'])
 assert.ok(ctx.restingLanes.every(([,s])=>!s.wake.visible&&!s.body.visible))
})

test('motion recording copies the centred viewfinder at screen resolution in either format',()=>{
 const ctx={}
 vm.runInNewContext(source.slice(source.indexOf('function motionCrop('),source.indexOf('function animateLens(')),ctx)
 for(const [width,height,ratio] of [[390,844,2],[1440,900,1.6],[844,390,1.5]]){
  for(const aspect of [1.5,2.5]){
   const source={width:Math.floor(width*ratio),height:Math.floor(height*ratio)}
   const rect={width:Math.min(width*.94,height*1.2)}
   rect.height=rect.width/aspect
   const {x,y,w,h}=ctx.motionCrop(source,rect,width,height)
   assert.ok(Math.abs(w-rect.width*source.width/width)<=1)
   assert.ok(Math.abs(h-rect.height*source.height/height)<=1)
   assert.equal(w%2+h%2,0)
   assert.ok(Math.abs(2*x+w-source.width)<=1&&Math.abs(2*y+h-source.height)<=1)
  }
 }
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
test('Untimed navigation uses forgiving checkpoints with Standard wildlife and rescue odds',()=>{
 const ctx={}
 vm.runInNewContext([
  source.slice(source.indexOf('function crossingTarget('),source.indexOf('// Timetable seconds')),
  source.slice(source.indexOf('const activeLevel='),source.indexOf('// The six terminals')),
  source.slice(source.indexOf('const difficultyLevels='),source.indexOf('// Only optional encounters')),
  source.slice(source.indexOf('function planRescue('),source.indexOf('function rescueReady(')),
  'this.radius=checkpointRadius;this.pace=difficulty;this.target=crossingTarget({standard:180,traffic:40},activeLevel);this.rescue=(roll,n)=>planRescue(encounterLevel,roll,n)'
 ].join('\n'),ctx)
 assert.equal(ctx.target,undefined)
 assert.equal(ctx.radius,160)
 assert.deepEqual([ctx.pace.interval,ctx.pace.recovery,ctx.pace.crossing],[23,7,75])
 assert.equal(ctx.rescue(0,3),false)
 assert.equal(ctx.rescue(.249,4),true)
 assert.equal(ctx.rescue(.25,4),false)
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
test('First three trips never schedule a rescue, even in Roam Around or on Relaxed',()=>{
 for(const level of ['relaxed','standard','challenging'])for(const mission of [true,false]){
  for(const departure of [1,2,3,4]){
   const trip=voyage(0,'night',level,0)
   trip.mission=mission
   trip.logbook.elapsed=240
   trip.plan.rescue=trip.planRescue(level,0,departure)
   trip.startIncident()
   assert.equal(trip.logbook.requests,departure===4?1:0)
   assert.equal(trip.trouble.body.visible,departure===4)
  }
 }
})
test('One rescue draw per scheduled voyage, including night substitutions',()=>{
 for(const [level,odds] of [['standard',.25],['challenging',.5]]){
  for(const scene of ['night','sunset'])for(let i=0;i<3;i++){
   for(const roll of [0,odds-.0001,odds,.9999]){
    const trip=voyage(i,scene,level,roll)
    for(let j=0;j<3;j++){
     assert.ok(trip.startIncident())
     assert.ok(trip.incident.ship,'No fog-bank events in '+scene)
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
  sceneKey:'sunset',sightingMode:'balanced',sailing,sailings:[sailing],mission:true,t:0,logbook:{started:false,elapsed:0,events:0},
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

test('Sightings adjusts the gap while keeping the first appearance at ten seconds',()=>{
 for(const [sightingMode,gap] of [['quiet',33],['balanced',20],['lively',14.4]]){
  const {context:c,events,at}=crossingSchedule(.1)
  Object.assign(c,{sightingMode,speed:18,leg:1})
  c.logbook.started=true
  at(120);at(129);at(130)
  assert.deepEqual(events,[['flight',130]])
  assert.ok(Math.abs(c.sightingGap()*20-gap)<1e-6)
 }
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
test('orbit requires a fresh gesture relative to the view when the hint opens',()=>{
 const done=[],ctx={viewport:{},canOrbit:()=>true,fingers:new Map(),dragged:false,orbit:2.9,elevation:0,
  coaching:null,PI:Math.PI,rad:Math.PI/180,abs:Math.abs,min:Math.min,max:Math.max,innerWidth:800,innerHeight:400,
  angleDiff:a=>Math.atan2(Math.sin(a),Math.cos(a)),completeLesson:name=>done.push(name)}
 vm.runInNewContext(source.slice(source.indexOf('viewport.onpointerdown=e=>'),source.indexOf('// A label only consumes a tap')),ctx)
 const drag=dx=>{
  const event={pointerId:1,button:0,clientX:0,clientY:0,currentTarget:{setPointerCapture(){}}}
  ctx.viewport.onpointerdown(event)
  ctx.viewport.onpointermove({...event,clientX:dx})
  ctx.viewport.onpointerup(event)
 }
 drag(45)
 assert.ok(ctx.orbit>3.1)
 assert.deepEqual(done,[])
 ctx.coaching={name:'orbit',az:ctx.orbit,tilt:ctx.elevation}
 drag(8) // Cross the angular seam without meeting the threshold.
 assert.deepEqual(done,[])
 drag(60)
 assert.deepEqual(done,['orbit'])
})
test('Tutorial waits for navigation, orbit and zoom before showing photo markers',()=>{
 const ctx={}
 vm.runInNewContext(source.slice(source.indexOf('function orientationReady('),source.indexOf('function waitingForOrientation(')),ctx)
 assert.equal(ctx.photoStage(true,1,5,100),false)
 assert.equal(ctx.photoStage(true,2,5,18),true)
 assert.equal(ctx.photoStage(true,1,1,18),true)
 assert.equal(ctx.photoStage(false,0,0,25),false)
 assert.equal(ctx.photoStage(false,0,0,26),true)
 const book={elapsed:100}
 assert.equal(ctx.photoBudget(book,true,false),1)
 assert.equal(ctx.photoBudget(book,true,true),1)
 book.elapsed+=28
 assert.equal(ctx.photoBudget(book,true,true),2)
 book.elapsed+=47
 assert.equal(ctx.photoBudget(book,true,true),Infinity)
 assert.equal(ctx.photoBudget(book,false,false),Infinity)
 const done=new Set(['power','steer','orbit'])
 assert.equal(ctx.orientationReady(done,false),false)
 done.add('zoom')
 assert.equal(ctx.orientationReady(done,false),true)
 assert.equal(ctx.orientationReady(done,true),false)
 done.add('buoys')
 assert.equal(ctx.orientationReady(done,true),true)
 assert.equal(ctx.quietDeparture(true,true,14.99,true),true)
 assert.equal(ctx.quietDeparture(true,true,15,true),false)
 assert.equal(ctx.quietDeparture(true,true,38,false),true)
 assert.equal(ctx.quietDeparture(false,true,3,true),false)
 assert.equal(ctx.quietDeparture(true,false,3,false),false)
 const {context:c,events,at}=crossingSchedule(0)
 c.plan.departure=1;c.plan.tutorial=true;c.logbook.started=true;c.speed=14
 at(120);at(134.5)
 assert.deepEqual(events,[])
 at(135)
 assert.deepEqual(events,[['pod',135]])
})

test('The first photo lesson waits for three uninterrupted seconds of visible pins',()=>{
 const ready=vm.runInNewContext(source.slice(source.indexOf('function photoLessonReady('),source.indexOf('function firstPhotoLesson('))+';photoLessonReady')
 const book={elapsed:32}
 assert.equal(ready(book,true),false)
 book.elapsed=34.9
 assert.equal(ready(book,true),false)
 assert.equal(ready(book,false),false)
 book.elapsed=44
 assert.equal(ready(book,true),false)
 book.elapsed=47
 assert.equal(ready(book,true),true)
})
test('Guided pauses accept only the highlighted control and its keyboard equivalent',()=>{
 const target={contains:el=>el==='control'||el==='horn',getBoundingClientRect:()=>({left:10,top:10,width:20,height:20})}
 const ctx={key:e=>e.key,lever:target,$:()=>({contains:el=>el==='horn'}),abs:Math.abs}
 vm.runInNewContext(source.slice(source.indexOf('function lessonInput('),source.indexOf('function guardLesson(')),ctx)
 const gesture=(name,type,key)=>ctx.lessonInput({name,target},{target,type,key})
 assert.equal(gesture('orbit','pointerdown'),true)
 assert.equal(gesture('orbit','wheel'),false)
 assert.equal(gesture('orbit','keydown','ArrowLeft'),true)
 assert.equal(gesture('zoom','keydown','ArrowLeft'),false)
 assert.equal(gesture('zoom','wheel'),true)
 assert.equal(gesture('zoom','keydown','+'),true)
 assert.equal(gesture('zoom','click'),false)
 for(const [name,code] of Object.entries({power:'ArrowUp',slow:'ArrowDown',stop:'Space',steer:'ArrowLeft',photo:'Enter',landscape:'KeyB',selfie:'KeyB'})){
  const allowed=e=>ctx.lessonInput({name,target},e)
  assert.equal(allowed({type:'keydown',code,key:code}),true)
  for(const key of ['m','h','p','c','Escape'])assert.equal(allowed({type:'keydown',key,code:key}),false)
  for(const el of ['sea','horn','settings','chart'])assert.equal(allowed({type:'click',target:el}),false)
  assert.equal(allowed({type:'wheel',target:'control'}),false)
  assert.equal(allowed({type:'pointerdown',target:'control',clientX:20,clientY:20}),true)
 }
 assert.equal(ctx.lessonInput({name:'stop',target},{type:'pointerdown',target:'control',clientX:20,clientY:90}),false)
})

test('First three departures reserve two safe wildlife passes, even in free roam',()=>{
 for(const [i,pair] of [['orca','whale'],['whale','dolphin'],['dolphin','orca']].entries()){
  const {context:c,at}=crossingSchedule(.5)
  c.plan.departure=i+1;c.mission=i!==1;c.logbook.started=true;c.speed=14
  const seen=[]
  c.surface=(species,crossing,featured)=>{
   assert.equal(crossing,false);assert.equal(featured,true)
   seen.push(species);return true
  }
  at(120);at(135)
  assert.deepEqual(seen,[])
  at(137);at(168);c.flight.body.visible=false;at(207)
  assert.deepEqual(seen,pair)
  assert.equal(c.plan.featuredDone,2)
 }
})
test('Hazards and failed placements defer a breach without consuming it',()=>{
 const {context:c,at}=crossingSchedule(.5)
 c.plan.departure=1;c.logbook.started=true;c.speed=14
 const attempts=[]
 c.surface=kind=>{attempts.push(kind);return attempts.length>1}
 at(120);c.highlight={danger:true};at(137)
 c.highlight=null;at(143)
 assert.deepEqual(attempts,[])
 at(145);at(145.5);at(146)
 assert.deepEqual(attempts,['orca','orca'])
 assert.equal(c.plan.featuredDone,1)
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

test('Motion capture follows complete subject cycles and avoids saving tiny clips',()=>{
 const frames=[],saved=[],queued=[],shot={ready:true,item:{actor:{kind:'dolphin'}},motion:0}
 const canvas={getContext:()=>({drawImage:()=>frames.push(shot.motion)}),captureStream:()=>({getTracks:()=>[]})}
 class Recorder{
  static isTypeSupported(){return true}
  start(){this.state='recording'}
  stop(){
   this.state='inactive'
   this.ondataavailable({data:new Blob([new Uint8Array(320)])})
   this.onstop()
  }
 }
 const ctx={logbook:{},$:()=>canvas,R:{domElement:{width:720,height:480}},Blob,printed:null,
  graphicsLost:false,motionLab:{finish:(...args)=>queued.push(args)},
  crop:{getBoundingClientRect:()=>({width:360,height:240})},innerWidth:360,innerHeight:240,
  window:{MediaRecorder:Recorder},MediaRecorder:Recorder,voyageShelf:{updateMotion:item=>saved.push(item)},
  advancePhotoOrbit(dt){shot.motion+=dt}}
 vm.runInNewContext(source.slice(source.indexOf('function motionCrop('),source.indexOf('let savedPlayback,')),ctx)
 assert.equal(ctx.motionPeriod({kind:'orca'}),10)
 assert.equal(ctx.motionPeriod({kind:'whale'}),13)
 assert.equal(ctx.motionPeriod({kind:'Fishing bear'}),8)
 assert.equal(ctx.motionPeriod({kind:'Feeding frenzy'}),14)
 ctx.beginMotion(shot,{})
 for(let n=0;n<120;n++)shot.clip.step(1/120)
 assert.equal(frames.length,31)
 shot.clip.finish()
 assert.equal(saved.length,0)
 assert.equal(queued.length,1)
 assert.equal(queued[0][2],0)
 assert.equal(queued[0][3],ctx.motionPeriod(shot.item.actor))
 const second={id:2}
 const shutter=shot.motion
 ctx.beginMotion(shot,second)
 for(let n=0;n<90;n++)shot.clip.step(1/30)
 shot.clip.finish()
 assert.equal(saved.length,0)
 assert.equal(queued.length,2)
 assert.equal(queued[1][1],second)
 assert.equal(queued[1][2],shutter)
 assert.equal(queued[1][4],ctx.logbook)
 ctx.beginMotion(shot,{})
 for(let n=0;n<900;n++)shot.clip.step(1/90)
 assert.equal(saved.length,1)
 assert.equal(saved[0].motionPeriod,6*Math.PI/2.8)
 assert.ok(Math.abs(saved[0].motionSeconds-saved[0].motionPeriod-.45)<1/30)
 shot.clip.finish()
 assert.equal(queued.length,2)
})
test('Motion starts at shutter time even after background capture, and resumes in place',()=>{
 for(const delay of [0,2,11]){
  const frames=[],shot={item:{actor:{kind:'orca'}},motion:3.25}
  const canvas={getContext:()=>({drawImage:()=>frames.push(shot.motion)}),captureStream:()=>({getTracks:()=>[],getVideoTracks:()=>[]})}
  class Recorder{
   static isTypeSupported(){return true}
   start(){this.state='recording'}
   stop(){this.state='inactive'}
   pause(){this.state='paused'}
   resume(){this.start()}
  }
  const context={logbook:{},$:()=>canvas,R:{domElement:{width:960,height:540}},
   crop:{getBoundingClientRect:()=>({width:450,height:300})},innerWidth:480,innerHeight:270,
   window:{MediaRecorder:Recorder},MediaRecorder:Recorder,motionIcon(){},
   advancePhotoOrbit(dt){shot.motion+=dt}}
  vm.runInNewContext(source.slice(source.indexOf('function motionCrop('),source.indexOf('let savedPlayback,')),context)
  context.beginMotion(shot,{})
  shot.clip.step(delay)
  assert.equal(shot.motion,3.25+delay)
  shot.clip.toggle()
  assert.equal(frames.at(-1),3.25)
  shot.clip.step(.25)
  shot.clip.toggle()
  shot.clip.step(2)
  shot.clip.toggle()
  assert.equal(shot.motion,3.5)
  shot.clip.finish()
 }
})

test('Orbit keeps lookout labels on the camera side of the subject',()=>{
 const T=require('../dist/three.js'),ctx={}
 vm.runInNewContext(source.slice(source.indexOf('function lookoutProjection('),source.indexOf('function placeLookout(')),ctx)
 const camera=new T.PerspectiveCamera(55,16/9,.5,5000)
 for(const angle of [0,Math.PI/2,Math.PI,-1.1]){
  camera.rotation.y=angle;camera.updateMatrixWorld()
  for(const x of [-15,15])for(const z of [-80,80]){
   const point=new T.Vector3(x,4,z).applyMatrix4(camera.matrixWorld)
   const projected=ctx.lookoutProjection(point,4,camera)
   assert.equal(projected.behind,z>0)
   assert.equal(Math.sign(projected.x),Math.sign(x))
   if(z<0)assert.ok(Math.abs(projected.x-point.clone().project(camera).x)<1e-8)
  }
 }
})
test('repeat saves and shares get distinct filesystem-safe names even within one millisecond',()=>{
 const ctx={Date:class extends Date{static now(){return 1800000000000}}}
 vm.runInNewContext(source.slice(source.indexOf('let lastMediaStamp='),source.indexOf('function showPrint(')),ctx)
 const names=new Set()
 for(const [kind,ext] of [['Photo','jpg'],['Postcard','jpg'],['Highlights','mp4'],['Highlights','webm']]){
  const link={dataset:{}}
  ctx.nameDownload(link,kind,'Wild Rose / Héllo: <Sea>?',ext)
  for(const action of [()=>{},link.onclick,link.onclick,()=>ctx.refreshDownload(link)]){
   action()
   assert.ok(link.download.startsWith('Island-Passage-'+kind+'-Wild-Rose-Hello-Sea-'))
   assert.ok(link.download.endsWith('.'+ext))
   assert.ok(!names.has(link.download))
   names.add(link.download)
  }
 }
})

test('sun exposure eases independently of frame rate and holds during capture',()=>{
 const ctx={reduceMotion:{matches:false}}
 vm.runInNewContext(source.slice(source.indexOf('function adaptSun('),source.indexOf('function makeSunFlare(')),ctx)
 function simulate(fps){
  let value=0
  for(let i=0;i<fps/2;i++)value=ctx.adaptSun(value,1,1/fps)
  return value
 }
 const bright=simulate(60)
 assert.ok(bright>0&&bright<1)
 assert.ok(Math.abs(bright-simulate(24))<1e-6)
 assert.equal(ctx.adaptSun(bright,0,0),bright)
 assert.ok(ctx.adaptSun(1,0,.5)>1-bright)
 ctx.reduceMotion.matches=true
 assert.equal(ctx.adaptSun(1,0,.01),0)
})

test('older sailors receive the missing guide and tutorial without replaying completed lessons',()=>{
 const init=source.slice(source.indexOf('const tipsKey='),source.indexOf('let coaching=null'))
 const tutorial=source.slice(source.indexOf('function startTutorial('),source.indexOf('function lessonInput('))
 const harbour=source.slice(source.indexOf('function revealHarbour('),source.indexOf('// Three uses different program keys'))
 function launch(storage){
  let welcomes=0
  const ctx={opening:true,shelfChecked:true,harbourLoading:true,R:false,
   $:id=>({remove(){},showModal(){assert.equal(id,'welcomeGuide');welcomes++}}),
   localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}}
  vm.runInNewContext(init+tutorial+harbour+';departuresMade=9;revealHarbour();this.started=startTutorial();this.history=lessons',ctx)
  return {...ctx,welcomes}
 }
 const key='island-passage.lessons'
 for(const previous of [[],['photo','stop'],['guidedControls','returning','steer','photo','stop']]){
  const storage=new Map([[key,JSON.stringify(previous)]])
  const first=launch(storage)
  assert.equal(first.welcomes,1)
  assert.equal(first.started,true)
  assert.deepEqual([...first.history],['welcome','guidedControls'])
  first.completeLesson('power')
  const next=launch(storage)
  assert.equal(next.welcomes,0)
  assert.equal(next.started,true)
  assert.ok(next.history.has('power'))
 }
 const seen=new Map([[key,JSON.stringify(['welcome','discovery','returning','guidedControls','power'])]])
 const migrated=launch(seen)
 assert.equal(migrated.welcomes,0)
 assert.equal(migrated.started,true)
 assert.ok(migrated.history.has('discovery')&&!migrated.history.has('power'))
 const optedOut=launch(new Map([['island-passage.controlTips','off']]))
 assert.equal(optedOut.welcomes,1)
 assert.equal(optedOut.started,false)
})

test('Tutorial steps survive Start Over, new voyages and browser reloads',()=>{
 const storage=new Map()
 storage.setItem=storage.set
 storage.getItem=storage.get
 function loadGuide(){
  const ctx={localStorage:storage,opening:true,$:()=>({}),settingsScreen:{close(){}},routeScreen:{},showMenu(){ctx.opened=true},
   plan:{tutorial:true},mission:true,logbook:{usedThrottle:true}}
  const init=source.slice(source.indexOf('const tipsKey='),source.indexOf('let coaching=null'))
  const tutorial=source.slice(source.indexOf('function startTutorial('),source.indexOf('function lessonInput('))
  vm.runInNewContext(init+tutorial+';this.steps=lessons;this.replay=tipsButton.onclick',ctx)
  return ctx
 }
 let ctx=loadGuide()
 assert.equal(ctx.startTutorial(),true)
 for(const step of ['welcome','power','steer','orbit','discovery'])ctx.completeLesson(step)
 for(let attempt=0;attempt<3;attempt++){
  if(attempt===2)ctx=loadGuide()
  assert.equal(ctx.startTutorial(),true)
  assert.deepEqual([...ctx.steps],['guidedControls','welcome','power','steer','orbit','discovery'])
  assert.equal(ctx.steps.has('zoom'),false)
 }
 ctx.mission=false
 ctx.finishTutorial()
 assert.equal(ctx.teaching(),true)
 ctx.mission=true
 ctx.logbook.practice=true
 ctx.finishTutorial()
 assert.equal(ctx.teaching(),true)
 ctx.logbook.practice=false
 ctx.finishTutorial()
 assert.equal(storage.get('island-passage.controlTips'),'off')
 assert.equal(ctx.startTutorial(),false)
 ctx=loadGuide()
 assert.equal(ctx.startTutorial(),false)
 ctx.replay()
 assert.equal(ctx.opened,true)
 assert.deepEqual([...ctx.steps],['guidedControls','welcome','discovery'])
 assert.equal(loadGuide().startTutorial(),true)
 assert.equal(ctx.teaching(),true)
})

test('night removes paddlers and every racer from both fleets and restores their lane order',()=>{
 for(const mission of [true,false]){
  const kinds=['Ferry','Kayak','Catamaran','Paddleboarders','Sailing regatta','Superyacht',
   'Sailing regatta','Sailing regatta','Fishing boat','Sailing regatta']
  const traffic=kinds.map(kind=>({kind,v:0,body:{visible:true},wake:{visible:true}}))
  const ctx={mission,traffic,sceneKey:'night',restingLanes:[],sightingMode:'balanced',shuffled:a=>a.slice()}
  vm.runInNewContext(source.slice(source.indexOf('function daytimeCraft('),source.indexOf('function localBoats('))+
   source.slice(source.indexOf('function restLane('),source.indexOf('function paceCrossing('))+
   source.slice(source.indexOf('function restoreLanes('),source.indexOf('function arrangeTraffic(')),ctx)
  ctx.thinChannelTraffic()
  assert.deepEqual(traffic.map(s=>s.kind),['Ferry','Catamaran','Superyacht','Fishing boat'])
  assert.ok(ctx.restingLanes.every(([,s])=>!s.body.visible&&!s.wake.visible))
  ctx.sceneKey='sunset'
  ctx.restoreLanes()
  ctx.thinChannelTraffic()
  assert.deepEqual(traffic.map(s=>s.kind),kinds)
 }
})

test('free roam skips night paddlers and recycles local boats beyond the shortened fleet',()=>{
 const ctx={sceneKey:'night',speed:15,t:10,nextLocalBoat:0,intro:0,secured:false,incident:null,highlight:null,
  x:0,z:0,yaw:0,PI:Math.PI,sin:Math.sin,cos:Math.cos,lanes:[1,2,3],restingLanes:[1,2],
  traffic:[{body:{position:{x:0,z:0},visible:true}},{kind:'Fishing boat',body:{position:{x:5000,z:0}},wake:{}}],
  spareCraft:[],sightingMode:'balanced',hitsPier:()=>false,dry:()=>false,inFerryLane:()=>false,
  trouble:{body:{visible:false}},Math:Object.assign(Object.create(Math),{random:()=>.23})}
 vm.runInNewContext(source.slice(source.indexOf('function daytimeCraft('),source.indexOf('// One additive sprite batch')),ctx)
 ctx.localBoats()
 assert.equal(ctx.traffic.length,1)
 assert.equal(ctx.spareCraft[0].kind,'Fishing boat')
})

test('night opens with wildlife, skips seaplane fallback and keeps Coast Guard patrols',()=>{
 const {context:c,events,at}=crossingSchedule(.1)
 Object.assign(c,{sceneKey:'night',speed:18})
 c.logbook.started=true
 at(120);at(130)
 assert.deepEqual(events,[['pod',130]])
 const blocked=crossingSchedule(.1)
 const b=blocked.context
 Object.assign(b,{sceneKey:'night',speed:18,surface:()=>false})
 b.logbook.started=true
 blocked.at(120);blocked.at(130);blocked.at(170)
 assert.deepEqual(blocked.events,[])
 blocked.at(240)
 assert.equal(b.flight,b.guard)
 assert.deepEqual(blocked.events,[['flight',240]])
})

test('Helm accepts either rim hold, yields to drag, and unwinds on release',()=>{
 const ctx={wheelId:1,steering:0,keys:{},wheelTravel:180,rad:Math.PI/180,angleDiff:a=>a,
  abs:Math.abs,min:Math.min,max:Math.max,smooth:()=>0,rim:{style:{}},
  helm:{setAttribute(){},getBoundingClientRect:()=>({left:0,top:0,width:200,height:200})}}
 vm.runInNewContext(source.slice(source.indexOf('let holdSide='),source.indexOf('helm.onpointerdown=')),ctx)
 for(const side of [-1,1]){
  ctx.wheelId=1
  ctx.turnWheel({clientX:100+80*side,clientY:100},true)
  ctx.steerHelm(.1)
  assert.equal(ctx.steering,0)
  ctx.steerHelm(.1)
  assert.ok(ctx.steering*side>0)
  ctx.wheelId=null
  ctx.steerHelm(.02)
  assert.ok(ctx.steering*side>0)
  ctx.steerHelm(1)
  assert.equal(ctx.steering,0)
 }
 ctx.wheelId=1
 ctx.turnWheel({clientX:180,clientY:100},true)
 ctx.turnWheel({clientX:170,clientY:60},false)
 assert.ok(ctx.steering<0)
 const dragged=ctx.steering
 ctx.steerHelm(.5)
 assert.equal(ctx.steering,dragged)
})
