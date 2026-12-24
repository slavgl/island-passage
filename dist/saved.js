// Read old trip summaries without loading photos or inventing missing scores.
function sailingStats(records){
 const trips=records.filter(r=>!r.practice)
 const docked=trips.filter(r=>r.mission&&r.state==='Docked')
 const wildlife=new Set(),routes=new Set()
 const best=(list,key)=>list.reduce((v,r)=>{
  const n=key==='docking'?parseInt(r.docking,10):r.report?.[key]
  return Number.isFinite(n)?Math.max(v??0,n):v
 },null)
 for(const r of docked)routes.add(r.route+'|'+!!r.inbound)
 let metres=0,seconds=0,photos=0,rescues=null,longest=0
 for(const r of trips){
  metres+=r.metres||0;seconds+=r.elapsed||0;photos+=r.photoCount||0
  if(r.state!=='In progress')longest=Math.max(longest,r.metres||0)
  if(Number.isFinite(r.rescues))rescues=(rescues??0)+r.rescues
  for(const name of r.sightings?.keys?.()||[])if(species.includes(name))wildlife.add(name)
 }
 const perfect=docked.filter(r=>(r.report?.perfect??(parseInt(r.docking,10)===10))).length
 return {trips,docked,routes,metres,seconds,photos,rescues,longest,perfect,wildlife,best}
}
function recognition(record,prior,count){
 if(record.practice||record.state==='In progress')return ''
 const before=sailingStats(prior.filter(r=>r.id!==record.id))
 if(record.mission){
  const r=record.report
  if(!before.docked.length)return 'First successful crossing'
  const key=record.route+'|'+!!record.inbound
  if(before.routes.size===count-1&&!before.routes.has(key))return 'Every route sailed in both directions'
  if(new Set([...before.docked.map(t=>t.route),record.route]).size===count&&!before.docked.some(t=>t.route===record.route))return 'All five routes completed'
  if(r?.flawless)return 'Flawless crossing'
  const matches=before.docked.filter(t=>t.route===record.route&&t.inbound===record.inbound&&t.level===record.level)
  const best=before.best(matches,'total')
  if(best!==null&&r?.total>best)return 'Personal best on this crossing'
  if(record.level==='challenging'&&!before.docked.some(t=>t.level==='challenging'))return 'First Challenging crossing'
  if(r?.perfect&&!before.perfect)return 'First perfect docking'
 }
 const reached=Math.floor((before.metres+record.metres)/100000)
 return reached>Math.floor(before.metres/100000)?reached*100+' km sailed':''
}
const voyageShelf=(()=>{
 const list=$('savedList'),rows=$('savedRows'),info=$('savedInfo'),button=$('savedButton')
 const career=$('career'),ledger=$('ledger'),past=$('pastTrips')
 function put(parent,tag,text,style){
  const el=document.createElement(tag);el.textContent=text
  if(style)el.className=style
  parent.append(el);return el
 }
 function ledgerView(records){
  const data=sailingStats(records),{trips,docked,routes,best}=data
  const mark=n=>n==null?'—':n+' / 10'
  ledger.replaceChildren()
  past.disabled=!records.length
  if(!records.length){
   put(ledger,'p','Your sailing record begins when you first move the throttle.')
   return
  }
  if(trips.length)put(ledger,'p','Sailing since '+new Date(Math.min(...trips.map(r=>r.time))).toLocaleDateString(undefined,{month:'long',year:'numeric'}))
  const totals=put(ledger,'div','');totals.id='totals'
  const minutes=Math.floor(data.seconds/60)
  for(const [name,value] of [['Sailed',distanceText(data.metres)],['Voyages',trips.length],['At sea',minutes>=60?Math.floor(minutes/60)+'h '+minutes%60+'m':clockText(data.seconds)]]){
   put(put(totals,'b',value),'small',name)
  }
  const stat=(label,val)=>put(put(ledger,'div',label,'stat'),'b',val)
  put(ledger,'h3','Sailing record')
  stat('Successful crossings',docked.length)
  stat('Perfect dockings',data.perfect)
  stat('Successful rescues',data.rescues??'—')
  stat('Photographs taken',data.photos)
  stat('Wildlife species spotted',data.wildlife.size)
  stat('Routes explored',routes.size+' / '+sailings.length*2)
  put(ledger,'h3','Personal bests')
  stat('Docking',mark(best(docked,'docking')))
  stat('Safety',mark(best(docked,'safety')))
  stat('Longest completed voyage',data.longest?distanceText(data.longest):'—')
  put(ledger,'p','Saved in this browser · Practice excluded. Older voyages may lack safety, total and rescue records.')
 }
 button.onclick=async()=>{
  showMenu(career);ledger.scrollTop=0;past.disabled=true;ledger.textContent='Opening log…'
  try{ledgerView(await readAll())}catch{ledger.textContent='Voyage storage unavailable in this browser.'}
 }
 $('closeCareer').onclick=()=>career.close()
 career.onclose=()=>{ledger.replaceChildren();syncSound()}
 const hint='Saved in this browser'
 const unavailable='Could not save on this device. Download any photos you want to keep.'
 let db,selected,loading=0
 // Small records are updated regularly. Each full-resolution image is written once.
 function connect(){
  if(db)return db
  return db=new Promise((resolve,reject)=>{
   const request=indexedDB.open('island-passage-voyages',1)
   request.onupgradeneeded=()=>{
    request.result.createObjectStore('trips',{keyPath:'id'})
    request.result.createObjectStore('photos')
   }
   request.onblocked=()=>reject(new Error("Storage blocked"))
   request.onerror=()=>reject(request.error)
   request.onsuccess=()=>resolve(request.result)
  })
 }
 const range=id=>IDBKeyRange.bound([id,0],[id,Infinity])
 const byDate=(a,b)=>b.time-a.time
 async function readAll(){
  const store=await connect()
  // Keep only summaries in memory. Each trip can contain a large postcard
  // portrait and a full track, neither of which the ledger needs.
  return new Promise((resolve,reject)=>{
   const summaries=[]
   const q=store.transaction('trips').objectStore('trips').openCursor()
   q.onsuccess=()=>{
    const cursor=q.result
    if(!cursor){resolve(summaries.sort(byDate));return}
    const {ferry,path,...summary}=cursor.value
    summaries.push(summary);cursor.continue()
   }
   q.onerror=()=>reject(q.error)
  })
 }
 function status(l,text){
  l.saveStatus=text
  if(l!==logbook)return
  if($('journal').open&&!selected)$('logHint').textContent=text
  if(text===unavailable){
   if(failed)$('lostStatus').textContent=text
   else if(secured)$('notes').textContent=text
   else if(!l.warned){l.warned=true;tell('Storage unavailable · Download photos',4)}
  }
 }
 // Keep a rolling window in simulation time. Never copy photos into the ring.
 function sample(){
  const l=logbook,h=l.history??=[]
  if(!h.length||l.elapsed-h.at(-1).elapsed>=.25){
   const {elapsed,metres,closeCalls,delay,credit,entry,events,helped,requests,pass}=l
   h.push({x,z,yaw,leg,contacts,tidePhase,nightTime,elapsed,metres,closeCalls,delay,credit,entry,
    rescue:rescuing()?[trouble.body.position.x,trouble.body.position.z,trouble.heading,incident.transfer]:null,
    events,helped,requests,pass:pass&&{...pass},incidents:l.incidents.slice(),pendingPass:l.pendingPass,length:l.path.length,
    traffic:traffic.map(ship=>[ship,ship.q,ship.started,ship.u,ship.v])})
   while(h.length>1&&h[1].elapsed<=elapsed-10)h.shift()
  }
  if(l.elapsed>=l.saveAt)save()
 }
 function rewind(){
  const l=logbook,r=l.history?.[0]
  if(!r)return
  const seconds=l.elapsed-r.elapsed
  restart(false,true)
  logbook=l
  for(const [ship,q,started,u,v] of r.traffic){
   if(ship.u===u&&ship.v===v){ship.q=q;ship.started=started}
  }
  const {elapsed,metres,closeCalls,delay,credit,entry,events,helped,requests,pass}=r
  Object.assign(l,{elapsed,metres,closeCalls,delay,credit,entry,events,helped,requests,pass,
   started:false,history:[],ferry:null,card:null,saveAt:elapsed+10})
  l.incidents=r.incidents;l.pendingPass=r.pendingPass;l.limitShown=false
  l.path.length=r.length
  Object.assign(l.voyage,{finished:false,hidden:false,cleared:r.leg-1,approaching:false,nextProgress:elapsed+60})
  if(r.rescue){
   const [a,b,heading,transfer]=r.rescue
   trouble.body.position.set(a,0,b);trouble.heading=heading
   trouble.body.visible=trouble.body.getObjectByName('Crew').visible=true
   floatCraft(trouble,t)
   incident={ship:trouble,start:t,end:Infinity,transfer}
  }
  restore(r)
  voyageEvent('voyage-rewind',{duration:Math.round(seconds)})
  sample();save()
 }
 function restore(r){
  ;({x,z,yaw,leg,contacts,tidePhase,nightTime}=r)
  intro=0;helmHintTime=orbitHintTime=0
  logbook.waitingForPower=true
  if(R){
   boat.position.set(x,0,z);rideSea(boat,yaw,79,23,t,0)
   moveTraffic(0)
   for(const ship of traffic){
    ship.resumeClear=overlapShip(x,z,yaw,ship)
   }
   moveTraffic(0)
  }
  updateInstruments(0,mission?berthFrame(x,z).distance:Infinity)
  guidance(0);if(R)updateBuoys()
  showSchedule();chart();renderScene()
 }
 function save(){
  const l=logbook
  if(opening||!l.usedThrottle&&!l.photos.length&&!secured&&!failed)return
  l.saveAt=l.elapsed+10
  const time=Date.now(),id=l.saveId??=time
  const state=secured?mission?'Docked':'Finished':'In progress'
  const destination=mission?destinationName():'Roam Around',origin=originName()
  const weather=document.querySelector('#weatherMenu [data-scene="'+sceneKey+'"]').textContent.trim()
  const {elapsed,metres,practice,docking,sightings,departure}=l
  const record={id,time,state,mission,origin,destination,weather,departure,scene:sceneKey,level:activeLevel,
   label:mission?origin+' → '+destination:destination,route:sailing.name,inbound,
   date:new Date(time).toLocaleDateString('en-CA',{month:'long',day:'numeric',year:'numeric'}),
   report:l.report,rescues:l.helped,path:[...l.path,[x,z]],elapsed,metres,practice,docking,sightings,photoCount:l.photos.length}
  // Save the final ferry portrait after the current physics step has finished.
  const final=secured
  if(final&&!practice)readAll().then(prior=>{
   if(logbook!==l||!secured)return
   const text=recognition(record,prior,sailings.length)
   $('milestone').textContent=text?'★  '+text:''
   $('milestone').hidden=!text
  }).catch(()=>{})
  if(!l.saveStatus)status(l,'Saving voyage…')
  queueMicrotask(()=>{
   if(R&&l===logbook&&(final||!l.ferry&&!l.photos.length&&!photoOrbit)){
    try{l.ferry=voyageCards.viewFromSea()}catch{}
   }
   record.ferry=l.ferry
   l.card={...record,photos:l.photos}
   write(l,record).catch(()=>status(l,unavailable))
  })
 }
 async function write(l,record){
  const store=await connect()
  const tx=store.transaction(['trips','photos'],'readwrite')
  const trips=tx.objectStore('trips'),photos=tx.objectStore('photos')
  const {id,photoCount}=record
  tx.onabort=()=>status(l,unavailable)
  tx.oncomplete=()=>{
   l.written=photoCount
   status(l,'Saved in this browser')
   button.hidden=false
  }
  trips.put(record)
  for(let n=l.written||0;n<photoCount;n++)photos.put(l.photos[l.photos.length-1-n],[id,n])
 }
 async function open(record){
  const token=++loading
  try{
   const store=await connect()
   const full=await new Promise((resolve,reject)=>{
    const q=store.transaction('trips').objectStore('trips').get(record.id)
    q.onsuccess=()=>resolve(q.result)
    q.onerror=()=>reject(q.error)
   })
   const photos=await new Promise((resolve,reject)=>{
    const q=store.transaction('photos').objectStore('photos').getAll(range(record.id))
    q.onsuccess=()=>resolve(q.result.reverse())
    q.onerror=()=>reject(q.error)
   })
   if(token!==loading||!opening)return
   if(!list.open)return
   selected={...full,photos}
   $('savedCard').disabled=!photos.length&&!full.ferry
   showJournal(selected)
   $('journal').scrollTop=0
  }catch{
   info.textContent='Could not open this voyage. Try again.'
  }
 }
 function launch(book){
  const trip=choices.find(item=>item.name===book.route)
  if(!trip)return
  $('journal').close();list.close();career.close()
  pendingInbound=book.inbound;selectDestination(trip)
  document.querySelector('input[name=difficulty][value="'+book.level+'"]').checked=true
  selectSceneTile(routeScreen,book.departure)
  showTimetable();chooseTrip(trip)
  transitionAge=transitionSeconds;changeWeather(0)
 }
 $('rewind').onclick=rewind
 past.onclick=async()=>{
  rows.replaceChildren();info.textContent='Loading voyages…';showMenu(list)
  try{
   for(const book of await readAll()){
    const row=document.createElement('button'),detail=document.createElement('span')
    const date=new Date(book.time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
    detail.textContent=date+' · '+book.photoCount+(book.photoCount===1?' photo':' photos')
    row.append(book.label,detail);row.onclick=()=>open(book);rows.append(row)
   }
   info.textContent=hint
  }catch{info.textContent='Past voyages unavailable.'}
 }
 $('closeSaved').onclick=()=>list.close()
 list.onclose=()=>{loading++;rows.replaceChildren();syncSound()}
 $('journal').addEventListener('close',()=>{
  selected=null;$('album').replaceChildren()
  $('exposure').removeAttribute('src');$('downloadShot').removeAttribute('href')
 })
 $('savedReplay').onclick=()=>launch(selected)
 $('savedCard').onclick=()=>voyageCards.open(selected)
 $('makeCard').onclick=()=>voyageCards.open(logbook.card)
 const away=()=>{if(!opening&&!failed&&!secured&&!logbook.waitingForPower)save()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)away()})
 window.addEventListener('pagehide',away)
 // The log is available even before the first trip.
 shelfChecked=true
 // The still is saved immediately. Update only its record once animation ends.
 async function updateMotion(item,l){
  const index=l.photos.indexOf(item)
  if(index<0||!l.saveId)return
  const key=[l.saveId,l.photos.length-1-index]
  try{
   const store=await connect()
   const tx=store.transaction('photos','readwrite')
   tx.onabort=()=>status(l,unavailable)
   tx.objectStore('photos').put(item,key)
  }catch{status(l,unavailable)}
 }
 return {save,sample,updateMotion}
})()
