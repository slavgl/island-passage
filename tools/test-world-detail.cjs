const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const T=require('../dist/three.js')
const env={T,V:T.Vector3,abs:Math.abs,max:Math.max,min:Math.min,PI:Math.PI,sin:Math.sin,cos:Math.cos,
 enhanced:{value:1},smooth:(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a))),
 detailShape:new T.SphereGeometry(1,8,5),detailPaint:new T.MeshLambertMaterial(),
 weather:{dusk:{value:1}},navy:0x123456,white:0xffffff}
const source=fs.readFileSync(require.resolve('../dist/game.js'),'utf8')
vm.runInNewContext(source.slice(source.indexOf('function shipyard('),source.indexOf('function danceFloor(')),env)
for(const name of ['details','passage'])vm.runInNewContext(fs.readFileSync(require.resolve('../dist/'+name+'.js'),'utf8'),env)

test('fittings fade with lens angle and honour the graphics setting',()=>{
 const parent=new T.Group(),kit=env.shipyard()
 env.deckHardware(kit,0,0,0)
 const level=env.inspectFittings(parent,kit,100),mesh=level.children[0]
 const c=new T.PerspectiveCamera(51,1,.1,2000)
 function inspect(z,fov){
  c.position.z=z;c.fov=fov;c.updateMatrixWorld();c.updateProjectionMatrix()
  level.update(c)
  return mesh.visible?mesh.material.opacity:0
 }
 assert.equal(inspect(150,51),0)
 assert.ok(inspect(86,51)>0&&inspect(86,51)<1)
 assert.equal(inspect(150,17),1)
 env.enhanced.value=0
 assert.equal(inspect(10,17),0)
 env.enhanced.value=1
})

test('rain uses reproducible instanced drops and preserves scene depth',()=>{
 const ctx={T,weather:{}}
 vm.runInNewContext(source.slice(source.indexOf('function makeRain('),source.indexOf('const rainField=makeRain()')),ctx)
 const a=ctx.makeRain(),b=ctx.makeRain()
 const seeds=a.geometry.attributes.drop
 assert.ok(a.isMesh&&a.geometry.isInstancedBufferGeometry)
 assert.equal(a.geometry.index.count,6)
 assert.equal(seeds.count,a.geometry.instanceCount)
 assert.equal(seeds.itemSize,4)
 assert.ok(seeds.array.every(n=>n>=0&&n<=1))
 assert.deepEqual(seeds.array,b.geometry.attributes.drop.array)
 assert.equal(a.material.depthTest,true)
 assert.equal(a.material.depthWrite,false)
})

test('canvas shares curved normals across colour changes but leaves battens and decks separate',()=>{
 const kit=env.shipyard()
 kit.canvasPanel([0,0,0],[0,1,0],[0,0,1],0xffffff)
 kit.canvasPanel([0,0,1],[0,1,0],[1,1,1],0xff0000)
 kit.tube([0,0,0],[0,1,0],.14,0xdce8ec,6)
 kit.tube([1,0,0],[1,1,0],.14,0x433322,6)
 kit.cap([[0,0,0],[0,0,1],[1,0,1]],0x997755,1.2)
 const {attributes,userData}=kit.mesh().geometry
 const byStart=Array.from(userData.finishes,row=>Array.from(row)).sort((a,b)=>a[0]-b[0])
 assert.deepEqual(byStart,[[0,3,-8],[3,3,-8],[6,36,-9]])
 assert.equal(userData.decks.length,1)
 const normal=i=>new T.Vector3().fromBufferAttribute(attributes.normal,i)
 assert.ok(normal(1).equals(normal(4))&&normal(2).equals(normal(3)))
 assert.ok(normal(0).distanceTo(normal(1))>.1)
 assert.ok(Math.abs(normal(1).length()-1)<1e-6)
})

test('both tent styles are grounded, leave the centre clear and fit in one draw each',()=>{
 for(const side of [-1,1])for(const tunnel of [true,false]){
  const tent=env.campTent(side,tunnel)
  assert.equal(tent.children.length,0)
  const geometry=tent.geometry
  geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox
  assert.ok(min.y<2.5&&max.y>11&&max.y<14)
  assert.ok(side<0?max.x< -4:min.x>4)
  assert.ok(max.z<6.5&&min.z> -15)
  assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
 }
})

test('branch grain coordinates distinguish sides from end grain without affecting other batches',()=>{
 for(const timber of [true,false]){
  const yard=env.shipyard(timber)
  yard.tier(0,1,2,-1,1,0x777777)
  yard.tube([2,1,3],[3,5,9],.46,0xffffff)
  const {cut,position}=yard.mesh().geometry.attributes
  if(!timber){assert.equal(cut,undefined);continue}
  assert.equal(cut.count,position.count)
  assert.ok(cut.array.every(Number.isFinite))
  assert.deepEqual(new Set(Array.from({length:cut.count},(_,i)=>cut.getW(i))),new Set([0,1,2]))
 }
})

vm.runInNewContext(source.slice(source.indexOf('function flotationVest('),source.indexOf('function paddlerHead(')),env)

test('distress signals keep both sleeves at full length through waves and rests',()=>{
 const coat=0x245170
 const mesh=env.crewRig([0,1,2].map(i=>[i*5,0,0,0,coat,0xff6420,0xac7049,0xffffff,'sos']),undefined,true)
 const m=new T.Matrix4(),colour=new T.Color(),volumes=new Map()
 for(let frame=0;frame<100;frame++){
  mesh.userData.pose(frame*.1,.25,-.25,10,.43)
  for(let i=0;i<mesh.count;i++){
   mesh.getColorAt(i,colour)
   if(colour.getHex()!==coat)continue
   mesh.getMatrixAt(i,m)
   if(!frame)volumes.set(i,m.determinant())
   assert.ok(Math.abs(m.determinant()-volumes.get(i))<1e-5)
  }
 }
 assert.ok(volumes.size>=12)
})

test('animated crew fit their instance buffers in all poses',()=>{
 for(const role of ['sos','watch','cap','haul','spa','strap','dine','trim','mix']){
  const mesh=env.crewRig(Array.from({length:12},(_,i)=>[i,0,0,0,1,2,3,4,role]))
  for(const time of [0,1,5,18]){
   mesh.userData.pose(time,.2,.1,1)
   const jackets=mesh.getObjectByName('Fitted lifejackets')
   if(role==='spa')assert.ok(!jackets)
   else{
    assert.equal(jackets.count,12)
    assert.ok(jackets.instanceMatrix.array.every(Number.isFinite))
    assert.ok(jackets.geometry.attributes.position.array.every(Number.isFinite))
   }
   assert.ok(mesh.count<=mesh.instanceMatrix.count)
   assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
  }
 }
})

test('contact shadows follow deck curvature and fade to zero at their outer edge',()=>{
 const group=new T.Group()
 const surface=(x,z)=>.42*x+.07*z*z
 env.contactPads(group,[[1,0,-1,2,3],[2,0,3,2,2]],surface)
 const {geometry,material}=group.children[0]
 const {position,color}=geometry.attributes
 assert.equal(position.count,50)
 assert.equal(material.depthWrite,false)
 for(let i=0;i<position.count;i++){
  const height=surface(position.getX(i),position.getZ(i))
  assert.ok(Math.abs(position.getY(i)-height-.045)<1e-5)
  if(i%25>12)assert.equal(color.getW(i),0)
 }
})

vm.runInNewContext(source.slice(source.indexOf('function cloudVolume('),source.indexOf('const enhanced=')),env)
vm.runInNewContext(source.slice(source.indexOf('function figure('),source.indexOf('function paddleStroke(')),env)

test('cloud density is deterministic, bounded and open at the top and bottom',()=>{
 const {data,width,height}=env.cloudVolume()
 assert.deepEqual(data,env.cloudVolume().data)
 assert.equal(data.length,width*width*height)
 assert.ok(data.byteLength<=524288)
 assert.ok(data.some(v=>v===255))
 assert.ok(data.slice(0,width*width).every(v=>v===0))
 assert.ok(data.slice(-width*width).every(v=>v===0))
})

test('seated camper poses stay attached to their seats while looking around',()=>{
 const gear=env.shipyard()
 for(const side of [-1,1]){
  const adult=env.seatedCamper(side,gear)
  const [body,head]=adult.children
  const start=body.position.clone()
  adult.userData.relax(0)
  const gaze=head.quaternion.clone()
  adult.userData.relax(4)
  assert.ok(head.quaternion.angleTo(gaze)>.01)
  assert.ok(body.position.equals(start))
  assert.ok(adult.children.every(c=>c.geometry.attributes.position.array.every(Number.isFinite)))
 }
})

test('arrival orbit keeps wildlife moving without scheduling new encounters',()=>{
 const life=source.slice(source.indexOf('function updateLife('),source.indexOf('function tell('))
 const start=source.indexOf(' if(secured){',source.indexOf('function frame(now)'))
 const arrival=source.slice(start,source.indexOf(' if(!intro&&!coaching)',start))
 const body=new T.Group(),frames=[]
 const context={...env,secured:true,R:true,t:6,sound:null,speed:0,x:0,z:0,yaw:0,
  water:{material:{uniforms:{t:{value:6}}}},birds:[],pacing:{},frenzy:null,
  pod:[{body,kind:'dolphin',start:0,heading:0,u:100,v:100,vx:10,vz:0,energy:1}],
  changeWeather(){},moveTraffic(){},reactOnDeck(){},updateCoastScenes(){},shoreWatch(){},
  flyBy(){},$(){return {hidden:true}},dolphinBank(){},swimStroke(){},overlapShip(){return false},
  dry(){return false},renderScene(){frames.push(body.position.clone())},
  updateIncident:assert.fail,scheduleEncounter:assert.fail,waitingForOrientation(){return false}}
 vm.runInNewContext(life+'\nfunction step(dt){'+arrival+'}\nstep(.05);step(.05)',context)
 assert.equal(frames.length,2)
 assert.ok(frames[1].x>frames[0].x)
 assert.notEqual(frames[1].y,frames[0].y)
})

test('rewind hold advances the surroundings with protected traffic and preserves the voyage clock',()=>{
 const context={t:5,logbook:{waitingForPower:true,elapsed:30},tick:1,R:true,boat:{},yaw:0,
  reduceMotion:{matches:false},sound:null,water:{material:{uniforms:{t:{value:5}}}},
  incident:{start:2,end:30},changeWeather(){},renderScene(){},rideSea(){},reactOnDeck(){},
  moveTraffic(dt,safe){thisStep.push([dt,safe])},updateLife(dt){life+=dt}}
 const thisStep=[]
 let life=0
 const observe=source.slice(source.indexOf('function observeWorld('),source.indexOf('function observe(dt)'))
 const hold=source.slice(source.indexOf(' if(logbook.waitingForPower){'),source.indexOf(' // Let the released wheel unwind'))
 vm.runInNewContext(observe+'\nfunction step(dt){'+hold+'}\nstep(.05)',context)
 assert.deepEqual(thisStep,[[.05,true]])
 assert.equal(life,.05)
 assert.equal(context.water.material.uniforms.t.value,5.05)
 assert.equal(context.logbook.elapsed,30)
 assert.equal(context.incident.end,30.05)
})

test('paddleboard grips follow the shaft throughout the stroke',()=>{
 Object.assign(env,{bindLivery(){},liveries:{},rubber:0x202021})
 vm.runInNewContext(source.slice(source.indexOf('function flotationVest('),source.indexOf('function kayak(')),env)
 for(let style=0;style<3;style++){
  const board=env.paddleboard(style)
  const [paddle,arms]=board.children.slice(-2)
  for(let i=0;i<32;i++){
   board.userData.stroke(i/16)
   assert.ok(arms.instanceMatrix.array.every(Number.isFinite))
   for(const [index,height] of [[2,4.7],[10,.65]]){
    const matrix=new T.Matrix4()
    arms.getMatrixAt(index,matrix)
    const palm=new T.Vector3().setFromMatrixPosition(matrix)
    const grip=new T.Vector3(0,height,0).applyQuaternion(paddle.quaternion).add(paddle.position)
    assert.ok(grip.distanceTo(palm)<1e-5)
   }
  }
 }
})

test('dance floor batches all four animated guests without losing parts',()=>{
 vm.runInNewContext(source.slice(source.indexOf('function danceFloor('),source.indexOf('function partyDeck(')),env)
 const stage=new T.Group(),dance=env.danceFloor(stage),mesh=stage.children[0]
 const count=mesh.count
 for(const time of [0,.25,.5,1.3,5]){
  dance(time)
  assert.equal(mesh.count,count)
  assert.ok(count<=mesh.instanceMatrix.count)
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
 }
})

test('campfires share the volume and use terrain-fitted stone meshes',()=>{
 Object.assign(env,{grain:null,weather:{...env.weather,weatherTime:{value:1},breeze:{value:.3}}})
 const a=env.campFlames(0),b=env.campFlames(1)
 assert.equal(a.material.uniforms.eddies.value,b.material.uniforms.eddies.value)
 assert.equal(a.material.uniforms.eddies.value.image.data.byteLength,131072)
 assert.equal(a.material.uniforms.time,env.weather.weatherTime)
 assert.ok(a.geometry.parameters.depth>0)
 const stones=env.hearthStones({sandHeight:(x,z)=>3+x*.04-z*.012},1)
 const {position,color}=stones.geometry.attributes
 assert.equal(position.count,color.count)
 assert.ok(position.array.every(Number.isFinite))
 assert.ok(color.array.every(Number.isFinite))
})

test('continuous heads share vertices and have outward-facing nose normals',()=>{
 for(const variant of [-1,1]){
  const {geometry:g}=env.portraitSurface(0xc68a63,0x332219,variant)
  const {position,normal,color}=g.attributes
  assert.ok(g.index.count>position.count*4)
  assert.ok(normal.array.every(Number.isFinite))
  assert.equal(position.count,color.count)
  let tip=0
  for(let i=1;i<position.count;i++)if(position.getZ(i)<position.getZ(tip))tip=i
  assert.ok(normal.getZ(tip)<-.5)
 }
})

test('stern gulls face along their flight path, flap independently and clear the hoist',()=>{
 const regions=fs.readFileSync(require.resolve('../dist/regions.js'),'utf8')
 const encounters=fs.readFileSync(require.resolve('../dist/encounters.js'),'utf8')
 const context={...env,windMotion(){}}
 vm.runInNewContext(regions.slice(regions.indexOf('function gullBill('),regions.indexOf('// A single, continuous body with surface markings')),context)
 vm.runInNewContext(encounters.slice(encounters.indexOf('function sternGulls('),encounters.indexOf('function beachedHull(')),context)
 const boat=new T.Group(),animate=context.sternGulls(boat)
 assert.equal(boat.children.length,2)
 const strokes=[new Set(),new Set()]
 for(let i=0;i<240;i++){
  const t=i*.05
  animate(t)
  const start=boat.children.map(g=>g.position.clone())
  animate(t+.01)
  boat.children.forEach((g,j)=>{
   const direction=g.position.clone().sub(start[j]).normalize()
   assert.ok(direction.dot(new T.Vector3(0,0,-1).applyQuaternion(g.quaternion))>.97)
   assert.ok(Math.hypot(g.position.x,g.position.z-42)>6)
   strokes[j].add(g.children[0].rotation.z.toFixed(2))
   assert.equal(g.children[0].rotation.z,-g.children[1].rotation.z)
  })
 }
 for(const angles of strokes)assert.ok(angles.size>25)
})

test('fleet fittings share finite geometry and fade independently on each vessel',()=>{
 const fleet=fs.readFileSync(require.resolve('../dist/fleet.js'),'utf8')
 const types=vm.runInNewContext(fleet.slice(0,fleet.indexOf('const ferryPatterns'))+';ferryTypes')
 const context={...env,ferryTypes:types,marineWindows(){}}
 vm.runInNewContext(fs.readFileSync(require.resolve('../dist/details.js'),'utf8'),context)
 for(const kind of ['Fishing boat','Superyacht','Catamaran','Tug and log boom','Vintage schooner',
   'Navy frigate','Cruise ship','Container ship',...Object.keys(types)]){
  function build(){
   const parent=new T.Group()
   context.fleetFittings(parent,kind)
   return parent.getObjectByName('Deck fittings').children[0]
  }
  const a=build(),b=build()
  assert.equal(a.geometry,b.geometry,kind)
  assert.notEqual(a.material,b.material,kind)
  assert.ok(a.geometry.boundingSphere.radius>0,kind)
  for(const attribute of Object.values(a.geometry.attributes))assert.ok(attribute.array.every(Number.isFinite),kind)
 }
})

test('copied shoreline bear families retain the same animated pose as the original',()=>{
 const context={...env}
 vm.runInNewContext(source.slice(source.indexOf('function shoreAnimal('),source.indexOf('function lookoutSite(')),context)
 const begin=source.indexOf(' function instances(mesh,animate)',source.indexOf('function subjectMotion('))
 const motion=source.slice(begin,source.indexOf('}else if(actor.big)',begin))
 const setup=vm.runInNewContext('(body=>{const actor={body,big:false},shot={restore:[],frame:{eye:new V(4,5,62)}},poses=[];'+motion+'}return poses[0]})',context)
 const original=context.shoreAnimal(false),copy=original.clone()
 const animate=setup(original),animateCopy=setup(copy)
 for(const seconds of [0,.5,1,2.7,5,8]){
  animate(seconds);animateCopy(seconds)
  assert.ok(copy.instanceMatrix.array.every(Number.isFinite))
  assert.deepEqual(copy.instanceMatrix.array,original.instanceMatrix.array)
 }
})

test('one flamingo rider per swim party rocks independently of the water ripple',()=>{
 const context={...env,S:new T.Group(),sphere:env.detailShape,x:0,z:0,t:0,
  weather:{rainfall:{value:0},night:{value:0}}}
 vm.runInNewContext(source.slice(source.indexOf('function oval(parent,'),source.indexOf('// The first row matches')),context)
 vm.runInNewContext(source.slice(source.indexOf('let flamingoMould'),source.indexOf('// Local wake coordinates')),context)
 const a=context.swimParty(),b=context.swimParty(),ship={body:new T.Group()}
 const rider=a.body.children[1]
 const mould=rider.getObjectByName('Flamingo float')
 assert.ok(mould)
 assert.notEqual(mould,b.body.getObjectByName('Flamingo float'))
 assert.equal(a.body.children.filter(p=>p.getObjectByName('Flamingo float')).length,1)
 const ripple=rider.children.find(p=>p.geometry?.type==='RingGeometry')
 const roll=new Set()
 const swimmer=a.body.children[0].children[0],arm=swimmer.children.find(part=>part.isGroup)
 const before=arm.children[0].quaternion.clone()
 for(let i=0;i<60;i++){
  context.t=i*.14;a.update(ship)
  roll.add(rider.rotation.z.toFixed(3))
  const normal=new T.Vector3(0,0,1).applyQuaternion(ripple.getWorldQuaternion(new T.Quaternion()))
  assert.ok(normal.y>.999)
 }
 assert.ok(roll.size>10)
 assert.ok(arm.children[0].quaternion.angleTo(before)>.1)
 assert.ok(Math.abs(swimmer.rotation.y)>.01)
 context.weather.rainfall.value=1;a.update(ship)
 assert.equal(a.body.visible,false)
})

test('rounded hull strips share normals at seams and keep deck fittings outside the paint mask',()=>{
 const kit=env.shipyard()
 const ring=y=>[[-4,y,8],[-4,y,-5],[0,y,-9],[4,y,-5],[4,y,8]]
 const code=env.hullCode('glass',5.74)
 kit.bridge(ring(0),ring(5.74),0xeeeeee,code)
 kit.cap(env.hullCurve(ring(5.74)),0xaaaaaa)
 const {attributes,userData}=kit.mesh().geometry
 const n=attributes.normal
 const [start,count,finish]=userData.belts[0]
 assert.equal(start,0)
 assert.equal(finish,code)
 assert.ok(code<0&&count<n.count)
 for(let i=0;i<count;i+=6){
  const a=new T.Vector3().fromBufferAttribute(n,i)
  const b=new T.Vector3().fromBufferAttribute(n,(i+count-1)%count)
  assert.ok(a.distanceTo(b)<1e-6&&Math.abs(a.length()-1)<1e-6)
 }
})

test('ferry markings reuse existing flagship scales and face outboard on both sides',()=>{
 function marks(existing){
  const group=new T.Group()
  env.ferryHullMarks(group,28.5,30,75,existing)
  return group.children[0].geometry.attributes
 }
 const {position,normal}=marks(false)
 assert.ok(position.count>marks(true).position.count)
 for(let i=0;i<position.count;i++){
  if(position.getY(i)<7)assert.ok(normal.getX(i)*position.getX(i)>0)
 }
})

test('deck seams are limited to tagged timber tops, even when the same wood is used for trim',()=>{
 const kit=env.shipyard(),teak=0xbb8856
 kit.tier(2,1.6,12,66,82,teak,0,0,.87)
 kit.tube([0,5,66],[0,5,82],.17,teak)
 const {attributes,userData}=kit.mesh().geometry
 assert.equal(userData.decks.length,1)
 const [start,count,code]=userData.decks[0]
 assert.equal(count,6)
 assert.equal(code,-.87)
 for(let i=start;i<start+count;i++)assert.ok(Math.abs(attributes.position.getY(i)-3.6)<.001)
 assert.ok(start+count<attributes.position.count)
})

test('fishing fenders hang outside both sides of the 24-unit hull',()=>{
 vm.runInNewContext(source.slice(source.indexOf('function fishingFender('),source.indexOf('function coastalVessel(')),env)
 for(const side of [-1,1]){
  const kit=env.shipyard()
  for(const z of [-13,2,14,25])env.fishingFender(kit,side,z)
  const p=kit.mesh().geometry.attributes.position
  let nearest=Infinity
  for(let i=0;i<p.count;i++)if(p.getY(i)<8)nearest=Math.min(nearest,p.getX(i)*side)
  assert.ok(nearest>12&&nearest<12.1)
 }
})

test('shared flotation panels stay close to the chest at different scales',()=>{
 for(const size of [.72,1,1.16]){
  const kit=env.shipyard()
  env.flotationVest(kit,1,0,size,env.white)
  const g=kit.mesh().geometry
  g.computeBoundingBox()
  const span=g.boundingBox.getSize(new T.Vector3())
  assert.ok(span.z<1.53*size&&span.z>1.35*size)
  assert.ok(span.x<=2.21*size)
 }
})

test('both hull builders mount the glow at the red port and green starboard lenses',()=>{
 const ctx={}
 vm.runInNewContext(source.slice(source.indexOf('function fitSidelights('),source.indexOf('function shipyard(')),ctx)
 for(const kit of [true,false]){
  const body=new T.Group(),parts=[]
  if(kit)ctx.fitSidelights(body,(...args)=>parts.push(args),9,12,-41,1.16)
  else ctx.railLights(body,([x,a,z],[,b],r,c)=>parts.push([x,(a+b)/2,z,r,b-a,c]),9,12,-41,1.16)
  const {beam,y,z,r}=body.userData.sidelights
  assert.equal(beam,9)
  assert.equal(z,-41)
  for(const side of [-1,1]){
   const [x,h,d,radius,,color]=parts.find(p=>p[5]===(side<0?0xb52219:0x087948))
   assert.deepEqual([x,h,d,radius],[side*beam,y,z,r])
   assert.ok(parts.some(p=>p[0]===x&&p[1]-p[4]/2<12&&p[1]+p[4]/2>12))
  }
 }
})

test('navigation lights overlap at the bow and fade smoothly through both sectors',()=>{
 const ctx={smooth:(a,b,n)=>{const u=Math.min(1,Math.max(0,(n-a)/(b-a)));return u*u*(3-2*u)}}
 vm.runInNewContext(source.slice(source.indexOf('function sideVisibility('),source.indexOf('function navigationLights(')),ctx)
 const side=ctx.sideVisibility
 assert.equal(side(-4),1)
 assert.equal(side(4),1)
 assert.ok(side(-16)>0&&side(-16)<1)
 assert.equal(side(-90),0)
 assert.equal(side(90),1)
 assert.equal(side(180),0)
 for(let i=-1799;i<=1800;i++)assert.ok(Math.abs(side(i/10)-side((i-1)/10))<.01)
})

test('storms have separated strikes and one delayed thunder onset per strike',()=>{
 const ctx={sin:Math.sin,cos:Math.cos}
 vm.runInNewContext(source.slice(source.indexOf('function stormEvent('),source.indexOf('function changeWeather(')),ctx)
 for(const seed of [0,.38,.9]){
  let heard=0
  for(let frame=1;frame<=30*520;frame++){
   const {age,delay}=ctx.stormEvent(frame/30,seed)
   assert.ok(delay>=2.4&&delay<=5.51)
   if(age>=delay&&age-1/30<delay)heard++
  }
  assert.equal(heard,10)
 }
})

test('schooner lettering follows the stern rake and clears the rounded corners',()=>{
 const ctx={...env,document:{createElement:()=>({getContext:()=>({clearRect(){},fillText(){}})})}}
 vm.runInNewContext(source.slice(source.indexOf('const nameBoards='),source.indexOf('function createCraft(')),ctx)
 const body=new T.Group()
 body.userData.transom=[[-7.084,3.5312,45.08],[-7.7,7.8812,49]]
 ctx.ship={kind:'Vintage schooner',body}
 vm.runInNewContext("availableNames=['First Light'];nameCraft(ship)",ctx)
 const [plate]=ctx.ship.plates
 const [a,b]=body.userData.transom.map(v=>new T.Vector3(0,v[1],v[2]))
 const up=b.clone().sub(a).normalize()
 const normal=new T.Vector3(0,-up.z,up.y)
 const p=plate.geometry.attributes.position
 for(let i=0;i<p.count;i++){
  const offset=plate.localToWorld(new T.Vector3().fromBufferAttribute(p,i)).sub(a)
  assert.ok(Math.abs(offset.dot(normal)-.065)<1e-5)
  assert.ok(Math.abs(offset.x)<7.084)
  assert.ok(offset.dot(up)>0&&offset.dot(up)<a.distanceTo(b))
 }
})

test('storm wave sets leave sheltered water alone and keep open-water motion moderate',()=>{
 const ctx={...env,opening:false,ambientOffset:0,crossingWave:()=>0,
  weather:{rainfall:{value:1},mistLevel:{value:0},dusk:{value:0}},seaExposure:()=>1}
 vm.runInNewContext(source.slice(source.indexOf('const swells='),source.indexOf('// A short history of the actual stern'))+
  source.slice(source.indexOf('function seaLevel('),source.indexOf('// Sample the footprint'))+';this.base=swells',ctx)
 function variation(exposure,rain){
  ctx.seaExposure=()=>exposure
  ctx.weather.rainfall.value=rain
  let sum=0
  for(let i=0;i<600;i++){
   const t=i*.12
   const h=ctx.base.reduce((h,[kx,kz,w,a])=>{
    const s=Math.sin(7950*kx-14100*kz-w*t)
    return h+a*(s+.19*(s*s-.5))
   },0)
   const level=ctx.seaLevel(7950,-14100,t)
   sum+=(level-h*ctx.swellGain()*(.24+.76*exposure))**2
  }
  return Math.sqrt(sum/600)
 }
 assert.equal(variation(0,1),0)
 assert.equal(variation(1,0),0)
 const rough=variation(1,1)
 assert.ok(rough>0.7&&rough<1.8)
 assert.ok(variation(.25,1)<rough*.14)
})

test('late meteor finishes its train before the shower is retired',()=>{
 const sky={T,V:T.Vector3,smooth:env.smooth,conditions:[0,0,0,0],opening:false,
  weather:{rainbow:{},aurora:{},night:{value:1}},sceneKey:'night',logbook:{started:true},secured:false}
 vm.runInNewContext(source.slice(source.indexOf('const meteors='),source.indexOf('let windKnots='))+`
  nextShower=90
  shower={start:0,tracks:[{head:new V(0,.2,-1),motion:new V(1,0,0),delay:5.2,life:1.43}]}
  this.frame=tick=>{
   this.t=tick
   updateSky(0)
   return {position:meteors[0].x,age:meteors[0].w,active:!!shower}
  }
 `,sky)
 const burn=sky.frame(6.28),train=sky.frame(6.61),end=sky.frame(6.7)
 assert.equal(train.position,burn.position)
 assert.ok(train.age>burn.age && train.active)
 assert.equal(end.age,0)
 assert.equal(end.active,false)
})

test('storm hull filters rapid wave encounters without flattening the sea',()=>{
 const boat=new T.Group()
 const ctx={...env,boat,speed:36,metresPerKnotSecond:9.26*.7,opening:false,ambientOffset:0,
  seaExposure:()=>1,crossingWave:()=>0,weather:{rainfall:{value:1},mistLevel:{value:0},dusk:{value:0}}}
 vm.runInNewContext(source.slice(source.indexOf('const swells='),source.indexOf('// A short history of the actual stern'))+
  source.slice(source.indexOf('function seaLevel('),source.indexOf('function floatCraft(')),ctx)
 function motion(){
  let delta=0,level=0
  for(let j=0;j<8;j++){
   const heading=Math.PI*j/4
   let prev
   for(let i=0;i<360;i++){
    const t=i/30,d=t*ctx.speed*ctx.metresPerKnotSecond
    boat.position.set(7950+d*Math.sin(heading),0,-14100-d*Math.cos(heading))
    ctx.rideSea(boat,heading,79,23,t)
    const y=boat.position.y
    if(prev!==undefined)delta+=(y-prev)**2
    level+=y*y
    prev=y
   }
  }
  return [Math.sqrt(delta/2872),Math.sqrt(level/2880)]
 }
 const raw=ctx.seaLevel
 const filtered=motion()
 ctx.seaLevel=(x,z,t)=>raw(x,z,t)
 const unfiltered=motion()
 assert.ok(filtered[0]<unfiltered[0]*.53)
 assert.ok(filtered[1]>unfiltered[1]*.25)
})

test('island normals share the original vertices and leave cliff strips alone',()=>{
 const context={...env}
 vm.runInNewContext(source.slice(source.indexOf('function shadeIslandTops'),source.indexOf('geo.computeVertexNormals()\nshadeIslandTops')),context)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,0,1,1,0,0, 1,0,0,0,0,1,1,1,1, 0,0,0,0,1,0,0,0,1],3))
 g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(27),3))
 g.computeVertexNormals()
 const n=i=>new T.Vector3().fromBufferAttribute(g.attributes.normal,i)
 const cliff=n(6)
 context.shadeIslandTops(g,[[Array(4),[[0,1,2],[1,3,2]]]])
 assert.ok(n(2).equals(n(3))&&n(1).equals(n(4)))
 assert.ok(n(0).y===1&&n(2).y<1&&n(2).y>n(5).y)
 assert.ok(n(6).equals(cliff))
})

test('vehicle contact shade preserves other deck channels and tall loads stay forward',()=>{
 const context={...env}
 vm.runInNewContext(source.slice(source.indexOf('const loadPatterns='),source.indexOf('function loadDeck('))+';this.patterns=loadPatterns',context)
 for(const manifest of context.patterns)for(const [row,kind] of Object.entries(manifest)){
  if(kind!=='boat')assert.ok(+row>=3)
 }
 const data=new Uint8Array(256*896*4).fill(5)
 const map={image:{width:256,height:896,data}}
 context.shadeParkingSpace(map,0,0,5.8,12.3)
 context.shadeParkingSpace(map,2.76,4.15,.84,.72,3,249)
 const at=(i,j)=>(256*(448+j)+128+i)*4
 assert.equal(data[at(0,0)],174)
 assert.ok(data[at(11,16)]>220)
 assert.ok(data[at(13,0)]<174&&data[at(13,0)]>5)
 assert.equal(data[at(20,0)],5)
 assert.ok(data.every((v,i)=>!(i%4)||v===5))
})

test('gardens follow dry land and stairs switch to a path on level sites',()=>{
 const context={...env,clearTerrain:(p)=>50}
 vm.runInNewContext(source.slice(source.indexOf('function fitCottageGarden'),source.indexOf('const hearths=')),context)
 const pose=new T.Matrix4().makeTranslation(0,20,0)
 const plot=context.fitCottageGarden(pose,1,2)
 // The browser creates the shared leaf texture. Only geometry is needed here.
 vm.runInNewContext('orchardPaint=new T.MeshLambertMaterial()',env)
 const models=env.cottageGrounds()
 for(const [id,m] of plot){
  assert.ok(models[id-5]&&m.elements.every(Number.isFinite))
 }
 for(const yard of models)assert.ok(yard.mesh().geometry.attributes.position.array.every(Number.isFinite))
 assert.ok(plot.some(([id])=>id===10)&&plot.some(([id])=>id===5))
 assert.ok(plot.filter(([id])=>id===10).length<=6)
 context.clearTerrain=p=>50+.48*p.z
 assert.ok(!context.fitCottageGarden(pose,1,2).some(([id])=>id===10))
 context.clearTerrain=()=>Infinity
 const cliff=context.fitCottageGarden(pose,1,2)
 assert.equal(cliff.length,1)
 assert.equal(cliff[0][0],12) // A closed porch rail instead of stairs into the sea.
})

test('all cargo lanes fit the open deck and cached loads restore contact shadows',()=>{
 const deckShade={image:{width:256,height:896,data:new Uint8Array(256*896*4)}}
 const context={...env,deckShade,bareFloor:new Uint8Array(256*896),boat:new T.Group(),shipPaint:new T.MeshLambertMaterial(),
  red:0xe84930,steel:0x74949d,rubber:0x19252e,glass:0x113145,pearl:0xf3f7fa}
 vm.runInNewContext(source.slice(source.indexOf('function ferryKit('),source.indexOf('function vehiclePassage('))+
  source.slice(source.indexOf('const cars=['),source.indexOf('// Preserve the seeded scenery sequence after retiring'))+
  source.slice(source.indexOf('function batchFerry('),source.indexOf('const deckShade=R?'))+
  ';this.patterns=loadPatterns',context)
 context.loadDeck([0,1,2,3])
 const initial=deckShade.image.data.slice()
 for(let i=0;i<context.patterns.length;i++){
  context.loadDeck([i,0,1,2])
  const lane=context.boat.children[0].geometry
  lane.computeBoundingBox()
  const {min,max}=lane.boundingBox
  assert.ok(min.y>=14.99&&max.y<26&&min.x>=-4&&max.x<=4&&max.z<108)
  assert.ok(lane.attributes.normal.array.every(Number.isFinite))
 }
 context.loadDeck([0,1,2,3])
 assert.deepEqual(deckShade.image.data,initial)
 assert.equal(context.boat.children.length,4)
})

test('cottages reject steep footprints, shore edges and occupied lots',()=>{
 const ctx={...env,nearShore:()=>false,siteClear:()=>false,apronDistance:()=>500,
  clearTerrain:p=>p.y-40}
 vm.runInNewContext(source.slice(source.indexOf('function cottageSite('),source.indexOf('if(R){\n const chosen=[]')),ctx)
 const level=ctx.cottageSite(0,0,40,[])
 assert.ok(level&&level[0]===0&&level[2]===0)
 assert.equal(ctx.cottageSite(0,0,40,[level]),null)
 ctx.nearShore=()=>true
 assert.equal(ctx.cottageSite(0,0,40,[]),null)
 ctx.nearShore=()=>false
 ctx.clearTerrain=p=>p.y-40-.45*p.x
 assert.equal(ctx.cottageSite(0,0,40,[]),null)
})

test('farm fences, vines and grazing animals stay finite on sloping ground',()=>{
 const S=new T.Scene(),sceneryTiles=[]
 Object.assign(env,{S,sceneryTiles,facadeLight:()=>{}})
 vm.runInNewContext('vinePaint=new T.MeshLambertMaterial()',env)
 const ground=(x,z)=>30+.11*x-.18*z
 for(const kind of ['sheep','cow','horse','vines']){
  const scene=env.buildFarm({ground,kind,x:0,z:0,dir:1,angle:.32})
  const model=sceneryTiles.at(-1)
  assert.equal(scene.body,model)
  assert.equal(scene.kind,({sheep:'Sheep farm',cow:'Cattle farm',horse:'Horse paddock',vines:'Vineyard'})[kind])
  assert.ok(scene.eye>ground(0,0)&&scene.eye<ground(0,0)+8)
  assert.ok(scene.range<model.userData.range)
  model.traverse(part=>{
   assert.ok(part.geometry.attributes.position.array.every(Number.isFinite))
   part.updateMatrix()
   assert.ok(part.matrix.elements.every(Number.isFinite))
  })
  const animals=model.children.filter(m=>m.geometry.attributes.joint)
  if(kind==='vines'){
   assert.equal(animals.length,0)
   assert.ok(model.children.some(m=>m.isInstancedMesh&&m.count>400))
  }else{
   assert.ok(animals.length>=4)
   for(const {position:p,geometry:g} of animals){
    assert.equal(p.y,ground(p.x,p.z))
    assert.ok(g.attributes.joint.array.includes(1)&&g.attributes.joint.array.includes(2))
   }
  }
 }
})

test('farm survey respects foreshore, slope, neighbour and spacing limits',()=>{
 const homes=Array.from({length:8},(_,i)=>Object.assign([i*600,40,0],{heading:0}))
 const context={...env,clearTerrain:()=>200,siteClear:()=>false,nearShore:(p,d)=>d>100,apronDistance:()=>500}
 const details=fs.readFileSync(require.resolve('../dist/details.js'),'utf8')
 vm.runInNewContext(details.slice(details.indexOf('function surveyFarms('),details.indexOf('function fieldShelter(')),context)
 const sites=context.surveyFarms(homes)
 assert.equal(sites.length,4)
 for(const f of sites){
  assert.ok(f.inside(f.x,f.z))
  assert.ok(f.inside(f.x,f.z+165))
  assert.ok(!f.inside(f.x+80,f.z+165))
  assert.ok(sites.every(other=>other===f||Math.hypot(other.x-f.x,other.z-f.z)>=950))
 }
 context.clearTerrain=p=>200+p.z
 assert.equal(context.surveyFarms(homes).length,0)
 context.clearTerrain=()=>200
 context.nearShore=()=>true
 assert.equal(context.surveyFarms(homes).length,0)
})

test('landmark sites resolve to real shoreline edges and grading preserves the island footprints',()=>{
 const regions=fs.readFileSync(require.resolve('../dist/regions.js'),'utf8')
 const terrain=fs.readFileSync(require.resolve('../dist/land.js'),'utf8')
 const {land,landmarkSites,gradeLandmarks}=vm.runInNewContext(terrain+'\n'+regions.slice(0,regions.indexOf('const deltaPort='))+
  ';({land,landmarkSites,gradeLandmarks})',{...env})
 const shores=new Set()
 let added=0
 for(const [v,faces] of land){
  const rim=new Set()
  for(const f of faces)for(let j=0;j<3;j++){
   const a=f[j],b=f[(j+1)%3],key=Math.min(a,b)*1e6+Math.max(a,b)
   if(!rim.delete(key))rim.add(key)
  }
  for(const key of rim){
   const a=v[Math.floor(key/1e6)],b=v[key%1e6]
   shores.add([0,2].map(j=>Math.round((a[j]+b[j])/2)).join())
  }
  const area=fs=>fs.reduce((sum,[i,j,k])=>{
   const a=v[i],b=v[j],c=v[k]
   return sum+Math.abs((a[0]-b[0])*(a[2]-c[2])-(a[0]-c[0])*(a[2]-b[2]))
  },0)
  for(const p of v){p.dry=.3;p.shade=.4}
  const before=area(faces),graded=gradeLandmarks(v,faces)
  added+=graded.length-faces.length
  assert.ok(Math.abs(area(graded)-before)<.001)
  assert.ok(v.every(p=>p.every(Number.isFinite)&&Number.isFinite(p.shade+p.dry)))
 }
 assert.ok(added>0&&added<6000)
 for(const [x,z,name] of landmarkSites)assert.ok(shores.has([x,z].join()),name)
})

test('both landmark cliffs share the island shader and Brown Ridge supports grazing goats',()=>{
 const regions=fs.readFileSync(require.resolve('../dist/regions.js'),'utf8')
 const ground=new T.MeshLambertMaterial()
 const make=vm.runInNewContext(regions.slice(regions.indexOf('function landmarkCliff('),regions.indexOf('// All dimensions below'))+';landmarkCliff',{...env,ground})
 for(const style of ['ridge','bluff']){
  const root=new T.Group()
  make(style,style==='ridge'?51:79,root,11,.4)
  const cliff=root.children.find(m=>m.material===ground)
  const attrs=cliff.geometry.attributes
  for(const key of ['village','habitat','shoreType'])assert.equal(attrs[key].count,attrs.position.count)
  assert.ok(attrs.village.array.includes(-1)&&attrs.village.array.includes(0))
  assert.equal(root.children.filter(m=>m.geometry.attributes.joint).length,style==='ridge'?5:0)
  for(const m of root.children){
   assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
   assert.ok(m.position.toArray().every(Number.isFinite))
  }
 }
})

test('Mahoi House stairs descend evenly between non-overlapping landings',()=>{
 const src=fs.readFileSync(require.resolve('../dist/regions.js'),'utf8')
 const steps=[],landings=[]
 const code=src.slice(src.indexOf(' function pier('),src.indexOf(' function berth('))
 const site=src.match(/   pier\(14,6,.*\r?\n.*\r?\n.*/)[0]
 const ctx={max:Math.max,bank:12,wood:1,beam:2,cream:3,box(){},tube(){},quad(){},
  block(x,z,w,d){landings.push([z-d/2,z+d/2])},
  tier(y,h,w,z,end){if(w===3)steps.push([z,end,y+h])}}
 vm.runInNewContext(code+site,ctx)
 assert.equal(landings.length,3)
 assert.ok(steps.length>10)
 assert.equal(landings[0][1],steps[0][0])
 assert.equal(landings[2][0],steps.at(-1)[1])
 const heights=[12.6,...steps.map(s=>s[2]),2]
 const rise=10.6/(steps.length+1)
 for(let i=1;i<heights.length;i++)assert.ok(Math.abs(heights[i-1]-heights[i]-rise)<1e-6)
})

test('each ferry mural uses only its exposed box face on both sides',()=>{
 const src=fs.readFileSync(require.resolve('../dist/fleet.js'),'utf8')
 const paint=new Proxy({},{get:()=>()=>{}})
 const ctx={...env,Path2D:class {},document:{createElement:()=>({getContext:()=>paint})}}
 const draw=vm.runInNewContext(src.slice(src.indexOf('function paintPassage('),src.indexOf('function portraitFerry('))+';paintPassage',ctx)
 for(const model of ['player','classic','island','spirit','salish']){
  const body=new T.Group()
  draw(body,model,28)
  assert.equal(body.children.length,2)
  for(const part of body.children){
   const {position,normal,uv}=part.geometry.attributes
   const side=Math.sign(part.position.x),corners=new Set()
   for(let i=0;i<position.count;i++){
    if(normal.getX(i)!==side)continue
    assert.ok(side*(position.getX(i)+part.position.x)>28)
    corners.add([uv.getX(i),uv.getY(i)].join())
   }
   assert.equal(corners.size,4)
  }
 }
})

test('sun glitter shadow projects every shore wall, stays fixed on pan and restores render targets',()=>{
 const build=vm.runInNewContext(source.slice(source.indexOf('function islandSunMask('),source.indexOf('const coastSun='))+';islandSunMask',env)
 const terrain=new T.BoxGeometry(20,80,20)
 terrain.setDrawRange(0,6)
 const mask=build(terrain),eye=new T.Vector3(24,80,4),light=new T.Vector3(-.4,.1,-1).normalize()
 const viewfinder={},renderer={
  active:viewfinder,passes:0,
  getRenderTarget(){return this.active},
  setRenderTarget(target){this.active=target},
  render(scene){
   this.passes++
   assert.equal(this.active.texture,mask.uniforms.islandShade.value)
   const mesh=scene.children[0]
   assert.equal(mesh.geometry.attributes.position,terrain.attributes.position)
   assert.equal(mesh.geometry.drawRange.count,Infinity)
   assert.equal(mesh.material.side,T.DoubleSide)
  }
 }
 const update=()=>mask.update(renderer,eye,light)
 update()
 assert.equal(renderer.active,viewfinder)
 assert.ok(mask.uniforms.shadowSlope.value.distanceTo(new T.Vector2(-4,-10))<1e-6)
 eye.set(490,40,500);update()
 assert.equal(renderer.passes,1)
 eye.x=2300;update()
 assert.equal(mask.uniforms.shadowOrigin.value.x,2048)
 light.y*=2;update()
 mask.invalidate();update()
 assert.equal(renderer.passes,4)
 assert.equal(renderer.active,viewfinder)
})

test('passing ships answer once per pass, with a delay on voyage time and silent gestures when muted',()=>{
 const ctx={t:50,x:7,z:3,audio:{},muted:false,signal:{value:new T.Vector4()}}
 const body={},other={}
 vm.runInNewContext(source.slice(source.indexOf('let hornAt='),source.indexOf('function horn()'))+
  'this.due=()=>answerAt;this.pending=()=>answerShip;this.leave=b=>replies.delete(b)',ctx)
 assert.ok(ctx.acknowledge({body},1100))
 assert.equal(ctx.due(),52.85)
 assert.equal(ctx.pending().body,body)
 ctx.t=54
 assert.equal(ctx.acknowledge({body:other},1300),false)
 ctx.t=71
 assert.equal(ctx.acknowledge({body},240),false)
 ctx.leave(body)
 ctx.muted=true
 assert.ok(ctx.acknowledge({body},250))
 assert.equal(ctx.due(),52.85)
 assert.equal(ctx.signal.value.z,71)
})

test('a seal stays with a quiet observer, dives for a fast ferry or orca and returns after danger passes',()=>{
 const ctx={...env,grain:null,t:20,speed:3,pod:[],x:0,z:300,angleDiff:x=>x,
  figure(build){let n=0;build(()=>n++,()=>n);return new T.InstancedMesh(env.detailShape,env.detailPaint,n)}}
 for(const file of ['encounters','tidepool'])vm.runInNewContext(fs.readFileSync(require.resolve('../dist/'+file+'.js'),'utf8'),ctx)
 const actor={body:new T.Group()}
 ctx.buildSwimmingSeal(actor)
 actor.react(300,false)
 assert.equal(actor.reactionAt,undefined)
 ctx.speed=18;actor.react(300,false)
 ctx.t+=2;actor.react(300,false);actor.animate()
 assert.ok(actor.away&&!actor.body.children[0].visible)
 ctx.t+=14;actor.react(300,false)
 assert.equal(actor.away,true)
 ctx.speed=0;ctx.t+=7;actor.react(300,false);actor.animate()
 assert.equal(actor.away,false)
 assert.equal(actor.body.children[0].visible,true)
 ctx.pod=[{kind:'orca',body:new T.Group()}]
 actor.react(800,false)
 assert.ok(actor.reactionAt>ctx.t)
})

test('light craft rock back after the crest and return to level on undisturbed water',()=>{
 const ctx={...env,trouble:null,rideSea(body){body.rotation.set(0,0,0)},
  washPath:[new T.Vector4(0,0,.8,1),new T.Vector4(0,90,1.6,1)],washCount:{value:2}}
 vm.runInNewContext(source.slice(source.indexOf('function passingWash('),source.indexOf('const washGLSL'))+
  source.slice(source.indexOf('function floatCraft('),source.indexOf('// A finite Kelvin')),ctx)
 const ship={kind:'Kayak',body:new T.Group(),heading:0,length:18,width:4}
 ship.body.position.set(72,0,45)
 ctx.floatCraft(ship,1)
 assert.ok(Math.abs(ship.body.rotation.z)>.01&&Math.abs(ship.body.rotation.z)<.14)
 ctx.washCount.value=0;ctx.floatCraft(ship,2)
 assert.equal(ship.body.rotation.z,0)
})

test('a bow-riding pair holds station through a course change and dives when the ferry stops',()=>{
 const ctx={...env,t:6,x:0,z:0,yaw:0,halfLength:98,speed:16,turn:0,metresPerKnotSecond:6.48,
  secured:true,binoculars:false,birds:[],traffic:[],pacing:{},frenzy:null,dry:()=>false,hitsPier:()=>false,
  updateCoastScenes(){},shoreWatch(){},flyBy(){},$(){return {hidden:true}},swimStroke(){},dolphinBank(){},
  overlapShip:()=>false,pod:[true,false].map(lead=>({kind:'dolphin',body:new T.Group(),ride:true,lead,side:1,start:0,energy:1}))}
 vm.runInNewContext(source.slice(source.indexOf('function updateLife('),source.indexOf('function tell(')),ctx)
 ctx.updateLife(.1)
 const [a,b]=ctx.pod.map(s=>s.body.position.clone())
 assert.ok(a.distanceTo(b)>38&&a.x>30&&a.z< -110)
 ctx.x=300;ctx.yaw=Math.PI/2;ctx.updateLife(.1)
 assert.ok(Math.abs(ctx.pod[0].body.position.x-300+a.z)<.001)
 ctx.speed=0;ctx.updateLife(.1);ctx.t+=2;ctx.updateLife(.1)
 assert.ok(ctx.pod.every(s=>s.dove&&!s.body.visible))
})

test('gulls follow a feeding patch and disperse after the pod has moved on',()=>{
 const bird={a:320,c:0,height:88,radius:0,body:new T.Group(),materials:[],wings:[],born:-5}
 const ctx={...env,t:1,x:0,z:0,speed:0,sceneKey:'sunset',birds:[bird],secured:true,pacing:{},frenzy:null,
  pod:[{lead:true,net:{},start:0,u:700,v:0}],updateCoastScenes(){},shoreWatch(){},flyBy(){},$(){return {hidden:true}}}
 const start=source.indexOf('function updateLife(')
 vm.runInNewContext(source.slice(start,source.indexOf(' pacing.impactRisk=',start))+'}',ctx)
 ctx.updateLife(.1)
 assert.equal(bird.body.position.x,320)
 ctx.t=8;ctx.pod=[];ctx.updateLife(.1)
 assert.equal(bird.body.position.x,700)
 ctx.t=21;ctx.updateLife(.1)
 assert.equal(bird.body.position.x,320)
 assert.equal(bird.gather,null)
})

test('otter grooming keeps each claw below or beside the eyes through the complete portrait cycle',()=>{
 const actor={body:new T.Group()}
 const ctx={...env,shoreScene:()=>actor,t:1,angleDiff:x=>x,water:{material:{uniforms:{t:{value:1}}}},
  weather:{weatherTime:{value:1}},pod:[],flight:null,traffic:[],hazards:[],frenzy:{body:{visible:false}},
  otterFamily(a){a.shell=a.pup={visible:false};a.cradle=()=>{}}}
 for(const [start,end] of [['function figure(','function paddleStroke('],['function otter(site)','function kingfisher('],['function subjectMotion(','function composedFrame(']]){
  assert.ok(source.indexOf(end)>source.indexOf(start))
  vm.runInNewContext(source.slice(source.indexOf(start),source.indexOf(end)),ctx)
 }
 ctx.otter()
 const pose=ctx.subjectMotion({item:{actor},restore:[],frame:{eye:new T.Vector3(0,5,60)}})
 const mesh=actor.body.children[0],m=new T.Matrix4()
 for(let frame=0;frame<=300;frame++){
  pose(frame/30)
  mesh.getMatrixAt(actor.head,m)
  const head=m.clone().invert()
  for(const j of actor.paws.slice(1)){
   mesh.getMatrixAt(j,m)
   const p=new T.Vector3().setFromMatrixPosition(m).applyMatrix4(head)
   assert.ok(p.x<-.54||p.y<.08||p.z<.6,'paw crossed muzzle at frame '+frame)
  }
 }
})
