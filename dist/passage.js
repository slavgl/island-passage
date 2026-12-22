// All fixed hull and deck fittings share a vertex-coloured mesh per vessel.
function passageShip(kind){
 const body=new T.Group(),yard=shipyard(),{tier,tube,triangle,bridge,cap}=yard
 const cruise=kind==='Cruise ship',cat=kind==='Catamaran',glass=0x203e4a,teak=0xc99765
 const rail=0xdfe8e3,ink=0x182f48,sea=0x148f98,orange=0xf87728
 const lamps=shipyard(),crowd=[]
 function hull(x,w,l,h,paint){
  const ring=(y,k,f)=>[[-1,.88],[-1,-.58],[-.78,-.8],[0,-1],[.78,-.8],[1,-.58],[1,.88],[.8,.96],[-.8,.96]].map(([i,j])=>[x+i*w*k,y,j*l*f])
  let prev=ring(-h*.52,.73,.87)
  for(const [y,k,f,c] of [[.5,.92,.961,cat?ink:0xad3829],[h*.84,1,.994,paint],[h*.91,1,.998,cat?sea:teak],[h,1,1,paint]]){
   const next=ring(y,k,f);bridge(prev,next,c);prev=next
  }
  cap(prev,cat?white:teak)
 }
 function fence(x,y,a,b){
  for(let z=a;z<=b;z+=5)tube([x,y,z],[x,y+2,z],.12,rail)
  for(let h of [1,2])tube([x,y+h,a],[x,y+h,b],.15,h===2?teak:rail)
 }
 if(cat){
  for(let s of [-1,1]){
   const x=s*11;hull(x,3.65,42,6,0xfcffff)
   fence(s*14,6,-23,35)
   for(let z=-18;z<29;z+=8)tier(3.4,1,3.72,z,z+4,ink,0,x)
   tube([x,6,-32],[0,68,0],.11,ink);tube([x,6,24],[0,68,0],.1,ink)
   tube([x,6,-33],[x,6,-38],.18,rail)
   for(let i=-31;i<-13;i+=2)tube([-10,5.8,i],[10,5.8,i],.12,rail)
   crowd.push([s*12.24,6,12*s],[s*12.24,6,29])
  }
  tier(4.7,1.5,11,-16,34,white);tier(6.2,.16,8,13,33,teak)
  tier(6.2,3,9,-13,13,white,1);tier(9.2,3.7,8,-12,13,glass,1.4)
  tier(12.9,.63,9,-13,22,white,.23);tier(13.5,.3,6,-6,10,sea)
  tube([0,6,0],[0,72,0],.45,rail);tube([0,16,0],[7,16,33],.38,rail)
  tube([0,70,0],[0,6,-40],.12,ink)
  for(let jib of [true,false]){
   function corner(u,v){
    const chord=(1-v)*u,belly=3*sin(u*PI)*(1-v)
    return jib?[6*chord+belly,8+56*v,(-38+34*u)*(1-v)]:[7*chord+belly,16.4+54*v,1+32*chord]
   }
   for(let j=0;j<16;j++)for(let i=0;i<8;i++){
    let a=corner(i/8,j/16),b=corner((i+1)/8,j/16),c=corner((i+1)/8,(j+1)/16),d=corner(i/8,(j+1)/16)
    const paint=j===2||j===13?sea:j===1?navy:i===7?0xd1dfdf:0xfffdf4
    triangle(a,b,c,paint);triangle(c,d,a,paint)
    if(i===7)tube(a,b,.084,0xa8c3c4)
   }
  }
 }else{
  const w=cruise?32:34,l=cruise?224:206
  hull(0,w,l,26,cruise?navy:ink)
  for(const s of [-1,1]){
   fence(s*(w-1),26,-114,174)
   for(let z=-120;z<174;z+=8)tube([s*(w-.9),18,z],[s*w,18,z],.88,cruise?glass:rail)
  }
  if(cruise){
   tier(26,11,31,-151,196,white,1)
   for(let d=0;d<7;d++){
    let y=37+d*6.5,a=-146+d*2,b=193-d*7
    tier(y,5.8,27,a,b,glass)
    tier(y+5.8,.7,31,a-2,b+2,white)
    for(let s of [-1,1]){
     tier(y,1.48,.24,a,b,0x87b6bf,0,s*30.5)
     for(let z=a;z<b;z+=9)tier(y,5.8,1.94,z,z+.49,white,0,s*28.7)
    }
   }
   // Foredeck mooring gear, rails and bridge glazing.
   for(let s of [-1,1]){
    for(let j=0;j<10;j++){
     const p=i=>[s*(23-i*2.3),29,-177-i*4.46]
     tube(p(j),p(j+1),.22,rail)
     tube(p(j),[p(j)[0],26,p(j)[2]],.17,rail)
    }
    for(let x of [6,14]){
     tube([s*x,26,-168],[s*x,30,-168],1.83,ink)
     tube([s*x,30,-168],[s*x,30.7,-168],2.33,rail)
    }
    for(let z=-103;z<123;z+=24){
     tier(28,3,3.6,z,z+20,orange,1,s*32)
     tier(31,2,2.6,z+1,z+19,white,.72,s*32)
     for(let k of [2,18])tube([s*30,36,z+k],[s*34,32,z+k],.33,rail)
    }
    fence(s*30,82.5,-130,149)
    for(let z=-111;z<138;z+=12){
     tier(82.6,1,2,z,z+7,z%8===1?white:sea,0,s*22)
     tier(83.6,1.5,2,z+5,z+7,sea,.3,s*22)
     // Leave open stretches between couples at the promenade rail.
     if((z+111)%60===12)crowd.push([s*28,82.5,z],[s*28,82.5,z+5])
    }
    for(let y of [36,82.6])lamps.tube([s*31.2,y,-130],[s*31.2,y,148],.61,sea)
   }
   for(let d=0;d<7;d++)for(let x=-24;x<=24;x+=6){
    const y=37+d*6.5
    for(let z of [-146+d*2,193-d*7])tier(y,5.8,.3,z-.28,z+.28,rail,0,x)
   }
   for(let x=-30;x<=30;x+=6)tube([x,87.5,-142],[x,91.5,-140],.32,white)
   tier(82.5,5,35,-140,-110,white,1);tier(87.5,4,35,-142,-112,glass,2);tier(91.5,1,36,-143,-110,white)
   for(let x of [-17,17])tube([x,92,-122],[x,99,-122],1.3,rail)
   body.add(figure(add=>{for(let x of [-17,17])add(x,100,-122,6,6,6,white)}))
   tier(83,23,12,27,57,sea,4);tier(106,4,9,31,53,ink)
   for(let x of [-5,5])tube([x,108,42],[x,115,44],3,ink)
   for(let z of [-57,104]){
    tier(82.5,1.2,14,z-20,z+20,white)
    tier(83.7,.28,12,z-18,z+18,0x25cfe4)
    lamps.tier(84,.1,11.9,z-17,z+17,0x16d8ff)
   }
   // Corkscrew slide with a central support, landing beside the aft pool.
   tube([0,82,73],[0,103,73],1.2,white)
   const slide=i=>[11*cos(i*.24),104-i*.41,73+11*sin(i*.24)]
   for(let i=0;i<45;i++)tube(slide(i),slide(i+1),1.7,i%9<5?orange:0xffce44)
   for(let s of [-1,1])for(let i=0;i<48;i++){
    let z=-130+i*6
    lamps.tube([s*30,87+3*cos(i*PI/8),z],[s*30,88+3*cos(i*PI/8),z],.64,i%2?0xffbc65:0xff608b)
    if(i%8===0)tube([s*30,82,z],[s*30,91,z],.18,white)
    if(i)tube([s*30,88+3*cos((i-1)*PI/8),z-6],[s*30,88+3*cos(i*PI/8),z],.1,ink)
   }
   const lights=lamps.mesh()
   lights.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})
   body.add(lights)
   body.userData.stroke=clock=>{
    lights.visible=weather.night.value>.01
    lights.material.opacity=weather.night.value*(.86+.14*sin(clock*2))
   }
  }else{
   const palette=[0xb14b35,0x346284,0xb66a36,0x397877,0xe5d7bb,0x963833,0x355070]
   for(let row=0;row<12;row++)for(let i=-3;i<=3;i++){
    const x=i*8.7,z=-132+row*26
    if(row===9||row===0&&abs(i)>2)continue
    let count=2+((row*7+i*i)%3)
    for(let k=0;k<count;k++){
     const y=26+k*8.5
     tier(y,8.1,4.17,z,z+25,palette[(row*11+i+7+k*3)%7],0,x)
     if(abs(i)===3)for(let j=1;j<25;j+=2)tier(y,7.9,.15,z+j,z+j+.34,0x465258,0,x+Math.sign(i)*4.2)
    }
   }
   tier(26,44,20,102,126,white,3)
   for(let y=35;y<70;y+=5)tier(y,1.35,20,101,127,glass)
   tier(70,4,33,99,128,white);tier(74,4,33,99,128,glass,1);tier(78,1,34,98,129,white)
   for(let x of [-11,11]){
    tube([x,79,115],[x,92,115],.6,rail)
    tube([x-6,90,115],[x+6,90,115],.46,rail)
   }
   tier(26,39,8,183,194,orange,2);tier(65,5,7,184,193,ink)
   for(let z of [-80,-2,76]){
    tube([0,26,z],[0,74,z],1.6,0xe7b958)
    tube([0,73,z],[0,62,z-45],1.12,0xe7b958)
    tube([0,79,z],[0,63,z-45],.28,ink)
   }
  }
 }
 const shell=yard.mesh()
 lightWindows(shell.geometry,shell.material)
 body.add(shell)
 if(cat)body.add(crewRig(crowd.map(([x,y,z],i)=>[
  x,y,z,-Math.sign(x)*(i%2?2.24:.8),[orange,ink,sea,white][i],i%2?sea:ink,
  i%3?0xd29a70:0x965c40,i%2?white:navy,i%2?'strap':'watch'
 ])))
 else if(crowd.length)body.add(crewRig(crowd.map(([x,y,z],i)=>{
  const coat=[orange,ink,sea,white][i%4]
  return [x,y,z,-Math.sign(x)*(i%2?.69:2.43),coat,coat,i%3?0xd29a70:0x965c40,
   [white,sea,ink,orange][i%4],i%3?'watch':'cap']
 })))
 return body
}

function boardGroup(){
 const body=new T.Group(),boards=Array.from({length:3},(_,i)=>paddleboard(i))
 body.add(...boards)
 body.userData.repaint=()=>{
  boards[2].visible=Math.random()<.53
  boards.forEach((board,i)=>{
   board.position.set((i-(boards[2].visible?1:.5))*11,0,i===1?-7:5)
   board.userData.repaint?.()
  })
 }
 body.userData.stroke=time=>boards.forEach((board,i)=>board.userData.stroke(time+i*.63))
 body.userData.repaint()
 return body
}

// A travelling V. Feet, breast, white chin strap and neck share a draw call.
function gooseFlight(){
 const body=new T.Group(),flock={kind:'Canada geese',body,r:62,eye:0,range:1280,origin:new V()}
 const black=0x241f20,back=0x675747
 const offsets=Array.from({length:8},(_,i)=>[(i%2?1:-1)*Math.ceil(i/2)*14,1.6*sin(i),Math.ceil(i/2)*13-25])
 body.add(figure(add=>{
  for(const [x,y,z] of offsets){
   add(x,y,z,1.37,1.21,3.16,0xd8cab4)
   add(x,y+.48,z+.55,1.5,.94,3,back)
   add(x,y,z+3,.99,.44,1.39,black)
   add(x,y+.55,z-3.54,.53,.55,2.35,black,0,.19)
   add(x,y+1,z-5.72,.71,.73,.96,black)
   add(x,y+.8,z-6.76,.44,.28,.75,black)
   add(x,y+.68,z-5.79,.745,.38,.46,white)
  }
 }))
 const wing=shipyard()
 const points=[[0,-1.7],[4,-2.2],[7,-1.45],[8.8,.5],[6,1.2],[3,2.4],[0,2]]
 wing.cap(points.map(([x,z])=>[x,.24*x,z]),back)
 for(let j=0;j<6;j++){
  const x=5+j*.6
  wing.triangle([x,.24*x,-1],[x+.87,.24*(x+.87),.08],[x+2.4,1.45,3.1-j*.37],black)
 }
 const part=wing.mesh(),wings=new T.InstancedMesh(part.geometry,part.material,offsets.length*2)
 wings.frustumCulled=false;body.add(wings);body.visible=false;S.add(body)
 const matrix=new T.Matrix4(),mirror=new V()
 flock.animate=(time=t)=>{
  offsets.forEach(([x,y,z],i)=>{
   const beat=.49*sin(time*10+i*1.4)*smooth(-.8,.22,sin(time*.83+i*.31))
   for(let j=0;j<2;j++){
    const s=j?1:-1
    wings.setMatrixAt(2*i+j,matrix.makeRotationZ(s*beat).scale(mirror.set(s,1,1)).setPosition(x,y+.49,z))
   }
  })
  wings.instanceMatrix.needsUpdate=true
 }
 flock.reset=()=>{flock.start=undefined;flock.next=t+10+Math.random()*26;body.position.set(50000,245,0)}
 flock.reset()
 flock.travel=()=>{
  if(logbook.started&&!secured&&t>=flock.next){
   const side=Math.random()<.5?-1:1
   flock.heading=yaw+side*PI/2
   body.rotation.y=-flock.heading
   flock.origin.set(x+sin(yaw)*1110,230+70*Math.random(),z-cos(yaw)*1110)
   flock.start=t;flock.start=undefined;flock.next=t+104+Math.random()*98
  }
  if(flock.start!==undefined){
   const d=(t-flock.start)*112-2380
   body.position.set(flock.origin.x+sin(flock.heading)*d,flock.origin.y,flock.origin.z-cos(flock.heading)*d)
  }
 }
 coastScenes.push(flock)
}

function gullRock(site){
 const scene=shoreScene(site,'Perched gulls',25,11,98,840),{body}=scene
 const yard=shipyard(),heads=[]
 const crag=(y,r)=>Array.from({length:14},(_,i)=>{
  const a=i*PI/7,k=r*(1+.12*sin(i*7.1+y)+.09*cos(3*a))
  return [k*cos(a),y+.67*sin(i*5+y),k*.69*sin(a)]
 })
 let last=crag(-6,26)
 for(const [y,r,c] of [[2,23,0x313d39],[5,20,0x60564a],[11,15,0x807b72],[12,14,0xbdb5a5]]){
  let ring=crag(y,r);yard.bridge(last,ring,c);last=ring
 }
 yard.cap(last,0xa7a497)
 // Broken shelves around the tidal band, with smaller, darker feet.
 for(let i=0;i<17;i++){
  const a=i*2.4,r=16+5*sin(i*7),x=r*cos(a),z=r*.69*sin(a)
  const shelf=(h,k)=>Array.from({length:6},(_,j)=>{
   const f=j*PI/3+i
   return [x+k*cos(f),h+.97*sin(i+j*1.9),z+k*.77*sin(f)]
  })
  const base=shelf(-2,6.4),top=shelf(7+3*cos(i*7),3+sin(i))
  yard.bridge(base,top,[0x524d46,0x655f59,0x5e5855][i%3])
  yard.cap(top,0x827b70)
 }
 const birds=figure(add=>{
  for(const [x,z,s] of [[-10,0,1],[-5,-5,-1],[3,3,-1],[10,-1,1]]){
   for(let j of [-1,1]){
    yard.tube([x,12,z+j*.54],[x,14.5,z+j*.54],.13,0xd28763)
    yard.tube([x,12,z+j*.54],[x+s,12,z+j*.54],.14,0xd28763)
   }
   add(x,14.6,z,2.61,1.46,1.41,white)
   add(x-s*.81,15,z,2.88,1.11,1.5,0x9babb6)
   add(x-s*3.21,15,z,1.26,.49,1.17,0x26262a)
   const head=figure(part=>{
    part(0,0,0,1.29,1.4,1.16,white)
    part(1.57,-.1,0,1.24,.32,.41,0xffb72d)
    part(2.37,-.34,0,.29,.22,.26,0xcd4020)
    for(let j of [-1,1])part(.48,.32,j*1.06,.18,.18,.12,0x161412)
   })
   head.position.set(x+s*1.64,16.15,z);heads.push([head,s]);body.add(head)
  }
 })
 body.add(yard.mesh(),birds)
 scene.animate=(time=t)=>heads.forEach(([head,s],i)=>{
  head.rotation.y=(s<0?PI:0)+.83*sin(time*1.3+i*3)
  head.rotation.z=.12*sin(time*3+i)-.65*max(0,sin(time+i*2))**12
 })
 obstacle([body.position.x,body.position.z],scene.angle,46,32)
}

function dockHands(scene,residential,paint){
 const moving=[]
 for(const side of [-1,1]){
  const worker=new T.Group(),kit=shipyard(),coat=side>0?0xd7682c:0x1d6679
  const legs=[]
  for(let j of [-1,1]){
   const leg=figure(add=>{
    add(0,-1.22,0,.46,1.4,.52,navy)
    add(0,-2.48,.25,.5,.37,.88,0x3e3530)
   })
   leg.position.set(j*.53,2.8,0);worker.add(leg);legs.push(leg)
   kit.tube([j,5,0],[j*1.54,3.63,1.66],.42,coat)
   kit.tube([j*1.54,3.63,1.66],[j*1.54,4,2.3],.31,0xe0a475)
  }
  kit.tier(3.1,1.65,1.5,1,3.36,paint)
  kit.tier(4.75,.22,1.58,.93,3.43,white)
  worker.add(kit.mesh(),figure(add=>{
   add(0,4.17,0,1.22,1.73,.89,coat)
   add(0,6.46,.14,.86,1,.88,0xca8c62)
   add(0,7.16,.37,.98,.49,1.16,navy)
  }))
  worker.position.x=residential?side*28:side*50
  scene.body.add(worker)
  moving.push([worker,legs])
 }

 scene.animate=(time=t)=>moving.forEach(([worker,legs],i)=>{
  const a=time*.48+PI*i,step=sin(time*5.7+i)*cos(a)
  worker.position.setY(2.4+.2*abs(step));worker.position.z=20+14*sin(a)
  worker.rotation.y=PI*smooth(-.27,.27,-cos(a))
  legs[0].rotation.x=step*.62;legs[1].rotation.x=-step*.62
 })
}

function beachParty(scene,index){
 const body=scene.body,variants=[]
 for(let side of [-1,1]){
  const kit=shipyard(),x=17*side
  let last
  for(let i=0;i<=9;i++){
   const a=i*PI/18
   const ring=Array.from({length:16},(_,j)=>{
    const v=j*PI/8
    return [x+11*cos(a)*sin(v),2+12*sin(a),-4+10*cos(a)*cos(v)]
   })
   if(last)for(let j=0;j<16;j++){
    const k=(j+1)%16
    const tint=(j===0||j===15)&&i<6?0x162432:i<2?navy:j%4===0?0xefb84d:side<0?0x7a933c:0xc34c36
    kit.triangle(last[j],last[k],ring[k],tint);kit.triangle(last[j],ring[j],ring[k],tint)
    if(j%4===1||j%4===3)kit.tube(last[j],ring[j],.14,white)
   }
   last=ring
  }
  const dome=kit.mesh()
  body.add(dome);variants.push(dome)
 }
 const toys=shipyard()
 for(let side of [-1,1]){
  const z=11,x=side*21,h=scene.sandHeight(x,z)+.36
  let prev
  for(let i=-8;i<=8;i++){
   const w=1.96*(1-(i/8)**2),u=x+i*1.33,keel=h+.76+.55*(i/8)**4
   const ring=[[u,keel,z-w],[u,keel-.87*w,z],[u,keel,z+w],[u,keel+.47*w,z]]
   if(prev)toys.bridge(prev,ring,side<0?0xf09512:0xb93120)
   prev=ring
  }
  toys.tier(h+1.49,.26,2.24,z-.9,z+.9,navy,0,x)
  for(let j of [-1,1])toys.tier(h+1.74,.21,1.48,z+j-.41,z+j+.41,0xe5dfc6,0,x+j*6)
  toys.tube([x-6,h+1.85,z-1],[x+6,h+1.85,z+1],.15,white)
 }
 const kayaks=toys.mesh()
 const kids=figure(add=>{
  for(let s of [-1,1]){
   const x=26*s,z=5,y=scene.sandHeight(x,z),coat=s<0?0xf37a22:0x379cb9
   for(let j of [-1,1]){
    add(x+j*.48,y+1,z,.46,1.18,.51,navy)
    add(x+j*.92,y+2.65,z+.62,.34,1,.36,coat,0,-.7)
   }
   add(x,y+2.63,z,.98,1.26,.81,coat)
   add(x,y+4.32,z,.9,.98,.93,0xc48b68)
   add(x,y+4.99,z,.97,.68,1.1,0xffca4f)
   add(x,y+.66,z+2.33,.77,.84,.76,0xe95037)
  }
 })
 body.add(kids,kayaks)
 scene.reset=()=>{
  const style=varied('camp'+index,[0,1,2,3])
  variants.forEach((dome,i)=>{dome.visible=!!(style&(1<<i));scene.ridges[i].visible=!dome.visible})
  kids.visible=Math.random()<.56;kayaks.visible=Math.random()<.67
 }
}

// Working vessels remain at their stations. Their deck equipment is animated
// on the same clock in the sailing view and in the field camera.
function diveCharter(){
 const boat=smallCraft(false),kit=shipyard(),{tier,tube,triangle}=kit
 const aluminium=0xc2cfce,ink=0x192534,yellow=0xffc533
 for(const side of [-1,1]){
  for(let i=0;i<3;i++){
   const x=side*6,z=12+i*2.36
   tube([x,6,z],[x,11,z],.94,i===1?yellow:aluminium,12)
   for(const y of [7,10])tube([x,y,z],[x,y+.39,z],1,ink,12)
   tube([x,11,z],[x,11.9,z],.26,ink)
   tube([x-.5,11.9,z],[x+.5,11.9,z],.17,green)
  }
  tube([side*8,8.7,21],[side*8,8.7,26],.16,aluminium)
  tube([side*8,8.7,26],[side*8,-2,26],.16,aluminium)
 }
 for(let i=-1;i<=7;i+=1.4)tube([5.8,i,26],[8,i,26],.14,aluminium)
 tube([0,16,8],[0,31,8],.19,aluminium)
 // Diver-down flag with its white diagonal stripe.
 for(let j=0;j<10;j++){
  const corner=(i,h)=>[i*.9,30.5-6*h,8+sin(i*.82)*.9+i*.43]
  for(let k=0;k<10;k++){
   const a=corner(j,k/10),b=corner(j+1,k/10),c=corner(j+1,(k+1)/10),d=corner(j,(k+1)/10)
   const tint=abs(j-k)<2?white:0xe71d24
   triangle(a,b,c,tint);triangle(a,c,d,tint)
  }
 }
 // Float, trailing line and second flag clear of the outboards.
 tube([0,6.6,24],[0,1,43],.08,white)
 tube([0,.2,43],[0,1.7,43],2.4,0xf17122,12)
 tube([0,1,43],[0,7,43],.13,ink)
 triangle([0,7,43],[3.5,6,44],[0,4,43],red)
 boat.add(kit.mesh())
 const diver=figure(add=>{
  add(0,0,0,1.9,1.5,3.4,ink)
  add(0,1.12,0,.98,1,2.69,yellow)
  add(0,.45,-3.51,1.25,1.3,1.34,ink)
  add(0,.46,-4.6,1.13,.55,.37,0x59c7cf)
  for(const side of [-1,1]){
   add(side*1.8,0,-2,.52,.6,2.38,ink)
   add(side*.84,0,4,.73,.63,2.71,ink)
   add(side*.99,.15,7.4,.91,.35,1.9,yellow)
  }
 })
 const bubbles=figure(add=>{for(let i=0;i<30;i++)add(0,0,0,1,1,1,0xc0fcff)})
 bubbles.material=new T.MeshBasicMaterial({transparent:true,opacity:.61,depthWrite:false})
 bubbles.frustumCulled=false
 boat.add(diver,bubbles)
 const m=new T.Matrix4()
 boat.userData.stroke=time=>{
  const u=time*.73
  diver.position.set(7+3*sin(.54*u),-.39-3.5*smooth(-.3,.58,cos(u)),37+3*cos(.54*u))
  diver.rotation.x=.2*sin(u)-.1
  for(let i=0;i<30;i++){
   const f=(time*.84+i*.237)%1,r=(.14+.24*sin(i*9)**2)*sin(PI*f)
   bubbles.setMatrixAt(i,m.makeScale(r,r,r).setPosition(diver.position.x+2.3*sin(i+f),-1+3.4*f,diver.position.z-3+2*cos(i+3*f)))
  }
  bubbles.instanceMatrix.needsUpdate=true
 }
 return boat
}

function crabber(){
 const boat=coastalVessel(false,'crab'),kit=shipyard(),ink=0x223333,rope=0xd6ac6a
 const trap=shipyard()
 for(let i=0;i<16;i++){
  const point=(j,y,r=4)=>[r*sin(j*PI/8),y,r*cos(j*PI/8)]
  for(let y of [-1.5,0,1.5])trap.tube(point(i,y),point(i+1,y),.13,ink,4)
  trap.tube(point(i,-1.5),point(i+1,1.5),.1,0x387563,4)
  trap.tube(point(i,1.5),point(i,.4,1.36),.11,ink,4)
  if(i%4===0)trap.tube(point(i,1.5),[0,5,0],.11,rope)
 }
 const pot=trap.mesh(),line=shipyard()
 line.tube([0,0,0],[0,1,0],.13,rope)
 const cable=line.mesh()
 kit.tube([9,29,29],[20,28,31],.55,0xfbb633)
 kit.tube([9,18,29],[20,28,31],.38,white)
 kit.tube([20,28,30],[20,28,32],1.18,ink)
 for(let i=0;i<2;i++){
  const spare=new T.Mesh(pot.geometry,pot.material)
  spare.position.set(-6,10+3.1*i,30);boat.add(spare)
 }
 for(let i=0;i<5;i++){
  const x=-10+3.3*i
  kit.tube([x,9,36],[x,13,36],1.25,i%2?white:0xff6b23,9)
  kit.tube([x,10,36],[x,11,36],1.32,navy,9)
 }
 boat.add(kit.mesh(),pot,cable)
 boat.userData.stroke=time=>{
  const phase=time%18,lift=smooth(1,8,phase)-smooth(11,17,phase)
  const h=-6+18*lift
  pot.position.set(20,h,31);pot.rotation.y=.27*sin(time)
  cable.position.set(20,h+5,31);cable.scale.y=23-h
 }
 return boat
}

// Four independent hulls can yield, be photographed and be struck individually.
function raceLane(index,outer){
 const [u,v]=outer?[11100,-17300]:[6700,-12800]
 const offset=(index-1.5)*86
 return ['Sailing regatta',u+offset,v-offset,PI/4,32+index,-1370+index*78,1420]
}

// Use the same triangle fan as shipyard.cap. Sample once in vessel space
// so each boot stays on the deck through roll, pitch and weight shifts.
function deckSurface(ring){
 return (x,z,base)=>{
  const [a,h,b]=ring[0]
  for(let i=2;i<ring.length;i++){
   const [u,y,v]=ring[i-1],[m,k,n]=ring[i]
   const det=(u-a)*(n-b)-(v-b)*(m-a)
   if(abs(det)<1e-7)continue
   const f=((x-a)*(n-b)-(z-b)*(m-a))/det
   const g=((u-a)*(z-b)-(v-b)*(x-a))/det
   if(f>=-1e-6&&g>=-1e-6&&f+g<=1.000001)return h+f*(y-h)+g*(k-h)
  }
  return base
 }
}
// Head-local pieces are built once. Negative Z is the face.
function hairShape(style,covered){
 const pieces=[],add=(...p)=>pieces.push(p)
 add(0,.22,.28,.86,.77,.71)
 if(!covered)add(0,.68,.03,.88,style==='crop'?.37:.51,.87)
 if(style==='curls'){
  for(let i=0;i<9;i++){
   const a=i*2*PI/9
   if(covered&&cos(a)<-.2)continue
   add(.71*sin(a),covered?-.12:.65+.16*sin(3*a),.71*cos(a),.39,.39,.39)
  }
 }else if(style==='swept'&&!covered){
  add(-.22,.76,-.49,.69,.36,.47)
  add(.48,.61,-.43,.39,.31,.43)
 }else if(style==='bob'){
  add(0,-.22,.53,1.02,1.02,.6)
  for(const side of [-1,1])add(side*.79,-.16,.06,.25,.95,.68)
 }else if(style==='bun'){
  add(0,covered?.05:.75,.89,.55,.56,.55)
 }else if(style==='pony'){
  add(0,.03,.96,.43,.46,.53)
  add(0,-.69,1.25,.34,.92,.37)
 }
 return pieces
}
// One instanced mesh per crew. Feet stay in deck space, while the hips,
// chest and head have separate pivots. Each hand follows its own forearm.
function crewRig(people,surface=(x,z,y)=>y){
 const mesh=new T.InstancedMesh(detailShape,detailPaint,people.length*56)
 mesh.name='Crew'
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const deck=new T.Matrix4(),chest=new T.Matrix4(),head=new T.Matrix4()
 const matrix=new T.Matrix4(),angles=new T.Euler(),rotation=new T.Quaternion()
 const centre=new V(),axis=new V(),scale=new V(),up=new V(0,1,0),tint=new T.Color()
 const hip=new V(),knee=new V(),ankle=new V(),shoulder=new V(),elbow=new V(),wrist=new V()
 // Pick a wardrobe once, independent of animation and camera changes.
 const first=Math.floor(Math.random()*4)
 const glassesSlot=Math.floor(Math.random()*5)
 const offset=Math.floor(Math.random()*6)
 const wardrobe=people.map((p,i)=>{
  const task=p[8]
  const kind=task==='cap'?4:task==='mix'?3:task==='haul'?1:(first+i)%4
  // Alternate crew assignments independently of who is working the gear.
  const woman=(offset+i)%2===0
  const height=(woman?.94:.99)+.05*sin(mesh.id+3*i)
  const build=(woman?.89:1)+.058*cos(mesh.id+i*2.53)
  const style=['pony','crop','bob','swept','bun','curls'][(offset+i)%6]
  const locks=hairShape(style,kind!==0&&kind!==3)
  const [x,y,z,facing]=p
  const feet=[-1,1].map(side=>{
   const u=side*.77*build,v=side*.31-.19
   return surface(x+u*cos(facing)+v*sin(facing),z-u*sin(facing)+v*cos(facing),y)
  })
  return {feet,kind,locks,woman,height,build,hair:[0x302120,0x63352a,0x302522,0xba8043,0x766456][(mesh.id+i)%5],
   shades:i%5===glassesSlot}
 })
 const sides=[-1,1],seed=mesh.id*1.793
 let n,initial=true
 function put(parent,colour){
  mesh.setMatrixAt(n,matrix.premultiply(parent))
  if(initial)mesh.setColorAt(n,tint.setHex(colour))
  n++
 }
 function part(parent,x,y,z,w,h,d,colour){
  matrix.makeScale(w,h,d).setPosition(x,y,z)
  put(parent,colour)
 }
 function limb(parent,a,b,r,colour){
  axis.subVectors(b,a)
  const length=axis.length()
  rotation.setFromUnitVectors(up,axis.multiplyScalar(1/length))
  matrix.compose(centre.lerpVectors(a,b,.5),rotation,scale.set(r,length*.5+r*.56,r))
  put(parent,colour)
 }
 function pose(time,roll=0,pitch=0,hornAge=10){
  n=0
  for(let i=0;i<people.length;i++){
   const [x,y,z,facing,coat,vest,skin,cap,task]=people[i]
   const phase=seed+4.71*i,clock=time*(.92+.09*cos(phase))+phase
   const dj=task==='mix',work=task==='haul'
   const side=i%2?1:-1
   const breath=sin(clock*1.78),shift=.15*sin(clock*.87)+.06*sin(clock*.37)
   const glance=smooth(.35,.88,sin(clock*.69))
   const greet=task==='watch'&&i===0?smooth(.38,1,hornAge)*(1-smooth(2,2.72,hornAge)):0
   const check=(1-greet)*smooth(.54,.96,cos(clock*.51))
   const brim=task==='cap'?smooth(.895,.991,sin(clock*.48)):0
   const pull=work?.5-.5*cos(2*PI*(time%18)/9):0
   const lean=.03+.16*check+.21*pull+.023*breath-.5*pitch
   const {feet,kind,hair,shades,locks,woman,height,build}=wardrobe[i]
   const floor=(feet[0]+feet[1])*.5
   deck.makeRotationY(facing).scale(scale.set(build,height,1)).setPosition(x,floor,z)
   chest.makeRotationFromEuler(angles.set(-lean,.19*side*glance-.1*check,-shift*.21-.55*roll,'YXZ'))
   chest.setPosition(shift,3.27+.035*breath-.11*pull,0).premultiply(deck)
   for(const s of sides){
    hip.set(shift+s*.48,3.33-.09*pull,0)
    const sole=(feet[s<0?0:1]-floor)/height
    ankle.set(s*.77,sole+.46,s*.31)
    knee.lerpVectors(hip,ankle,.49);knee.z-=.19+.43*pull+.1*s*sin(clock*.87)
    limb(deck,hip,knee,.51,0x263646);limb(deck,knee,ankle,.4,0x263646)
    part(deck,ankle.x,sole+.37,ankle.z-.19,.48,.33,.84,0x20262b)
    part(deck,ankle.x,sole+.12,ankle.z-.19,.51,.12,.88,0x131b21)
   }
   part(chest,0,1,0,woman?1.14:1.22,1.57,.87,coat)
   part(chest,0,-.18,0,woman?1.13:1.01,.62,.82,0x263646)
   part(chest,0,1.18,.33,1.25,1.34,.68,vest)
   part(chest,0,2.42,0,.49,.62,.49,skin)
   for(const s of sides){
    part(chest,s*.55,1.12,-.61,.51,1.23,.42,vest)
    if(vest!==coat)part(chest,s*.55,1.72,-.97,.27,.105,.07,0xffefd2)
    shoulder.set(s*1.1,1.86,0)
    const reach=dj?.54+.13*sin(4*time+s):work?.45*pull:0
    const strap=task==='strap'&&s===side?.84+.12*sin(clock):s===-side?check:0
    const wave=s===side?greet:0,adjust=s===side?brim:0
    const outward=.18+.08*s*shift+.11*strap+1.14*wave
    const forward=reach+.05*sin(clock*1.27+s)-.09*strap+1.89*adjust
    elbow.set(s*sin(outward),-cos(outward)*cos(forward),-cos(outward)*sin(forward))
    elbow.multiplyScalar(1.52).add(shoulder)
    // Flex toward the jacket strap, or reach down to the mixing desk.
    const bend=dj?1.43+.1*cos(3*time+s):work?.68+.54*pull:
      .35+.09*sin(clock*1.36+s)+1.86*strap+2.46*adjust+wave*(2.51+.1*cos(time*9))
    const inward=.33+.42*strap+.09*sin(clock+s)
    wrist.set(-s*sin(bend)*sin(inward),-cos(bend),-sin(bend)*cos(inward))
    if(wave)wrist.x+=wave*s*(.26+.24*sin(hornAge*10))
    wrist.setLength(1.43).add(elbow)
    if(adjust){
     // Bring the hand to the moving brim, bending the elbow outwards.
     wrist.lerp(centre.set(s*.64,3.55,-1.28),adjust)
     elbow.lerp(centre.set(s*1.37,2.12,-1.48),adjust)
    }
    limb(chest,shoulder,elbow,.42,coat)
    limb(chest,elbow,wrist,.35,coat)
    part(chest,elbow.x,elbow.y,elbow.z,.37,.37,.37,coat)
    part(chest,wrist.x,wrist.y,wrist.z,.31,.39,.34,work?0x29424d:skin)
   }
   part(chest,0,.37,-.08,1.26,.16,.99,navy)
   head.makeRotationFromEuler(angles.set(-.07-.31*check-.19*pull+.058*sin(clock*1.3),
    side*(.58*glance+.12*sin(clock*.81)),.055*cos(clock*.9)-.25*roll,'YXZ'))
   head.setPosition(0,3.11,-.06).premultiply(chest)
   part(head,0,0,0,.82,1,.83,skin)
   if(!woman&&i%3===0)part(head,0,-.55,-.16,.75,.52,.59,hair)
   for(const p of locks)part(head,p[0],p[1],p[2],p[3],p[4],p[5],hair)
   part(head,0,-.08,-.79,.15,.19,.18,skin)
   const sun=shades?smooth(.42,.86,weather.dusk.value):0
   const blink=1-.89*smooth(.995,1,cos(clock*1.46+.37*sin(clock*.81)))
   for(const s of sides){
    part(head,s*.31,.105,-.757,.093,.096*blink,.067,0x292326)
    part(head,s*.31,.29,-.722,.16,.044,.056,hair)
    part(head,s*.81,0,.01,dj?.3:.13,dj?.54:.23,dj?.53:.17,dj?0x65eced:skin)
    if(shades){
     // Retract the complete frame into the head as the sunlight fades.
     part(head,s*.355*sun,.11,-.81*sun,.36,.2,.095,navy)
     limb(head,shoulder.set(s*.64*sun,.14,-.76*sun),elbow.set(s*.82*sun,.16,0),.057,navy)
    }
   }
   if(shades)part(head,0,.12,-.86*sun,.24,.047,.05,navy)
   part(head,0,-.45,-.73,.17,woman?.055:.037,.047,0x864939)
   if(woman)for(const s of sides)part(head,s*.83,-.2,0,.073,.088,.071,0xebc583)
   if(kind===4){
    part(head,0,.73,0,.97,.54,.96,cap)
    part(head,0,.62,-.82,.9,.1,.84,cap)
    part(head,0,.86,-.88,.18,.14,.042,white)
   }else if(kind===1){
    // Ribbed watch cap and folded cuff.
    part(head,0,.87,.1,.95,.78,.96,cap)
    part(head,0,.58,0,1.02,.32,1.03,cap)
    part(head,0,.66,.01,1.025,.064,1.034,vest)
   }else if(kind===2){
    part(head,0,.86,0,.93,.54,.93,0xe0c492)
    part(head,0,.71,0,.96,.21,.96,cap)
    part(head,0,.61,0,1.47,.105,1.52,0xf2deae)
   }
  }
  mesh.count=n
  mesh.instanceMatrix.needsUpdate=true
  initial=false
 }
 pose(0)
 mesh.computeBoundingSphere()
 mesh.boundingSphere.radius+=3
 mesh.userData.pose=pose
 return mesh
}
