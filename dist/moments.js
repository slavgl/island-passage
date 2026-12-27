// Evaluate one exposure, never the live sailing loop. The subject name alone
// cannot tell us which pose, companions or weather made it into the photograph.
// Each moment follows its subject in My Discoveries. Sky compositions
// belong to the category itself. Names are stable keys for saved photos.
const momentEntries=[
 ['Golden Breach','A humpback rising out of the water at sunset.','Whale',f=>f.sunset&&f.breach],
 ['Family Portrait','A whale and calf surfacing together.','Whale & calf',f=>f.family],
 ['Clear of the Water','Catch an orca at the peak of a leap.','Pod of orcas',f=>f.leaping],
 ['On the Hunt','Frame circling orcas at a feeding frenzy.','Feeding frenzy',f=>f.hunt],
 ['Midnight Glow','Dolphins in glowing plankton at night.','Dolphins',f=>f.night&&f.glow],
 ['Catch of the Day','An eagle carrying a fish in its talons.','Bald eagle',f=>f.eagle],
 ['Gone Fishing','A fishing bear with salmon in its mouth.','Fishing bear',f=>f.fish],
 ['Mother’s Embrace','A sea otter with a pup on her chest.','Sea otter',f=>f.pup],
 ['Bubble Ballet','A humpback rising through its bubble net.','Bubble-net feeding',f=>f.net],
 ['Into the Mist','A surfacing orca on a foggy morning.','Pod of orcas',f=>f.morning&&f.orca],
 ['The Legend','Watch for white fur in a quiet forest clearing.','Bigfoot',f=>f.bigfoot,true],
 ['After Hours','Frame the party deck on a superyacht at night.','Superyacht',f=>f.night&&f.party],
 ['Under Full Sail','A vintage schooner in the sunset.','Vintage schooner',f=>f.sunset&&f.schooner],
 ['City at Sea','A cruise ship lit up at night.','Cruise ship',f=>f.night&&f.liner],
 ['The Deep End','Include a swimmer and the superyacht.','Superyacht',f=>f.swim],
 ['Against the Odds','A sailboat in a rainstorm.','Sailboat',f=>f.storm&&f.sail],
 ['Passing Giants','Two other ferries in one frame.','Ferry',f=>f.ferries>=2,true],
 ['Heavy Traffic','A loaded container ship in the morning fog.','Container ship',f=>f.morning&&f.freighter],
 ['Race Day','Three regatta boats in the same frame.','Sailing regatta',f=>f.racers>=3],
 ['Written in the Stars','Campers stargazing on their blankets.','Beach campers',f=>f.night&&f.blanket],
 ['Summer Memories','Children playing at their sandcastle.','Beach campers',f=>f.castle],
 ['Love Lights Up','The Heart of Fulford glowing at night.','Heart of Fulford',f=>f.night&&f.heart],
 ['Dinner with a View','Guests dining on a terrace at sunset.','Waterfront estate',f=>f.sunset&&f.dinner],
 ['Beacon in the Storm','A lighthouse beacon shining in the rain.','Lighthouse',f=>f.storm&&f.beacon],
 ['Guiding Light','A lighthouse lantern and the moon together.','Lighthouse',f=>f.night&&f.beacon&&f.moon],
 ['Forgotten Passage','A shipwreck in the morning fog.','Shipwreck',f=>f.morning&&f.wreck],
 ['Above It All','The driftwood eagle at sunset.','Driftwood bald eagle',f=>f.sunset&&f.art],
 ['Canadian Postcard','Canada geese flying at sunset.','Canada geese',f=>f.sunset&&f.geese],
 ['Land, Sea & Air','A seaplane and a boat in one frame.','Seaplane',f=>f.plane&&f.boat],
 ['Northern Exposure','Look north on a starry night with a ferry in view.','Sky',f=>f.night&&f.aurora&&f.ferries>0,true],
 ['Perfect Alignment','Centre the setting sun just above a lighthouse.','Sky',f=>f.sunset&&f.aligned]
]
const momentLookup=new Map(momentEntries.map(row=>[row[0],row]))
function earnedMoments(facts){
 return momentEntries.filter(row=>row[3](facts)).map(row=>row[0])
}

// Read a miniature copy of the lens depth buffer once at shutter time.
// A projected point alone would count a boat hidden behind an island.
let momentProbe
function photoDepth(texture){
 const w=192,h=128
 if(!momentProbe){
  const pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   depthTest:false,depthWrite:false,uniforms:{depthMap:{value:texture},planes:{value:new T.Vector2()}},
   vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 p;uniform highp sampler2D depthMap;uniform vec2 planes;
   void main(){
    float d=texture2D(depthMap,p).r;
    float z=planes.x*planes.y/(planes.x+(1.-d)*(planes.y-planes.x));
    float v=floor(min(65535.,z*4.));
    gl_FragColor=vec4(floor(v/256.),mod(v,256.),0.,255.)/255.;
   }`
  }))
  pass.frustumCulled=false
  momentProbe={pass,target:new T.WebGLRenderTarget(w,h,{depthBuffer:false}),data:new Uint8Array(w*h*4)}
 }
 const {pass,target,data}=momentProbe,old=R.getRenderTarget()
 pass.material.uniforms.depthMap.value=texture
 pass.material.uniforms.planes.value.set(C.near,C.far)
 try{
  R.setRenderTarget(target);R.render(pass,C);R.readRenderTargetPixels(target,0,0,w,h,data)
 }finally{R.setRenderTarget(old)}
 return (p,r=0,sky=false)=>{
  const view=p.clone().applyMatrix4(C.matrixWorldInverse),distance=-view.z
  if(distance<C.near||distance>C.far)return false
  view.applyMatrix4(C.projectionMatrix)
  if(abs(view.x)>=.99||abs(view.y)>=.99)return false
  const i=Math.floor((view.x+1)*w*.5),j=Math.floor((view.y+1)*h*.5)
  for(let y=max(0,j-1);y<=min(h-1,j+1);y++)for(let x=max(0,i-1);x<=min(w-1,i+1);x++){
   const k=4*(x+w*y),z=(256*data[k]+data[k+1])/4
   if(sky?z>12000:abs(z-distance)<r+1.5)return true
  }
  return false
 }
}
// A marker invites the player to wait for a pose or compose a shot.
 // Only photographMoments can award it, after checking the actual pixels.
function momentWeather(){
 return {night:weather.night.value>.7,sunset:weather.dusk.value>.7,
  storm:weather.rainfall.value>.7,morning:weather.mistLevel.value>.45}
}
// Compare against the finder at its widest zoom, from the rail rather
// than the orbit camera. Off-axis sky objects cannot be brought into frame.
function lensCanInclude(frame,dir){
 const axis=frame.aim.clone().sub(frame.eye).normalize()
 const forward=axis.dot(dir)
 if(forward<=0)return false
 const right=axis.clone().cross(C.up).normalize()
 const extent=Math.tan(frame.fov*rad/2)*forward
 return abs(dir.dot(right))<3*extent&&abs(dir.dot(right.cross(axis)))<2*extent
}
function alignedLight(dir,sun){
 return sun.y>dir.y&&sun.dot(dir)>.994
}
function lighthouseChance(actor,sunset){
 if(!actor.body||!actor.lampHeight)return false
 const aim=actor.body.position.clone()
 aim.y+=actor.eye
 const frame=photoFrame({actor,aim,r:actor.r})
 const sun=weather.lightDir.value
 if(!lensCanInclude(frame,sun))return false
 const lamp=new V(0,actor.lampHeight,0).applyMatrix4(actor.body.matrixWorld)
 if(sunset&&!alignedLight(lamp.sub(frame.eye).normalize(),sun))return false
 return clearTerrain(frame.eye,frame.eye.clone().addScaledVector(sun,10000))
}
// Do not invite a swimmer shot through the opposite side of the hull.
function visibleSwimmer(ship){
 if(!ship.swimmers?.body.visible)return false
 const eye=railEye(ship.body.position,new V())
 const local=ship.body.worldToLocal(eye.clone())
 return ship.swimmers.body.children.some(person=>{
  if(!person.visible)return false
  const swimmer=ship.body.worldToLocal(person.getWorldPosition(new V()))
  swimmer.y+=1.5
  const distance=local.distanceTo(swimmer)
  const ray=new T.Ray(local,swimmer.sub(local).normalize())
  const box=new T.Box3(new V(-ship.width,-5,-ship.length*.87),new V(ship.width,10,ship.length*.87))
  const hit=ray.intersectBox(box,new V())
  return !hit||hit.distanceTo(local)>=distance
 })
}
function companionInFrame(actor,other){
 const p=(actor.anchor||actor.body).position.clone()
 p.y=subjectHeight(actor,p)
 const frame=photoFrame({actor,aim:p,r:actor===flight?47:actor.length})
 const q=(other.anchor||other.body).position.clone()
 q.y=subjectHeight(other,q)
 return lensCanInclude(frame,q.sub(frame.eye))&&inSight(other)
}
// Composition checks can involve shoreline rays. Reuse them briefly across
// frames without delaying a new unlock or a change of scene.
const chanceCache=new WeakMap()
function compositionChance(actor,key,check){
 const now=performance.now(),last=chanceCache.get(actor)
 if(last?.key===key&&now-last.time<220)return last.result
 const result=check()
 chanceCache.set(actor,{key,time:now,result})
 return result
}
function canTrackMoment(name,subject,actor){
 const row=momentLookup.get(name)
 if(!row)return false
 const base=row[2]==='Sky'?(name==='Perfect Alignment'?'Lighthouse':'Ferry'):row[2]
 if(subject!==base&&!(name==='Golden Breach'&&subject==='Whale & calf'))return false
 const {night,sunset,storm,morning}=momentWeather()
 switch(name){
  case 'Golden Breach':return sunset
  case 'Into the Mist':case 'Heavy Traffic':case 'Forgotten Passage':return morning
  case 'Beacon in the Storm':case 'Against the Odds':return storm
  case 'Written in the Stars':return night&&!!actor.blankets?.visible
  case 'Summer Memories':return !!actor.castle?.kids.visible
  case 'Dinner with a View':return sunset&&actor.hasDinner
  case 'After Hours':return night&&!!actor.swimmers
  case 'The Deep End':return !!actor.swimmers?.body.visible&&compositionChance(actor,name,()=>visibleSwimmer(actor))
  case 'Northern Exposure':return night&&weather.aurora.value>.35&&compositionChance(actor,name,()=>{
   const p=(actor.anchor||actor.body).position.clone()
   const frame=photoFrame({actor,aim:p,r:actor.length})
   for(let i=-12;i<=12;i++){
    if(lensCanInclude(frame,new V(sin(i*.08),.15,-cos(i*.08))))return true
   }
   return false
  })
  case 'City at Sea':case 'Love Lights Up':return night
  case 'Guiding Light':return night&&!!actor.body&&compositionChance(actor,name,()=>lighthouseChance(actor,false))
  case 'Perfect Alignment':return sunset&&!!actor.body&&compositionChance(actor,name,()=>lighthouseChance(actor,true))
  case 'Midnight Glow':return night&&bloom.value>.45
  case 'Under Full Sail':case 'Above It All':case 'Canadian Postcard':return sunset
  case 'Mother’s Embrace':return !!actor.pup?.visible
  case 'Catch of the Day':return !!actor.fish?.visible||!!actor.hunt&&!actor.inland&&
   actor.body.position.y>12&&!dry(actor.body.position.x,actor.body.position.z)
  case 'On the Hunt':return pod.some(e=>e.circling&&!e.dove)
  case 'Land, Sea & Air':return compositionChance(actor,name,()=>[...traffic,...dockedSubjects].some(s=>s.body.visible&&companionInFrame(actor,s)))
  case 'Race Day':return compositionChance(actor,name,()=>traffic.filter(s=>s.racer>=0&&s.body.visible&&inSight(s)).length>=3)
  case 'Passing Giants':return compositionChance(actor,name,()=>[...traffic,...dockedSubjects].some(s=>s!==actor&&s.kind==='Ferry'&&s.body.visible&&
   (s.anchor||s.body).position.distanceToSquared((actor.anchor||actor.body).position)<1200**2&&companionInFrame(actor,s)))
  default:return true
 }
}
function photographMoments(item){
 const visible=photoDepth(photoPass().target.depthTexture)
 const point=(obj,x=0,y=0,z=0)=>new V(x,y,z).applyMatrix4(obj.matrixWorld)
 function seen(obj,r,x,y,z){
  for(let node=obj;node;node=node.parent)if(!node.visible)return false
  return !!obj&&visible(point(obj,x,y,z),r)
 }
 const a=item.actor,kind=a.kind,body=a.body
 const f=momentWeather(),{night}=f
 const swimmers=pod.filter(e=>!e.dove&&e.body.position.y> -5&&seen(e.body,e.length||24))
 const whales=swimmers.filter(e=>e.kind==='whale'),orcas=swimmers.filter(e=>e.kind==='orca')
 const dolphins=swimmers.filter(e=>e.kind==='dolphin')
 f.breach=whales.some(e=>!e.net&&!e.calf&&e.body.position.y>8&&abs(e.body.rotation.x)>.22)
 f.family=whales.some(e=>e.pair&&e.calf)&&whales.some(e=>e.pair&&!e.calf)
 f.leaping=orcas.some(e=>e.body.position.y>10)
 f.hunt=orcas.some(e=>e.circling)&&seen(frenzy?.body,64)
 f.glow=bloom.value>.45&&dolphins.some(e=>e.body.position.y<12&&visible(point(e.body).setY(0),16))
 f.net=whales.some(e=>e.net?.group.visible&&e.body.position.y>1)
 f.orca=orcas.length>0
 f.eagle=kind==='Bald eagle'&&seen(a.fish,4)
 f.fish=kind==='Fishing bear'&&a.caughtFish&&seen(a.catchFish,4)
 f.pup=kind==='Sea otter'&&seen(a.pup,5)
 f.bigfoot=a.big&&seen(body,18,0,16,0)
 // An end-on hull can be a full ship length deep. Sample the sides
 // and ends as well as the centre, keeping a tight depth tolerance.
 function shipSeen(ship){
  const {body,width=16,length=32}=ship
  const y=ship.kind==='Ferry'?23:6
  if(seen(body,width,0,y,0))return true
  for(const z of [0,-.58,.58,-.88,.88]){
   for(const x of [-.72,.72])if(seen(body,width*.7,x*width,y,z*length))return true
  }
  return false
 }
 const ships=[...traffic,...dockedSubjects].filter(shipSeen)
 f.ferries=ships.filter(s=>s.kind==='Ferry').length
 f.racers=ships.filter(s=>s.racer>=0).length
 f.party=traffic.some(s=>s.swimmers&&seen(s.body,16,0,34,29))
 f.swim=ships.some(s=>s.swimmers?.body.visible&&s.swimmers.body.children.some(o=>seen(o,4,0,1.85,0)||seen(o,4,0,.55,0)))
 f.schooner=ships.some(s=>s.kind==='Vintage schooner')
 f.liner=ships.some(s=>s.kind==='Cruise ship')
 f.freighter=ships.some(s=>s.kind==='Container ship')
 f.sail=ships.some(s=>s.kind==='Sailboat')
 f.boat=ships.length>0
 f.plane=flight===plane&&seen(plane.body,22)
 f.geese=kind==='Canada geese'&&body.children.some(o=>seen(o,6))
 f.blanket=kind==='Beach campers'&&a.blankets.visible&&a.blankets.children.some(o=>o.isGroup&&seen(o,5))
 f.castle=kind==='Beach campers'&&a.castle.kids.visible&&seen(body,5,a.castle.cx,a.castle.h+1,7.4)
 f.heart=kind==='Heart of Fulford'&&seen(body,18,-79,28,28)
 f.dinner=a.hasDinner&&seen(body,13,30,9,38)
 f.wreck=kind==='Shipwreck'&&seen(body,32,0,8,0)
 f.art=kind==='Driftwood bald eagle'&&seen(body,24,0,20,0)
 if(kind==='Lighthouse'){
  const lamp=point(body,0,a.lampHeight,0)
  f.beacon=visible(lamp,12)
  const sun=weather.lightDir.value
  const disc=visible(C.position.clone().addScaledVector(sun,10000),0,true)
  f.moon=disc
  const d=lamp.sub(C.position).normalize()
  f.aligned=f.beacon&&disc&&alignedLight(d,sun)
 }
 if(night&&weather.aurora.value>.35&&f.ferries){
  const time=weather.weatherTime.value*.17
  for(let i=-12;i<=12;i++){
   const dir=new V(sin(i*.08),.15,-cos(i*.08)).normalize()
   const u=dir.x+.13*dir.y+.09*sin(dir.x*6+time*.31)
   dir.y=.143+.038*sin(7*u+time)+.022*sin(23*u-time)+.009*sin(56*u+time)
   if(visible(C.position.clone().addScaledVector(dir.normalize(),10000),0,true)){f.aurora=true;break}
  }
 }
 return earnedMoments(f)
}
// A single muted plate per category keeps the discovery a surprise.
const platePaths={
 Wildlife:'M87 89Q87 77 72 72Q51 68 43 41Q52 48 66 47Q83 48 90 58Q97 48 112 47Q126 48 137 41Q129 67 108 72Q94 77 94 89Z',
 Birds:'M28 40Q66 42 85 60L96 56 105 59 96 61Q124 34 155 36L138 44 144 44 119 55 104 68 97 68 89 76 76 74 84 66 68 57 43 49 52 48Z',
 Vessels:'M37 78Q82 83 140 75L124 89H52Z M90 74V23H93V74Z M85 32L49 74 85 71Z M97 39Q121 61 127 70L97 73Z',
 Shore:'M65 88L72 83 79 81 84 48H80V44H83V34H79L90 24 101 34H97V44H100V48H96L101 81 117 87Z M87 36V43H93V36Z M88 55V63H92V55Z',
 Landmarks:'M38 87V60H28L63 35 95 56H141V87Z M49 64V76H57V64Z M65 64V76H73V64Z M103 66V76H130V66Z',
 Sky:'M90 29L96 54 121 60 96 66 90 91 84 66 59 60 84 54Z M115 29l3 8 7 3-7 2-3 9-3-9-8-2 8-3Z',
}
function collectionArt(group){
 const night=group==='Sky'
 const seed=27,sun=135
 const [sky,far,ink,light]=['#87aaa9','#507d80','#103a47','#e1d6ad']
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const forest=repeat(23,i=>{const x=8*i,h=5+(i*17+seed)%11+Math.abs(x-90)*.18;return 'M'+x+' 84l-6 0 6 -'+h+' 6 '+h+'Z'})
 const marks=repeat(24,i=>'M'+((i*31+seed)%170)+' '+(90+i*7%29)+'h'+(4+i*11%26))
 const stars=night?repeat(19,i=>'<circle cx="'+(i*47%180)+'" cy="'+(5+i*27%58)+'" r=".9"/>'):''
 return `<svg aria-hidden="true" viewBox="0 0 180 120" preserveAspectRatio="xMidYMid slice">
 <rect width="180" height="120" fill="${sky}"/><g fill="${light}">${stars}<circle cx="${sun}" cy="37" r="${night?9:17}"/></g>
 <path fill="${far}" d="M0 45L32 58 51 53 87 70 134 51 144 56 180 42V86H0Z"/>
 <path fill="${ink}" opacity=".48" d="${forest}"/><path fill="${far}" d="M0 83H180V120H0Z"/>
 <path stroke="${light}" stroke-width="1.3" opacity=".53" d="${marks}"/>
 <path fill="${night?light:ink}" fill-rule="evenodd" d="${platePaths[group]}"/>
 <path stroke="${light}" stroke-width="1.5" fill="none" d="M44 89q9 -3 18 0t18 0t18 0t18 0t18 0"/>
 </svg>`
}
