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

test('animated crew fit their instance buffers in all poses',()=>{
 for(const role of ['sos','watch','cap','haul','spa','strap','dine','trim','mix']){
  const mesh=env.crewRig(Array.from({length:12},(_,i)=>[i,0,0,0,1,2,3,4,role]))
  for(const time of [0,1,5,18]){
   mesh.userData.pose(time,.2,.1,1)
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
