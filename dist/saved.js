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
 // Keep the subject order, replacing each challenged subject with its moments.
 // Existing subject keys stay in storage but no longer count or earn awards.
 const photoGroups={
  Wildlife:['Pod of orcas','Feeding frenzy','Whale','Whale & calf','Bubble-net feeding','Dolphins','Harbour porpoises','Sea otter','Harbour seals','Curious harbour seal','Sea lions','Black bears','Fishing bear','Bigfoot'],
  Birds:['Bald eagle','Perched gulls','Great blue heron','Belted kingfisher','Canada geese'],
  Vessels:['Ferry','Sailboat','Sailing regatta','Vessel in distress','Catamaran','Vintage schooner','Motorboat','Fishing boat','Tug and log boom','Superyacht','Container ship','Cruise ship','Frigate','Kayakers','Paddleboarders'],
  Shore:['Lighthouse','Beach campers','Waterfront estate','Heart of Fulford','Shipwreck','Floating log','Cedar totem pole','Inukshuk','Driftwood orca','Driftwood bear and cub','Driftwood humpback','Driftwood bald eagle'],
  Landmarks:[...waterfronts,...headlands].map(site=>site[2]),
  Sky:['Seaplane','Coast Guard']
 }
 const related=key=>momentEntries.filter(row=>row[2]===key).map(row=>row[0])
 const photoSlots=new Set(Object.values(photoGroups).flat().filter(name=>!related(name).length))
 function photoSlot(item){
  const name=item.collectible||item.name?.split(' · ')[0]
  const slot=name==='Kayak'?'Kayakers':name
  return photoSlots.has(slot)?slot:null
 }
 const list=$('savedList'),rows=$('savedRows'),info=$('savedInfo'),button=$('savedButton')
 function put(parent,tag,text,style){
  const el=document.createElement(tag);el.textContent=text
  if(style)el.className=style
  parent.append(el);return el
 }
 const promptClear=$('clearPrompt'),confirmClear=$('confirmClear'),cancelClear=$('cancelClear')
 $('clearData').onclick=()=>{
  $('clearError').hidden=true
  showMenu(promptClear)
 }
 cancelClear.onclick=()=>promptClear.close()
 promptClear.oncancel=e=>{if(confirmClear.disabled)e.preventDefault()}
 confirmClear.onclick=async()=>{
  confirmClear.disabled=cancelClear.disabled=true
  const error=$('clearError')
  error.hidden=true
  try{
   const store=await connect()
   await new Promise((resolve,reject)=>{
    const tables=['trips','photos','collection']
    const tx=store.transaction(tables,'readwrite')
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
    for(const table of tables)tx.objectStore(table).clear()
   })
   loading++
   totals.replaceChildren()
   selected=null
   rows.replaceChildren()
   grid.replaceChildren()
   setTargets([])
   passageHistory.clear()
   recent=[]
   lessons.clear();localStorage.removeItem(lessonKey)
   controlTips=true;syncTipsButton()
   setGlobalDifficulty('standard')
   // Other projects on the same GitHub Pages origin share localStorage.
   for(const key of Object.keys(localStorage)){
    if(key===difficultyKey||key===tipsKey||key==='island-passage.sightings'||key.startsWith('island-passage.encounters.'))localStorage.removeItem(key)
   }
   promptClear.close()
   info.textContent='All data cleared.'
   $('closeSaved').focus()
  }catch{
   error.textContent='Could not clear all data. Please try again.'
   error.hidden=false
  }finally{
   confirmClear.disabled=cancelClear.disabled=false
  }
 }
 const unavailable='Could not save on this device. Download any photos you want to keep.'
 let db,selected,loading=0
 // Small records are updated regularly. Each full-resolution image is written once.
 function connect(){
  if(db)return db
  return db=new Promise((resolve,reject)=>{
   const request=indexedDB.open('island-passage-voyages',2)
   request.onupgradeneeded=e=>{
    const slots=request.result.createObjectStore('collection')
    if(!e.oldVersion){
     request.result.createObjectStore('trips',{keyPath:'id'})
     request.result.createObjectStore('photos')
     return
    }
    // Old photo keys are [voyage start, shutter sequence] in capture order.
    // Keep only references, so the collection inherits motion updates too.
    const seen=new Set(),q=request.transaction.objectStore('photos').openCursor()
    q.onsuccess=()=>{
     const cursor=q.result
     if(!cursor)return
     const slot=photoSlot(cursor.value)
     if(slot&&!seen.has(slot)){slots.put(cursor.key,slot);seen.add(slot)}
     cursor.continue()
    }
   }
   request.onblocked=()=>{
    // Another tab may still be using the previous database version.
    const message='Close other Island Passage tabs to finish updating your photo collection.'
    if(list.open)info.textContent=message
    if(collection.open)grid.textContent=message
    if(!opening)tell(message,6)
   }
   request.onerror=()=>reject(request.error)
   request.onsuccess=()=>{
    request.result.onversionchange=()=>{request.result.close();db=null}
    resolve(request.result)
   }
  })
 }
 const range=id=>IDBKeyRange.bound([id,0],[id,Infinity])
 const byDate=(a,b)=>b.time-a.time
 async function readAll(){
  const store=await connect()
  // Keep only summaries in memory. Each trip can contain a large postcard
  // portrait and a full track, neither of which the list needs.
  return new Promise((resolve,reject)=>{
   const summaries=[]
   const q=store.transaction('trips').objectStore('trips').openCursor()
   q.onsuccess=()=>{
    const cursor=q.result
    if(!cursor){resolve(summaries.sort(byDate));return}
    const {ferry,path,reel,...summary}=cursor.value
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
  const weather=document.querySelector('#departures [data-scene="'+sceneKey+'"]').textContent.trim()
  const {elapsed,metres,practice,docking,sightings,departure}=l
  const record={id,time,state,mission,origin,destination,weather,departure,scene:sceneKey,level:activeLevel,
   label:mission?origin+' → '+destination:destination+' · '+origin,route:sailing.name,inbound,
   date:new Date(time).toLocaleDateString('en-CA',{month:'long',day:'numeric',year:'numeric'}),
   report:l.report,rescues:l.helped,path:[...l.path,[x,z]],elapsed,metres,practice,docking,sightings,photoCount:l.photos.length}
  // Save the final ferry portrait after the current physics step has finished.
  const final=secured
  if(final)record.reel=globalThis.voyageHighlights?.pack()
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
  const tx=store.transaction(['trips','photos','collection'],'readwrite')
  const slots=tx.objectStore('collection'),pending=new Set(),earned=[]
  const trips=tx.objectStore('trips'),photos=tx.objectStore('photos')
  const {id,photoCount}=record
  tx.onabort=()=>{
   // A large reel must never cost the captain their photos or report.
   if(record.reel)write(l,{...record,reel:null}).catch(()=>status(l,unavailable))
   else status(l,unavailable)
  }
  tx.oncomplete=()=>{
   l.written=photoCount
   for(const [name] of earned)l.unlocks.push(name)
   if(earned.some(([name])=>targets.includes(name))){
    setTargets(targets.filter(name=>!earned.some(([key])=>key===name)))
   }
   if(l===logbook&&earned.length){
    updateAward()
    // Save immediately even if the player closes Field Notes or takes another shot.
    for(const [name,item] of earned){
     let entry=notices.find(entry=>entry.id===id&&entry.photo===item.id)
     if(!entry)notices.push(entry={id,photo:item.id,names:[]})
     entry.names.push(name)
     if($('print').open&&printed===item&&$('print').classList.contains('newCapture')){
      $('resume').classList.add('earned')
      fitPrint()
     }
    }
   }
   status(l,'Saved in this browser')
   button.hidden=false
  }
  trips.put(record)
  for(let n=l.written||0;n<photoCount;n++){
   const item=l.photos[l.photos.length-1-n],key=[id,n]
   photos.put(item,key)
   for(const name of [photoSlot(item),...item.moments||[]]){
    if(!name||pending.has(name))continue
    pending.add(name)
    const q=slots.get(name)
    q.onsuccess=()=>{
     if(q.result)return
     slots.put(key,name)
     earned.push([name,item])
    }
   }
  }
 }
 const collection=$('collection'),grid=$('slotGrid'),award=$('collectionAward')
 function updateAward(){
  const names=logbook.unlocks||[]
  award.hidden=!names.length
  const special=names.filter(n=>momentLookup.has(n))
  if(names.length)award.textContent='★  '+(special.length?special[0]+(names.length>1?' + '+(names.length-1)+' more':' unlocked'):names.length===1?names[0]+' unlocked':names.length+' discoveries unlocked')+'  ›'
 }
 const discoveries=$('discoveries')
 const notices=[],popup=$('discoveryPopup')
 function spotlight(names){
  return names.find(name=>momentLookup.get(name)?.[4])
   ??names.find(name=>momentLookup.has(name))??names[0]
 }
 function showUnlocks(){
  if(!notices.length||!popup.hidden||!controlsLive()||document.hidden)return
  const {id,names}=notices.shift()
  if(id!==logbook.saveId)return
  // Spotlight one new unlock per shot. Secret moments take priority.
  $('discoveryNames').textContent=spotlight(names)
  const explain=controlTips&&!lessons.has('discovery')
  $('discoveryHint').hidden=!explain
  if(explain)completeLesson('discovery')
  popup.hidden=false
  if(!muted&&audio?.state==='running')sound?.discoveryChime()
  const reduced=reduceMotion.matches
  glowDiscoveries(reduced)
  const hold=popup.animate([{opacity:0},{opacity:1,offset:.08},{opacity:1}],3000)
  popup.onclick=()=>hold.finish()
  hold.onfinish=()=>{
   popup.onclick=null
   const rect=discoveries.getBoundingClientRect()
   const dx=rect.left+rect.width/2-innerWidth/2,dy=rect.top+rect.height/2-innerHeight/2
   const exit=popup.animate(reduced?[{opacity:1},{opacity:0}]:[
    {transform:'translate(0,0) scale(1)',opacity:1},
    {transform:'translate(0,0) scale(.76,.6)',opacity:1,offset:.18},
    {transform:'translate('+dx+'px,'+dy+'px) scale(.08)',opacity:0}
   ],{duration:reduced?220:1500,easing:'cubic-bezier(.35,0,.4,1)'})
   exit.onfinish=()=>{
    popup.hidden=true
    if(id!==logbook.saveId||!controlsLive()||document.hidden)return
    if(!muted&&audio?.state==='running')sound?.discoveryChime(true)
    if(!reduced){
     // The dial stays fixed as the needle swings and settles back north.
     discoveries.querySelector('.dialNeedle').animate(
      [0,-55,14,-5,0].map(deg=>({transform:'rotate('+deg+'deg)',easing:'ease-in-out'})),
      1950)
    }
   }
  }
 }
 function glowDiscoveries(reduced){
  const glow={color:'#ffe5a2',backgroundColor:'#57451f',boxShadow:'inset 0 0 0 1px #ffdc86, 0 0 12px #ffce6777'}
  const soft={color:'#ffda82',backgroundColor:'#243b39',boxShadow:'inset 0 0 0 1px #ffdc8644, 0 0 4px #ffce6722'}
  // The second crest coincides with the card reaching the icon at 4.5 seconds.
  const frames=reduced?[glow,{...glow,offset:.75},{}]:
   [{},{...glow,offset:.2},{...soft,offset:.42},{...glow,offset:4.5/7},{}]
  discoveries.animate(frames.map(frame=>({...frame,easing:'ease-in-out'})),7000)
 }
 const groups=Object.fromEntries(Object.entries(photoGroups).map(([category,subjects])=>{
  return [category,[...subjects.flatMap(name=>photoSlots.has(name)?[name]:related(name)),...related(category)]]
 }))
 let page=0
 const targetKey='island-passage.discovery-targets'
 const catalog=new Set(Object.values(groups).flat())
 const maxTargets=3
 const compactTracking=matchMedia('(max-width:600px),(max-height:510px)')
 const toggle=$('trackingToggle')
 let targets=[],limitTimer,expanded=false
 toggle.onclick=()=>{expanded=!expanded;paintTargets()}
 compactTracking.addEventListener('change',paintTargets)
 try{
  const stored=JSON.parse(localStorage.getItem(targetKey))
  if(Array.isArray(stored))targets=[...new Set(stored.filter(n=>catalog.has(n)))].slice(0,maxTargets)
 }catch{}
 function targetTitle(name){
  // Keep hidden titles a surprise even in the selection strip.
  if(!momentLookup.get(name)?.[4])return name
  return Object.keys(groups).find(k=>groups[k].includes(name))+' secret'
 }
 function setTargets(names){
  targets=names
  try{
   if(names.length)localStorage.setItem(targetKey,JSON.stringify(names))
   else localStorage.removeItem(targetKey)
  }catch{}
  if(collection.open)paintTargets()
 }
 function toggleTarget(name){
  if(targets.includes(name))setTargets(targets.filter(n=>n!==name))
  else if(targets.length<maxTargets)setTargets([...targets,name])
  else{
   clearTimeout(limitTimer)
   $('trackingHelp').textContent=compactTracking.matches?'Remove one first':'Three selected. Remove one to track another.'
   $('trackingHelp').classList.add('full')
   limitTimer=setTimeout(paintTargets,3200)
  }
 }
 function paintTargets(){
  clearTimeout(limitTimer)
  $('trackingCount').textContent=targets.length+' / '+maxTargets
  $('trackingHelp').classList.remove('full')
  const compact=compactTracking.matches
  if(!targets.length||!compact)expanded=false
  toggle.hidden=!compact||!targets.length
  toggle.setAttribute('aria-expanded',String(expanded))
  toggle.firstElementChild.textContent=expanded?'Hide':'View targets'
  $('trackingHelp').textContent=compact?(targets.length?'':'Tap a card to track'):
   targets.length===maxTargets?'Tap a name to stop tracking.':'Tap an undiscovered card to track it.'
  const row=$('trackingNames')
  row.hidden=compact&&!expanded
  row.replaceChildren()
  for(const name of targets){
   const chip=put(row,'button',targetTitle(name))
   chip.setAttribute('aria-label','Stop tracking '+targetTitle(name))
   chip.onclick=()=>toggleTarget(name)
  }
  for(const card of grid.querySelectorAll('[data-locked]')){
   const on=targets.includes(card.dataset.locked)
   card.setAttribute('aria-pressed',String(on))
  }
 }
 function tracking(actor){
  if(!targets.length)return null
  const subject=actor===trouble?'Vessel in distress':actor===patrolShip?'Frigate':
   actor===timber?'Floating log':actor.circling?'Feeding frenzy':actor.net?'Bubble-net feeding':
   actor.pair?'Whale & calf':actor.big?'Bigfoot':actor.eagle?'Bald eagle':
   ({dolphin:'Dolphins',orca:'Pod of orcas',whale:'Whale',Kayak:'Kayakers',Swimmers:'Superyacht'})[actor.kind]||actor.kind
  return targets.find(name=>name===subject||canTrackMoment(name,subject,actor))||null
 }
 const labelMeasure=document.createElement('canvas').getContext('2d')
 labelMeasure.font='100px Georgia,serif'
 const filters=$('discoveryFilters').children
 for(const filter of filters)filter.onclick=()=>{
  filter.ariaPressed=filter.ariaPressed==='true'?'false':'true'
  filterCards(true)
 }
 function filterCards(animate=false){
  const empty=grid.querySelector('.noMatches')
  if(!empty)return
  const momentsOnly=$('momentsOnly').ariaPressed==='true'
  const lockedOnly=$('lockedOnly').ariaPressed==='true'
  const cards=[...grid.querySelectorAll('.slot')]
  const motion=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  const before=new Map()
  if(motion)for(const card of cards)if(!card.hidden)before.set(card,card.getBoundingClientRect())
  for(const card of cards){
   for(const animation of card.getAnimations())animation.cancel()
   card.hidden=(momentsOnly&&!card.classList.contains('special'))||(lockedOnly&&!card.hasAttribute('data-locked'))
  }
  empty.hidden=cards.some(card=>!card.hidden)
  grid.scrollTop=0
  if(!motion)return
  const visible=cards.filter(card=>!card.hidden)
  const rects=visible.map(card=>card.getBoundingClientRect())
  visible.forEach((card,i)=>{
   const old=before.get(card),now=rects[i]
   if(old&&old.left===now.left&&old.top===now.top)return
   // Keep long jumps in a scrolled grid from sweeping across other photos.
   const nearby=old&&Math.abs(old.top-now.top)<now.height*1.5
   const from=nearby?{transform:'translate('+(old.left-now.left)+'px,'+(old.top-now.top)+'px)'}:{opacity:0}
   card.animate([from,{transform:'none',opacity:1}],{duration:240,easing:'cubic-bezier(.2,.75,.25,1)'})
  })
 }
 async function browse(group,recent){
  const token=++page
  grid.replaceChildren()
  grid.scrollTop=0
  for(const button of $('collectionTabs').children)button.setAttribute('aria-pressed',String(button.dataset.group===group))
  const store=await connect()
  if(token!==page)return
  const tx=store.transaction(['collection','photos'])
  const slots=tx.objectStore('collection'),photos=tx.objectStore('photos')
  const keys=new Map(),album=[],moments=[]
  const q=slots.openCursor()
  q.onsuccess=()=>{
   if(token!==page)return
   const cursor=q.result
   if(cursor){keys.set(cursor.key,cursor.value);cursor.continue();return}
   const all=Object.values(groups).flat()
   const unlocked=all.filter(name=>keys.has(name))
   if(targets.some(name=>keys.has(name)))setTargets(targets.filter(name=>!keys.has(name)))
   // The in-game compass follows the latest qualifying photo, even on a new voyage.
   if(!group){
    const latest=unlocked.sort((a,b)=>indexedDB.cmp(keys.get(b),keys.get(a)))[0]
    if(latest)recent=spotlight(unlocked.filter(name=>!indexedDB.cmp(keys.get(name),keys.get(latest))))
    group=Object.keys(groups).find(key=>groups[key].includes(recent))||'Wildlife'
   }
   $('collectionCount').textContent=unlocked.length+' / '+all.length
   for(const tab of $('collectionTabs').children){
    tab.setAttribute('aria-pressed',String(tab.dataset.group===group))
    const entries=groups[tab.dataset.group]
    tab.lastChild.textContent=entries.filter(n=>keys.has(n)).length+'/'+entries.length
   }
   const placeholder=collectionArt(group)
   // Newest voyage first, then newest capture within each voyage. Equal keys and
   // locked cards retain their catalogue order without changing the tabs.
   const ordered=[...groups[group]].sort((a,b)=>{
    if(!keys.has(a)||!keys.has(b))return Number(keys.has(b))-Number(keys.has(a))
    return indexedDB.cmp(keys.get(b),keys.get(a))
   })
   for(const name of ordered){
    const card=put(grid,'button','','slot')
    card.disabled=true
    const mount=put(card,'span','','mount')
    const moment=momentLookup.get(name),locked=!keys.has(name)
    const title=locked&&moment?.[4]?'Secret moment':name
    // Fit the actual lettering to this card, including after rotation.
    const label=put(card,'span',title,'slotTitle')
    label.style.setProperty('--fit',9800/labelMeasure.measureText(title).width+'cqi')
    if(moment){
     card.classList.add('special')
     if(locked)put(mount,'span',moment[1],'clue')
     put(mount,'b','Challenge')
    }
    if(locked){
     card.disabled=false
     card.dataset.locked=name
     card.onclick=()=>toggleTarget(name)
     card.setAttribute('aria-pressed',String(targets.includes(name)))
     mount.insertAdjacentHTML('beforeend','<svg class="trackDial" viewBox="0 0 32 32" aria-hidden="true"><use href="#discoveryDial"/><use href="#discoveryRose"/></svg>')
     mount.insertAdjacentHTML('afterbegin',placeholder)
     card.setAttribute('aria-label','Track '+title+(moment?'. '+moment[1]:''))
     continue
    }
    const get=photos.get(keys.get(name))
    get.onsuccess=()=>{
     if(!get.result||token!==page)return
     const item=get.result
     const original=album.find(p=>p.id===item.id)
     if(!original)album.push(item)
     if(moment&&!moments.includes(original||item))moments.push(original||item)
     const img=put(mount,'img','')
     img.alt='';img.loading='lazy';img.src=item.src
     card.disabled=false
     card.onclick=()=>showPrint(original||item,false,$('momentsOnly').ariaPressed==='true'?moments:album)
     if(logbook.unlocks?.includes(name))put(mount,'small','New')
     if(name===recent&&!card.hidden)card.scrollIntoView({block:'nearest'})
    }
   }
   put(grid,'p','No matches in '+group+'. Try another category or turn off a filter.','noMatches').setAttribute('role','status')
   filterCards()
  }
 }
 function chooseGroup(group,recent){
  browse(group,recent).catch(()=>{grid.textContent='Discoveries unavailable in this browser.'})
 }
 function openCollection(e){
  if(e.currentTarget===discoveries&&!controlsLive())return
  const earned=e.currentTarget===award?logbook.unlocks:[]
  const recent=earned.find(n=>momentLookup.has(n))||earned.at(-1)
  for(const filter of filters)filter.ariaPressed='false'
  expanded=false
  paintTargets()
  showMenu(collection)
  $('collectionTabs').replaceChildren()
  for(const group in groups){
   const tab=put($('collectionTabs'),'button',group)
   put(tab,'small','')
   tab.dataset.group=group
   tab.onclick=()=>chooseGroup(group)
  }
  if(e.currentTarget===discoveries)chooseGroup(null)
  else chooseGroup(Object.keys(groups).find(k=>groups[k].includes(recent))||'Wildlife',recent)
 }
 $('collectButton').onclick=discoveries.onclick=award.onclick=openCollection
 $('closeCollection').onclick=()=>collection.close()
 collection.onclose=()=>{page++;grid.replaceChildren();syncSound()}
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
   voyageHighlights.configure(selected)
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
  $('journal').close();list.close()
  pendingInbound=book.inbound;selectDestination(trip,book.origin)
  selectSceneTile(routeScreen,book.departure)
  showTimetable();chooseTrip(trip)
  transitionAge=transitionSeconds;changeWeather(0)
 }
 $('rewind').onclick=rewind
 const totals=$('totals')
 function showTotals(records){
  const {trips,metres,seconds}=sailingStats(records)
  const minutes=Math.round(seconds/60)
  const duration=minutes>=60?Math.floor(minutes/60)+'h '+minutes%60+'m':minutes+' min'
  for(const [name,value] of [['Sailed',Math.round(metres/1000)+' km'],['Voyages',trips.length],['At sea',duration]]){
   put(put(totals,'b',value),'small',name)
  }
 }
 const emptyLog='Your first voyage will appear here.'
 button.onclick=async()=>{
  const token=++loading
  totals.replaceChildren();rows.replaceChildren();info.textContent='Loading voyages…';showMenu(list)
  try{
   const books=await readAll()
   if(token!==loading||!list.open)return
   if(books.length)showTotals(books)
   for(const book of books){
    const row=document.createElement('button'),detail=document.createElement('span')
    const date=new Date(book.time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
    detail.textContent=date+' · '+book.photoCount+(book.photoCount===1?' photo':' photos')
    row.append(book.label,detail);row.onclick=()=>open(book);rows.append(row)
   }
   info.textContent=books.length?'':emptyLog
  }catch{if(token===loading)info.textContent='Voyage storage unavailable in this browser.'}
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
   // A background render may finish after the player cleared the log.
   const photos=tx.objectStore('photos'),exists=photos.getKey(key)
   exists.onsuccess=()=>{if(exists.result)photos.put(item,key)}
  }catch{status(l,unavailable)}
 }
 return {save,sample,updateMotion,updateAward,showUnlocks,tracking}
})()
