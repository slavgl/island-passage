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
 const scene={x:0,z:0,t:0,yaw:0,leeway:0,speed:10,power:1,throttle:1,rudder:0,
  metresPerKnotSecond:10,hitsPier:()=>false,dry:()=>false,smooth:()=>1,encounters:()=>[]}
 vm.runInNewContext([
  'const {min,max,abs,sin,cos,PI}=Math, halfBeam=31,halfLength=113',
  section('function hullGap(','function hitsPier('),section('function hitsShore(','// Batch each architectural'),
  section('function courseAt(','// Shared by the live boats'),section('function engineStep(','let forecastAt=')
 ].join('\n'),scene)
 const risk=()=>scene.predictImpact(10,10)
 scene.dry=(_,z)=>z< -1120
 assert.equal(risk(),undefined)
 scene.dry=(_,z)=>z<=-915
 assert.equal(risk().seconds,8)
 scene.throttle=0
 assert.equal(risk(),undefined)
 scene.speed=-10;scene.throttle=scene.power=-1
 scene.hitsPier=(_,z)=>z>=300
 assert.equal(risk().kind,'Pier')
 scene.hitsPier=scene.dry=()=>false
 scene.speed=10;scene.throttle=scene.power=1
 const target={kind:'orca',start:0,vx:40,vz:0,heading:0,width:6,length:12,body:{visible:true,position:{x:-200,z:-500}}}
 scene.encounters=()=>[target]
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
 const el={lastElementChild:{},classList:{toggle(){}}}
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
 assert.equal(sample(6,'Shore',5),'Shore · 5s')
 assert.equal(sample(6.5,null),null)
 assert.equal(sample(7,'Shore',3),'Shore · 3s')
 assert.equal(sample(7.25,'Shore',4),'Shore · 4s')
 assert.equal(sample(7.5,'Ferry'),'Ferry · 8s')
 assert.equal(sample(8,'Shore'),null)
 assert.equal(sample(8.5,'Whale'),'Whale · 8s')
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
  assert.deepEqual(tag.style,{left:'100px',top:'100px'})
 }
 now+=16
 move(tag,200,104)
 assert.ok(tag.px>=190)
 assert.equal(tag.py,100)
 tag.classList.contains=()=>true
 move(tag,210,101)
 assert.deepEqual(tag.style,{left:'210px',top:'101px'})
})
