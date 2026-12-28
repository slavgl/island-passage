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
