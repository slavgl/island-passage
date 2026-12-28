const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const game=fs.readFileSync(require.resolve('../dist/game.js'),'utf8')
const soundscape=fs.readFileSync(require.resolve('../dist/soundscape.js'),'utf8')

test('motion sound follows video time, ignores stalls and stops its private sources',()=>{
 const ctx={currentTime:0,state:'running',createGain:()=>({gain:{setTargetAtTime(){}},connect(){},disconnect(){}})}
 const sounds=[],layers=[]
 let stopped=0
 const env={setTimeout:f=>f()}
 vm.runInNewContext(soundscape,env)
 const mix={voice:()=>({source:{stop(){stopped++}}}),mix(){},call(){},play:id=>sounds.push(id),
  master:ctx.createGain(),ambience:id=>({adjust(){},stop(){layers.push(id)}})}
 const clip=env.motionSound(ctx,{name:'Whale',cues:[[270,'whale'],[350,'whale'],[3800,'blow']]},mix)
 function frame(t){ctx.currentTime+=.18;clip.tick(t)}
 frame(0);frame(.3);frame(.3);frame(.36)
 assert.deepEqual(sounds,['breach'])
 ctx.currentTime=4;frame(3.74);frame(3.83)
 ctx.currentTime=13;frame(.34)
 assert.deepEqual(sounds,['breach','blow','breach'])
 clip.stop()
 assert.equal(stopped,2)
 assert.deepEqual(layers,['tide'])
 const old=env.motionSound(ctx,{name:'Beach campers'},mix)
 old.tick(.2);old.stop()
 assert.deepEqual(layers,['tide','flame','woods','tide'])
})

test('an early browser frame never requests a negative JPEG index',()=>{
 const requested=[]
 const canvas={getContext:()=>({})}
 const env={$:()=>canvas,performance:{now:()=>120},motionTrack:null,motionIcon(){},
  Image:class{set src(v){requested.push(v)}},requestAnimationFrame:f=>{env.frame=f}}
 vm.runInNewContext(game.slice(game.indexOf('function playSavedFrames('),game.indexOf('function stopMotion(')),env)
 env.playSavedFrames({frames:['first','second','third']}).toggle()
 env.frame(112)
 assert.deepEqual(requested,['first','second','third'])
})

test('catamaran viewfinder and saved loops use soft canvas without periodic metallic notes',()=>{
 const ctx={currentTime:0,state:'running',createGain:()=>({gain:{setTargetAtTime(){}},connect(){},disconnect(){}})}
 const actor={kind:'Catamaran',body:{visible:true},pace:1}
 const env={flight:null,traffic:[actor],setTimeout:f=>f()}
 vm.runInNewContext(soundscape,env)
 const events=[]
 const mix={voice:()=>({source:{stop(){}}}),mix(){},position:()=>[40,0],
  bed:ctx.createGain(),waterBus:ctx.createGain(),master:ctx.createGain(),ambience:()=>({adjust(){},stop(){}}),
  call:()=>assert.fail('Unexpected synthesized rigging cue'),
  play:(id,gain,pan,rate,delay,bus)=>{
   assert.match(id,/^canvas[AB]$/)
   assert.ok(gain>0&&gain<=.012)
   assert.equal(!!bus,!!saved)
   events.push(ctx.currentTime)
  }}
 let saved
 const live=env.makeSoundscape(ctx,mix)
 const shot={item:{actor,name:'Catamaran'},restore:[]}
 function check(frame){
  events.length=0
  for(let t=0;t<100;t++){ctx.currentTime=t;frame(t)}
  assert.ok(events.length>=3)
  assert.ok(events.slice(1).every((t,i)=>t-events[i]>=14))
 }
 check(t=>{shot.motion=t;live.portrait(shot)})
 ctx.currentTime=0
 saved=env.motionSound(ctx,{name:'Catamaran'},mix)
 check(t=>saved.tick(t%6))
 saved.stop()
})

test('sea lion portraits retry a still decoding call and seal portraits use a softer breath',()=>{
 const ctx={currentTime:0,state:'running',createGain:()=>({gain:{setTargetAtTime(){}},connect(){}})}
 const env={flight:null,traffic:[]},events=[]
 vm.runInNewContext(soundscape,env)
 const mix={voice:()=>({source:{stop(){}}}),mix(){},bed:ctx.createGain(),waterBus:ctx.createGain(),
  master:ctx.createGain(),ambience:()=>({adjust(){}}),play(id,gain){events.push([id,gain]);return events.length>1}}
 const live=env.makeSoundscape(ctx,mix)
 for(const name of ['Sea lions','Harbour seals','Curious harbour seal']){
  const shot={item:{actor:{kind:name},name},restore:[]}
  for(const time of [0,.4,.55,1,1.3]){shot.motion=time;live.portrait(shot)}
  const saved=env.motionSound(ctx,{name},mix)
  ctx.currentTime+=.4;saved.tick(.4)
 }
 assert.deepEqual(events.map(e=>e[0]),['lion','lion','lion','blow','blow','blow','blow'])
 assert.ok(events.slice(3).every(e=>e[1]<events[1][1]))
})
