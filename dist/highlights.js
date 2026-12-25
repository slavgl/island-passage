// A transient camera negative for the most recent sailing. No per-frame
// screenshots, journal writes or recording work while the player is driving.
function highlightCuts(samples){
 const end=samples.at(-1).at, cuts=[]
 // Reserve the best breach first. Look elsewhere along the route for
 // a vessel so several encounters together don't monopolise the film.
 for(const wildlife of [true,false]){
  let best
  for(const f of samples){
   if(f.at<end*.12||f.at>end*.89||cuts.some(c=>Math.abs(c.at-f.at)<Math.min(6,end*.1)))continue
   for(const o of f.near){
    if(!!o.wild!==wildlife||o.wild&&o.pos.y< -3)continue
    const score=o.wild?o.pos.y*15-o.distance/100:(o.rescue?500:0)+Math.min(o.size,180)-o.distance/9
    if(!best||score>best.score)best={at:f.at,subject:o,score}
   }
  }
  if(best)cuts.push(best)
 }
 for(const style of ['chase','summit','bow','sweep']){
  if(cuts.length===4)break
  let best=-Infinity,at=0
  for(const f of samples){
   const gap=Math.min(f.at,end-f.at,...cuts.map(c=>Math.abs(c.at-f.at)))
   const quality=gap/end+.05*Math.min(1,Math.abs(f.speed)/16)
   if(quality>best){best=quality;at=f.at}
  }
  cuts.push({at,style})
 }
 return [{at:0,style:'departure'},...cuts.sort((a,b)=>a.at-b.at),{at:end,style:'arrival'}]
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

globalThis.voyageHighlights=(()=>{
 const film=$('reelFilm'),ctx=film.getContext('2d',{alpha:false}),player=$('reelPlayer')
 const dialog=$('reel'),toggle=$('reelToggle'),status=$('reelStatus'),save=$('reelSave'),share=$('reelShare')
 const previous=document.createElement('canvas'),length=24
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
  if(trouble.body.visible)near.push({id:trouble,pos:trouble.body.position.clone(),distance:boat.position.distanceTo(trouble.body.position),heading:trouble.heading,size:40,rescue:true})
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
   $('reelTitle').textContent=data?'Voyage Highlights':'Route reconstruction'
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
  for(const b of birds)hold(b.body)
  hold(dockStaff);hold(berth);hold(flight?.body);hold(frenzy?.body);hold(timber?.body)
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
  for(let j=i;j>=0&&t-samples[j].t<5.6;j--){
   const f=samples[j],sign=f.speed<0?-1:1,dx=sign*sin(f.yaw),dz=-sign*cos(f.yaw)
   track.push({x:f.x-dx*98,z:f.z-dz*98,t:f.t,sign,dx,dz,intensity:min(1,abs(f.speed)/13)})
  }
  if(cut.subject)track=[]
  updateWake(sin(yaw),-cos(yaw))
  if(cut.subject){washCount.value=0;wakeGeometry.setDrawRange(0,0)}
  for(const ship of traffic)ship.body.visible=ship.wake.visible=false
  trouble.body.visible=false
  for(const e of pod){e.body.visible=false;if(e.splash)e.splash.visible=false}
  let focus
  for(const p of a.near){
   // Isolate the featured vessel or pod for the entire tracking shot.
   // A passing hull between the lens and a breach can fill the frame.
   if(cut.subject&&!p.wild&&cut.subject.id!==p.id)continue
   const q=b.near.find(o=>o.id===p.id)||p
   let body
   if(p.wild){
    if(!cut.subject?.wild||p.kind!==cut.subject.kind)continue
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
   if(p.id===cut.subject?.id)focus=body.position
  }
  return focus
 }
 // Each shot runs on its own stretch of voyage time. Keep the focus
 // subject present through both ends of the shot, even on a brief sighting.
 function plan(){
  const cuts=highlightCuts(samples),end=samples.at(-1).at
  for(const [i,c] of cuts.entries()){
   const radius=min(1.8,end/12)
   c.from=max(0,c.at-radius);c.to=min(end,c.at+radius)
   if(!i)c.to=2*radius
   if(i===5)c.from=end-2*radius
   if(c.subject){
    const at=samples.findIndex(f=>f.at===c.at)
    const seen=j=>samples[j]?.near.some(o=>o.id===c.subject.id)
    let lo=at,hi=at
    while(seen(lo-1))lo--
    while(seen(hi+1))hi++
    c.from=max(c.from,samples[lo].at);c.to=min(c.to,samples[hi].at)
    if(c.to-c.from<1){c.subject=null;c.style='sweep';c.from=max(0,c.at-radius);c.to=min(end,c.at+radius)}
   }
   c.guard={fraction:1}
  }
  return cuts
 }
 function direct(c,u,dt){
  const focus=pose(mix(c.from,c.to,u),c)
  const ease=u*u*(3-2*u),v=.54*u+.46*ease
  const w=film.width,h=film.height
  if(R.domElement.width!==w||R.domElement.height!==h)R.setDrawingBufferSize(w,h,1)
  C.aspect=w/h;C.near=1;C.fov=37
  if(focus){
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
    departure:[2.8-1.56*v,540-230*v,267-175*v,0],
    chase:[-.22-.99*v,332-89*v,84-52*v,24],
    summit:[-1.55+1.84*v,315+240*v,185+380*v,72],
    bow:[2.45+1.25*v,265+100*v,48+82*v,-15],
    sweep:[1.03+1.6*v,317,140-68*v,16],
    arrival:[2.1-1.7*v,252+227*v,77+165*v,0]
   })[c.style]
   C.position.set(x-r*sin(yaw+arc*sign),y,z+r*cos(yaw+arc*sign))
   protectCamera(C.position,c.guard,dt)
   C.lookAt(x+lead*sin(yaw)*c.guard.fraction,32,z-lead*cos(yaw)*c.guard.fraction)
  }
  C.updateProjectionMatrix()
  renderScene(0,true,null,dt)
  ctx.drawImage(R.domElement,0,0,w,h)
  if(c.style==='departure'||c.style==='arrival'){
   const opening=c.style==='departure'
   const shade=ctx.createLinearGradient(0,h*.48,0,h)
   shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(1,20,31,.89)')
   ctx.save();ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
   ctx.globalAlpha=smooth(0,.14,u)*(opening?1-smooth(.82,1,u):1)
   ctx.fillStyle='#ffdb98';ctx.font='bold '+w*.016+'px Arial'
   ctx.fillText(opening?'I S L A N D   P A S S A G E':distanceText(book.metres)+'   /   '+clockText(book.elapsed),w*.06,h*.8)
   ctx.fillStyle='#fff5db';ctx.font=w*.045+'px Georgia'
   ctx.fillText(opening?(book.origin||originName()):(book.destination||(mission?destinationName():'Roam Around')),w*.06,h*.91)
   ctx.restore()
  }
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
   const parts=[],mimeType=['video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))
   const r=s.recorder=new MediaRecorder(s.stream,{mimeType:mimeType||'',videoBitsPerSecond:4500000})
   r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   r.onerror=()=>{s.failed=true}
   r.onstop=()=>{
    release(s)
    if(session!==s||!s.done)return
    if(parts.length&&!s.failed){
     const type=parts[0].type.split(';')[0]
     clip=new File(parts,['Island-Passage.'+(type==='video/mp4'?'mp4':'webm')],{type})
     offer(s)
    }else status.textContent='Playback only'
   }
   r.start()
  }catch{release(s);s.recorder=null}
 }
 function offer(s){
  save.download=clip.name;save.href=s.url=URL.createObjectURL(clip)
  save.hidden=false;share.hidden=!navigator.share||!navigator.canShare?.({files:[clip]})
  status.textContent=''
  player.src=s.url
 }
 function pauseSession(value){
  const s=session
  s.paused=value;s.last=null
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
  if(clip){offer(s);pauseSession(false);return}
  const w=innerWidth<800?960:1280
  film.width=previous.width=w;film.height=previous.height=w*9/16
  s.cuts=plan();s.restore=snapshot()
  unlockSound();syncSound()
 }
 function finish(s){
  s.done=s.paused=true
  if(s.recorder?.state==='recording'){
   status.textContent='Finishing…';s.recorder.stop()
  }else status.textContent='Playback only'
  toggle.textContent='Replay'
  s.restore();s.restore=null;syncSound()
 }
 function frame(now){
  const s=session
  if(s.done){if(!s.paused)progress(player.currentTime);return}
  if(s.paused)return
  try{
   const dt=s.last==null?0:max(0,(now-s.last)/1000)
   s.last=now;s.seconds=min(length,s.seconds+dt)
   const index=min(5,Math.floor(s.seconds/4)),u=s.seconds/4-index
   if(index!==s.index){
    if(index)previous.getContext('2d').drawImage(film,0,0)
    s.index=index
   }
   if(sound&&!muted)sound.harbourSound(true)
   direct(s.cuts[index],u,dt)
   if(index&&u<.12){
    ctx.globalAlpha=1-smooth(0,.12,u);ctx.drawImage(previous,0,0);ctx.globalAlpha=1
   }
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
  try{await navigator.share({files:[clip],title:'Island Passage'})}
  catch(e){if(e.name!=='AbortError')status.textContent='Use Download'}
 }
 $('sea').addEventListener('webglcontextlost',()=>{if(session)dialog.close()})
 document.addEventListener('visibilitychange',()=>{
  if(session&&document.hidden&&!session.paused)pauseSession(true)
 })
 return {pack,configure,sample,prepare,frame,get active(){return !!session},get paused(){return session?.paused||session?.done}}
})()
