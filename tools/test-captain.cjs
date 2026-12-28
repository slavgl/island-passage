const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const game=fs.readFileSync(require.resolve('../dist/game.js'),'utf8')
const saved=fs.readFileSync(require.resolve('../dist/saved.js'),'utf8')
const section=(from,to)=>game.slice(game.indexOf(from),game.indexOf(to,game.indexOf(from)))
const ctx={species:['Whale','Dolphins'],mission:true,goal:0,route:[[0,0]],arrival:0,
 travelRate:.7,windKnots:0,windAngle:0,metresPerKnotSecond:6.482,rad:Math.PI/180}
vm.runInNewContext('const {sin,cos,max,min,abs}=Math;const angleDiff=a=>Math.atan2(sin(a),cos(a));'+
 section('const smooth=','\n')+'\n'+saved.slice(0,saved.indexOf('const voyageShelf='))+
 section('function scorePass(','function checkTraffic(')+section('function berthFrame(','// Each pier')+
 section('function dockingPrecision(','function captainReport(')+section('function engineStep(','// Forecast hull')+section('function neutralStop(','const berthGuide='),ctx)
const trip={id:1,route:'Otter Bay',inbound:true,level:'standard',mission:true,state:'Docked',metres:14000,elapsed:270,docking:'10 / 10',photoCount:3,sightings:new Map([['Whale',22],['Lighthouse',28]])}
test('skipping buoys permits a controlled docking without awarding checkpoints',()=>{
 const noop=()=>{},ui={dataset:{},classList:{remove:noop,toggle:noop}}
 const c={...ctx,leg:1,goal:2,route:[[0,3000],[0,1500],[0,0]],x:0,z:5,yaw:0,
  berth:{},berthGuide:{},checkpointRadius:160,speed:2,throttle:0,brake:true,R:false,
  secured:false,holdTime:0,logbook:{voyage:{cleared:0}},$:()=>ui,rescuing:()=>false,
  berthPosition:noop,stableCue:noop,course:()=>0,releaseControls:noop,setThrottle:noop,
  voyageEvent:noop,mooringSound:noop,captainReport:noop,voyageShelf:{save:noop},beginArrival:noop}
 vm.runInNewContext('const {abs,cos,sin}=Math;const angleDiff=a=>a;'+
  section('function berthFrame(','// Each pier')+section('function guidance(','let bounds='),c)
 c.guidance(2)
 assert.equal(ui.dataset.quality,"Excellent")
 assert.equal(c.leg,c.goal)
 assert.equal(c.secured,false)
 c.speed=0
 c.guidance(1.5)
 assert.equal(c.secured,true)
 assert.equal(c.logbook.voyage.cleared,0)
})
test('older voyages supply docking and route data without invented scores',()=>{
 const a=ctx.sailingStats([trip,{...trip,practice:true}])
 assert.equal(a.best(a.docked,'safety'),null)
 assert.equal(a.rescues,null)
 assert.equal(a.perfect,1)
 assert.equal(a.best(a.docked,'docking'),10)
 assert.equal(a.routes.size,1)
 assert.equal(a.metres,14000)
})
test('roaming and unfinished voyages add distance, but only completed crossings unlock directions',()=>{
 const a=ctx.sailingStats([trip,{...trip,state:'In progress',inbound:false},
  {...trip,mission:false,state:'Finished',metres:16000,rescues:1,report:{safety:9}}])
 assert.equal(a.routes.size,1)
 assert.equal(a.photos,9)
 assert.equal(a.wildlife.size,1)
 assert.equal(a.longest,16000)
 assert.equal(a.metres,44000)
 assert.equal(a.rescues,1)
})
test('the report shows only photo unlocks as awards',()=>{
 const names=['Golden Breach','Frigate'],award={}
 const update=saved.slice(saved.indexOf(' function updateAward('),saved.indexOf(' const discoveries='))
 const context={logbook:{unlocks:[]},award,momentLookup:new Map([['Golden Breach',true]])}
 vm.runInNewContext(update+';updateAward()',context)
 assert.equal(award.hidden,true)
 context.logbook.unlocks=names
 context.updateAward()
 assert.equal(award.hidden,false)
 assert.match(award.textContent,/Golden Breach.*1 more/)
})
test('a continuous pass is recorded once, and contact replaces the near miss',()=>{
 const l={usedThrottle:true,incidents:[],closeCalls:0,elapsed:5}
 const score=()=>ctx.scorePass(l,23,8,false,{kind:'Sailboat'})
 score();l.elapsed++;score()
 assert.equal(l.incidents.length,1)
 assert.equal(l.incidents[0].name,'Sailboat')
 ctx.scorePass(l,-1,7,true)
 assert.equal(l.incidents.length,0)
 assert.equal(l.pendingPass,null)
 l.elapsed+=6;score()
 assert.equal(l.closeCalls,1)
})
test('neutral forecast follows engine braking and uses the berth centre for eligibility',()=>{
 for(const speed of [1,2.5,6,11]){
  let z=200,kn=speed
  while(kn>0){
   kn=ctx.engineStep(kn,0,0,22,22,1/60).speed
   z-=kn*ctx.metresPerKnotSecond/60
  }
  assert.ok(Math.abs(ctx.neutralStop(0,200,0,speed,0,0,0).Z-z)<1)
 }
 assert.ok(ctx.neutralStop(0,42,0,2.5,0,0,0).inside)
 assert.ok(!ctx.neutralStop(25,42,0,2.5,0,0,0).inside)
 assert.ok(ctx.neutralStop(0,5,0,6,0,0,0).over)
 assert.ok(ctx.neutralStop(0,200,0,6,1,1,0).X>0)
})

test('the collection covers distinct photo subjects, named vessels and special events',()=>{
 const catalog=saved.slice(saved.indexOf(' const photoGroups='),saved.indexOf(' const list='))
 const regions=fs.readFileSync(require.resolve('../dist/regions.js'),'utf8')
 const moments=fs.readFileSync(require.resolve('../dist/moments.js'),'utf8')
 const layout=saved.slice(saved.indexOf(' const groups=Object.fromEntries'),saved.indexOf(' let page=0'))
 const {photoSlot,photoSlots,groups,entries}=vm.runInNewContext(regions.slice(0,regions.indexOf('const deltaPort='))+
  moments+catalog+layout+';({photoSlot,photoSlots,groups,entries:momentEntries})')
 const slots=Object.values(groups).flat()
 assert.equal(slots.length,68)
 assert.equal(new Set(slots).size,68)
 assert.equal(photoSlots.size,37)
 for(const name of ['Sheep farm','Horse paddock','Cattle farm','Vineyard']){
  assert.ok(groups.Shore.includes(name))
  assert.equal(photoSlot({name}),name)
 }
 for(const [moment,,subject] of entries){
  assert.ok(slots.includes(moment),moment)
  assert.ok(!slots.includes(subject),subject)
  assert.equal(photoSlot({name:subject}),null)
 }
 assert.ok(groups.Shore.includes('Above It All'))
 assert.ok(!groups.Shore.includes('Driftwood bald eagle'))
 for(const name of photoSlots)assert.equal(photoSlot({name}),name)
 for(const name of ['Spirit of Sechelt','Salish Dawn','Queen of Piers','Sailboat · Wild Rose'])assert.equal(photoSlot({name}),null)
 assert.equal(photoSlot({name:'Kayak'}),'Kayakers')
 assert.equal(photoSlot({name:'Sailboat',collectible:'Vessel in distress'}),'Vessel in distress')
 assert.equal(photoSlot({name:'Frigate · Cape Sentinel'}),'Frigate')
 assert.equal(photoSlot({name:'Gull'}),null)
 const {landmarkKeys,landmarkNames}=vm.runInNewContext(regions.slice(0,regions.indexOf('const deltaPort='))+
  ';({landmarkKeys,landmarkNames})')
 assert.equal(landmarkKeys.size,10)
 assert.equal(landmarkNames.size,10)
 for(const [legacy,name] of landmarkNames){
  assert.ok(groups.Landmarks.includes(name))
  assert.equal(photoSlot({name:legacy}),name)
  assert.equal(landmarkKeys.get(name),legacy)
  assert.equal(photoSlot({name}),name)
 }
 assert.equal(photoSlot({name:'Salt Spring marina'}),'Mahoi House')
})

test('special moments depend on the shutter pose and scene and can stack',()=>{
 const {earnedMoments,entries,collectionArt}=vm.runInNewContext(
  fs.readFileSync(require.resolve('../dist/moments.js'),'utf8')+';({earnedMoments,entries:momentEntries,collectionArt})')
 assert.equal(new Set(entries.map(row=>row[0])).size,31)
 for(const row of entries){
  assert.ok(row[2])
 }
 const plates=['Wildlife','Birds','Vessels','Shore','Landmarks','Sky'].map(collectionArt)
 assert.equal(new Set(plates).size,6)
 for(const plate of plates){
  assert.ok(plate.includes('<svg')&&!plate.includes('undefined'))
 }
 const unlock=f=>Array.from(earnedMoments(f))
 assert.deepEqual(unlock({night:true,breach:true}),[])
 assert.deepEqual(unlock({party:true,sunset:true}),[])
 assert.deepEqual(unlock({party:true,night:true}),['After Hours'])
 assert.deepEqual(unlock({sunset:true,breach:true,family:true}),['Golden Breach','Family Portrait'])
 assert.deepEqual(unlock({ferries:1,racers:2}),[])
 assert.deepEqual(unlock({ferries:2,racers:3}),['Passing Giants','Race Day'])
})

test('live berth feedback uses the same rounded precision as the report',()=>{
 for(const [offset,heading,entry,label] of [
  [0,0,3,'Excellent'],[0,0,4,'Good'],[24,12,3,'Acceptable'],[25,0,0,'Align'],[0,-13,2,'Align']
 ])assert.equal(ctx.dockingQuality(offset,heading,entry),label)
 for(let d=-24;d<=24;d+=2)for(let h=-12;h<=12;h+=2)for(const v of [1,3,5,8]){
  const mark=Math.round(ctx.dockingPrecision(d,h,v))
  assert.equal(ctx.dockingQuality(d,h,v),mark===10?'Excellent':mark>=8?'Good':'Acceptable')
 }
})

test('a discovery hint matches the encounter and scene without awarding a pose',()=>{
 const weather={night:{value:0},rainfall:{value:0},mistLevel:{value:0},dusk:{value:1}}
 const ctx={weather,pod:[],bloom:{value:0},traffic:[],dockedSubjects:[]}
 const moments=fs.readFileSync(require.resolve('../dist/moments.js'),'utf8')
 const {track,earned,entries}=vm.runInNewContext(moments+';({track:canTrackMoment,earned:earnedMoments,entries:momentEntries})',ctx)
 assert.equal(track('Golden Breach','Whale',{}),true)
 assert.equal(track('Golden Breach','Whale & calf',{}),true)
 assert.equal(track('Golden Breach','Bubble-net feeding',{}),false)
 assert.equal(earned({sunset:true}).length,0)
 weather.dusk.value=0
 assert.equal(track('Golden Breach','Whale',{}),false)
 assert.equal(track('Against the Odds','Sailboat',{}),false)
 weather.rainfall.value=1
 assert.equal(track('Against the Odds','Sailboat',{}),true)
 assert.equal(track('On the Hunt','Feeding frenzy',{}),false)
 ctx.pod.push({circling:true})
 assert.equal(track('On the Hunt','Feeding frenzy',{}),true)
 assert.equal(track('After Hours','Superyacht',{swimmers:{}}),false)
 weather.night.value=1
 assert.equal(track('After Hours','Superyacht',{swimmers:{}}),true)
 assert.equal(track('Midnight Glow','Dolphins',{}),false)
 ctx.bloom.value=1
 assert.equal(track('Midnight Glow','Dolphins',{}),true)
 assert.equal(track('Perfect Alignment','Lighthouse',{}),false)
 assert.equal(track('Guiding Light','Lighthouse',{}),false)
 assert.equal(track('Summer Memories','Beach campers',{castle:{kids:{visible:false}}}),false)
 for(const [name] of entries)assert.equal(track(name,'Unrelated',{}),false,name)
})

test('automatic discovery hints respect saved unlocks, the scene and the setting',()=>{
 const saved=fs.readFileSync(require.resolve('../dist/saved.js'),'utf8')
 const moments=fs.readFileSync(require.resolve('../dist/moments.js'),'utf8')
 const ctx={indexReady:false,hintsEnabled:true,discovered:new Set(),photoSlots:new Set(['Catamaran']),
  trouble:{},patrolShip:{},timber:{},weather:{night:{value:0},rainfall:{value:0},mistLevel:{value:0},dusk:{value:1}}}
 const hint=vm.runInNewContext(moments+saved.slice(saved.indexOf(' const challenges=new Map()'),saved.indexOf(' const labelMeasure='))+';opportunity',ctx)
 const boat={kind:'Catamaran'},whale={kind:'whale'}
 assert.equal(hint(boat),null)
 ctx.indexReady=true
 assert.equal(hint(boat),'Catamaran')
 ctx.discovered.add('Catamaran')
 assert.equal(hint(boat),null)
 ctx.hintsEnabled=false
 assert.equal(hint(whale),null)
 ctx.hintsEnabled=true
 assert.equal(hint(whale),'Golden Breach')
 ctx.weather.dusk.value=0
 assert.equal(hint(whale),null)
 ctx.weather.dusk.value=1
 ctx.discovered.add('Golden Breach')
 assert.equal(hint(whale),null)
})

test('all 31 special discoveries require their full set of shutter conditions',()=>{
 const moments=fs.readFileSync(require.resolve('../dist/moments.js'),'utf8')
 const {entries,earned}=vm.runInNewContext(moments+';({entries:momentEntries,earned:earnedMoments})')
 const cases={
  'Golden Breach':'sunset breach','Family Portrait':'family','Clear of the Water':'leaping',
  'On the Hunt':'hunt','Midnight Glow':'night glow','Catch of the Day':'eagle',
  'Gone Fishing':'fish','Mother\u2019s Embrace':'pup','Bubble Ballet':'net','Into the Mist':'morning orca',
  'The Legend':'bigfoot','After Hours':'night party','Under Full Sail':'sunset schooner',
  'City at Sea':'night liner','The Deep End':'swim','Against the Odds':'storm sail',
  'Passing Giants':'ferries','Heavy Traffic':'morning freighter','Race Day':'racers',
  'Written in the Stars':'night blanket','Summer Memories':'castle','Love Lights Up':'night heart',
  'Dinner with a View':'sunset dinner','Beacon in the Storm':'storm beacon',
  'Guiding Light':'night beacon moon','Forgotten Passage':'morning wreck',
  'Above It All':'sunset art','Canadian Postcard':'sunset geese','Land, Sea & Air':'plane boat',
  'Northern Exposure':'night aurora ferries','Perfect Alignment':'sunset aligned'
 }
 assert.deepEqual(new Set(entries.map(row=>row[0])),new Set(Object.keys(cases)))
 for(const [name,required] of Object.entries(cases)){
  const facts={}
  for(const k of required.split(' '))facts[k]=k==='racers'?3:k==='ferries'?(name==='Passing Giants'?2:1):true
  assert.ok(earned(facts).includes(name),name)
  for(const key in facts){
   const missing={...facts,[key]:Number(facts[key])-1}
   assert.ok(!earned(missing).includes(name),name+' requires '+key)
  }
 }
})

test('hull checks recognize an angled yacht but require a visible swimmer from that yacht',()=>{
 const code=fs.readFileSync(require.resolve('../dist/moments.js'),'utf8')
 const swimmer={visible:true,matrixWorld:'swimmer'}
 const yacht={body:{visible:true,matrixWorld:'hull'},width:16,length:82,swimmers:{body:{visible:true,children:[swimmer]}}}
 const ctx={traffic:[yacht],dockedSubjects:[],pod:[],plane:{},flight:{},bloom:{value:0},
  photoPass:()=>({target:{}}),weather:{night:{value:0},rainfall:{value:0},mistLevel:{value:0},dusk:{value:1}},
  V:class{constructor(x,y,z){Object.assign(this,{x,y,z})}applyMatrix4(id){this.id=id;return this}}}
 const {check}=vm.runInNewContext(code+';({check:photographMoments})',ctx)
 ctx.photoDepth=()=>p=>p.id==='swimmer'||p.id==='hull'&&p.z>40
 const shoot=()=>check({actor:{...yacht,kind:'Superyacht'}}).includes('The Deep End')
 assert.equal(shoot(),true)
 swimmer.visible=false
 assert.equal(shoot(),false)
 swimmer.visible=true
 ctx.photoDepth=()=>p=>p.id==='swimmer'
 assert.equal(shoot(),false)
})
