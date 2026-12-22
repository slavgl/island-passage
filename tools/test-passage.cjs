const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const source=fs.readFileSync(require.resolve('../dist/game.js'),'utf8')
const startIncident=source.slice(source.indexOf('function startIncident('),source.indexOf('function updateIncident('))

// A straight stretch of open water with no traffic. Exercise every incident
// order, including the night substitution for a fog event.
function voyage(sequence,sceneKey){
 const hazard=()=>({body:{visible:false,position:{set(){}},rotation:{},userData:{repaint(){}},getObjectByName:()=>({})}})
 const difficultyLevels={challenging:{},relaxed:{}}
 const context={
  difficultyLevels,difficulty:difficultyLevels.challenging,mission:true,
  logbook:{started:true,sequence,requests:0,events:0},t:30,leg:2,goal:5,
  sceneKey,weather:{rainfall:{value:0},mistLevel:{value:0}},
  yaw:0,x:0,z:0,speed:20,glimpse:null,route:[[0,0],[0,-5000]],traffic:[],
  timber:hazard(),trouble:hazard(),muted:true,tell(){},course:()=>0,
  berthFrame:()=>({distance:5000}),dry:()=>false,hitsPier:()=>false,
  inFerryLane:()=>false,blocked:()=>false,
  PI:Math.PI,max:Math.max,min:Math.min,cos:Math.cos,sin:Math.sin
 }
 vm.runInNewContext(startIncident,context)
 return context
}
test('Challenging issues one rescue across all incident orders',()=>{
 for(const scene of ['night','sunset'])for(let i=0;i<3;i++){
  const trip=voyage(i,scene)
  for(let j=0;j<3;j++){
   assert.ok(trip.startIncident())
   assert.equal(trip.incident.ship===trip.trouble,j===0)
   if(trip.incident.ship)trip.incident.ship.body.visible=false
   trip.incident=null
  }
  assert.equal(trip.logbook.requests,1)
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
