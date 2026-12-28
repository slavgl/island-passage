// Use the recorded scene mix for every shot, and choose one score for
// the whole crossing so scene switches never interrupt a musical phrase.
const shotTimes=[0,5,9,14,18,23,28,35]
const titleSeconds=1.75
function reelWidth(width,cores,coarse){
 if(width>=1200&&!coarse&&cores>=6)return 1920
 return width>=800?1280:960
}
function reelPeak(cuts){
 const rank=c=>c.subject?.rescue?6:c.subject?.wild&&c.subject.pos.y>5?5:
  c.subject?.eagle?4:c.subject?.wild||c.subject?.air?3:c.photo?2:c.style==='summit'?1:0
 const i=cuts.reduce((best,c,i)=>rank(c)>rank(cuts[best])?i:best,0)
 const c=cuts[i]
 const fraction=c.subject?.wild?(c.at-c.from)/(c.to-c.from):c.impact??.52
 return shotTimes[i]+fraction*(shotTimes[i+1]-shotTimes[i])
}
function mainScene(frames){
 const totals=new Map()
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1]
  totals.set(a.sceneKey,(totals.get(a.sceneKey)||0)+frames[i].at-a.at)
 }
 return [...totals].sort((a,b)=>b[1]-a[1])[0]?.[0]||'sunset'
}
function featurePhoto(photos=[],cuts=[]){
 const featured=cuts.flatMap(c=>c.subject?[c.subject.kind||c.subject.id?.kind||'']:[]).filter(Boolean)
 const rank=p=>(p.video?3:0)+(/bigfoot|bear|whale|orca|eagle|rescue|otter/i.test(p.name)?5:0)
  -(featured.some(k=>p.name.toLowerCase().includes(k.toLowerCase()))?10:0)
 return photos.filter(p=>p.src).sort((a,b)=>rank(b)-rank(a))[0]
}
function highlightCuts(samples,photo){
 const end=samples.at(-1).at,cuts=[]
 // Preserve separation between encounters, giving a rescue priority.
 for(const type of ['rescue','wild','other','encounter']){
  if(cuts.length>=3)break
  let best
  for(const f of samples){
   if(f.at<end*.08||f.at>end*.92||cuts.some(c=>Math.abs(c.at-f.at)<Math.min(6,end*.1)))continue
   for(const o of f.near){
    if(type==='encounter'){
     // A second species, flyover or distant landmark earns the remaining
     // slot, but another nearby hull of the same type does not.
     if(!(o.wild||o.air||o.land||o.eagle)||cuts.some(c=>c.subject.kind===o.kind))continue
    }else if(type!==(o.rescue?'rescue':o.wild?'wild':'other'))continue
    if(o.wild&&o.pos.y< -3)continue
    const score=(o.wild?o.pos.y*15:o.eagle?340-o.pos.y:o.air?235:o.land?165:Math.min(o.size,180))-o.distance/(o.wild?100:9)
    if(!best||score>best.score)best={at:f.at,subject:o,score}
   }
  }
  if(best)cuts.push(best)
 }
 const alternate=Math.round(end*3)%2
 for(const style of ['summit','chase',...(alternate?['deck','headland','bow']:['headland','deck','sweep'])]){
  if(cuts.length===(photo?4:5))break
  let best=-Infinity,at=0
  for(const f of samples){
   const gap=Math.min(f.at,end-f.at,...cuts.map(c=>Math.abs(c.at-f.at)))
   const quality=gap/end+.05*Math.min(1,Math.abs(f.speed)/16)
   if(quality>best){best=quality;at=f.at}
  }
  cuts.push({at,style})
 }
 cuts.sort((a,b)=>a.at-b.at)
 if(photo)cuts.splice(3,0,{at:end*.62,style:'sweep',photo})
 return [{at:0,style:'departure'},...cuts,{at:end,style:'arrival'}]
}

// Store identifiers, never live Three.js objects or references into a
// particular sailing's shuffled traffic array.
function encodeReel(frames,sky,tide){
 const ids=new Map(),ships=[]
 const json=JSON.stringify({version:1,sky,tide,frames,ships},(key,v)=>{
  if(key!=='id'||typeof v!=='object')return v
  if(!ids.has(v)){
   ids.set(v,ships.length)
   ships.push({kind:v.kind,length:v.length,racer:v.racer})
  }
  return ids.get(v)
 })
 return new Blob([json],{type:'application/json'})
}

function decodeReel(json,fleet,distress,T){
 const data=JSON.parse(json)
 if(data.version!==1||data.frames.length<2)throw Error('Unsupported voyage')
 const used=new Set()
 const ships=data.ships.map(spec=>{
  const candidates=fleet.filter(s=>s.kind===spec.kind&&!used.has(s))
  const ship=candidates.find(s=>s.length===spec.length&&s.racer===spec.racer)||candidates[0]
  if(ship)used.add(ship)
  return ship
 })
 for(const f of data.frames){
  f.near=f.near.filter(o=>{
   o.pos=new T.Vector3().copy(o.pos)
   if(o.eagle)o.q=new T.Quaternion().fromArray(o.q)
   if(o.air||o.land||o.eagle)return true
   if(!o.wild){
    o.id=o.rescue?distress:ships[o.id]
    return !!o.id
   }
   o.q=new T.Quaternion().fromArray(o.q)
   o.flex=new T.Vector3().copy(o.flex)
   o.scale=new T.Vector3().copy(o.scale)
   if(o.curl)o.curl=new T.Vector2().copy(o.curl)
   if(o.splash){
    o.splash.pos=new T.Vector3().copy(o.splash.pos)
    o.splash.scale=new T.Vector3().copy(o.splash.scale)
   }
   return true
  })
 }
 return data
}

// Older logs contain an un-timed track. Reconstruct scenic flyovers
// without inventing traffic, sightings, or the time of a scene switch.
function scenicTrack(record,presets){
 const points=[]
 let total=0
 for(const point of record.path||[]){
  const [x,z,jump]=point
  if(jump||!Number.isFinite(x)||!Number.isFinite(z))return []
  const prev=points.at(-1)
  if(prev){
   const dx=x-prev.x,dz=z-prev.z,d=Math.hypot(dx,dz)
   if(d<1)continue
   total+=d;prev.yaw=Math.atan2(dx,-dz)
  }
  points.push({x,z,total})
 }
 if(total<90)return []
 const sceneKey=presets[record.scene]?record.scene:'sunset'
 const duration=record.elapsed
 return points.map(({x,z,total:d,yaw},i)=>{
  const at=duration*d/total
  return {x,z,at,t:at,yaw:yaw??points[i-1].yaw,speed:i===points.length-1?0:Math.min(22,total/duration/3),
   power:0,heel:0,sceneKey,conditions:presets[sceneKey],nightTime:0,rainbowAt:-Infinity,near:[]}
 })
}

// Rebuild the last few seconds at a uniform cadence, even if an old
// voyage has only one route point every few seconds.
function reelTrail(frames,i,now,speed){
 const trail=[]
 for(let k=0;k<112;k++){
  const t=now-k*.05
  while(i>0&&frames[i].t>t)i--
  const a=frames[i],b=frames[i+1]
  if(t<a.t||!b||b.t<=a.t)break
  const u=Math.min(1,(t-a.t)/(b.t-a.t))
  const v=a.speed+(b.speed-a.speed)*u
  if(v*speed<0||Math.abs(v)<.26)break
  const d=b.yaw-a.yaw,yaw=a.yaw+Math.atan2(Math.sin(d),Math.cos(d))*u
  const sign=v<0?-1:1,dx=sign*Math.sin(yaw),dz=-sign*Math.cos(yaw)
  trail.push({x:a.x+(b.x-a.x)*u-dx*98,z:a.z+(b.z-a.z)*u-dz*98,
   t,sign,dx,dz,intensity:Math.min(1,Math.abs(v)/13)})
 }
 return trail
}

// Leave time for takeoff and the splash to settle. Never hold the last
// pose of an animal that left the captured area partway through a jump.
function wildlifeWindow(frames,lo,at,hi,o){
 const peak=frames[at].at
 const get=i=>frames[i].near.find(p=>p.id===o.id)
 let start=at,end=at
 while(start>lo&&peak-frames[start].at<2.25&&get(start).pos.y>1)start--
 while(end<hi&&frames[end].at-peak<2.25&&get(end).pos.y>1)end++
 const jump=o.pos.y>5
 if(jump&&(get(start).pos.y>3||get(end).pos.y>3))return null
 const from=Math.max(frames[lo].at,Math.min(peak-1.5,frames[start].at-.55))
 const to=Math.min(frames[hi].at,Math.max(peak+1.5,frames[end].at+.85))
 if(to-from<1.8)return null
 const splash=frames.slice(at,hi+1).find(f=>f.at<=to&&f.near.some(p=>p.id===o.id&&p.splash))
 return {from,to,impact:((splash?.at??frames[end].at)-from)/(to-from)}
}

// Scenic shots have no focus subject. Only normal traffic belongs in
// their background. An incidental eagle must not take over the camera.
function includeReelActor(subject,actor){
 if(actor.wild)return !!subject?.wild&&subject.kind===actor.kind
 if(subject)return subject.id===actor.id
 return !actor.eagle&&!actor.air&&!actor.land
}

globalThis.voyageHighlights=(()=>{
 const film=$('reelFilm'),ctx=film.getContext('2d',{alpha:false}),player=$('reelPlayer')
 const dialog=$('reel'),toggle=$('reelToggle'),status=$('reelStatus'),save=$('reelSave'),share=$('reelShare')
 const previous=document.createElement('canvas'),length=35
 let book,samples=[],interval=.25,session,clip
 function sample(final=false){
  if(book!==logbook){book=logbook;samples=[];clip=null;interval=.25}
  const at=book.elapsed
  while(samples.length&&samples.at(-1).at>at)samples.pop()
  if(samples.length&&at-samples.at(-1).at<interval){
   if(!final)return
   samples.pop()
  }
  // Bound memory on long free-roam trips.
  if(samples.length>=8000){samples=samples.filter((_,i)=>i%2===0);interval*=2}
  const vessels=[],wild=[]
  for(const ship of traffic){
   if(!ship.body.visible)continue
   const p=ship.body.position,distance=Math.hypot(p.x-x,p.z-z)
   if(distance>1800)continue
   vessels.push({id:ship,distance,pos:p.clone(),heading:ship.heading,size:ship.length,
    pace:ship.pace,wake:ship.wake.visible?ship.wake.material?.uniforms.power.value||0:0})
  }
  vessels.sort((a,b)=>a.distance-b.distance)
  const near=vessels.slice(0,3)
  const eagle=birds[2]
  if(eagle?.body.visible&&eagle.talons.visible){
   const pos=eagle.body.position.clone(),distance=Math.hypot(pos.x-x,pos.z-z)
   if(distance<1200)near.push({id:'eagle',eagle:true,kind:'Bald eagle',pos,distance,
    heading:-eagle.body.rotation.y,q:eagle.body.quaternion.clone(),fish:eagle.fish.visible,
    wing:eagle.wings[1].rotation.z,feet:eagle.talons.scale.x})
  }
  if(trouble.body.visible)near.push({id:trouble,pos:trouble.body.position.clone(),distance:boat.position.distanceTo(trouble.body.position),heading:trouble.heading,size:40,rescue:true})
  if(flight?.body.visible&&flight.body.children[0].material.opacity>.7){
   const pos=flight.body.position.clone(),distance=Math.hypot(pos.x-x,pos.z-z)
   if(distance<1500)near.push({id:'air/'+flight.kind,kind:flight.kind,air:true,pos,distance,heading:flight.heading})
  }
  for(const site of coastScenes){
   if(site.kind!=='Lighthouse'||!site.body.visible)continue
   const pos=site.body.position.clone(),distance=Math.hypot(pos.x-x,pos.z-z)
   if(distance<1100)near.push({id:'shore/'+pos.x,kind:site.kind,land:true,pos,distance,heading:site.angle})
  }
  for(const e of pod){
   const b=e.body,distance=Math.hypot(b.position.x-x,b.position.z-z)
   if(!b.visible||distance>1600||b.position.y< -60)continue
   wild.push({id:[e.kind,e.start,e.orbit].join('/'),wild:true,kind:e.kind,calf:e.calf,lead:e.lead,
    pos:b.position.clone(),q:b.quaternion.clone(),scale:b.scale.clone(),flex:b.userData.flex.clone(),
    curl:b.userData.curl?.clone(),distance,heading:e.heading,
    splash:e.splash?.visible?{pos:e.splash.position.clone(),age:e.splash.material.uniforms.age.value,scale:e.splash.scale.clone()}:null})
  }
  near.push(...wild.sort((a,b)=>b.pos.y-a.pos.y).slice(0,6))
  // Presets and transition arrays are immutable. Keep intermediate blends
  // too, including switches made halfway through an earlier transition.
  samples.push({at,t,x,z,yaw,speed,power,heel,sceneKey,conditions,nightTime,rainbowAt,near})
 }
 let archive=null
 function ready(){
  return R&&!logbook.practice&&logbook.usedThrottle&&book===logbook&&book.elapsed>=4&&samples.length>=2
 }
 function pack(){
  if(!ready())return
  sample(true)
  return encodeReel(samples,skyPlan.toArray(),tidePhase)
 }
 function prepare(){
  clip=null
  $('watchReel').hidden=!ready()
  const cover=$('reelCover')
  cover.hidden=true
  cover.removeAttribute('src')
  // The postcard portrait is captured in the save microtask, including
  // when reduced motion skips the arrival camera.
  queueMicrotask(()=>{
   if(book===logbook&&book?.ferry&&ready()){
    cover.src=book.ferry
    cover.hidden=false
   }
  })
 }
 function configure(record){
  const action=$('savedHighlights')
  const eligible=R&&!record.practice&&record.elapsed>=4&&['Docked','Finished'].includes(record.state)
  action.hidden=!eligible||(!record.reel&&!scenicTrack(record,weatherPresets).length)
  action.disabled=false
  action.onclick=async()=>{
   action.disabled=true
   let data
   if(record.reel){
    try{data=decodeReel(await record.reel.text(),traffic,trouble,T)}catch{}
   }
   if(!$('journal').open||record!==currentRecord)return
   action.disabled=false
   const frames=data?.frames||scenicTrack(record,weatherPresets)
   if(!frames.length){action.hidden=true;return}
   archive={sky:data?.sky,tide:data?.tide,reverse:record.inbound}
   book=record;samples=frames;clip=null
   $('reelTitle').textContent='Voyage Highlights'
   dialog.showModal();start()
  }
  currentRecord=record
 }
 let currentRecord
 $('journal').addEventListener('close',()=>{
  currentRecord=null;$('savedHighlights').onclick=null
 })
 function snapshot(){
  const before={x,z,yaw,t,speed,power,heel,sceneKey,transitionAge,track,pod,seed,nightTime,rainbowAt}
  const camera=C.clone(),undo=[]
  if(archive){
   const priorSky=skyPlan.clone(),tide=tidePhase,startIntro=intro
   undo.push(()=>{skyPlan.copy(priorSky);tidePhase=tide;intro=startIntro})
   intro=0
   if(archive.sky)skyPlan.fromArray(archive.sky)
   tidePhase=archive.tide??tide
  }
  function hold(o){
   if(!o)return
   const p=o.position.clone(),q=o.quaternion.clone(),visible=o.visible
   undo.push(()=>{o.position.copy(p);o.quaternion.copy(q);o.visible=visible})
   o.visible=false
  }
  hold(boat)
  for(const s of [...traffic,trouble]){
   hold(s.body);hold(s.wake)
   const {heading,pace}=s,u=s.wake?.material?.uniforms.power,w=u?.value
   undo.push(()=>{s.heading=heading;s.pace=pace;if(u)u.value=w})
  }
  for(const e of pod){hold(e.body);hold(e.splash);hold(e.wash)}
  for(const b of birds){hold(b.body);hold(b.spray)}
  const eagle=birds[2],foot=eagle.talons.scale.clone(),wing=eagle.wings[1].rotation.z
  hold(eagle.talons);hold(eagle.fish)
  undo.push(()=>{
   eagle.talons.scale.copy(foot)
   eagle.wings.forEach((w,i)=>w.rotation.z=i?wing:-wing)
  })
  for(const craft of [plane,guard]){
   hold(craft.body)
   for(const m of craft.body.children){
    const opacity=m.material.opacity
    undo.push(()=>m.material.opacity=opacity)
   }
  }
  hold(dockStaff);hold(berth);hold(frenzy?.body);hold(timber?.body)
  pod=[]
  return ()=>{
   for(const e of pod){
    if(e.wash)disposeSpray(e.wash)
    if(e.splash)disposeSpray(e.splash)
    S.remove(e.body)
    e.body.traverse(m=>{m.material?.dispose();if(m.geometry&&m.geometry!==sphere)m.geometry.dispose()})
   }
   ;({x,z,yaw,t,speed,power,heel,sceneKey,transitionAge,track,pod,seed,nightTime,rainbowAt}=before)
   undo.forEach(fn=>fn())
   C.copy(camera);resize();changeWeather(0);water.material.uniforms.t.value=t
   updateWake(sin(yaw),-cos(yaw))
  }
 }
 const mix=(a,b,u)=>a+(b-a)*u
 const turnTo=(a,b,u)=>a+Math.atan2(sin(b-a),cos(b-a))*u
 function pose(at,cut){
  let i=0
  while(i<samples.length-2&&samples[i+1].at<=at)i++
  const a=samples[i],b=samples[i+1],u=Math.min(1,Math.max(0,(at-a.at)/(b.at-a.at)))
  x=mix(a.x,b.x,u);z=mix(a.z,b.z,u);yaw=turnTo(a.yaw,b.yaw,u)
  t=mix(a.t,b.t,u);speed=mix(a.speed,b.speed,u);heel=mix(a.heel,b.heel,u);power=mix(a.power,b.power,u)
  sceneKey=a.sceneKey;nightTime=mix(a.nightTime,b.nightTime,u);rainbowAt=a.rainbowAt
  changeWeather(0,blendWeather(a.conditions,b.conditions,u))
  water.material.uniforms.t.value=t
  boat.visible=!cut.subject
  boat.position.set(x,0,z);rideSea(boat,yaw,79,23,t);boat.rotation.z+=heel
  track=[]
  if(!cut.subject)track=reelTrail(samples,i,t,speed)
  updateWake(sin(yaw),-cos(yaw))
  if(cut.subject){washCount.value=0;wakeGeometry.setDrawRange(0,0)}
  for(const ship of traffic)ship.body.visible=ship.wake.visible=false
  plane.body.visible=guard.body.visible=trouble.body.visible=false
  birds[2].body.visible=false
  if(session.spray)session.spray.visible=false
  for(const e of pod){e.body.visible=false;if(e.splash)e.splash.visible=false}
  let focus
  for(const p of a.near){
   // Isolate the featured vessel or pod for the entire tracking shot.
   // A passing hull between the lens and a breach can fill the frame.
   if(!includeReelActor(cut.subject,p))continue
   const q=b.near.find(o=>o.id===p.id)||p
   if(p.eagle){
    const b=birds[2]
    focus=b.body.position.lerpVectors(p.pos,q.pos,u)
    b.body.visible=b.talons.visible=true;b.fish.visible=p.fish
    b.body.quaternion.slerpQuaternions(p.q,q.q,u)
    b.talons.scale.setScalar(mix(p.feet,q.feet,u))
    b.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*mix(p.wing,q.wing,u))
    const age=at-cut.catchAt
    if(age>=0&&age<.94){
     const spray=session.spray??=breachSpray('Bald eagle')
     spray.position.copy(cut.subject.pos);spray.position.y=.35
     spray.scale.set(.21,.34,.24);spray.visible=true;spray.material.uniforms.age.value=age/.94
    }
    continue
   }
   if(p.air||p.land){
    focus=new V().lerpVectors(p.pos,q.pos,u)
    if(p.air){
     const f=p.kind==='Seaplane'?plane:guard
     f.body.visible=true;f.body.position.copy(focus);f.body.rotation.set(0,-p.heading,.065*sin(t),'YXZ')
     for(const m of f.body.children)m.material.opacity=f.blur&&m===f.prop?.22:1
     if(f.blur)f.blur.rotation.z=t*19
     f.prop.rotation.z=t*29
     if(f.tail)f.tail.rotation.z=t*37
    }else{
     cut.land.body.visible=true
     focus.y+=35
    }
    continue
   }
   let body
   if(p.wild){
    let e=pod.find(o=>o.id===p.id)
    if(!e){
     e={id:p.id,kind:p.kind,calf:p.calf,body:animal(p.kind,!p.lead),splash:breachSpray(p.kind)}
     pod.push(e)
    }
    body=e.body
    body.quaternion.slerpQuaternions(p.q,q.q,u);body.scale.lerpVectors(p.scale,q.scale,u)
    body.userData.flex.lerpVectors(p.flex,q.flex,u)
    if(p.curl)body.userData.curl.lerpVectors(p.curl,q.curl,u)
    e.splash.visible=!!p.splash
    if(p.splash){
     e.splash.position.copy(p.splash.pos);e.splash.scale.copy(p.splash.scale)
     e.splash.material.uniforms.age.value=mix(p.splash.age,q.splash?.age??1,u)
    }
   }else{
    const s=p.id
    body=s.body;s.heading=turnTo(p.heading,q.heading,u);s.pace=p.pace
    if(s.wake&&p.wake){
     s.wake.visible=true;s.wake.position.lerpVectors(p.pos,q.pos,u);s.wake.position.y=0
     s.wake.rotation.y=-s.heading;s.wake.material.uniforms.power.value=p.wake
    }
   }
   body.visible=true;body.position.lerpVectors(p.pos,q.pos,u)
   if(!p.wild){floatCraft(p.id,t);body.userData.stroke?.(t)}
   if(cut.subject&&p.id===cut.subject.id)focus=body.position
  }
  return focus
 }
 // Each shot runs on its own stretch of voyage time. Keep the focus
 // subject present through both ends of the shot, even on a brief sighting.
 function plan(){
  const cuts=highlightCuts(samples,featurePhoto(book.photos)),end=samples.at(-1).at
  if(cuts[4].photo)cuts[4].photo=featurePhoto(book.photos,cuts)
  for(const [i,c] of cuts.entries()){
   const radius=min(c.subject?.wild||c.subject?.eagle?1.5:2.25,end/12)
   if(c.subject?.land){
    c.land=coastScenes.find(scene=>scene.kind===c.subject.kind&&scene.body.position.distanceTo(c.subject.pos)<2)
    if(!c.land){c.subject=null;c.style='headland'}
    else{
     const site=c.land.body,visible=site.visible
     session.undock=()=>site.visible=visible
    }
   }
   c.from=max(0,c.at-radius);c.to=min(end,c.at+radius)
   if(!i)c.to=2*radius
   if(i===cuts.length-1)c.from=end-2*radius
   if(c.subject){
    const at=samples.findIndex(f=>f.at===c.at)
    const seen=j=>samples[j]?.near.some(o=>o.id===c.subject.id)
    let lo=at,hi=at
    while(seen(lo-1))lo--
    while(seen(hi+1))hi++
    c.from=max(c.from,samples[lo].at);c.to=min(c.to,samples[hi].at)
    if(c.subject.wild){
     const window=wildlifeWindow(samples,lo,at,hi,c.subject)
     if(window)Object.assign(c,window)
     else c.to=c.from
    }
    if(c.subject.eagle){
     c.catchAt=c.at
     c.impact=(c.at-c.from)/(c.to-c.from)
    }
    if(c.to-c.from<1){c.subject=null;c.style='sweep';c.from=max(0,c.at-radius);c.to=min(end,c.at+radius)}
   }
   c.guard={fraction:1}
  }
  return cuts
 }
 function direct(c,u,dt){
  const focus=pose(mix(c.from,c.to,u),c)
  const ease=u*u*(3-2*u),v=.24*u+.76*ease
  const w=film.width,h=film.height
  if(R.domElement.width!==w||R.domElement.height!==h)R.setDrawingBufferSize(w,h,1)
  C.aspect=w/h;C.near=1;C.fov=37
  if(focus&&c.subject.eagle){
   const a=c.subject.heading+.3-.65*v
   C.position.set(focus.x+98*cos(a),focus.y+20-10*v,focus.z+98*sin(a))
   C.lookAt(focus)
  }else if(focus&&(c.subject.air||c.subject.land)){
   const a=c.subject.heading+(c.subject.land?.33-.66*v:1.02+.91*v)
   const span=c.subject.air?139-37*v:215-50*v
   C.position.set(focus.x+span*sin(a),focus.y+(c.subject.air?-23+40*v:48-38*v),focus.z+span*cos(a))
   C.lookAt(focus)
  }else if(focus){
   const o=c.subject,wild=o.wild
   const height=wild?max(8,o.pos.y*.54):subjectHeights[o.id.kind]||o.size*.21
   const span=wild?(o.kind==='whale'?175:o.kind==='orca'?125:102):max(85,o.size*2.75,height*5)
   const angle=o.heading+1.15+.72*v
   const reach=span*(1.2-.2*v)
   C.position.set(focus.x-sin(angle)*reach,span*(.25-.14*v)+7,focus.z+cos(angle)*reach)
   const aim=new V(focus.x,height,focus.z)
   const fraction=min(1,cameraReach(aim,C.position)/C.position.distanceTo(aim))
   c.guard.fraction=min(fraction,c.guard.fraction+dt*.35)
   C.position.lerp(aim,1-c.guard.fraction);C.position.y=max(12,C.position.y,span*(1-c.guard.fraction))
   C.lookAt(aim)
  }else{
   boat.visible=true
   // Continuous yaw, altitude and radius changes give each fly-by parallax.
   const sign=(archive?archive.reverse:inbound)?-1:1
   const [arc,r,y,lead]=({
    departure:[2.66-1.04*v,398-86*v,154-82*v,4],
    chase:[-.18-.93*v,372-82*v,27+59*v,21],
    summit:[-.45-1.54*v,305+290*v,57+391*ease,35],
    deck:[0,260,75,0],
    headland:[1.4,420,87,0],
    bow:[2.45+1.25*v,265+100*v,48+82*v,-15],
    sweep:[1.03+1.31*v,345-82*sin(PI*v),137-64*v,16],
    arrival:[2.1-1.45*v,269+204*v,78+155*v,0]
   })[c.style]
   C.position.set(x-r*sin(yaw+arc*sign),y,z+r*cos(yaw+arc*sign))
   if(c.style==='deck'){
    C.fov=59;C.near=.55
    C.position.set(sign*19.2,47.1,49).applyQuaternion(boat.quaternion).add(boat.position)
    C.lookAt(new V(sign*115,32,94-144*v).applyQuaternion(boat.quaternion).add(boat.position))
   }else{
    if(c.style==='headland'){
     c.fixed??=C.position.clone()
     C.position.copy(c.fixed)
    }
    protectCamera(C.position,c.guard,dt)
    C.lookAt(x+lead*sin(yaw)*c.guard.fraction,32,z-lead*cos(yaw)*c.guard.fraction)
   }
  }
  C.updateProjectionMatrix()
  renderScene(0,true,null,dt)
  ctx.drawImage(R.domElement,0,0,w,h)
  if(c.style==='arrival'&&u>.57){
   const opacity=smooth(.57,.8,u),mid=w*.5
   ctx.save();ctx.globalAlpha=opacity;ctx.textAlign='center'
   ctx.fillStyle='#021d30b5';ctx.fillRect(0,0,w,h)
   ctx.fillStyle='#f9d799';ctx.font='bold '+w*.019+'px Arial'
   ctx.fillText('I S L A N D   P A S S A G E',mid,h*.39)
   ctx.fillStyle='#fff5dc';ctx.font=w*.046+'px Georgia'
   ctx.fillText((book.origin||originName())+' → '+(book.destination||(mission?destinationName():'Roam Around')),mid,h*.53,w*.92)
   ctx.fillStyle='#bcddd6';ctx.font=w*.022+'px Arial'
   ctx.fillText(distanceText(book.metres)+'    ·    '+clockText(book.elapsed)+'    ·    '+book.photos.length+' photo'+(book.photos.length===1?'':'s'),mid,h*.64)
   ctx.restore()
  }else if(c.style==='departure'||c.style==='arrival'){
   const opening=c.style==='departure'
   const shade=ctx.createLinearGradient(0,h*.48,0,h)
   shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(1,20,31,.89)')
   ctx.save();ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
   ctx.globalAlpha=opening?1-smooth(.65,.98,u):smooth(0,.14,u)*(1-smooth(.43,.57,u))
   ctx.fillStyle='#ffdb98';ctx.font='bold '+w*.016+'px Arial'
   ctx.fillText(opening?'I S L A N D   P A S S A G E':distanceText(book.metres)+'   /   '+clockText(book.elapsed),w*.06,h*.8)
   ctx.fillStyle='#fff5db';ctx.font=w*.045+'px Georgia'
   ctx.fillText(opening?(book.origin||originName()):(book.destination||(mission?destinationName():'Roam Around')),w*.06,h*.91)
   ctx.restore()
  }
 }
 function preparePhoto(s,photo){
  if(!photo)return
  const image=s.image=new Image()
  image.src=photo.src
  if(photo.video){
   const v=s.motion=document.createElement('video')
   v.playsInline=v.muted=v.loop=true;v.preload='auto'
   const offset=photo.breachPeak-2.4
   if(offset>0&&photo.motionSeconds>=offset+4.65){
    v.onloadedmetadata=()=>{if(s.motion===v)v.currentTime=offset}
   }
   v.src=URL.createObjectURL(photo.video);v.load()
  }
 }
 function drawPhoto(s,c,u){
  if(!c.photo||!s.image.naturalWidth)return false
  const v=s.motion,w=film.width,h=film.height
  if(v&&!s.rolling&&v.readyState>=2){
   const length=Number.isFinite(v.duration)?v.duration:c.photo.motionSeconds||5
   const remaining=(shotTimes[5]-shotTimes[4])*(1-u)
   v.playbackRate=max(.3,min(1,(length-v.currentTime-.12)/max(.1,remaining)))
   s.rolling=true
   v.play().catch(()=>{s.rolling=false})
  }
  const source=s.rolling&&v.readyState>=2?v:s.image
  const iw=source.videoWidth||s.image.naturalWidth,ih=source.videoHeight||s.image.naturalHeight
  const scale=max(w/iw,h/ih)*(1+.035*u)
  ctx.drawImage(source,(w-iw*scale)/2,(h-ih*scale)/2,iw*scale,ih*scale)
  const shade=ctx.createLinearGradient(0,h*.67,0,h)
  shade.addColorStop(0,'transparent');shade.addColorStop(1,'#001b2bc9')
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
  ctx.font='bold '+w*.014+'px Arial';ctx.fillStyle='#ffdc9b';ctx.fillText('F R O M   Y O U R   J O U R N A L',w*.055,h*.845)
  ctx.font=w*.033+'px Georgia';ctx.fillStyle='#fff7e5';ctx.fillText(c.photo.name,w*.055,h*.93,w*.9)
  return true
 }
 function stopMedia(s){
  if(s.spray)disposeSpray(s.spray)
  if(s.motion){
   s.motion.pause();URL.revokeObjectURL(s.motion.src);s.motion.removeAttribute('src');s.motion.load();s.motion=null
  }
  s.image=null
  s.mix?.close()
 }
 // The listener control affects monitoring only. Export always keeps
 // the same mix unless sound was disabled in the game at the start.
 const mute=$('reelMute'),scores=new Map()
 let silent=false
 function loadScore(key){
  if(!audio||muted||!['sunset','storm','morning','night'].includes(key))return
  if(!scores.has(key)){
   const file=fetch('score-'+key+'.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject())
    .then(bytes=>audio.decodeAudioData(bytes)).catch(()=>{scores.delete(key);return null})
   scores.set(key,file)
  }
  return scores.get(key)
 }
 function monitor(){
  player.muted=silent||muted
  mute.hidden=muted||!audio
  mute.setAttribute('aria-label',silent?'Unmute highlights':'Mute highlights')
  mute.setAttribute('aria-pressed',String(silent))
  if(audio&&sound)sound.monitor.gain.setTargetAtTime(silent?0:1,audio.currentTime,.015)
 }
 mute.onclick=()=>{silent=!silent;monitor()}
 function soundtrack(s){
  if(!sound||!audio||muted)return
  const bus=audio.createGain(),music=audio.createGain()
  bus.connect(sound.master);music.connect(bus)
  let score,closed=false
  const promise=loadScore(mainScene(samples)),peak=reelPeak(s.cuts)
  function cue(name,gain,pan=0,rate=1){
   const buffer=sound.clips[name]
   if(!buffer)return
   const src=audio.createBufferSource(),stereo=audio.createStereoPanner(),volume=audio.createGain()
   src.buffer=buffer;src.playbackRate.value=rate;volume.gain.value=gain;stereo.pan.value=pan
   src.connect(volume).connect(stereo).connect(bus);src.start()
  }
  promise?.then(buffer=>{
   if(closed||!buffer||s.seconds>=buffer.duration)return
   score=audio.createBufferSource();score.buffer=buffer;score.connect(music)
   score.start(0,s.seconds)
  })
  return {step(c,u){
   const o=c.subject,kind=o?.kind||o?.id.kind||c.photo?.name||''
   const impact=o?.eagle||o?.wild&&(o.pos.y>4||o.splash)
   const hit=c.impact??.74
   const swell=sin(PI*u),now=audio.currentTime
   const horn=c.style==='departure'||kind==='Ferry'||o?.rescue
   const duck=impact&&abs(u-hit)<.19||horn&&u<.55||o?.air
   // Lift the phrase into this crossing's strongest moment, then give
   // the splash or engine room in the mix. Settle before the final card.
   const rise=smooth(peak-4,peak,s.seconds)*(1-smooth(peak,peak+2.3,s.seconds))
   const settle=smooth(27,33,s.seconds)
   const level=(.68+.46*rise)*(1-.46*settle)
   music.gain.setTargetAtTime(level*(duck?.54:1),now,.12)
   const fade=1-smooth(32,35,s.seconds)
   bus.gain.setTargetAtTime(fade,now,.08)
   sound.reelBed(c.style,swell,o?.air?kind:null,u,fade)
   if(!c.call&&u>.1){
    c.call=true
    if(horn)cue('chime',o?.rescue?.09:.14,-.35,.75)
    if(c.style==='departure'||c.style==='arrival')cue('gullA',.027,.48)
    if(/eagle/i.test(kind))cue('eagle',.095,-.22)
    if(/sea lions/i.test(kind))cue('lion',.1,.25)
    if(/harbour seal/i.test(kind))cue('blow',.051,.25,1.84)
    if(/otter/i.test(kind))cue('otter',.09)
    if(c.style==='deck')cue('deck',.08)
    if(o?.land)cue('gullB',.032,-.5)
   }
   if(!c.hit&&u>=hit&&impact){
    c.hit=true
    const [sample,level]=kind==='whale'?['breach',.31]:kind==='orca'?['orcaBreach',.14]:['splashA',.105]
    cue(sample,level,.14,.89)
   }
  },close(){
   closed=true;score?.stop();bus.disconnect();sound.reelBed('',0,null,0,0)
  }}
 }

 function progress(seconds){
  $('reelTrack').firstElementChild.style.transform='scaleX('+min(1,seconds/length)+')'
 }
 function release(s){
  if(s.dest)sound.master.disconnect(s.dest)
  s.stream?.getTracks().forEach(track=>track.stop())
  s.dest=s.stream=null
 }
 function record(s){
  if(!film.captureStream||!window.MediaRecorder)return
  try{
   s.stream=film.captureStream(30)
   if(!muted&&audio?.createMediaStreamDestination){
    s.dest=audio.createMediaStreamDestination();sound.master.connect(s.dest)
    s.stream.addTrack(s.dest.stream.getAudioTracks()[0])
   }
   const parts=[],mimeType=['video/mp4;codecs=avc1.42E028,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))
   const r=s.recorder=new MediaRecorder(s.stream,{mimeType:mimeType||'',videoBitsPerSecond:film.width===1920?14000000:film.width===1280?8500000:6000000})
   r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   r.onerror=()=>{s.failed=true}
   r.onstop=()=>{
    release(s)
    if(session!==s||!s.done)return
    if(parts.length&&!s.failed){
     const type=parts[0].type.split(';')[0]
     clip=new Blob(parts,{type})
     offer(s)
    }else status.textContent='Playback only'
   }
   r.start()
  }catch{release(s);s.recorder=null}
 }
 function offer(s){
  nameDownload(save,'Highlights',book.destination||(mission?destinationName():'Roam Around'),clip.type==='video/mp4'?'mp4':'webm')
  clip=new File([clip],save.download,{type:clip.type})
  save.href=s.url=URL.createObjectURL(clip)
  save.hidden=false;share.hidden=!navigator.share||!navigator.canShare?.({files:[clip]})
  status.textContent=''
  player.src=s.url
 }
 function pauseSession(value){
  const s=session
  s.paused=value;s.last=null
  if(s.rolling&&s.motion){
   if(value)s.motion.pause()
   else if(s.index===4&&!s.motion.ended)s.motion.play().catch(()=>{})
  }
  if(s.done){
   if(value)player.pause()
   else{
    player.hidden=false;film.hidden=true
    player.play().catch(()=>{if(session===s){toggle.textContent='Replay';s.paused=true;status.textContent='Download to watch'}})
   }
  }else if(s.recorder?.state==='recording'&&value)s.recorder.pause()
  else if(s.recorder?.state==='paused'&&!value)s.recorder.resume()
  toggle.textContent=value?'Play':'Pause'
  syncSound()
 }
 function start(){
  const s=session={seconds:0,index:-1,paused:false,done:!!clip}
  progress(0);film.hidden=false;player.hidden=true
  status.textContent='';toggle.textContent='Pause'
  monitor()
  if(clip){offer(s);pauseSession(false);return}
  function size(w){
   film.width=previous.width=w;film.height=previous.height=w*9/16
  }
  size(reelWidth(innerWidth,navigator.hardwareConcurrency,handheld))
  s.cuts=plan();s.restore=snapshot()
  unlockSound();syncSound();monitor()
  preparePhoto(s,s.cuts[4].photo)
  // Build wildlife meshes and warm the two most expensive views before
  // MediaRecorder starts. Leave the departure frame on the canvas.
  try{
   const encounter=s.cuts.find(c=>c.subject?.wild)
   if(encounter)direct({...encounter,guard:{fraction:1}},.5,0)
   const harbour=()=>direct({...s.cuts[0],guard:{fraction:1}},0,0)
   harbour()
   if(film.width===1920){
    // Measure completed work, including GPU time, before committing to HD.
    ctx.getImageData(0,0,1,1)
    const begin=performance.now()
    harbour();ctx.getImageData(0,0,1,1)
    if(performance.now()-begin>24){size(1280);harbour()}
   }
   previous.getContext('2d').drawImage(film,0,0)
   s.mix=soundtrack(s)
  }catch(error){console.error(error);dialog.close()}
 }
 function finish(s){
  s.done=s.paused=true
  if(s.recorder?.state==='recording'){
   status.textContent='Finishing…';s.recorder.stop()
  }else status.textContent='Playback only'
  toggle.textContent='Replay'
  stopMedia(s);s.undock?.();s.restore();s.restore=null;syncSound()
 }
 function frame(now){
  const s=session
  if(s.done){if(!s.paused)progress(player.currentTime);return}
  if(s.paused)return
  try{
   const dt=s.last==null?0:max(0,(now-s.last)/1000)
   s.last=now;s.seconds=min(length,s.seconds+dt)
   let index=0
   while(index<6&&s.seconds>=shotTimes[index+1])index++
   const start=index?shotTimes[index]:titleSeconds
   const u=max(0,(s.seconds-start)/(shotTimes[index+1]-start)),c=s.cuts[index]
   if(index!==s.index){
    if(index){
     previous.getContext('2d').drawImage(film,0,0)
     if(s.cuts[index-1].photo)s.motion?.pause()
     c.transition=(c.photo||s.cuts[index-1].photo) ? .42 : .28
    }
    s.index=index
   }
   if(s.undock&&!c.land)s.undock()
   if(s.seconds<titleSeconds)ctx.drawImage(previous,0,0)
   else if(!drawPhoto(s,c,u))direct(c,u,dt)
   s.mix?.step(c,u)
   if(index){
    if(u===0||c.lightShift==null)c.lightShift=Math.abs((s.lastNight??weather.night.value)-weather.night.value)
    const duration=c.transition+.56*c.lightShift
    if(s.seconds-start<duration){
     ctx.globalAlpha=1-smooth(0,duration,s.seconds-start)
     ctx.drawImage(previous,0,0);ctx.globalAlpha=1
    }
   }
   s.lastNight=weather.night.value
   if(!s.started){s.started=true;record(s)}
   progress(s.seconds)
   if(s.seconds>=length)finish(s)
  }catch(error){console.error(error);dialog.close()}
 }
 $('watchReel').onclick=()=>{dialog.showModal();start()}
 $('closeReel').onclick=()=>dialog.close()
 dialog.onclose=()=>{
  const s=session
  if(!s)return
  session=null
  if(s.recorder&&s.recorder.state!=='inactive')s.recorder.stop()
  if(s.restore){stopMedia(s);s.undock?.()}
  silent=false;monitor()
  release(s);s.restore?.();player.pause();player.removeAttribute('src');player.load()
  if(archive){
   archive=book=clip=null;samples=[]
   $('reelTitle').textContent='Voyage Highlights'
   if(!graphicsLost)renderScene()
  }
  if(s.url)URL.revokeObjectURL(s.url)
  save.removeAttribute('href');save.hidden=share.hidden=true;syncSound()
 }
 toggle.onclick=()=>{
  if(session.done&&!clip){if(!session.stream)start();return}
  pauseSession(!session.paused)
 }
 player.onended=()=>{if(session){session.paused=true;toggle.textContent='Replay';progress(length)}}
 share.onclick=async()=>{
  try{await navigator.share({files:[new File([clip],refreshDownload(save),{type:clip.type})],title:'Island Passage'})}
  catch(e){if(e.name!=='AbortError')status.textContent='Use Download'}
 }
 $('sea').addEventListener('webglcontextlost',()=>{if(session)dialog.close()})
 document.addEventListener('visibilitychange',()=>{
  if(session&&document.hidden&&!session.paused)pauseSession(true)
 })
 return {pack,configure,sample,prepare,frame,get active(){return !!session},get paused(){return session?.paused||session?.done}}
})()
