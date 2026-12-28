const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const env={}
vm.runInNewContext(fs.readFileSync(require.resolve('../dist/wind-sea.js'),'utf8'),env)
const {data,size,frames}=env.windSeaVolume()
const stride=size*size*4

test('wind sea stays within 1 MiB and loops without a frame discontinuity',()=>{
 assert.equal(data.length,stride*frames)
 assert.ok(data.length<=1024*1024)
 function rms(a,b){
  let sum=0
  for(let i=2;i<stride;i+=4)sum+=(data[a*stride+i]-data[b*stride+i])**2
  return Math.sqrt(sum/(stride/4))
 }
 const step=rms(0,1)
 assert.ok(step>5 && step<rms(0,frames/2))
 assert.ok(Math.abs(rms(frames-1,0)-step)<step*.1)
})

test('wind sea slopes agree with the height field across both tile edges',()=>{
 const at=(x,y)=>data[((y+size)%size*size+(x+size)%size)*4+2]
 const slope=d=>Math.min(255,Math.max(0,127.5+d*54/40))
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4
  if([at(x-1,y),at(x+1,y),at(x,y-1),at(x,y+1)].some(v=>v===0||v===255))continue
  assert.ok(Math.abs(data[i]-slope(at(x-1,y)-at(x+1,y)))<2)
  assert.ok(Math.abs(data[i+1]-slope(at(x,y-1)-at(x,y+1)))<2)
 }
})
