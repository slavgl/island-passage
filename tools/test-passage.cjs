const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const source=fs.readFileSync(require.resolve('../dist/game.js'),'utf8')
const startIncident=source.slice(source.indexOf('function planRescue('),source.indexOf('function updateIncident('))

// A straight stretch of open water with no traffic. Exercise every incident
// order, including the night substitution for a fog event.
function voyage(sequence,sceneKey,level='challenging',roll=0){
 const hazard=()=>({body:{visible:false,position:{set(){}},rotation:{},userData:{repaint(){}},getObjectByName:()=>({})}})
 const difficultyLevels={standard:{},challenging:{},relaxed:{}}
 const context={
  difficultyLevels,difficulty:difficultyLevels[level],mission:true,
  logbook:{started:true,sequence,requests:0,events:0},t:30,leg:2,goal:5,
  sceneKey,weather:{rainfall:{value:0},mistLevel:{value:0}},
  yaw:0,x:0,z:0,speed:20,glimpse:null,route:[[0,0],[0,-5000]],traffic:[],
  timber:hazard(),trouble:hazard(),muted:true,tell(){},course:()=>0,
  berthFrame:()=>({distance:5000}),dry:()=>false,hitsPier:()=>false,
  inFerryLane:()=>false,blocked:()=>false,
  PI:Math.PI,max:Math.max,min:Math.min,cos:Math.cos,sin:Math.sin
 }
 vm.runInNewContext(startIncident,context)
 context.plan={rescue:context.planRescue(level,roll)}
 return context
}
test('One rescue draw per scheduled voyage, including night substitutions',()=>{
 for(const [level,odds] of [['standard',.25],['challenging',.5]]){
  for(const scene of ['night','sunset'])for(let i=0;i<3;i++){
   for(const roll of [0,odds-.0001,odds,.9999]){
    const trip=voyage(i,scene,level,roll)
    for(let j=0;j<3;j++){
     assert.ok(trip.startIncident())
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
