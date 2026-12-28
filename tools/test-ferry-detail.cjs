const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const T=require('../dist/three.js')
const env={T,V:T.Vector3,abs:Math.abs,max:Math.max,min:Math.min}
vm.runInNewContext(fs.readFileSync(require.resolve('../dist/details.js'),'utf8'),env)

test('rounded ferry fittings keep exact mounting dimensions and unit normals',()=>{
 const mesh=new T.Mesh(new T.BoxGeometry(48,2.8,32))
 env.easeFerryEdges(mesh,.5)
 mesh.geometry.computeBoundingBox()
 const size=mesh.geometry.boundingBox.getSize(new T.Vector3())
 assert.ok(size.distanceTo(new T.Vector3(48,2.8,32))<.00001)
 const normal=mesh.geometry.attributes.normal
 for(let i=0;i<normal.count;i++)assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,i).length()-1)<.00001)
})

test('contact shadows stay on the right deck and exclude moving passengers',()=>{
 const parts=new T.Group()
 for(const [level,y] of [15,41,47,58.3].entries()){
  const box=new T.Mesh(new T.BoxGeometry(2,2,2))
  box.position.set(0,y+1,level*10)
  parts.add(box)
 }
 const passenger=parts.children[1].clone()
 passenger.userData.person=[1,2,3,4]
 passenger.position.x=8
 parts.add(passenger)
 const {data,width,height}=env.ferryDeckShade(parts).image
 const sample=(x,z,layer)=>data[4*((height/2+z*4)*width+width/2+x*4)+layer]
 for(let layer=0;layer<4;layer++){
  assert.ok(sample(0,layer*10,layer)>sample(1.5,layer*10,layer))
  assert.equal(sample(0,layer*10,(layer+1)%4),0)
  assert.equal(sample(8,10,layer),0)
 }
})
