// Sound follows the media clock, including crossfades and old JPEG loops.
// Keep each playback isolated so a previous photo's calls cannot spill over.
function motionSound(ctx,item,{voice,mix,call,play,master,limiter,ambience}){
 const bus=ctx.createGain(),sources=[]
 bus.gain.value=0;bus.connect(limiter)
 const name=(item.collectible||item.name||'').split(' · ')[0]
 const plane=/Seaplane|Coast Guard/.test(name),rotor=name==='Coast Guard'
 const big=/Ferry|Container ship|Cruise ship|Tug|Frigate/.test(name)
 const motor=big||/Motorboat|Fishing boat|Superyacht/.test(name)
 const land=/bears?|Bigfoot|estate|campers|Driftwood|totem|Inukshuk/i.test(name)
 const storm=/Storm/i.test(item.scene)
 const rig=/Sailboat|schooner|Catamaran|regatta/.test(name)
 const tone=(hz,harmonics,pan=0)=>{
  const v=voice(hz,harmonics,pan,bus)
  sources.push(v.source)
  return v
 }
 const breeze=tone(land?940:380,null,-.23)
 const wash=plane?null:tone(storm?2600:780,null,.27)
 const engine=plane||motor?tone(90,plane?[.23,.67,1,.42,.29,.19,.09]:[.45,1,.49,.31,.12]):null
 const prop=plane?tone(70,[.6,1,.75,.45,.2,.31,.14]):null
 const cue=(id,gain,rate=1)=>play(id,gain,0,rate,0,bus)
 const effect=(delay,pan,harmonics,gain,points)=>call(delay,pan,harmonics,gain,points,bus)
 const start=ctx.currentTime
 master.gain.setTargetAtTime(0,start,.025)
 bus.gain.setTargetAtTime(.82,start,.045)
 const layers=[]
 function layer(id,gain,pan){
  const loop=ambience(id,bus)
  layers.push({loop,gain,pan})
 }
 if(name==='Beach campers')layer('flame',.077,0)
 if(land)layer('woods',storm?.045:.026,-.29)
 if(!plane)layer('tide',land?.014:storm?.048:.027,.22)
 let previous=null,lastCall=-Infinity,lastSplash=-Infinity,lastMix=-Infinity
 function tick(seconds){
  if(!Number.isFinite(seconds)||ctx.state!=='running')return
  const now=ctx.currentTime
  if(now-lastMix>=.055){
   lastMix=now
   for(const {loop,gain,pan} of layers)loop.adjust(gain,pan)
   const swell=.7+.3*Math.sin(seconds*1.42)
   mix(breeze,(plane?.034:land?.023:.029)*swell,land?960:360)
   if(wash)mix(wash,storm?.031:.011*swell,storm?2800:720)
   if(plane){
    const pitch=1+.012*Math.sin(seconds*4.2)
    mix(engine,.058,(rotor?112:151)*pitch)
    mix(prop,rotor?.084:.071,(rotor?51:81)*pitch)
   }else if(motor)mix(engine,big?.041:.032,(big?61:124)+Math.sin(seconds*4))
  }
  if(now-start>.19&&now-lastCall>9){
   lastCall=now
   if(/Sea otter/.test(name))cue('otter',.106)
   else if(/Sea lions/.test(name))cue('lion',.19)
   else if(/eagle/i.test(name)&&!land)cue('eagle',.065)
   else if(/gull/i.test(name))cue('gullA',.058)
   else if(/bear|Bigfoot/i.test(name))effect(0,.08,null,.042,[[0,0,600],[.18,1,1240],[.64,0,670]])
   else if(rig){
    effect(0,-.2,null,.049,[[0,0,480],[.13,1,770],[.56,0,440]])
    effect(.24,.16,[1,.21],.006,[[0,0,1080],[.007,1,1090],[.26,0,1080]])
   }else if(/Ferry|Fishing boat|Cruise ship/.test(name))cue('deck',.047)
   else if(!item.cues&&/Whale|Bubble-net/.test(name))cue('blow',.18)
   else if(!item.cues?.length&&/Dolphins|porpoises|orcas|Feeding frenzy/.test(name))cue('splashA',.065)
  }
  // Skip missed events on seek/resume. The incoming decoder has already
  // advanced through the overlap by the time it becomes the front video.
  const from=previous===null?seconds-.08:seconds<previous?-.001:previous
  previous=seconds
  for(const [ms,kind] of item.cues||[]){
   if(ms<=from*1000||ms>seconds*1000||seconds-ms/1000>.5||now-lastSplash<1.05)continue
   lastSplash=now
   if(kind==='blow')cue('blow',.21)
   else if(kind==='whale')cue('breach',.19)
   else if(kind==='orca')cue('orcaBreach',.118,1.06)
   else cue('splashA',kind==='porpoise'?.05:.092)
  }
 }
 return {tick,stop(){
  const now=ctx.currentTime
  bus.gain.setTargetAtTime(0,now,.012)
  master.gain.setTargetAtTime(.84,now,.07)
  for(const {loop} of layers)loop.stop()
  for(const src of sources)src.stop(now+.065)
  setTimeout(()=>bus.disconnect(),90)
 }}
}

// Live sources follow the camera. Short cues share a cooldown.
function makeSoundscape(ctx,{voice,mix,call,play,position,panAt,bed,waterBus,gull,mixFlight,ambience}){
 const surf=ambience('tide',waterBus),trees=ambience('woods',bed),hearth=ambience('flame',bed)
 const diesel=voice(65,[.55,1,.49,.32,.18,.08]),outboard=voice(163,[.28,.74,1,.36,.19])
 let shoreX=0,shoreZ=0,shoreRange=Infinity,nextBank=0
 let wheel=0,lever=0,nextClick=0,nextWood=0,nextCue=0,nextDeck=0,nextShore=0
 let nextParty=0,beat=0,legendHeard=false,lastTrip=null
 const token=new Map()
 const ready=(key,interval)=>{
  if(ctx.currentTime<(token.get(key)||0))return false
  token.set(key,ctx.currentTime+interval)
  return true
 }
 function click(pan,level,hz,delay=0){
  call(delay,pan,null,level,[[0,0,hz],[.004,1,hz],[.023,.2,hz*.71],[.065,0,hz*.49]])
  call(delay,pan,[1,.41,.28],level*.45,[[0,0,460],[.006,1,310],[.056,0,165]])
 }
 function shutter(){
  // Spring release, curtain travel, then the damped return of the latch.
  // Short noise transients avoid the pitched chirp of the lever detent.
  call(0,0,null,.11,[[0,0,3300],[.001,1,3300],[.004,.38,2800],[.012,0,2400]])
  call(.005,0,null,.15,[[0,0,970],[.002,1,970],[.009,.36,860],[.031,0,750]])
  call(.01,0,null,.052,[[0,0,4200],[.006,1,4200],[.04,.5,3000],[.06,0,2500]])
  call(.054,0,null,.13,[[0,0,2050],[.001,1,2050],[.006,.27,1740],[.019,0,1550]])
  call(.057,0,null,.12,[[0,0,550],[.003,1,550],[.014,.26,520],[.048,0,480]])
 }
 function controls(now){
  const step=Math.round(throttle*8)
  if(step!==lever&&now>nextClick){
   click(.36,step===0 ? .105 : .068,1380)
   nextClick=now+.108
  }
  lever=step
  if(abs(steering-wheel)>.19){
   if(now>nextWood&&(wheelId!==null||keys.ArrowLeft||keys.ArrowRight)){
    play('helm',.085,-.32,.83+.21*Math.random())
    nextWood=now+1.6
   }
   wheel=steering
  }
 }
 function rustle(pan,gain){
  const rate=.79+.37*Math.random()
  call(0,pan,null,gain*.45,[[0,0,450],[.09,1,930],[.24,.42,590],[.56,0,460]])
  call(.21*rate,pan*.86,null,gain*.27,[[0,0,570],[.15,1,1200],[.72,0,680]])
 }
 function rigging(pan,gain){
  rustle(pan,.065*gain)
  const hz=427+Math.random()*117
  call(.16,pan,[1,.31,.08],gain*.009,[[0,0,hz],[.01,1,hz],[.09,.25,hz*.93],[.24,0,hz*.83]])
 }
 // Close-up rope strain and a loose fitting settling against the mast.
 function closeRig(gain){
  const pan=Math.random()*.38-.19,hz=238+Math.random()*55
  call(0,pan,null,.058*gain,[[0,0,500],[.12,1,790],[.38,.35,560],[.56,0,440]])
  call(.045,pan,[.38,1,.55,.23,.13],.016*gain,
   [[0,0,hz],[.07,.55,hz*1.08],[.14,1,hz*1.13],[.19,.4,hz*1.09],[.34,0,hz*.91]])
  const tap=.35+Math.random()*.25
  for(const f of [1080,1643])call(tap,pan,[1,.21],gain*.007,
   [[0,0,f],[.004,1,f],[.05,.26,f],[.22,0,f]])
 }
 // A separate 96 bpm lounge tune. Derive the beat from the same audio
 // clock as the dancers so sailing past or reopening the lens stays in time.
 let loungeStep=-1
 const chords=[[110,277.18,329.63,415.3],[92.5,220,277.18,329.63],
  [73.42,220,277.18,369.99],[82.41,246.94,293.66,369.99]]
 function lounge(pan,level,now){
  const tick=Math.floor(now*3.2)
  if(level<=.01||tick===loungeStep)return
  loungeStep=tick
  const step=tick%8,[bass,low,mid,high]=chords[(tick>>3)%4]
  const night=weather.night.value,gain=level*(.75+.25*night)
  if(step===0||step===3||step===6){
   const note=step===3?bass*1.5:bass
   call(0,pan,[1,.48,.13],gain*.039,[[0,0,note],[.018,1,note],[.28,.45,note],[.52,0,note]])
  }
  if(step===0||step===5)for(const note of [low,mid,high]){
   call(0,pan,[1,.22,.08],gain*.016,[[0,0,note],[.028,1,note],[.25,.55,note],[.84,0,note]])
  }
  if(step===2||step===7){
   const note=(tick%16<8?mid:high)*(step===2?2:1)
   call(0,pan,[1,.17,.09],gain*.018,[[0,0,note],[.012,1,note],[.17,.42,note],[.51,0,note]])
  }
  if(step%2)call(0,pan,null,gain*.011,[[0,0,3100],[.012,1,3600],[.095,0,2700]])
  else call(0,pan,[1,.19],gain*(.021+.018*night),[[0,0,122],[.014,1,76],[.16,0,49]])
 }
 function party(pan,gain,now){
  if(now<nextParty||weather.night.value<.5)return
  const step=beat++%16,hz=[110,82.41,98,73.42][step>>2]
  nextParty=(Math.floor(now*2+.5)+1)*.5
  gain*=1.28
  call(0,pan,[1,.32],gain*.066,[[0,0,154],[.009,1,102],[.145,0,48]])
  call(.055,pan,[1,.66,.23],gain*.04,[[0,0,hz],[.036,1,hz],[.32,0,hz]])
  call(.25,pan,null,gain*.027,[[0,0,1400],[.009,1,1800],[.091,0,1150]])
  if(step%2)for(const interval of [2,3,4.75])call(.12,pan,[1,.14],gain*.011,
   [[0,0,hz*interval],[.035,1,hz*interval],[.36,0,hz*interval]])
 }
 function wildlife(name,pan,gain){
  const rate=.94+.11*Math.random()
  switch(name){
   case 'Sea lions':play('lion',gain*.23,pan,rate);break
   case 'Bald eagle':play('eagle',gain*.071,pan,.985+.03*Math.random());break
   case 'Sea otter':
    if(ready('feeding',5))play('otter',gain*.125,pan)
    break
   case 'Fishing bear':case 'Black bears':rustle(pan,.19*gain);break
   case 'Bigfoot':case 'Bigfoot?!':
    if(legendHeard)return
    legendHeard=true
    rustle(pan,.135*gain)
    call(.17,pan,null,.076*gain,[[0,0,155],[.08,1,230],[.53,0,125]])
    break
   case 'Perched gulls':case 'Gull':gull(pan,.015*gain);break
  }
 }
 // Cache the nearest point on a real shore segment, including long cliffs.
 function findBank(){
  let best=690**2
  for(const [a,b] of shores){
   if(x<min(a[0],b[0])-690||x>max(a[0],b[0])+690||z<min(a[2],b[2])-690||z>max(a[2],b[2])+690)continue
   const dx=b[0]-a[0],dz=b[2]-a[2]
   const f=max(0,min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1)))
   const px=a[0]+dx*f,pz=a[2]+dz*f,d=(px-x)**2+(pz-z)**2
   if(d<best){best=d;shoreX=px;shoreZ=pz}
  }
  shoreRange=Math.sqrt(best)
 }
 function landscape(now,quiet){
  if(t>=nextBank){findBank();nextBank=t+.48}
  const pan=panAt(shoreX,shoreZ),level=1-smooth(85,675,shoreRange)
  const gust=weather.breeze.value,night=weather.night.value
  const breaker=(.5+.5*sin(.91*t+.56*sin(t*1.38)))**3
  surf.adjust(level*(.032+.021*breaker+.026*gust),pan)
  trees.adjust(level*(.012+.026*gust)*(.74+.25*sin(t*1.16)),pan)
  const camp=coastScenes.find(site=>site.kind==='Beach campers'&&site.body.visible&&site.distance<235)
  hearth.adjust(camp ? .066*(1-smooth(46,235,camp.distance)) : 0,camp?panAt(camp.body.position.x,camp.body.position.z):0)
  if(level<.1||quiet||now<nextShore)return
  nextShore=now+5+Math.random()*6
  if(night>.55){
   for(let j=0;j<7;j++)call(j*.158,pan,[1,.22],.009*level,
    [[0,0,3770],[.02,1,3930],[.055,.56,4010],[.093,0,3850]])
  }else if(terminals.some(({point:[u,v]})=>Math.hypot(u-x,v-z)<730)||
     coastScenes.some(s=>s.distance<590&&/studio|marina|wharf|boathouse|landing|estate/i.test(s.kind))){
   if(Math.random()<.52)rigging(pan,.55*level)
   else play('deck',.065*level,pan,.91)
  }
 }
 function vessels(now,quiet,focus){
  let large=0,small=0,largePan=0,smallPan=0,rpm=142,rumble=62
  for(const ship of traffic){
   if(!ship.body.visible||focus&&focus!==ship)continue
   const [d,pan]=position(ship.body)
   const gain=focus?1:1-smooth(90,/Ferry|Cruise ship|Container ship/.test(ship.kind)?1150:590,d)
   if(gain<=0)continue
   if(ship.kind==='Superyacht'){if(!quiet)party(pan,gain,now);continue}
   if(ship.kind==='Cruise ship'&&!quiet){
    const p=ship.body.position,a=ship.body.rotation.y
    const u=p.x-175*sin(a),v=p.z-175*cos(a)
    lounge(focus?0:panAt(u,v),focus?1:1-smooth(110,750,Math.hypot(u-x,v-z)),now)
   }
   if(!ship.pace&&!focus)continue
   if(/Ferry|Cruise ship|Container ship|Tug and log boom/.test(ship.kind)){
    if(gain>large){large=gain;largePan=pan;rumble=56+ship.pace*.16}
   }else if(ship.kind==='Motorboat'||ship.kind==='Fishing boat'){
    if(gain>small){small=gain;smallPan=pan;rpm=87+ship.pace*1.38+3*sin(t*4.3)}
   }else if(!quiet&&!focus&&gain>.25){
    if(/Sailboat|schooner|Catamaran/.test(ship.kind)&&ready('canvas',7.3))rigging(pan,gain)
   }
  }
  mix(diesel,large*(focus?.104:.063),rumble,largePan)
  mix(outboard,small*(focus?.061:.042),rpm,smallPan)
 }
 function update(){
  const now=ctx.currentTime
  if(lastTrip!==logbook){
   lastTrip=logbook
   if(!logbook.practice)legendHeard=false
   nextBank=0;nextDeck=now+6;nextShore=now+3;nextCue=now+2
   token.clear()
  }
  controls(now)
  const quiet=failed||secured||highlight?.danger||answerShip||t-hornAt<3||intro
  landscape(now,quiet);vessels(now,quiet)
  if(quiet)return
  if(t<waveUntil&&ready('passengers',5))nextDeck=0
  if(now>nextDeck){
   play('deck',.083,Math.random()*.8-.4,.96+.075*Math.random())
   nextDeck=now+23+Math.random()*17
  }
  if(now<nextCue)return
  let best=.12,name,pan
  function consider(label,p,range){
   const level=1-smooth(80,range,Math.hypot(p.x-x,p.z-z))
   if(level>best&&now>=(token.get(label)||0)){name=label;best=level;pan=panAt(p.x,p.z)}
  }
  for(const site of haulouts)if(site.kind==='Sea lions')consider(site.kind,site,850)
  for(const actor of [...coastScenes,...bears,...legends]){
   if(actor.body.visible&&/otter|bears|Bigfoot/i.test(actor.kind)&&!(actor.big&&legendHeard))
    consider(actor.kind,actor.body.position,actor.big?1000:actor.paws?305:495)
  }
  for(const bird of birds)if(bird.eagle&&bird.body.visible)consider('Bald eagle',bird.body.position,830)
  if(!name)return
  wildlife(name,pan,best)
  token.set(name,now+(name==='Bald eagle'?29:name==='Beach campers'?3:12))
  nextCue=now+3+Math.random()*2
 }
 let alternate=false
 function splash(kind,pan,gain){
  // One landing per group. A large breach takes priority over small ripples.
  const large=kind==='whale'||kind==='orca'
  if(ctx.currentTime<(token.get('breach')||0))return
  if(large){
   token.set('breach',ctx.currentTime+1.85)
   if(kind==='whale')play('breach',gain*.26,pan)
   else play('orcaBreach',gain*.13,pan,1.08)
  }else if(ready('splash',1.05+Math.random()*.36)){
   alternate=!alternate
   const level=kind==='porpoise' ? .054 : .12
   play(alternate?'splashA':'splashB',gain*level*(alternate?1:1.5),pan,.91+Math.random()*.14)
  }
 }
 function portrait(shot){
  const {actor,name}=shot.item,s=shot.motion,now=ctx.currentTime
  if(!shot.listening){
   shot.listening=true
   hearth.adjust(name==='Beach campers'?.23:0,0)
   shot.restore.push(()=>hearth.adjust(0,0))
   bed.gain.setTargetAtTime(.34,now,.27)
   shot.restore.push(()=>bed.gain.setTargetAtTime(1,ctx.currentTime,.34))
   // Keep breaking waves out of the sky without ducking the propeller.
   waterBus.gain.setTargetAtTime(actor===flight ? .018 : .22,now,.14)
   shot.restore.push(()=>waterBus.gain.setTargetAtTime(.48,ctx.currentTime,.32))
   if(actor===flight)shot.restore.push(()=>mixFlight())
   if(['Sailboat','Catamaran','Vintage schooner','Fishing boat','Tug and log boom','Superyacht','Motorboat'].includes(actor.kind)){
    shot.rigLevel=/Sailboat|schooner|Catamaran/.test(actor.kind)?1:.55
    shot.nextRig=.75+Math.random()*.5
   }
   shot.nextCall=actor.paws ? Math.max(.46,(token.get('feeding')||0)-now) : .34
  }
  if(s>=(shot.nextMix||0)){
   shot.nextMix=s+.08
   if(actor===flight)mixFlight(shot)
   vessels(now,false,actor)
  }
  if(shot.rigLevel&&s>=shot.nextRig){
   closeRig(shot.rigLevel)
   shot.nextRig=s+9+Math.random()*6
  }
  if(s>shot.nextCall){
   wildlife(name,0,1)
   if(/^(Whale|Bubble-net)/.test(name)&&s<1)play('blow',.16,0)
   if(name==='Ferry'||name==='Fishing boat')play('deck',.068,0)
   shot.nextCall=s+7+Math.random()*4
  }
  if(actor.kind==='whale'&&s>(shot.blowAt||8)){
   shot.blowAt=s+13;play('blow',.19,0)
  }
 }
 function dock(){
  bed.gain.setTargetAtTime(.12,ctx.currentTime,.28)
  play('dock',.18,.28,1,.25)
 }
 return {update,portrait,shutter,dock,splash,reset(){hearth.adjust(0,0);surf.adjust(0,0);trees.adjust(0,0);bed.gain.setTargetAtTime(1,ctx.currentTime,.2)}}
}
