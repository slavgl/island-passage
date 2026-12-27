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
