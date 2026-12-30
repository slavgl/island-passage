const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')

// Run the game's actual lane samplers and movement step without WebGL.
const src=fs.readFileSync(path.join(__dirname,'../dist/game.js'),'utf8')
test('coast index agrees with the original polygon test near shores and strip boundaries',()=>{
 const data=fs.readFileSync(path.join(__dirname,'../dist/coast.js'),'utf8')
 const coast=JSON.parse(data.slice(data.indexOf('['),data.indexOf(';')<0?undefined:data.indexOf(';')))
 const {dry}=vm.runInNewContext(section('const coastRows=', 'function blocked(')+';({dry})',{coast,min:Math.min,max:Math.max})
 const rings=coast.map(points=>{
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
  return {points,l:Math.min(...xs),r:Math.max(...xs),u:Math.min(...zs),b:Math.max(...zs)}
 })
 function original(x,z){
  if(x< -21500||x>26700||z< -26700||z>25600)return true
  return rings.some(({points:p,l,u,r,b})=>{
   if(x<l||x>r||z<u||z>b)return false
   let hit=false
   for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,h]=p[i],[c,d]=p[j]
    if((h>z)!=(d>z)&&x<a+(z-h)*(c-a)/(d-h))hit=!hit
   }
   return hit
  })
 }
 for(const p of coast)for(let i=0;i<p.length;i+=11){
  const [x,z]=p[i]
  for(const height of [z,z+.25,Math.round(z/80)*80])assert.equal(dry(x,height),original(x,height))
 }
})

test('impact warning uses projected contact, including reversing, braking and moving targets',()=>{
 const scene={mission:false,rescuing:()=>false,x:0,z:0,t:0,yaw:0,leeway:0,speed:10,power:1,throttle:1,rudder:0,
  metresPerKnotSecond:10,hitsPier:()=>false,dry:()=>false,smooth:()=>1,encounters:()=>[]}
 vm.runInNewContext([
  'const {min,max,abs,sin,cos,PI}=Math, halfBeam=31,halfLength=113',
  section('function hullGap(','function hitsPier('),section('function hitsShore(','// Batch each architectural'),
  section('function courseAt(','// Shared by the live boats'),section('function engineStep(','let forecastAt=')
 ].join('\n'),scene)
 const risk=()=>scene.predictImpact(10,10)
 scene.dry=(_,z)=>z< -1120
 assert.equal(risk(),undefined)
 assert.equal(scene.predictImpact(10,10,true).kind,'Shore')
 assert.ok(scene.predictImpact(10,10,true).seconds>10)
 assert.ok(scene.engineStep(10,1,0,10,10,.1,true).speed<scene.engineStep(10,1,0,10,10,.1).speed)
 scene.dry=(_,z)=>z<=-915
 assert.equal(risk().seconds,8)
 scene.throttle=0
 assert.equal(risk(),undefined)
 scene.speed=-10;scene.throttle=scene.power=-1
 scene.hitsPier=(_,z)=>z>=300
 assert.equal(risk().kind,'Pier')
 scene.mission=true
 scene.berthFrame=(x,z)=>({distance:Math.abs(300-z),offset:0,gap:300-z})
 assert.equal(risk(),undefined)
 scene.berthFrame=()=>({distance:300,offset:172,gap:0})
 assert.equal(risk().kind,'Pier')
 scene.mission=false
 scene.hitsPier=scene.dry=()=>false
 scene.speed=10;scene.throttle=scene.power=1
 const target={kind:'orca',start:0,vx:40,vz:0,heading:0,width:6,length:12,body:{visible:true,position:{x:-200,z:-500}}}
 const rescue={kind:'Sailboat',q:0,waiting:true,heading:0,width:11,length:31,body:{visible:true,position:{x:0,z:-220}}}
 scene.trouble=rescue
 scene.encounters=()=>[rescue]
 assert.equal(risk().kind,'Sailboat')
 scene.rescuing=()=>true
 assert.equal(risk(),undefined)
 scene.encounters=()=>[rescue,{...rescue}]
 assert.equal(risk().kind,'Sailboat')
 scene.encounters=()=>[rescue,target]
 assert.equal(risk().kind,'Orca')
 target.vx=-40
 assert.equal(risk(),undefined)
 Object.assign(target,{kind:'Ferry',q:0,u:-200,v:-500,bearing:0,started:true,cruise:40,end:1200})
 assert.equal(risk().kind,'Ferry')
 target.waiting=true
 assert.equal(risk(),undefined)
})
function section(from,to){
 const i=src.indexOf(from),j=src.indexOf(to,i)
 assert.ok(i>=0&&j>i,from)
 return src.slice(i,j)
}
const code=new vm.Script([
 'const {sin,cos,abs,min,max,PI}=Math, halfBeam=31,halfLength=113,angleDiff=a=>Math.atan2(sin(a),cos(a))',
 section('function hullGap(','function hitsPier('),
 section('function ferryCourse(','// One-way passages'),
 section('function courseAt(','// Shared by the live boats'),
 section('function trafficGap(','function moveTraffic(')
].join('\n'))
function craft(bearing=0,changes={}){
 return {bearing,u:0,v:0,started:true,cruise:50,q:-300,end:1800,length:30,width:10,rate:1,...changes}
}
function simulation(traffic){
 const sim=vm.createContext({traffic,x:5000,z:5000,yaw:0,intro:0,trouble:{body:{visible:false}}})
 code.runInContext(sim)
 return sim
}
test('short crossings still have motion after a minute and stop clear of land',()=>{
 for(const [kind,length] of [['Tug and log boom',167],['Sailboat',30],['Catamaran',42],['Paddleboarders',19]]){
  const boat=craft(0,{kind,length,q:-480,end:-60,cruise:25})
  const sim=simulation([boat])
  sim.dry=x=>x>=900
  sim.hitsPier=()=>false
  vm.runInContext(section('function paceCrossing(','function arrangeTraffic('),sim)
  sim.paceCrossing(boat)
  assert.ok(sim.courseAt(boat,61).x>sim.courseAt(boat,60).x,kind)
  assert.ok(boat.end+length<900,kind)
  if(kind==='Paddleboarders')assert.equal(boat.end,-60)
 }
})
function run(a,b){
 const sim=simulation([a,b])
 let closest=Infinity,slow=false
 for(let i=0;i<400;i++){
  sim.advanceFleet(i%2?.034:.066)
  const d=sim.trafficGap(a,a.pose,b,b.pose)
  closest=Math.min(closest,d)
  if(a.rate<1||b.rate<1)slow=true
 }
 assert.ok(closest>=8,'Minimum hull clearance '+closest)
 return slow
}
test('a crossing boat gives way and resumes on the same heading',()=>{
 const a=craft(),b=craft(Math.PI/2)
 assert.ok(run(a,b))
 for(const s of [a,b]){
  assert.ok(s.q>100)
  assert.equal(s.rate,1)
  assert.equal(s.pose.heading,s.bearing+Math.PI/2)
 }
})
test('an opposing pair holds clear on a shared line',()=>{
 const a=craft(),b=craft(Math.PI)
 assert.ok(run(a,b))
 assert.ok(a.waiting&&b.waiting)
})
test('parallel courses stay at full speed',()=>{
 assert.equal(run(craft(),craft(0,{v:120})),false)
})
test('crossing traffic clears the tow and resumes',()=>{
 const tug=craft(0,{length:167,width:25,cruise:25,q:-150}),b=craft(Math.PI/2)
 assert.ok(run(tug,b))
 assert.ok(tug.q>0&&b.q>0)
})
test('a disabled boat holds its position until traffic clears',()=>{
 const a=craft(),sim=simulation([a])
 const boat=sim.trouble
 Object.assign(boat,{heading:0,width:11,length:31,body:{visible:true,position:{x:0,z:0}}})
 for(let i=0;i<200;i++)sim.advanceFleet(.05)
 assert.ok(a.waiting&&a.q< -41)
 boat.body.visible=false
 for(let i=0;i<200;i++)sim.advanceFleet(.05)
 assert.ok(a.q>0)
})

test('circuit scheduling avoids a busy stretch without changing speed or direction',()=>{
 const path=Array.from({length:129},(_,i)=>{
  const theta=i*Math.PI/64
  return {x:2000*Math.cos(theta),z:2000*Math.sin(theta),heading:-theta}
 })
 const ferry=craft(0,{path,q:0,end:4000*Math.PI,length:120,cruise:60})
 const tow=craft(0,{pose:{x:2000,z:0},u:2000,q:0,end:0,cruise:0,length:167})
 const sim=simulation([tow,ferry])
 sim.spaceCircuit(ferry,[tow])
 assert.equal(ferry.path,path)
 assert.equal(ferry.cruise,60)
 for(let t=0;t<=120;t+=4){
  const p=sim.courseAt(ferry,t)
  assert.ok(Math.hypot(p.x-2000,p.z)>850)
 }
})

test('racers retain separate lanes from start through finish on both courses',()=>{
 const passage=fs.readFileSync(path.join(__dirname,'../dist/passage.js'),'utf8')
 const race=vm.runInNewContext('const {sin,cos,PI}=Math;'+passage.slice(passage.indexOf('function raceLane('),passage.indexOf('function raceCrew('))+';raceLane')
 for(const outer of [true,false]){
  const fleet=Array.from({length:4},(_,i)=>{
   const [,u,v,bearing,cruise,q,end]=race(i,outer)
   return craft(bearing,{u,v,cruise,q,end})
  })
  const sim=simulation(fleet)
  for(let t=0;t<=100;t+=2){
   const poses=fleet.map(s=>sim.courseAt(s,t))
   for(let i=0;i<4;i++)for(let j=0;j<i;j++)
    assert.ok(Math.hypot(poses[i].x-poses[j].x,poses[i].z-poses[j].z)>170)
  }
 }
})

test('shore alerts require continuous risk unless urgent, other alerts are immediate',()=>{
 const el={lastElementChild:{},classList:{toggle(name,on){el[name]=on}}}
 const ctx={R:true,intro:0,secured:false,failed:false,logbook:{started:true},$:()=>el,predictImpact:()=>ctx.risk}
 const warn=vm.runInNewContext(section('let forecastAt=', 'function overlapShip(')+';impactWarning',ctx)
 function sample(t,kind,seconds=8){
  ctx.t=t;ctx.risk=kind&&{kind,seconds};warn()
  return el.hidden?null:el.lastElementChild.textContent
 }
 assert.equal(sample(0,'Shore'),null)
 assert.equal(sample(2.5,null),null)
 assert.equal(sample(3,'Shore'),null)
 assert.equal(sample(5.75,'Shore'),null)
 assert.equal(sample(6,'Shore',6),'Shore · 6s\nSlow down and turn away')
 assert.equal(el.urgent,false)
 assert.equal(sample(6.5,null),null)
 assert.equal(sample(6.75,'Shore',5.25),null)
 assert.equal(sample(7,'Shore',5),'Shore · 5s\nSlow down and turn away')
 assert.equal(el.urgent,true)
 assert.equal(sample(7.25,'Shore',6),'Shore · 6s\nSlow down and turn away')
 assert.equal(el.urgent,false)
 assert.equal(sample(7.5,'Ferry'),'Ferry · 8s\nSlow down or change course')
 assert.equal(sample(8,'Shore'),null)
 assert.equal(sample(8.5,'Whale'),'Whale · 8s\nGive wildlife more room')
 assert.equal(sample(9,'Whale',5),'Whale · 5s\nGive wildlife more room')
 assert.equal(el.urgent,true)
})

test('expanded captions keep their slot for three seconds without extending it every frame',()=>{
 let now=100
 const photoPins=new Map(),actor={},rival={kind:'Catamaran'}
 const ctx={photoPins,photoGroup:a=>a,freePins:[],reduceMotion:{matches:true},performance:{now:()=>now},
  photoTag:()=>({classList:{toggle(){}},style:{}}),cedarScene:{}}
 vm.runInNewContext(section('function captionHeld(', 'function moveTag(')+
  section('const priority=({ship,danger,held,tracked})', '// Keep existing captions')+';this.rank=priority',ctx)
 const tag=ctx.sightingTag(actor,true)
 assert.equal(ctx.captionHeld(tag,now),false)
 ctx.sightingTag(actor,false)
 now+=2999
 ctx.sightingTag(actor,false)
 const rank=()=>ctx.rank({ship:actor,held:ctx.captionHeld(tag,now)})
 assert.ok(rank()<ctx.rank({ship:rival,tracked:true}))
 assert.ok(ctx.rank({ship:rival,tracked:true})<ctx.rank({ship:rival}))
 assert.ok(rank()<ctx.rank({ship:rival}))
 assert.ok(rank()>ctx.rank({ship:rival,danger:true}))
 now++
 assert.ok(rank()>ctx.rank({ship:rival}))
})

test('camera pins ignore small bobbing but track real movement and urgent alerts',()=>{
 let now=100
 const move=vm.runInNewContext(section('function moveTag(', 'function markerClearance(')+';moveTag',
  {performance:{now:()=>now},reduceMotion:{matches:false},abs:Math.abs,min:Math.min})
 const tag={compact:true,style:{},classList:{contains:()=>false}}
 move(tag,100,100)
 for(let i=1;i<=90;i++){
  now+=16
  move(tag,100+2*Math.sin(i),100+4*Math.cos(i))
  assert.equal(tag.style.transform,'translate3d(100px,100px,0) translate(-50%,-50%)')
 }
 now+=16
 move(tag,200,104)
 assert.ok(tag.px>=190)
 assert.equal(tag.py,100)
 tag.classList.contains=()=>true
 move(tag,210,101)
 assert.equal(tag.style.transform,'translate3d(210px,101px,0) translate(-50%,-50%)')
})

test('slow diagonal drift preserves fractional motion for icons and captions',()=>{
 let now=100
 const move=vm.runInNewContext(section('function moveTag(', 'function markerClearance(')+';moveTag',
  {performance:{now:()=>now},reduceMotion:{matches:false},abs:Math.abs,min:Math.min})
 for(const compact of [true,false]){
  const tag={compact,style:{},classList:{contains:()=>false}}
  for(let i=0;i<120;i++){
   now+=16
   const oldX=tag.px,oldY=tag.py
   move(tag,200-i*.25,300-i*.125)
   if(i<60)continue
   assert.ok(oldX>tag.px&&oldX-tag.px<.3)
   assert.ok(oldY>tag.py&&oldY-tag.py<.15)
   assert.ok(tag.style.transform.startsWith('translate3d('+tag.px+'px,'+tag.py+'px,'))
  }
 }
})

test('the pod marker follows travel without bobbing as different orcas surface',()=>{
 const marker=vm.runInNewContext(section('function podMarker(', 'const podPoint=')+';podMarker')
 const group=[-20,20].map(x=>({kind:'orca',body:{position:{x,y:0,z:80}}}))
 const point={set:(...xyz)=>xyz}
 assert.deepEqual(marker(group,point),[0,10,80])
 group[0].body.position.y=35
 group[1].body.position.y=-18
 assert.deepEqual(marker(group,point),[0,10,80])
 for(const member of group)member.body.position.z+=30
 assert.deepEqual(marker(group,point),[0,10,110])
 assert.equal(marker([],point),null)
})

test('both photo marker sizes ignore waves but follow aircraft altitude and a moving regatta',()=>{
 const flight={},patrolShip={},timber={},frenzy={}
 const ctx={flight,patrolShip,timber,frenzy,max:Math.max}
 vm.runInNewContext(section('const subjectHeights=', 'function inSight(')+section('function markerHeight(', 'const podPoint='),ctx)
 for(const y of [-5,0,8]){
  const p={y}
  assert.equal(ctx.markerHeight({kind:'Sailboat',q:1},p),28)
  assert.equal(ctx.markerHeight({kind:'Ferry',body:{userData:{ferry:{bridgeY:60}}}},p),33)
  assert.equal(ctx.markerHeight({paws:[],eye:3.4},p),3.4)
  assert.equal(ctx.markerHeight({swimmingPair:[],eye:2},p),2)
  assert.equal(ctx.markerHeight(frenzy,p),18)
  assert.equal(ctx.markerHeight(flight,{y:150+y}),150+y)
 }
 const ships=[-1,0,1,2].map(racer=>({racer,body:{visible:racer!==2,position:{x:racer*80,z:125}}}))
 const point={set:(...args)=>args}
 assert.deepEqual(ctx.regattaMarker(ships,point),[40,28,125])
 ships[1].body.position.z+=10
 assert.deepEqual(ctx.regattaMarker(ships.reverse(),point),[40,28,130])
})

test('distance labels use tenths of a kilometre and docking retains fine guidance',()=>{
 const ctx={abs:Math.abs}
 vm.runInNewContext(section('function distanceText(', 'const reduceMotion='),ctx)
 assert.deepEqual([0,49,50,250,958,1000,1250,44900].map(ctx.distanceText),
  ['0.0km','0.0km','0.1km','0.3km','1.0km','1.0km','1.3km','44.9km'])
 assert.deepEqual([.4,-5,25,150].map(ctx.berthPosition),
  ['Centred','Slightly left','Too far right','0.2km right'])
})

test('feeding grounds avoid all terminals and circling orcas share one photo target',()=>{
 const frenzy={kind:'Feeding frenzy',body:{visible:true,position:{x:100,z:200}}}
 const group=[1,2,3].map(()=>({kind:'orca',circling:true,body:frenzy.body}))
 const ctx={terminals:[{point:[0,0]},{point:[5000,0]}],deltaPort:{x:9000,z:0},
  V:require('../dist/three.js').Vector3,frenzy,encounters:()=>group,inPhotoRange:()=>true,
  visibleFromFerry:()=>true,flight:{body:{}},timber:{},patrolShip:{},subjectHeight:()=>10,
  coastScenes:[],birds:[],bears:[],legends:[],haulouts:[],dockedSubjects:[]}
 vm.runInNewContext(section('function awayFromTerminals(', 'function chooseLegend(')+
  section('function feedingGround(', 'function surface(')+section('function subjects(', '// Generate tapered locks'),ctx)
 for(const x of [0,5000,9000]){
  assert.equal(ctx.feedingGround(x,1799),false)
  assert.equal(ctx.feedingGround(x,1801),true)
 }
 assert.deepEqual(Array.from(ctx.subjects(),s=>s.name),['Feeding frenzy'])
 group[0].circling=false
 assert.equal(ctx.subjects()[0].name,'Pod of orcas')
})

test('orbit clears cliffs, eases back, and stays over the deck near a structure',()=>{
 const T=require('../dist/three.js'),V=T.Vector3
 const array=[-200,-50,300,200,-50,300,0,350,300]
 const ctx={T,V,R:true,cameraBlocks:new Map(),geo:{attributes:{position:{array}}},
  x:0,z:0,yaw:0,boat:{position:{y:0}},t:0,seaLevel:()=>15,halfBeam:31,halfLength:113,
  cos:Math.cos,sin:Math.sin,min:Math.min,max:Math.max,abs:Math.abs,reduceMotion:{matches:false}}
 vm.runInNewContext(section('const smooth=', '\n')+ '\n'+section('function cameraBlock(', 'const sightPoint=')+'\n'+section('const clearTerrain=', '\n'),ctx)
 const state={fraction:1},eye=new V(0,20,500)
 ctx.protectCamera(eye,state,.016)
 assert.ok(eye.z>280&&eye.z<290)
 ctx.protectCamera(eye.set(500,12,0),state,.016)
 assert.ok(eye.x>290&&eye.x<400)
 for(let i=0;i<140;i++)ctx.protectCamera(eye.set(500,12,0),state,.016)
 assert.equal(eye.x,500)
 assert.equal(eye.y,19)
 ctx.cameraBlock(95,0,.4,40,40,160)
 ctx.protectCamera(eye.set(500,20,0),state,.016)
 assert.ok(eye.x<70&&eye.y>100)
 ctx.protectCamera(eye.set(-26,47,0),state,.016,1)
 assert.equal(eye.x,-26)
 assert.equal(eye.y,47)
})

test('binoculars allow passing traffic at departure but hold an approaching boat clear',()=>{
 const crossing=craft(),passing=craft(0,{v:600})
 const sim=simulation([crossing,passing])
 Object.assign(sim,{x:0,z:0,intro:1})
 sim.advanceFleet(.05)
 assert.equal(crossing.q,-300)
 for(let i=0;i<180;i++)sim.advanceFleet(.05,true)
 assert.ok(crossing.q>-300&&crossing.q<0)
 assert.ok(crossing.waiting)
 assert.ok(sim.hullGap(crossing.pose.x,crossing.pose.z,0,crossing.pose.heading,10,30)>=45)
 assert.ok(passing.q>0)
 sim.z=1200
 sim.intro=0
 sim.advanceFleet(.05)
 assert.ok(!crossing.waiting)
})

test('binoculars only take over after a tap, never after a drag or a second button press',()=>{
 const button={},view={},taps=[]
 const ctx={R:true,controlsLive:()=>true,photoOrbit:null,collision:null,dragged:false,intro:1,
  binoculars:null,viewport:view,teachCameraAim:()=>{},aimScope:(x,y)=>taps.push([x,y]),$:()=>button,
  document:{body:{classList:{toggle(){}}}},pressed:false}
 button.setAttribute=(k,v)=>{if(k==='aria-pressed')ctx.pressed=v}
 vm.runInNewContext(section('let scopeArmed=', 'function leaveScope(')+
  section('viewport.onclick=e=>{',' let chosen=null,best=Infinity')+'}',ctx)
 button.onclick()
 assert.equal(ctx.pressed,'true')
 assert.equal(ctx.binoculars,null)
 ctx.dragged=true
 view.onclick({clientX:240,clientY:310})
 assert.deepEqual(taps,[])
 button.onclick()
 assert.equal(ctx.pressed,'false')
 button.onclick()
 ctx.dragged=false
 view.onclick({clientX:122,clientY:195})
 assert.deepEqual(taps,[[122,195]])
})

test('Scenery and ferry camera lessons work in either order and remember both views',()=>{
 for(const selfie of [false,true]){
  const lessons=new Set(),classes={},help={}
  const ctx={lessons,completeLesson:key=>lessons.add(key),teaching:()=>true,
   touchTips:{matches:true},logbook:{elapsed:42},$:()=>({querySelector:()=>help}),
   scopeView:{classList:{toggle:(name,on)=>classes[name]=on}}}
  vm.runInNewContext(section('function teachCameraView(', 'function setScopeLens('),ctx)
  ctx.teachCameraView(selfie)
  assert.equal(classes.teachFlip,true)
  assert.match(help.textContent,selfie?/scenic photo/:/ferry selfie/)
  ctx.teachCameraView(!selfie)
  assert.equal(classes.teachFlip,false)
  assert.equal(classes.teachCapture,true)
  assert.equal(lessons.size,2)
  ctx.teachCameraView(selfie)
  assert.equal(classes.teachCapture,false)
 }
})

test('binoculars cap close-up detail and release temporary fittings when looking away',()=>{
 const binoculars={refresh:0,zoom:4,details:new Map()}
 const items=Array.from({length:6},(_,i)=>({actor:{i},r:30,aim:{
  distanceTo:()=>500+i*20,project:()=>({x:0,y:0})}}))
 const removed=[],updated=[]
 const ctx={binoculars,max:Math.max,t:1,C:{updateMatrixWorld(){}},subjects:()=>items,
  dressSubject({actor},restore,updates){
   restore.push(()=>removed.push(actor.i))
   updates.push(()=>updated.push(actor.i))
  }}
 vm.runInNewContext(section('function scopeDetails(', 'function drawScope('),ctx)
 ctx.scopeDetails(.01,false)
 assert.deepEqual(updated,[0,1,2])
 ctx.subjects=()=>[]
 ctx.scopeDetails(0,true)
 assert.deepEqual(removed,[0,1,2])
 assert.equal(binoculars.details.size,0)
})

test('gold markers stay on visible discoveries, skip hazards and share a screen limit',()=>{
 const ctx={voyageShelf:{opportunity:actor=>actor.name}}
 const choose=vm.runInNewContext(section('function discoveryMarkers(', 'function flagDiscovery(')+';discoveryMarkers',ctx)
 const pin=name=>({subject:{name},eligible:true})
 const a=pin('A'),b=pin('B'),c=pin('C')
 b.compact=true;b.targetName='B'
 const pins=[{...pin('hazard'),eligible:false},{...pin('hidden'),hidden:true},a,pin('A'),b,c]
 assert.deepEqual([...choose(pins,390).values()],['B'])
 assert.deepEqual([...choose(pins,1200).values()],['B','A'])
 c.subject.featured=true
 assert.deepEqual([...choose(pins,390).values()],['C'])
 c.subject.featured=false
 b.subject.name=null
 assert.deepEqual([...choose(pins,1200).values()],['A','C'])
})
