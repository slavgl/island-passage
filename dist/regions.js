// Shoreline midpoints in the compressed game map. Local +Z faces the sea.
// The fifth column is the permanent collection key used by earlier voyages.
// Last columns give bank elevation, scenery clearance, framing radius, eye and offshore focus.
const waterfronts=[
 [-6766,4156,'Fulford Village','village','Salt Spring studios',9,100,66,19,3],
 [-4692,5917,'Mahoi House','home','Salt Spring marina',12,105,48,21,2],
 [2829,149,'Otter Bay Marina','club','Pender boathouses',16,192,82,18,22],
 [1729,-1800,'Port Washington','store','Pender float homes',7,104,65,15,21],
 [1152,-4672,'Village Bay Boat Launch','launch','Mayne fishing wharf',5,70,42,7,2],
 [2277,-6060,'Miners Bay','lodge','Active Pass chandlery',10,110,74,18,36],
 [8611,5453,'Poets Cove','resort','South Pender landing',13,148,101,31,14],
 [-2389,4596,'Ruckle Heritage Farm','farm','Salt Spring pottery',14,142,85,26,2]
]
const headlands=[
 [13777,4040,'Brown Ridge','ridge','Saturna bluffs',51,144,104,64,36],
 [1883,-6896,'Galiano Bluffs','bluff','Moresby cliffs',79,203,139,53,34]
]
const landmarkSites=[...waterfronts,...headlands]
const landmarkNames=new Map(landmarkSites.map(s=>[s[4],s[2]]))
const landmarkKeys=new Map(landmarkSites.map(s=>[s[2],s[4]]))

function gradeLandmarks(vertices,faces){
 for(const [x,z,,style,,height,radius] of landmarkSites){
  const reach=style==='bluff'?312:style==='club'?285:radius
  for(const p of vertices){
   if(abs(p[0]-x)>reach+115||abs(p[2]-z)>reach+115)continue
   if(style==='bluff'&&p[2]>z+60)continue
   const k=1-smooth(reach,reach+115,Math.hypot(p[0]-x,p[2]-z))
   p[1]+=(height-p[1])*k
  }
 }
 // The first inland vertex may be hundreds of metres away. Subdivide
 // long edges crossing the building pads. Shared edges use one midpoint.
 const nearby=waterfronts.filter(([x,z])=>vertices.some(p=>abs(p[0]-x)<350&&abs(p[2]-z)<350))
 if(!nearby.length)return faces
 // Keep the coast rim collinear with the original cliff walls. Only
 // interior edges can be bent away from the source height interpolation.
 const cuts=new Map(),result=[],boundary=new Set()
 const edgeKey=(i,j)=>min(i,j)*1000000+max(i,j)
 for(const face of faces)for(let i=0;i<3;i++){
  const key=edgeKey(face[i],face[(i+1)%3])
  if(!boundary.delete(key))boundary.add(key)
 }
 function split(i,j,k){
  const edges=[[i,j,k],[j,k,i],[k,i,j]].map(([a,b,c])=>[a,b,c,
   (vertices[a][0]-vertices[b][0])**2+(vertices[a][2]-vertices[b][2])**2])
  for(const [i,j,k,len] of edges.sort((a,b)=>b[3]-a[3])){
   const a=vertices[i],b=vertices[j],dx=b[0]-a[0],dz=b[2]-a[2]
   if(len>25*25){
    const key=edgeKey(i,j)
    if(!cuts.has(key)){
     let cut=-1
     for(const [x,z,,style,,height,r] of nearby){
      const f=min(1,max(0,((x-a[0])*dx+(z-a[2])*dz)/len))
      if((a[0]+f*dx-x)**2+(a[2]+f*dz-z)**2>(r+42)**2)continue
      const m=a.map((v,n)=>(v+b[n])/2)
      const d=Math.hypot(m[0]-x,m[2]-z)
      const pad=style==='club'?157:r*.82
      if(!boundary.has(key))m[1]+=(height-m[1])*(1-smooth(pad,pad+56,d))
      m.dry=(a.dry+b.dry)*.5;m.shade=(a.shade+b.shade)*.5
      cut=vertices.push(m)-1
      if(boundary.has(key)){
       boundary.add(edgeKey(i,cut))
       boundary.add(edgeKey(cut,j))
      }
      break
     }
     cuts.set(key,cut)
    }
    const mid=cuts.get(key)
    if(mid>=0){split(i,mid,k);split(mid,j,k);return}
   }
  }
  result.push([i,j,k])
 }
 for(const face of faces)split(...face)
 return result
}
// Roberts Bank, separate from the ferry causeway. Quay midpoint near
// 49.0205 N, 123.151 W. Local +X runs NE, +Z faces the Strait.
const deltaPort={x:14576,z:-24474,angle:1.009,length:1110,depth:488,
 point(u,v){return [this.x+u*Math.cos(this.angle)+v*Math.sin(this.angle),this.z-u*Math.sin(this.angle)+v*Math.cos(this.angle)]},
 contains(x,z){
  const dx=x-this.x,dz=z-this.z
  const u=.533*dx-.846*dz,v=.846*dx+.533*dz
  return u>-610&&u<710&&v>-815&&v<90
 }}
function buildDeltaport(){
 const {angle,x,z}=deltaPort
 const yard=shipyard(),{tier,tube}=yard
 const {length,depth}=deltaPort
 obstacle(deltaPort.point(0,-depth/2),-angle,length,depth)
 tier(-9,19,length/2,-depth,0,0x656b6a)
 const paints=[0x843b30,0x39616a,0x385776,0xa65134,0xb5bcb4,0x36685d,0x9c3527]
 let seed=457
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<3;i++){
  const centre=(i-1)*370
  tier(10,.3,182,-39,-37,0xdbc788,0,centre)
  for(let j=-8;j<=8;j++){
   const u=centre+j*20
   tier(1,10,1.6,-.8,1.6,0x20292e,0,u)
   tier(10,1.6,1.8,-5,-2,0xe6b852,0,u)
  }
  for(let j=-4;j<=4;j++)for(let k=0;k<6;k++){
   if(rand()<.1)continue
   const u=centre+j*37,v=-69-42*k
   for(let l=0,n=2+Math.floor(rand()*4);l<n;l++){
    tier(10+l*3.1,3,12.2,v-13,v+13,paints[Math.floor(rand()*paints.length)],0,u)
   }
  }
  for(let j=-1;j<=1;j++){
   const u=centre+j*122
   tube([u,10,-319],[u,53,-319],.84,0x444e53)
   tier(53,2,5,-321,-317,0xbec6c4,0,u)
  }
 }
 for(let j=0;j<5;j++){
  const v=-350-13*j
  for(const s of [-1,1])tier(10,.35,546,v+s-.2,v+s+.2,0x292e32)
  for(let u=-510;u<460;u+=25)if(rand()<.72)tier(10.4,5.8,12,v-1.7,v+1.7,paints[Math.floor(rand()*paints.length)],0,u)
 }
 for(let i=-2;i<=2;i++){
  tier(10,12,65,-475,-437,0x98a0a0,0,i*188)
  tier(22,1,66,-476,-436,0xe0e1d6,0,i*188)
 }
 // Stagger office blocks, gate lanes and chassis between the working stacks.
 for(let i=0;i<3;i++){
  const u=-369+i*369
  for(const side of [-1,1])tier(10,.15,.21,-312,-39,0xe6dcbe,0,u+side*167)
  for(let j=0;j<6;j++){
   const a=u+162,v=-54-j*44
   if(rand()<.38)continue
   tier(10,1.5,1.61,v-9,v+8,0x34434a,0,a)
   tier(11.5,2.7,1.56,v-9,v-5,j%2?0xd8d3c0:0xb14f39,0,a)
   tier(11.5,2.5,1.48,v-4,v+8,paints[(j+2*i)%7],0,a)
  }
 }
 tier(22,13,29,-475,-437,0xc6c1b6,0,-376)
 for(const h of [24,28,32])tier(h,1.8,29,-437.2,-436.7,0x314857,0,-376)
 const lamps=shipyard()
 for(let i=-4;i<=4;i++){
  const u=i*123
  for(const s of [-1,1])lamps.tier(52.5,1.9,1.85,-317.1,-316,0xffdb95,0,u+s*2.5)
  lamps.tier(10,1,1.1,-3,0,0xffbf58,0,u)
 }
 const light=lamps.mesh()
 light.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})
 light.onBeforeRender=()=>{light.material.opacity=weather.night.value}
 const port=yard.mesh();port.add(light)
 port.position.set(x,0,z);port.rotation.y=angle;S.add(port)
 const berth=deltaPort.point(348,30),cargo=passageShip('Container ship')
 cargo.position.set(berth[0],0,berth[1]);cargo.rotation.y=angle-PI/2
 cargo.scale.setScalar(.78);S.add(cargo)
 obstacle(berth,-angle,322,54)
}
function coastalLocation(a,b){
 // Resolve half-metre rounding at the midpoint, without moving the shore.
 const edge=shores.find(([p,q])=>abs((p[0]+q[0])/2-a)<=.51&&abs((p[2]+q[2])/2-b)<=.51)
 return [0,2].map(i=>Math.round((edge[0][i]+edge[1][i])/2))
}
// Adapted from island and park references. Work in shoreline coordinates
// so that a change to the photo target cannot move a pier or its collision box.
function waterfront([a,b,name,style,,bank,,radius,eye,depth]){
 const site=coastalLocation(a,b)
 const scene=shoreScene(site,name,radius,eye,depth,1350),{body,angle}=scene
 scene.regional=true
 if(style==='club'){body.position.x-=99;scene.origin.copy(body.position)}
 const root=new T.Group()
 root.position.z=-depth
 body.add(root)
 const yard=shipyard(),{triangle,tier,tube}=yard,people=[],floats=[],tips=[],shadows=[]
 const cream=0xfff0cd,wood=0x88573b,beam=0x583828,green=0x235747,slate=0x354451,red=0xad3926,glass=0x203e4a
 const point=(x,z)=>[body.position.x+x*cos(angle)+(z-depth)*sin(angle),body.position.z-x*sin(angle)+(z-depth)*cos(angle)]
 const block=(x,z,w,d)=>obstacle(point(x,z),-angle,w,d)
 const ground=(x,z)=>{
  const [u,v]=point(x,z)
  const h=400-clearTerrain(new V(u,400,v),new V(u,0,v),'ground')
  return Number.isFinite(h)?h:bank
 }
 const box=(x,y,z,w,h,d,c)=>tier(y,h,w/2,z-d/2,z+d/2,c,0,x)
 function quad(a,b,c,d,color){triangle(a,b,c,color);triangle(a,c,d,color)}
 function sign(x,y,z,w,label,color){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=128
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=color;ctx.fillRect(0,0,768,128)
  ctx.strokeStyle=ctx.fillStyle='#ffefce';ctx.lineWidth=4;ctx.strokeRect(8,8,752,112)
  ctx.font='bold 86px Georgia';ctx.textAlign='center';ctx.fillText(label,384,93,706)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  const board=new T.Mesh(new T.PlaneGeometry(w,w/6),new T.MeshLambertMaterial({map}))
  board.material.polygonOffset=true
  board.material.polygonOffsetFactor=-2
  board.material.polygonOffsetUnits=-3
  board.position.set(x,y,z+.25);root.add(board)
 }
 function person(x,y,z,turn,coat,vest=0){
  people.push([x,y,z,turn,coat,vest,people.length%2?0xbc805d:0xe6ad81,people.length%2?0x402820:slate,'watch'])
 }
 function trees(coords){
  for(const [x,z] of coords){
   const y=ground(x,z)
   tips.push(...orchardTree(yard,x,y,z,x*.72))
   shadows.push([x,0,z,8,5,.44])
  }
 }
 function fence(x,z,count,step){
  for(let i=0;i<=count;i++){
   const u=x+step*i,y=ground(u,z)
   box(u,y-.8,z,.68,5,.64,wood)
   if(i)for(const h of [1.4,3.5])tube([u-step,ground(u-step,z)+h,z],[u,y+h,z],.29,wood,5)
  }
 }
 function roof(x,y,z,w,d,h,color,wall){
  for(const end of [-1,1]){
   const v=z+end*d/2
   triangle([x-w/2,y,v],[x,y+h,v],[x+w/2,y,v],wall)
   for(const s of [-1,1])tube([x,y+h+.2,v+end],[x+s*(w/2+1.4),y-.4,v+end],.52,cream,4)
  }
  for(const side of [-1,1]){
   const u=x+side*(w/2+1.4)
   quad([x,y+h,z-d/2-1],[u,y-.6,z-d/2-1],[u,y-.6,z+d/2+1],[x,y+h,z+d/2+1],color)
   for(let k=1;k<d+2;k+=2)tube([x,y+h,z-d/2-1+k],[u,y-.57,z-d/2-1+k],.104,color,4)
  }
 }
 function house(x,z,w,d,levels,wall,paint,roofColor,rise,label='',porch=true){
  const front=z+d/2,base=max(...[-1,0,1].flatMap(i=>[-1,1].map(j=>ground(x+i*w/2,z+j*d/2))))+1.4
  const top=base+levels*11
  localBlock(body,x,z-depth,w,d,top+rise)
  box(x,base-3,z,w,3,d,0x716860)
  box(x,base,z,w,top-base,d,wall)
  for(let h=base+1;h<top;h+=.97)box(x,h,front,w,.105,.14,wall)
  for(const s of [-1,1]){
   box(x+s*(w/2-.35),base,front,.78,top-base,.63,paint)
   for(let k=0;k<levels;k++)for(let j=-1;j<=1;j++){
    box(x+s*w/2,base+k*11+2.6,z+j*d*.31,.36,5.6,d*.19,cream)
    box(x+s*(w/2+.19),base+k*11+3,z+j*d*.31,.09,4.8,d*.16,glass)
   }
  }
  const n=max(1,Math.floor(w/16)),step=w/(2*n+1)
  for(let k=0;k<levels;k++){
   for(let j=-n;j<=n;j++){
    const u=x+step*j,y=base+k*11,door=!j&&!k,span=door?4.6:step*.6
    box(u,y+(door?0:2),front+.18,span+1,door?8.8:6.7,.55,paint)
    box(u,y+(door?0:2.52),front+.5,span,door?8.3:5.7,.21,door?green:glass)
    if(door)box(u,y+4,front+.66,3.4,3.6,.16,glass)
    else{
     box(u,y+2.5,front+.66,.25,5.7,.24,cream)
     box(u,y+5.5,front+.66,span,.27,.26,cream)
     box(u,y+1.8,front+.56,span+1.4,.44,1.18,cream)
    }
   }
  }
  roof(x,top,z,w,d,rise,roofColor,wall)
  if(label)sign(x,top+rise*.32,front,min(w*.63,rise*2.4),label,paint)
  else{
   box(x,top+.8,front,w*.15,rise*.39,.64,paint)
   box(x,top+1.25,front+.42,w*.12,rise*.31,.2,glass)
  }
  box(x+w*.31,top,z-3,2.7,rise*.75,3.2,0x904e36)
  if(porch){
   box(x,base-1,front+3,w+2,1,7,wood)
   quad([x-w/2,base+10.8,front],[x+w/2,base+10.8,front],[x+w/2,base+9,front+7],[x-w/2,base+9,front+7],roofColor)
   box(x,base+8.47,front+6.93,w,.74,.66,paint)
   for(let i=0;i<=5;i++)box(x+(w-2)*(i/5-.5),base,front+6,.54,9,.55,paint)
   for(const s of [-1,1]){
    const u=x+s*(w/4+2)
    box(u,base+3.1,front+6,w/2-4,.41,.52,paint)
    for(let j=4;j<w/2;j+=1.51)box(x+s*j,base,front+6,.24,3.1,.24,paint)
   }
   for(let i=0;i<4;i++)box(x,base-3.4,front+7+i,7,3-i*.68,1.09,wood)
  }
  shadows.push([x,0,z,w*.61,d*.66,.55,0,1])
  return base
 }

 function pier(x,z,w,d,h=3){
  // The joists stop below the boards. Never draw two deck faces at h.
  box(x,h-1.6,z,w,1.04,d,beam)
  const boards=Math.ceil(d/1.6),pitch=d/boards
  for(let i=0;i<boards;i++){
   const v=z-d/2+i*pitch
   tier(h-.56,.56,w/2+.19,v,v+pitch-.035,[0xac8461,0xa47c59,0xb08762,0xa9815e][i%4],0,x)
  }
  if(z+d/2>0)block(x,z,w,d)
  for(const side of [-1,1]){
   const n=Math.ceil(d/15)
   for(let i=0;i<=n;i++){
    const u=x+side*(w/2+.44),v=z+d*(i/n-.5)
    tube([u,-4,v],[u,h+2,v],.57,beam,8)
    tube([u,h+2,v],[u,h+2.42,v],.61,cream,8)
   }
  }
 }
 function ramp(x,z,h,end,bottom,w,color,rail=true){
  const v=(u,f,offset)=>[x+u,h+(bottom-h)*f+offset,z+(end-z)*f]
  if(rail){
   // Divide the exact drop into equal risers. The float forms the last
   // tread, so neither landing needs to overlap the staircase.
   const risers=Math.ceil((h-bottom)/.74),count=risers-1
   const run=(end-z)/count,rise=(h-bottom)/risers
   for(let i=0;i<count;i++){
    const y=h-rise*(i+1),back=z+i*run,front=z+(i+1)*run
    tier(y-rise-.21,rise+.21,w/2,back,front,i%2?0xaf865e:0xa77c55,0,x)
    // Vertical fascia catches the shadow under the nosing.
    box(x,y-.26,front+.022,w,.26,.07,0x654531)
   }
   for(const u of [-w/2,w/2]){
    const a=v(u,0,0),b=v(u,1,0)
    quad(a,b,v(u,1,-1.24),v(u,0,-1.24),color)
    tube(a,b,.24,color)
    for(const height of [1.59,3.34])tube(v(u,0,height),v(u,1,height),height>2?.21:.105,cream,8)
    const posts=Math.ceil((end-z)/5)
    for(let j=0;j<=posts;j++)tube(v(u,j/posts,-.37),v(u,j/posts,3.34),.16,cream)
   }
  }else{
   // The public launch is a continuous ribbed slipway.
   quad(v(-w/2,0,0),v(w/2,0,0),v(w/2,1,0),v(-w/2,1,0),color)
   for(const side of [-w/2,w/2])tube(v(side,0,0),v(side,1,0),.42,color)
   const n=Math.ceil(end-z)
   for(let i=1;i<n;i++)tube(v(-w/2,i/n,0),v(w/2,i/n,0),.089,slate)
  }
  if(end>0)block(x,max(0,z)/2+end/2,w,end-max(0,z))
 }
 function berth(x,z,sail,hullColor){
  const kit=shipyard(),{tube,tier,triangle}=kit
  const ring=(y,k)=>[[-4,-14],[-6,-7],[-5.8,2],[-4,9],[0,14],[4,9],[5.8,2],[6,-7],[4,-14]].map(([u,v])=>[u*k,y+max(0,v-2)*.106,v])
  kit.bridge(ring(-2,.69),ring(3,1),hullColor)
  kit.bridge(ring(3,1),ring(4,1),cream);kit.cap(ring(4,1),wood)
  tier(4,1.68,4,-9,3,cream,.34)
  tier(5.68,2.68,3.66,-8,1,glass,.44)
  tier(8.36,.66,4.12,-9,2,cream)
  for(const s of [-1,1]){
   for(const v of [-7,-3,0])tube([s*3.67,5.67,v],[s*3.27,8.36,v],.21,cream)
   tube([s*4,5,8],[0,6.9,14],.15,cream)
   for(const v of [-7,0])tube([s*6,1.36,v],[s*6,3.96,v],.66,cream)
  }
  const h=sail?39+sin(x)*6:15
  tube([0,4,0],[0,h,0],.34,cream)
  if(sail){
   for(const v of [-13,13])tube([0,4,v],[0,h-2,0],.128,slate)
   triangle([0,h,0],[0,h-3,0],[5,h-2,0],red)
   tube([0,12,0],[0,12,-12],.79,cream)
  }else tube([-4,14,0],[4,14,0],.34,cream)
  const craft=kit.mesh()
  craft.position.set(x,0,z);root.add(craft);floats.push(craft);block(x,z,12,29)
 }
 if(style==='village'){
  const y=house(-12,-23,41,26,1,red,cream,slate,14)
  sign(-12,y+15,-9.45,21,'ROCK SALT','#822f22')
  house(29,-22,35,24,1,0xccaf74,green,0x4c6055,11,'MERCANTILE')
  house(-46,-28,22,23,1,0x497d83,cream,slate,8)
  pier(-10,-1,56,14,y)
  for(const u of [-29,-18,-5,7]){
   porchCoffee(yard,u,y,.8)
   deckChair(yard,u-3,y,-1,green)
   garden(yard,u,y,4,3.7)
  }
  person(-11,y,1,1,green);person(-8,y,2,-1,red)
  trees([[51,-13],[-41,-6],[18,-44]])
 }else if(style==='home'||style==='farm'){
  const farm=style==='farm',x=farm?18:0
  const y=house(x,-37,32,32,farm?2:1,farm?red:0xfff9e8,farm?cream:green,farm?slate:0x829397,farm?17:12)
  if(farm){
   const by=house(-38,-49,36,38,1,0x894431,cream,0x575450,14,'',false)
   box(-38,by,-29,34,11,1,0x953e2b)
   for(const u of [-43,-33]){
    box(u,by,-28.35,9.8,10.6,.5,0x713426)
    for(const s of [-1,1]){
     tube([u-4.8*s,by,-28],[u+4.8*s,by+10,-28],.27,cream,4)
     box(u+4.7*s,by,-28,.36,10.6,.45,cream)
    }
   }
   house(43,-41,18,24,1,red,cream,slate,9)
   // Projecting bay and fretwork on the farmhouse.
   box(10,y,-19,10,21,6,red)
   roof(10,y+21,-19,10,6,9,slate,red)
   for(const h of [y+2,y+13]){
    box(10,h,-15.86,8,7,.4,cream)
    for(const j of [-1,0,1])box(10+2.5*j,h+.6,-15.56,2,5.8,.23,glass)
   }
   fence(-63,-4,6,10);fence(29,-6,4,9)
   pastureAnimals({ground,kind:'sheep',dir:1,x:a,angle},root,[[-51,-18],[-39,-13],[-29,-16],[-24,-10],[-15,-21]])
   trees([[-65,-30],[57,-16],[44,-11],[-8,-24],[-11,-43]])
  }else{
   trees([[-27,-14],[-36,-28],[24,-25],[35,-18],[27,-8],[-21,-40]])
   fence(-38,-6,3,9)
   for(let j=0;j<11;j++)box(2*sin(j*.38),ground(0,j-11)-.29,j-11,5,.48,1.32,0xc6ab81)
   pier(14,6,7,20,bank+.6)
   ramp(14,16,bank+.6,39,2,6,wood)
   pier(14,44,14,10,2)
  }
 }else if(style==='launch'){
  ramp(0,-20,bank+.42,1,bank+.39,17,0x9a9488,false)
  ramp(0,1,bank+.39,28,-3,17,0x9a9488,false)
  kayakRack(yard,-19,ground(-19,-19),-19,0xde4826)
  kayakRack(yard,-19,ground(-19,-12),-12,0xfaa428)
  const y=ground(18,-16)
  const cart=shipyard()
  tender(cart,0,0)
  const skiff=cart.mesh();skiff.position.set(18,y+2,-16);root.add(skiff)
  for(const s of [-1,1]){
   tube([18+s*3,y+1,-16],[18+s*4,y+1,-16],1.21,slate,10)
   tube([18+s*3,y+1.6,-19],[18,y+1.6,-30],.31,slate)
   tube([s*10,bank-2,-1],[s*10,bank+4,-1],.55,wood)
  }
  person(12,y,-14,1,slate,0xf99226);person(-12,bank,-7,-1,red,0xf7bd38)
  fence(-39,-21,3,8);trees([[29,-22],[-32,-12]])

 }else if(style==='store'||style==='lodge'){
  const lodge=style==='lodge',length=lodge?84:36,h=bank+1
  house(lodge?-22:7,-27,lodge?49:36,29,lodge?2:1,0xf4e9d5,green,slate,lodge?12:14,lodge?'SPRINGWATER':'GENERAL STORE')
  house(lodge?29:-29,-22,19,19,1,lodge?0x69868b:red,cream,slate,8)
  if(lodge){
   // Upper gallery facing Active Pass.
   box(-22,bank+12,-11,50,.86,6,wood)
   for(const y of [bank+15,bank+21])box(-22,y,-8,50,.57,.47,cream)
   for(let j=-46;j<=2;j+=2)box(j,bank+12,-8,.31,j%8===0?9:3,.3,cream)
  }
  pier(0,length/2-2,9,length+4,h)
  pier(0,length+4.5,21,9,h)
  for(const s of [-1,1]){
   tube([s*4,h+2,-2],[s*4,h+2,length],.25,cream)
   ramp(s*8,length+9,h,length+31,2,5,slate)
   pier(s*20,length+34,31,6,2)
   box(s*20,2,length+36.8,30,.24,.44,0xffca39)
   pier(s*38,length+19,5,36,2)
   berth(s*48,length+18,false,s>0?red:green)
  }
  person(2,h,length-5,2,red);person(-2,h,length+3,0,slate)
  trees([[46,-19],[-51,-17],[34,-8]])
 }else if(style==='club'||style==='resort'){
  const hotel=style==='resort',h=bank+1
  if(hotel){
   for(const side of [-1,1]){
    house(side*46,-47,40,36,2,0xa8643f,beam,0x455043,13)
    house(side*26,-64,27,33,3,0xb97649,beam,slate,13)
   }
   const y=house(0,-42,44,35,3,0xb57953,beam,0x464342,16,'POETS COVE')
   for(const j of [-1,0,1]){
    const u=j*14
    box(u,y,-22,3.4,33,3.4,0x77685c)
    for(const v of [y+11,y+22]){
     box(u,v,-21,14,.72,7,beam)
     box(u,v+3,-17.6,14,.4,.4,wood)
     for(let i=-6;i<=6;i+=2)box(u+i,v,-17.6,.19,3,.19,slate)
    }
   }
   box(37,bank,-11,27,.38,15,cream);box(37,bank+.4,-11,25,.15,13,0x40babb)
   for(const u of [-47,-35,-23]){
    tube([u,bank,-10],[u,bank+9,-10],.18,beam)
    const rim=i=>[u+5*cos(PI*i/4),bank+8,-10+5*sin(PI*i/4)]
    for(let i=0;i<8;i++)triangle(rim(i),rim(i+1),[u,bank+10,-10],i%2?cream:0xb75028)
    deckChair(yard,u,bank,-9,cream)
   }
  }else{
   house(-23,-26,37,24,1,0x496980,cream,0x8b4333,12,'')
   pier(18,-3,39,19,h)
   sign(18,h-2,6.53,21,'OTTER BAY','#274452')
   for(let j=0;j<5;j++){
    const u=j*8+2
    tube([u,h,-7],[u,h+21,-7],.24,cream)
    box(u+3,h+16,-7,6,4,.14,[red,cream,0x2874aa,0xf5b52f,red][j])
    garden(yard,u,h,4,3)
   }
  }
  trees([[-57,-11],[59,-12],[66,-24]])
  ramp(0,0,h,32,2.6,6,wood)
  pier(0,36,hotel?156:124,8,2.6)
  for(const s of [-1,1]){
   for(let j=0;j<(hotel?3:2);j++){
    const u=s*(15+26*j)
    pier(u,56,4,32,2.6)
    berth(u-s*9,56,j!==1||hotel,j===0?green:j===1?slate:red)
   }
  }
  if(!hotel)pier(-60,57,7,34,4)
  person(-4,2.6,36,1,red);person(5,2.6,36,-1,green)
 }else{
  landmarkCliff(style,bank,root,a,angle)
 }
 if(tips.length)root.add(fruitBoughs(tips))
 if(shadows.length)contactPads(root,shadows,ground)
 if(style!=='ridge'&&style!=='bluff'){
  const buildings=yard.mesh()
  lightWindows(buildings.geometry,buildings.material,true)
  root.add(buildings)
 }
 const visitors=people.length?crewRig(people):null
 if(visitors)root.add(visitors)
 scene.animate=(time=t)=>{
  visitors?.userData.pose(time)
  for(const craft of floats){
   const [u,v]=point(craft.position.x,craft.position.z)
   const wave=seaLevel(u,v,time)
   craft.position.y=.4*wave+.12*sin(time*1.35+u)
   craft.rotation.z=.023*sin(time+u)+wave*.018
   craft.rotation.x=.013*cos(time*.77+v)
  }
 }
}

function landmarkCliff(style,bank,root,a,angle){
 const ridge=style==='ridge',width=ridge?116:198
 const {triangle,mesh,bridge,cap}=shipyard()
 const crest=x=>bank+(1-smooth(width*.55,width,abs(x)))*(ridge?25+13*sin(x*.029):14+7*cos(x*.043)+2*sin(x*.19))
 const lip=x=>ridge?7:14+4*sin(x*.12)
 const slope=(x,z)=>bank+(crest(x)-bank)*smooth(-82,lip(x),z)
 const grass=ridge?0xb3a15a:0x686f3b
 let last
 for(let i=-96;i<=96;i++){
  const x=width*i/96,y=crest(x),column=[]
  for(let j=0;j<=42;j++){
   const f=j/42,v=y*f-3*(1-f),bend=sin(.06*x)+.52*sin(.14*x)+.65*cos(.31*x)
   const strata=sin(j*1.77)+.47*sin(j*4.2)
   const h=v+sin(PI*f)*(bend*1.75+x*.017)
   const groove=sin(.16*x+v*.042)+.55*sin(.34*x-v*.037)
   const taper=1-smooth(width*.72,width,abs(x))
   const depth=-12+taper*(12+lip(x)+(1-f)*(ridge?6:11)+sin(PI*f)*(strata*1.1+groove*4))
   column.push([x,h,depth])
  }
  for(let k=1;k<=18;k++){
   const z=lip(x)-(lip(x)+87)*k/18
   column.push([x,slope(x,z)-smooth(-80,-87,z)*2,z])
  }
  if(last)for(let j=0;j<column.length-1;j++){
   const p=last[j],q=column[j],r=column[j+1],v=last[j+1],tint=j<42?0:grass
   triangle(p,q,r,tint);triangle(p,r,v,tint)
  }
  last=column
 }
 // Unequal tilted blocks fracture the outcrop across the bedding.
 let seed=729
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<230;i++){
  const x=width*(rand()-.5)*1.85,h=crest(x),f=rand()**1.36
  const w=5+rand()*17,d=4+rand()*11,high=4+rand()*22
  const y=f*h-4,z=lip(x)+(1-f)*8-6-23*smooth(width*.72,width,abs(x))
  const tilt=.34*(rand()-.5)
  const rim=Array.from({length:8},(_,j)=>{
   const t=(j+rand()*.53)*PI/4
   return [w*cos(t),d*sin(t),rand()*high*.31]
  })
  const ring=(k,r)=>rim.map(([u,v,q])=>[x+u*r+k*3,min(crest(x+u*r)-1,y+high*k+u*tilt+q),z+r*v-k*2])
  const top=ring(1,.69),middle=ring(.61,1)
  bridge(ring(-.48,.86),middle,0)
  bridge(middle,top,0)
  cap(top,0)
 }
 // Reuse the coast material for mineral seams, lichen, the wet line and
 // storm haze. Mark the top separately for wind-dried grass above the rock.
 const cliff=mesh(),g=cliff.geometry,n=g.attributes.position.count
 const turf=new Float32Array(n).fill(-1),climate=new Float32Array(n*2)
 for(let j=0;j<n;j++){
  if(g.attributes.color.getY(j)>0){
   turf[j]=0
   climate[2*j]=ridge?.93:.56
  }
 }
 g.setAttribute('village',new T.BufferAttribute(turf,1))
 g.setAttribute('habitat',new T.BufferAttribute(climate,2))
 g.setAttribute('shoreType',new T.BufferAttribute(new Float32Array(n),1))
 cliff.material=ground
 root.add(cliff)
 const grove=shipyard()
 for(let i=0;i<(ridge?10:56);i++){
  const x=width*.91*sin(i*4.32),z=-18-31*(.5+.5*cos(i*2.31)),y=slope(x,z),height=13+10*cos(i*5.2)
  grove.tube([x,y-2,z],[x+2,y+height,z],.5,0x513927)
  for(let k=1;k<6;k++){
   const top=[x+2,y+height*(.38+k*.14),z]
   const rim=j=>[x+2+(7-k)*cos(j*PI/4),top[1]-height*.39+sin(j),z+(7-k)*sin(j*PI/4)]
   for(let j=0;j<8;j++)grove.triangle(rim(j),rim(j+1),top,k%2?0x294d38:0x365538)
  }
 }
 if(ridge)pastureAnimals({kind:'goat',ground:slope,dir:1,angle,x:a},root,[[-25,-3],[-13,2],[3,-3],[17,3],[29,0]])
 root.add(grove.mesh())
}

// All dimensions below are local to the vessel. The tow and hull share
// one course and one collision envelope including the taut towline.
function tugAndBoom(){
 const group=new T.Group(),{tier,tube,bridge,cap,mesh,door}=shipyard()
 const deck=0x293735,orange=0xe26d31,paint=0xffedda,ink=0x182331
 const outline=(y,w)=>[[-w,y,-91],[-w,y,-148],[-w*.67,y,-161],[0,y,-166],[w*.67,y,-161],[w,y,-148],[w,y,-91]]
 const top=outline(10,16)
 bridge(outline(-3,13),top,0x172632,hullCode("steel",12));cap(hullCurve(top),deck)
 bridge(top,outline(12,16),orange,hullCode("steel",12))
 tier(10,10,12,-149,-117,paint)
 tier(20,2,14,-151,-115,orange)
 tier(22,8,10,-145,-124,0x203e4a,1)
 tier(30,2,12,-147,-122,paint)
 tube([0,31,-135],[0,48,-135],.65,paint)
 tube([-6,42,-135],[6,42,-135],.52,paint)
 const line=0xb79867,steel=0x839194,brass=0xe6ad51
 bridge(outline(1,14.15),outline(2.4,14.63),0xb34a32,hullCode("steel",12))
 bridge(outline(8.8,15.94),outline(9.6,16.15),0xeccba1,hullCode("steel",12))
 tier(31.95,.48,12,-147,-122,orange)
 railLights(group,tube,11.3,32.43,-145.8,1.18)
 for(let x of [-5,0,5]){
  tube([x,22,-145],[x,30,-144],.43,paint)
  tube([x,22,-124],[x,30,-125],.43,paint)
 }
 // Towing winch, rails and rubber tyres on short chains.
 tube([-6,14,-104],[6,14,-104],2.6,steel,12)
 for(let x=-4;x<=4;x++)tube([x,14,-104],[x+.83,14,-104],3,line,10)
 for(let s of [-1,1]){
  tier(10,7,1,-108,-100,orange,0,s*5.5)
  tube([s*9,11,-112],[s*9,31,-108],2.7,orange,12)
  tube([s*9,27,-108.8],[s*9,29,-108.4],2.77,paint,12)
  tube([s*9,31,-108],[s*9,35,-107],2.74,ink,12)
  tube([s*9,35,-107],[s*9,35.12,-106.98],2.1,0x090f14,12)
  tube([s*8,32,-128],[s*9,44,-127],.16,steel)
  tube([s*6,42,-135],[s*6,43.5,-135],.46,brass)
  for(let j=0;j<5;j++){
   const z=-101-j*11,h=6+.6*sin(j*7)
   tube([s*15.95,12,z],[s*17,h+3,z],.28,steel)
   const tyre=i=>[s*17.15,h+3.28*cos(i*PI/7),z+3.28*sin(i*PI/7)]
   for(let k=0;k<14;k++)tube(tyre(k),tyre(k+1),1.04,0x10171a,5)
  }
  for(let z of [-144,-137,-130,-124])tube([s*10,22,z],[s*9,30,z],.48,paint)
  for(let z of [-143,-136,-129]){
   tier(14,4,.25,z-2.65,z+2.65,ink,0,12*s)
   tier(14.4,3.2,.26,z-2.27,z+2.27,0x53818a,0,12.03*s)
  }
  door(s*12,10,-121,s,8.6,"steel")
  for(let y of [15.4,17.2,23.7,25.4]){
   const x=y<20?15.7:13.42
   tube([s*x,y,-149],[s*x,y,-116],.19,paint)
  }
  for(let j=0;j<6;j++){
   const z=-149+j*6.6
   tube([s*15.7,11,z],[s*15.7,17.2,z],.2,paint)
   tube([s*13.42,22,z],[s*13.42,25.4,z],.2,paint)
  }
  tube([s*5,10,-96],[s*5,15,-96],1.1,ink)
  tube([s*5,14,-96],[s*5,8,-79],.57,line)
  tube([s*5,8,-79],[0,4,-53],.53,line)
  tube([0,4,-53],[s*21,2,-22],.48,line)
 }
 // Three bands of timber. Vary the freeboard, bark and exposed heartwood.
 for(let row=0;row<3;row++){
  const z=-23+row*62
  for(let i=-6;i<=6;i++){
   const d=sin(i*39+row*4),x=i*3.46+.15*d
   const y=.9+.46*cos(i*71+row),r=1.54+.18*d
   const start=z+2.6+d,end=z+57.5-1.27*d
   tube([x,y,start],[x,y,end],r,[0x80502f,0x523728,0xaf794d,0x855735,0x634a39][(i+6+row*3)%5],9)
   for(let side of [-1,1]){
    const k=side<0?start:end
    tube([x,y,k],[x,y,k+side*.12],r*.86,0xe1b674,8)
    tube([x+side*.12,y,k+side*.12],[x+side*.12,y,k+side*.16],r*.52,0xbf8352)
    tube([x+side*r*.52,y+r*.78,start+3],[x+side*r*.53,y+r*.8,end-3],.15,side>0?0x493326:0xb48459,4)
   }
   if((i+row)%3===0){
    const k=z+29+d*16
    tube([x,y+r*.5,k],[x+.9,y+r+1.11,k+1],.51,0x624026)
   }
  }
  for(let l of [z,z+60])tube([-24,1.3,l],[24,1.3,l],1.45,0xd09758)
  for(let s of [-1,1]){
   tube([s*23,1.6,z],[s*23,1.6,z+60],1.23,0x5e4429)
   for(let k of [z+1,z+59]){
    tube([s*22.85,1.55,k-1],[s*22.85,1.55,k+1],1.65,steel)
    tube([s*23,2,k],[s*23,5.5,k],.68,orange)
    tube([s*23,5.5,k],[s*23,6.4,k],.7,paint)
   }
  }
  for(let k of [z+11,z+48]){
   tube([-23,2.7,k],[23,2.7,k],.29,ink)
   tube([-23,3,k],[23,3,k],.19,line)
  }
 }
 group.add(deckCrew(false,'tug'))
 for(const s of [-1,1])deckHardware({tier,tube},s*13.75,10,-110,1.5)
 const hull=mesh();marineWindows(hull.geometry,hull.material);group.add(hull)
 fleetFittings(group,"Tug and log boom")
 // The tug and deck crew pitch together. Let the long timber raft flex
 // across successive crests and blend the change through the tow line.
 const windows=hull.material.onBeforeCompile
 hull.material.onBeforeCompile=shader=>{
  windows(shader)
  Object.assign(shader.uniforms,seaUniforms)
  shader.vertexShader=swellShader+shader.vertexShader.replace('#include <project_vertex>',`
   if(position.z> -91.){
    vec3 world=(modelMatrix*vec4(transformed,1.)).xyz;
    transformed.y+=smoothstep(-91.,-23.,position.z)*(position.y+surfaceAt(world.xz).z-world.y)/modelMatrix[1].y;
   }
   #include <project_vertex>`)
 }
 return group
}
function tallShip(){
 const group=new T.Group(),{tier,tube,bridge,cap,triangle,canvasPanel,mesh,door}=shipyard()
 const wood=0x623723,brass=0xc99751,canvas=0xffefca
 function hull(y,k){
  return [[-10,49],[-14,25],[-14,-22],[-9,-44],[0,-64],[9,-44],[14,-22],[14,25],[10,49]].map(([a,b])=>[a*k,y+.0012*b*b,b*k])
 }
 const navy=0x122d39,rope=0x594332,oak=0xad6938,ivory=0xffedc6
 // Sheer, boot stripe, rubbing strakes and open rail with turned posts.
 let last=hull(-7,.74)
 for(const [y,w,c] of [[-.1,.9,0x8f3822],[.65,.92,ivory],[5,1,navy],[5.66,1.012,brass],[7,1,navy],[7.45,1.02,wood]]){
  const next=hull(y,w)
  // Keep the lettering on the flat centre of the raked transom,
  // between the ivory stripe and the brass trim.
  if(y===5)group.userData.transom=[hullCurve(last)[0],hullCurve(next)[0]]
  bridge(last,next,c,hullCode("wood",7.45));last=next
 }
 cap(hullCurve(last),oak,1.04)
 for(let i=0;i<last.length;i++){
  const A=last[i],B=last[(i+1)%last.length]
  function rail(f,h){return A.map((v,k)=>v+(B[k]-v)*f+(k===1?h:0))}
  for(let y of [1.4,3])tube(rail(0,y),rail(1,y),y===3?.32:.13,y===3?wood:brass)
  const n=Math.ceil(Math.hypot(A[0]-B[0],A[2]-B[2])/6)
  for(let j=0;j<n;j++)tube(rail(j/n,0),rail(j/n,3),.19,ivory,4)
 }
 // The forward stanchions carry the lanterns above the rising sheer.
 const [beam,deckY,bowZ]=last[5]
 railLights(group,tube,beam,deckY+3.22,bowZ,1.16)
 tier(8,5.5,8,25,44,wood)
 door(0,8,25,"bow",5.45,"wood")
 tier(13.5,.88,8.8,24,45,ivory)
 tier(14.38,.5,7,26,43,oak,0,0,1.04)
 tier(7.5,2,5,-20,-4,wood)
 for(const side of [-1,1]){
  for(let j=0;j<4;j++){
   const v=26+j*4.5
   tier(10,2.8,.22,v,v+3.4,brass,0,side*8)
   tier(10.4,2,.24,v+.35,v+3,navy,0,side*8.1)
   tier(8.72,.94,2,-19+j*3.7,-16+j*3.7,brass,0,side*2.4)
  }
  for(let j=-20;j<=23;j+=7){
   let x=13.64*side,y=3+.0012*j*j
   tube([x-.6*side,y,j],[x+.42*side,y,j],1.03,brass,10)
   tube([x+.42*side,y,j],[x+.5*side,y,j],.73,0x101d26,10)
  }
  tube([side*9,10,-43],[0,16,-85],.19,rope)
  tube([side*6,10,47],[0,83,11],.16,rope)
 }
 tube([0,8,-35],[0,16,-85],.96,oak)
 tube([0,16,-85],[0,1,-55],.24,rope)
 // Broadseamed gaff sails with a curved foot, reef points and topsails.
 for(const [z,h,w] of [[-26,73,33],[11,85,39]]){
  tube([0,6,z],[0,h,z],1.02,oak,8)
  for(let y of [13,16,h-22,h-17,h-5])tube([0,y,z],[0,y+.88,z],1.14,brass)
  tube([-6,h-21,z],[6,h-21,z],.4,oak)
  for(const side of [-1,1]){
   const stay=(k,f)=>[side*(12.7-12*f),9+f*(h-29),z+(1-f)*k]
   for(let k of [-2,2,6])tube(stay(k,0),stay(k,1),.2,rope)
   for(let j=1;j<15;j++)tube(stay(-2,j/20),stay(6,j/20),.115,rope,4)
   tube([side*12,9,z+4],[side*6,h-21,z],.18,rope)
   tube([side*6,h-21,z],[0,h-3,z],.18,rope)
  }
  const panel=(u,v)=>[u*(13-3*v)+(5+1.5*sin(v*PI))*sin(u*PI),17+u+v*(h-34+9*u)-1.1*sin(u*PI),z+u*w*(1-.32*v)]
  tube(panel(0,0),panel(1,0),.8,oak)
  tube(panel(0,1),panel(1,1),.71,oak)
  tube(panel(1,1),[0,h-2,z],.25,rope)
  canvasPanel([0,h-3,z],[1,h-15,z],[9,h-6,z+w*.61],z>0?0xc57240:ivory)
  for(let j=0;j<10;j++){
   for(let k=0;k<4;k++){
    const a=j/10,b=(j+1)/10,c=k/4,d=(k+1)/4
    const A=panel(a,c),B=panel(b,c),C=panel(b,d),D=panel(a,d)
    const cloth=j%2?0xf4deb6:canvas
    canvasPanel(A,B,C,cloth);canvasPanel(A,C,D,cloth)
    if(k===1||j===9)tube(A,B,.11,0xcbaa7d,4)
    if(k===1)tube(A,[A[0]+.3,A[1]-1.32,A[2]+.35],.14,wood,4)
   }
  }
  triangle([0,h,z],[0,h-4,z],[2,h-2,z+13],0xbe3229)
 }
 tube([0,70,-26],[0,84,11],.18,rope)
 for(const [start,end,h,col] of [[-83,-60,70,0xbe5533],[-57,-29,51,canvas]]){
  let tip=[0,h,-26],foot=[0,16,start]
  tube(foot,tip,.24,rope)
  for(let j=0;j<8;j++){
   const edge=f=>[6*sin(PI*f),16+f*2,start+(end-start)*f]
   canvasPanel(edge(j/8),edge((j+1)/8),tip,col)
  }
 }
 const surface=deckSurface(hullCurve(last))
 contactPads(group,[[0,0,-26,2.75,2.75,.64],[0,0,11,2.75,2.75,.64],
  [0,0,-12,6.51,9.5,.46,0,.8],[0,0,34.5,9.5,11,.5,0,.83]],surface)
 const crew=deckCrew(true,'schooner',(x,z,y)=>max(surface(x,z,y),abs(x)<=5&&z< -4&&z> -20?9.5:0))
 for(const s of [-1,1])for(const z of [-15,18])deckHardware({tier,tube},s*12,7.45+.0012*z*z,z,1.03)
 const schooner=mesh()
 marineWindows(schooner.geometry,schooner.material)
 windMotion(schooner.material,"gaff")
 schooner.material.customProgramCacheKey=()=>"gaffHull"
 fleetFittings(group,"Vintage schooner")
 bindLivery(group,schooner,liveries.schooner)
 group.add(schooner,crew)
 // On festival sailings the schooner is dressed from bowsprit to stern.
 const flags=shipyard(),silks=[0xcb493a,ivory,0xeeb94e,0x3b708c]
 for(const [y,z,h,v,n] of [[16,-85,73,-26,13],[73,-26,85,11,7],[85,11,11,49,14]]){
  const point=f=>[0,y+f*(h-y)-3*sin(PI*f),z+f*(v-z)]
  for(let j=0;j<n;j++){
   const a=point(j/n),b=point((j+1)/n),c=point((j+.72)/n)
   flags.tube(a,b,.105,rope,4)
   flags.triangle(a,c,[5.3,c[1]-2,c[2]+1.7],silks[(j+n)%4])
  }
 }
 const pennants=group.userData.pennants=flags.mesh()
 windMotion(pennants.material,'gaff')
 pennants.visible=false;group.add(pennants)
 return group
}
function fishingGear(body){
 const davit=shipyard()
 davit.tube([0,29,29],[0,32,42],.48,0xe5922b)
 davit.tube([-.47,32,42],[.47,32,42],.93,0x293541,10)
 davit.tube([0,32.72,42],[0,28.6,19],.13,0xbdab88)
 const {tube,mesh}=shipyard()
 for(let i=-4;i<=4;i++){
  const a=i*.86
  tube([a,0,-3.4],[a,0,3.4],.105,0xceb07e,4)
  tube([-3.4,0,a],[3.4,0,a],.105,0xceb07e,4)
  if(abs(i)===4)for(let s of [-1,1]){
   tube([a,0,s*3.4],[0,7,0],.19,0xc09f70)
   tube([a,0,s*3.4],[a,-3.6,s*3.4],.24,0x404735)
  }
  tube([a,-3.6,-3.4],[a,-3.6,3.4],.18,0x35473d,4)
 }
 for(const side of [-1,1]){
  for(let i=1;i<4;i++){
   const y=-.9*i
   tube([3.4*side,y,-3.4],[3.4*side,y,3.4],.093,0x596360,4)
   tube([-3.4,y,3.4*side],[3.4,y,3.4*side],.093,0x596360,4)
  }
  for(let i=-2;i<=2;i++){
   tube([3.4*side,0,i],[3.4*side,-3.6,i],.071,0x566566,4)
   tube([i,0,3.4*side],[i,-3.6,3.4*side],.071,0x566566,4)
  }
  tube([side*2.5,.17,2],[side*2.5,.17,3.2],.51,0xfab945,8)
 }
 const gear=mesh()
 body.add(davit.mesh(),gear)
 const rope=new T.Mesh(new T.CylinderGeometry(.14,.14,1,5),new T.MeshLambertMaterial({color:0xccc6a4}))
 body.add(rope)
 const circleStern=sternGulls(body)
 body.userData.haul=clock=>{
  const phase=.5+.5*sin(.58*clock+body.id)
  circleStern(clock)
  const h=-3+15*smooth(.1,.9,phase)
  const sway=.063*sin(clock*1.57)
  rope.rotation.z=sway;rope.scale.y=25-h
  rope.position.set(.5*rope.scale.y*sin(sway),32-.5*rope.scale.y*cos(sway),42)
  gear.rotation.z=sway
  gear.position.set((32-h)*sin(sway),32-(32-h)*cos(sway),42)
 }
}


// Compact civilian rescue helicopter. Like the floatplane, it crosses
// the player's course once and fades only at the distant ends of its run.
function rescueFlight(){
 const body=new T.Group(),red=0xd82a22,cream=0xf6f1df,ink=0x192b36
 const {bridge,cap,tier,tube,triangle,mesh}=shipyard()
 function ring(z,y,w,h){
  return Array.from({length:24},(_,i)=>[w*cos(i*PI/12),y+h*sin(i*PI/12),z])
 }
 let last=ring(-21,-2,2,1.5)
 cap(last,ink)
 for(const [z,y,w,h,c] of [[-17,0,6,5,ink],[-11,1,8,7,0x254354],[-9,1,8.3,7,cream],
 [5,1,8,7,red],[11,2,5,4.8,red],[16,3,3,2.9,cream],[36,6,1.45,1.5,red],[40,7,1,1.3,cream]]){
  const next=ring(z,y,w,h)
  bridge(last,next,c);last=next
 }
 cap(last,red)
 for(const s of [-1,1]){
  for(let z of [-8,-2,4])tier(.8,3.9,.42,z,z+4.5,ink,0,s*7.8)
  // Cockpit framing, sliding door rails and rescue chevrons.
  tube([s*5.9,-1.6,-17],[s*5.4,4.6,-14],.32,cream)
  tube([s*5.4,4.6,-14],[s*4.7,6.84,-10],.29,cream)
  tube([s*5.9,-1.6,-17],[s*7.4,-1.6,-10],.32,cream)
  tube([s*7.62,-1.2,-10],[s*7.62,-1.2,6],.45,cream)
  tube([s*7.41,-2,-7],[s*7.41,-2,6],.17,0xedab31)
  for(let v of [-2.6,3.3])tube([s*8.09,1,v],[s*7.13,5.1,v],.19,red)
  tube([s*8.04,.24,-1.2],[s*8.04,.24,.54],.17,cream)
  tube([s*5.45,-4.1,-9],[s*5.45,-4.1,6],.35,ink)
  tube([s*5.15,5.5,1],[s*6.05,2.8,10],.34,cream)
  tube([s*3,7,10],[s*3,7,13],1.48,ink)
  tube([s*7,6,32],[s*7,7,32],.56,cream)
  tube([s*6,-8,-13],[s*6,-8,10],.53,ink)
  tube([s*6,-8,-13],[s*6,-6,-16],.53,ink)
  for(let z of [-9,6])tube([s*4,-3,z],[s*6,-8,z],.58,cream)
  tube([s*3,7,0],[s*3,7,11],2.2,red)
  // Intake cowls, slats, door steps and flush rivets.
  tube([s*3,7,-.16],[s*3,7,.51],1.96,cream,12)
  tube([s*3,7,-.22],[s*3,7,-.12],1.63,ink,12)
  for(let j=-1;j<=1;j++)tube([s*3+j,5.8,-.27],[s*3+j,8.2,-.27],.091,0x647077)
  for(const z of [-3,4])tube([s*6,-3.8,z],[s*8,-4.3,z],.18,cream)
  tube([s*8,-4.3,-3],[s*8,-4.3,4],.28,ink)
  for(let j=0;j<12;j++)tube([s*7.78,-.2,j-8],[s*8.07,-.2,j-8],.105,cream,5)
 }
 tube([0,-.24,-21.1],[0,5.4,-16],.31,cream)
 tube([0,5.4,-16],[0,8,-11],.31,cream)
 for(let s of [-1,1]){
  tube([0,5.4,-16],[s*5.4,4.6,-14],.29,cream)
  tube([0,-.24,-21.1],[s*6,-1.6,-17],.25,cream)
 }
 tube([0,-5,-15],[0,-7,-15],1.27,ink)
 tube([0,-6,-16],[0,-6,-16.8],.81,0xf9df9e)
 tube([0,8,-4],[0,8,-8],1.43,red)
 tube([0,10,-2],[0,11,-2],1.64,ink)
 for(let j=0;j<3;j++)tube([0,4+j*.29,22+j*2],[0,4.15+j*.29,23+j*2],2.72-j*.18,j===1?red:cream)
 triangle([0,6,32],[0,17,41],[0,6,41],red)
 triangle([0,6,41],[0,17,41],[0,16,44],red)
 tube([0,17,41],[0,16,44],.46,cream)
 tube([-7,6,32],[7,6,32],.66,cream)
 tube([0,7,-2],[0,13,-2],1.08,ink)
 body.add(mesh())
 function rotor(length){
  const rotor=shipyard()
  for(let i=0;i<4;i++){
   let a=i*PI/2
   rotor.tube([0,0,0],[length*cos(a),length*sin(a),0],length*.017,ink)
   rotor.tube([length*cos(a),length*sin(a),0],[1.09*length*cos(a),1.09*length*sin(a),0],length*.018,0xe9cd77)
  }
  const blades=rotor.mesh()
  body.add(blades)
  return blades
 }
 const prop=rotor(29),tail=rotor(5.4)
 prop.position.set(0,13,-2);prop.rotation.x=PI/2
 tail.position.set(1.9,10,38);tail.rotation.y=PI/2
 for(const m of body.children)m.material.transparent=true
 body.visible=false;body.scale.setScalar(1.35);S.add(body)
 return {body,prop,tail,side:1,kind:'Coast Guard'}
}

// Give the silhouette and disturbed water different lifetimes. Compute
// the fades from the pose, so capturing a still never advances them.
function syncSeaLife(uniforms){
 let count=0,left=Infinity,right=-Infinity,near=Infinity,far=-Infinity
 function footprint(p,size,heading,tilt,roll,kind){
  if(count>=uniforms.divers.value.length)return
  const depth=max(0,-p.y),air=max(0,p.y),dolphin=kind===0
  const silhouette=(1-smooth(size*.35,size*1.1,depth))*(1-smooth(0,size*.38,air))
  const trail=kind===3?0:(1-smooth(4,23,depth))*(1-smooth(1,dolphin?26:14,air))
  if(!silhouette&&!trail)return
  const reach=size*1.62
  left=min(left,p.x-reach);right=max(right,p.x+reach)
  near=min(near,p.z-reach);far=max(far,p.z+reach)
  uniforms.divers.value[count].set(p.x,p.z,sin(heading),-cos(heading))
  uniforms.dives.value[count].set(size,-p.y,silhouette,trail*(dolphin?1.27:1))
  uniforms.divePose.value[count].set(sin(tilt),sin(roll),kind===0?.175:.226,kind)
  count++
 }
 for(const {body,dove,kind} of pod){
  if(dove||!body.visible)continue
  footprint(body.position,body.scale.x*17,-body.rotation.y,body.rotation.x,body.rotation.z,kind==='orca'?1:kind==='whale'?2:0)
 }
 // Use world space for the two porpoises, which share a rotating parent.
 for(const scene of coastScenes){
  if(!scene.body.visible||(!scene.swimmingPair&&!scene.paws))continue
  const {position,rotation}=scene.body
  if(Math.hypot(position.x-x,position.z-z)>1550)continue
  if(scene.paws)footprint(position,10,PI/2-rotation.y,0,0,3)
  else for(const {object} of scene.swimmingPair){
   const p=object.getWorldPosition(object.userData.waterPoint??=new V())
   footprint(p,14,-rotation.y,object.rotation.x,0,0)
  }
 }
 if(count)uniforms.diverBounds.value.set((left+right)/2,(near+far)/2,(right-left)/2,(far-near)/2)
 uniforms.diverCount.value=count
 let best=Infinity,second=Infinity
 const zone=uniforms.rip.value
 zone.w=0
 for(let [u,v,r,a,b] of streams){
  const d=Math.hypot(x-u,z-v)/r
  if(d>=best){second=min(second,d);continue}
  second=best;best=d
  zone.set(u,v,r,Math.hypot(a,b)*abs(tidePhase)*(1-smooth(1.45,2.3,d)))
  uniforms.ripDir.value.set(a,b).normalize().multiplyScalar(Math.sign(tidePhase))
 }
 zone.w*=smooth(0,.22,second-best)
}


// One school, one photograph and one slot in the ordinary pod schedule.
function feedingSchool(){
 const body=new T.Group(),pose=new T.Object3D()
 const flock=Array.from({length:3},(_,i)=>seabird(i===2))
 for(let b of flock){body.add(b.body);b.body.scale.multiplyScalar(.62)}
 const fish=new T.InstancedMesh(detailShape,new T.MeshPhongMaterial({color:0xcee6ec,specular:0xffffff,shininess:18}),86)
 // Project submerged flashes and landing rings onto the displaced water.
 // Both fade with depth instead of exposing fish through the opaque sea.
 function surfaceMarks(ring){
  const geometry=(ring?new T.RingGeometry(.81,1,18):new T.CircleGeometry(1,8)).rotateX(-PI/2)
  const fade=new T.InstancedBufferAttribute(new Float32Array(fish.count),1)
  geometry.setAttribute('fade',fade)
  const mesh=new T.InstancedMesh(geometry,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{...seaUniforms,night:weather.night,dusk:weather.dusk,density:weather.density},
   vertexShader:swellShader+`attribute float fade;uniform float density;varying float weight;
    void main(){
     vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
     p.y+=surfaceAt(p.xz).z;
     vec4 eye=viewMatrix*p;
     weight=fade*exp(-dot(eye.xyz,eye.xyz)*density*density)*step(0.,cameraPosition.y);
     gl_Position=projectionMatrix*eye;
    }`,
   fragmentShader:`varying float weight;uniform float night,dusk;
    void main(){
     vec3 glint=mix(vec3(.79,.93,.95),vec3(1.,.82,.59),dusk);
     gl_FragColor=vec4(weight<0.?vec3(.014,.085,.103):glint,abs(weight)*(1.-.68*night));
    }`
  }),fish.count)
  mesh.frustumCulled=false;body.add(mesh)
  return {mesh,fade}
 }
 const rings=surfaceMarks(true),flashes=surfaceMarks(false)
 fish.frustumCulled=false;body.add(fish);body.visible=false;S.add(body)
 // Stagger the schools. Two scatter together as the dolphins cross at 6 s.
 // Only some fish break the surface. The rest turn and flash beneath it.
 const bursts=[1.46,3.83,5.61,6.03,8.7,11.53]
 const swimmers=Array.from({length:fish.count},(_,i)=>{
  const group=i%bursts.length,high=i%7===0
  const height=high?5.2+2*sin(i*37):1.85+1.13*cos(i*5.73)
  return {group,delay:.23*sin(i*16.7),offset:.47*cos(i*3.27),
   radius:22+9*sin(i*1.72),height,duration:.29*Math.sqrt(height),length:1.84+.42*cos(i*23)}
 })
 function animate(age=t-this.start,framing=false){
  body.visible=framing||age>=0&&age<14
  if(!body.visible)return
  const fade=smooth(0,2,age)*(framing?1:smooth(0,2,14-age))
  const clock=this.start+age
  let airborne=0,landing=0,below=0
  for(let i=0;i<swimmers.length;i++){
   const {group,delay,offset,radius,height,duration,length}=swimmers[i]
   const cycle=Math.floor((age+1)/14)
   const elapsed=age-14*cycle-bursts[group]-delay-.27*sin(group*13+cycle*5+this.start)
   const jumps=sin(i*29.4+cycle*3.1+this.start)>(group===2||group===3?-.55:.08)
   // A faster turn widens the school as a predator cuts through its centre.
   const at=age-max(0,min(elapsed-duration,1.1))
   const scatter=s=>smooth(5.1,6.45,s%14)*(1-smooth(6.45,8.7,s%14))
   const angle=s=>group*2.4+offset+.65*s+.53*sin(.82*s+group)+offset*scatter(s)
   const reach=s=>radius+4*sin(1.47*s+group)+10*scatter(s)
   const px=s=>reach(s)*sin(angle(s))+8*sin(.95*s)
   const pz=s=>.74*reach(s)*cos(angle(s))+6*cos(.67*s)
   const x=px(age),z=pz(age),dx=px(age+.02)-x,dz=pz(age+.02)-z
   const yaw=Math.atan2(-dx,-dz)
   const f=elapsed/duration
   if(jumps&&elapsed>-.09&&elapsed<duration+.09){
    const surface=seaLevel(body.position.x+x,body.position.z+z,clock)
    const lift=4*height*f*(1-f)
    pose.position.set(x,surface+lift,z)
    pose.rotation.set(Math.atan2(4*height*(1-2*f)/duration,Math.hypot(dx,dz)*50),yaw,.4*sin(i+9*age),'YXZ')
    pose.scale.set(.39,.51,length);pose.updateMatrix();fish.setMatrixAt(airborne++,pose.matrix)
   }else{
    const roll=sin(age*4.2+i*.75+group)
    const brightness=smooth(.59,1,roll)
    pose.position.set(x,.24,z);pose.rotation.set(0,yaw,0)
    pose.scale.set(.49,1,length);pose.updateMatrix()
    flashes.mesh.setMatrixAt(below,pose.matrix)
    flashes.fade.setX(below++,fade*(.51*brightness-.19)*(.7+.29*cos(age*2+i)))
   }
   if(jumps&&elapsed>=duration&&elapsed<duration+1.1){
    const life=(elapsed-duration)/1.1,spread=(2.8+.32*height)*Math.sqrt(life)
    pose.position.set(px(at),.36,pz(at));pose.rotation.set(0,angle(at),0)
    pose.scale.set(spread,1,.79*spread);pose.updateMatrix()
    rings.mesh.setMatrixAt(landing,pose.matrix)
    rings.fade.setX(landing++,.48*fade*smooth(0,.07,life)*(1-smooth(.12,1,life)))
   }
  }
  fish.count=airborne;rings.mesh.count=landing;flashes.mesh.count=below
  fish.instanceMatrix.needsUpdate=rings.mesh.instanceMatrix.needsUpdate=flashes.mesh.instanceMatrix.needsUpdate=true
  rings.fade.needsUpdate=flashes.fade.needsUpdate=true
  flock.forEach(({body,wings,materials,eagle},i)=>{
   const a=age*(eagle?.77:1.23)+i*2.51
   const dive=(.5+.5*cos(a-i))**3,r=46-26*dive
   body.position.set(r*sin(a),4+(eagle?46:26+i*4)*(1-dive)+55*(1-fade),r*cos(a))
   body.rotation.set(.86*sin(a-i)*Math.sqrt(dive),a-PI/2,.44,'YXZ')
   wings[1].rotation.z=-(wings[0].rotation.z=.5*sin(age*7+i)*(1-dive))
   for(const m of materials)m.opacity=fade
  })
 }
 return {body,kind:'Feeding frenzy',start:-Infinity,animate}
}

// Tapered sections keep the wing camber, leading edge and flight feathers
// in the same mesh as the wrist rotates. Local -Z points to the bill.
// The hand trails the upper wing on recovery. Let the bird glide between
// short runs of power strokes, with a little lift at the outer primaries.
function eagleStroke(seconds,effort,wrist){
 const phase=seconds*5.4
 wrist.value=.055-effort*(.18*cos(phase)+.09*sin(phase))
 return .025+effort*(.36*sin(phase)+.044*sin(2*phase))
}
function eagleBody(yard,breast){
 // Sections run from the bill towards the tail. The hook curls back under
 // the upper mandible, separate from the shorter lower jaw.
 function loft(rows,tint,target=yard){
  let last
  for(const [z,y,w,h,color] of rows){
   const ring=Array.from({length:24},(_,i)=>{
    const a=i*PI/12
    return [w*cos(a),y+h*sin(a),z]
   })
   if(last)target.bridge(last,ring,color??tint)
   else target.cap(ring,tint)
   last=ring
  }
  target.cap(last,tint)
 }
 loft([[-5.36,.63,.48,.57],[-5.17,.68,.83,.79],[-4.84,.71,1.04,.97],
  [-4.4,.72,1.13,1.06],[-3.76,.68,1.21,1.11],[-3.2,.54,1.23,1.14],
  [-2.4,.37,1.27,1.21],[-1.8,.26,1.39,1.28]],0xfffbed)
 loft([[-2.52,.32,1.21,1.14],[-1.93,.22,1.46,1.28],[-1.2,.12,1.6,1.45],
  [-.32,.08,1.66,1.49],[.65,.05,1.59,1.37],[1.6,.07,1.37,1.12],
  [2.7,.12,1.04,.73],[4,.23,.32,.28]],0x473427,breast)
 loft([[-6.17,.32,.14,.05],[-5.88,.32,.39,.19],[-5.24,.31,.54,.25],[-4.91,.32,.62,.35]],0xd18c23)
 loft([[-6.29,-.04,.017,.018],[-6.44,.19,.11,.2],[-6.46,.42,.17,.21],
  [-6.36,.6,.25,.23],[-6.13,.77,.35,.32],[-5.74,.83,.5,.41],
  [-5.29,.82,.63,.45],[-4.89,.74,.74,.48,0xffc533]],0xf6b12c)
 for(const side of [-1,1]){
  yard.tube([side*.91,1,-4.49],[side*1.14,1,-4.49],.209,0x30241d,16)
  yard.tube([side*1.09,1.21,-4.14],[side*.96,1.11,-4.99],.11,0xfffae6,10)
  yard.tube([side*.31,.45,-6.15],[side*.56,.38,-5.23],.022,0x754115)
 }
 // Stagger the pale hackles where the neck overlaps the mantle.
 for(let i=0;i<36;i++){
  const a=i*PI/18
  const rim=(b,z,w,h,y)=>[cos(b)*w,y+h*sin(b),z]
  yard.triangle(rim(a-.17,-2.84,1.26,1.19,.47),rim(a+.17,-2.84,1.26,1.19,.47),
   rim(a,-1.98+.18*sin(i*7),1.51,1.35,.24),i%3?0xfbf7ea:0xe7e3d9)
 }
}
// A gull's culmen runs nearly straight before curving over the lower bill.
function gullBill(yard,point,young=false,upperOnly=false){
 for(const lower of upperOnly?[false]:[false,true]){
  let last
  const rows=lower?[[.8,-.31,.27,.137],[1.42,-.32,.235,.107],[2.08,-.35,.18,.13],[2.32,-.31,.128,.075],[2.53,-.27,.035,.024]]:
   [[.74,-.08,.34,.21],[1.21,-.081,.277,.176],[1.98,-.11,.207,.143],[2.28,-.126,.174,.146],[2.49,-.18,.127,.113],[2.63,-.294,.061,.061],[2.65,-.38,.014,.01]]
  for(const [x,y,w,h] of rows){
   const row=Array.from({length:12},(_,j)=>point(x,y+h*cos(j*PI/6),w*sin(j*PI/6)))
   if(last)yard.bridge(last,row,young?0x654f40:lower?0xe79922:0xf6b536)
   last=row
  }
 }
 for(const j of [-1,1]){
  yard.tube(point(1.26,-.013,j*.247),point(1.59,-.039,j*.223),.035,0x80501e)
  yard.tube(point(1.03,-.235,j*.265),point(2.35,-.258,j*.127),.022,0x784216)
  if(!upperOnly)yard.tube(point(1.99,-.375,j*.166),point(2.19,-.375,j*.151),.067,0xc33e22)
 }
}
function seabird(eagle,parent=S){
 const body=new T.Group(),wings=[],materials=[],wrist={value:0}
 const umber=0x3a2b24,black=0x201e21,white=0xfcf9ef,grey=0xa7b5c1
 const coat=eagle?umber:white
 function mount(parent,yard){
  const m=yard.mesh()
  m.material.transparent=true
  if(parent!==body)windMotion(m.material,"feather",wrist)
  parent.add(m);materials.push(m.material);return m
 }
 const torso=shipyard()
 let last
 const headYard=eagle?shipyard():null,tailYard=eagle?shipyard():torso
 if(eagle)eagleBody(headYard,torso)
 else for(let [z,y,w,h,c] of [[-5.27,.56,.13,.18,white],[-5.17,.6,.55,.51,white],[-4.99,.68,.85,.81,white],
 [-4.65,.73,1.06,1.02,white],[-4.28,.74,1.155,1.14,white],[-3.95,.7,1.21,1.17,white],[-3.54,.56,1.19,1.12,white],[-2.9,.32,1.19,1.12,white],
 [-1.6,.1,1.54,1.37,coat],[.2,0,1.6,1.47,coat],[2.5,.02,1.05,.79,coat],[4,.24,.34,.24,coat]]){
  const section=Array.from({length:12},(_,i)=>[w*cos(i*PI/6),y+h*sin(i*PI/6),z])
  if(last)torso.bridge(last,section,c)
  last=section
 }
 for(let s of [-1,1]){
  if(!eagle)torso.tube([s*.93,.96,-4.46],[s*1.106,.96,-4.46],.164,0x643928,16)
  const wing=new T.Group(),yard=shipyard()
  body.add(wing);wings.push(wing)
  last=null
  const span=eagle?[[.55,.28,-1.86,2.5],[2,.55,-2.1,2.7],[4,.77,-2.17,2.8],[6,.8,-2.21,2.7],[8,.65,-2.54,2.4],[10,.44,-2.78,2.1],[11.6,.29,-2.48,1.84],[13,.22,-1.8,1.3],[14,.2,-1.32,.65]]:
   [[.55,0,-1.7,2],[4,.77,-1.6,1.74],[8,1.68,-2.45,1.17],[11,1,-1.66,1.36],[14,.33,.02,1.77],[17,-.15,2.27,2.48]]
  for(let [x,y,a,b] of span){
   const ring=[[s*x,y,a],[s*x,y+.36,(a+b)*.35],[s*x,y-.08,b],[s*x,y-.25,(a+b)*.41]]
   if(last)yard.bridge(last,ring,eagle?(x>11?0x352a24:0x513c2c):x>11?black:grey)
   last=ring
  }
  function vane(yard,x,y,z,u,v,w,width,color){
   const len=Math.hypot(u-x,w-z),dx=(z-w)*width/len,dz=(u-x)*width/len
   const A=[s*x,y,z],B=[s*u,v,w]
   if(eagle){
    let previous
    for(const [f,breadth] of [[0,.42],[.42,.92],[.72,1],[.91,.78],[.98,.44],[1,.07]]){
     const xx=x+(u-x)*f,zz=z+(w-z)*f,yy=y+(v-y)*f+.08*sin(f*PI)
     const row=[-1,0,1].map(k=>[s*(xx+dx*k*breadth),yy-abs(k)*.058,zz+dz*k*breadth])
     if(previous)for(let i=0;i<2;i++){
      const edge=color===white||color===0xeae8de?0xc7c9c2:0x231e20
      const light=color===white||color===0xeae8de?white:0x514135
      const middle=f>.9?color:light
      yard.triangle(previous[i],previous[i+1],row[i],i?middle:edge,i?edge:middle,i?middle:edge)
      yard.triangle(previous[i+1],row[i+1],row[i],i?edge:middle,i?edge:middle,i?middle:edge)
     }
     previous=row
    }
    return
   }
   for(const side of [-1,1]){
    const mid=[s*(x*.35+u*.65+dx*side),.35*y+.65*v+.09,z*.35+w*.65+dz*side]
    const tip=[s*(x*.09+u*.91+dx*side*.56),.09*y+.91*v+.045,z*.09+w*.91+dz*side*.56]
    if(side===1&&x>10)yard.tube(A,B,.037,eagle?0x594f47:0x77787c,4)
    yard.triangle(A,tip,mid,color);yard.triangle(A,B,tip,color)
   }
  }
  for(let j=0;j<13;j++){
   const f=j/12,x=1.3+f*10.9,y=eagle?.46+.32*sin(f*4.2):1.56*sin(f*2.56)
   vane(yard,x,y,-.34,x+1,y-.24,eagle?3.9+.45*sin(f*4)-.72*f:3.08-f,eagle?.69:.93,
    eagle?(j%2?0x352c27:0x453731):j>10?black:j%2?0xe1e2df:0xd1d6d8)
  }
  for(let j=0;j<6;j++){
   const f=j/5
   if(eagle)vane(yard,10.3,.4,-2.1+f*3.2,18.9-4.8*(f-.32)**2,.85-.79*f,
    -2.65+6*f,.79,j%2?0x2b2421:0x342a26)
   else vane(yard,11,1,-1.4+f*2,17.4-f*3,-.24,2.45+.96*f,.67,black)
  }
  // Short, shingled coverts above the flight feathers follow the wrist.
  for(let j=0;j<15;j++){
   const f=j/15,u=1.47+f*9.52,y=eagle?.99+.34*sin(f*4.2):1.56*sin(f*2.56)+.32
   const shade=eagle?[0x554639,0x49392e,0x604c3a]:[0xbcc7d2,0xd1d9dd,0xb2bfca]
   vane(yard,u,y,-1.52,u+.29+f*.31,y-.14,.61+.23*cos(j*2.6),.47,shade[j%3])
  }
  if(eagle)for(let j=0;j<10;j++){
   const f=j/9,x=1.4+f*9.43,y=.87+.34*sin(f*4.2)+.054*sin(j*3.5)
   vane(yard,x,y,-1.1,x+.44+.36*f,y-.22,2.03+.29*cos(j*2.4),.74,j%3?0x594532:0x493827)
  }
  for(let j=0;j<5;j++)vane(tailYard,.15,.12,1.6,j*.62,eagle?.36-.085*j:.12,7-j*j*.061,.58,j%2?white:0xeae8de)
  if(!eagle){
   // Light trailing edges and small white mirrors on dark outer primaries.
   for(let j=0;j<10;j++){
    const f=j/10,u=1.64+10.5*f,y=1.56*sin(f*2.56)
    vane(yard,u,y+.22,-.76,u+.78,y+.09,1.87-f,.66,j%2?0xb3c0cb:0xa6b5c0)
    vane(yard,u+.54,y-.12,1.87-f,u+.97,y-.2,3.13-f,.55,white)
   }
   for(let j=0;j<3;j++)vane(yard,16.42-.55*j,.05,1.86+.19*j,17.36-.56*j,-.19,2.45+.18*j,.25,white)
   torso.tube([s*.42,-.91,1.29],[s*.64,-.69,3.84],.095,0xce8668)
   for(let j=-1;j<=1;j++)torso.tube([s*.64,-.69,3.84],[s*.72+.18*j,-.55,4.65],.061,0xb17056)
  }
  mount(wing,yard)
 }
 if(!eagle)gullBill(torso,(u,y,z)=>[z,.74+y,-4.12-.91*u])
 mount(body,torso)
 body.scale.setScalar(eagle?1.65:.85);parent.add(body)
 const bird={body,wings,eagle,materials,wrist}
 if(eagle){
  const head=bird.raptorHead=mount(body,headYard),tail=mount(body,tailYard)
  const neck=new V(0,.37,-2.35),rump=new V(0,.12,1.6),offset=new V()
  function pivot(mesh,at){
   mesh.position.copy(at).sub(offset.copy(at).applyQuaternion(mesh.quaternion))
  }
  bird.scan=(clock,i,dive)=>{
   const a=clock*(.91+.09*cos(i))+i*3.1
   const aim=smooth(-.54,.54,sin(a))-.5
   head.rotation.set(-.17-.26*dive+.09*sin(a*1.7),.73*aim*(1-dive),-.56*body.rotation.z,'YXZ')
   pivot(head,neck)
   const trim=max(0,cos(1.67*a))**5
   tail.rotation.set(.09*sin(a*1.4)-.17*dive,.24*aim*trim,.17*sin(a)*trim)
   pivot(tail,rump)
  }
 }
 return bird
}

// A single, continuous body with surface markings that follow the skin.
// The skin and flukes share longitudinal coordinates (+Z points aft).
// Rotate from the flukes towards the shoulders so each joint carries
// everything behind it. Keep markings in the original skin coordinates.
function flexSkin(body,material){
 const flex=body.userData.flex??=new T.Vector3()
 body.userData.rakeSeed??=Math.random()
 const mirrorLine=body.userData.mirrorLine??={value:-1e5}
 body.userData.curl??=new T.Vector2()
 const gesture=body.userData.gesture??=new T.Vector4(0,0,0,0)
 const finish=material.onBeforeCompile,key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'-spine'
 material.onBeforeCompile=shader=>{
  finish(shader)
  shader.uniforms.mirrorLine=mirrorLine
  shader.vertexShader='varying float hideHeight;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n hideHeight=(modelMatrix*vec4(transformed,1.)).y;')
  shader.fragmentShader='uniform float mirrorLine;varying float hideHeight;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(hideHeight<mirrorLine)discard;')
  shader.uniforms.hideDetail=enhanced
  shader.uniforms.hideGrain={value:grain}
  shader.uniforms.wetSun=weather.lightDir
  shader.uniforms.wetNight=weather.night
  shader.uniforms.wetRain=weather.rainfall
  shader.uniforms.wetDusk=weather.dusk
  shader.uniforms.rakeSeed={value:body.userData.rakeSeed}
  shader.vertexShader='varying vec3 flank;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n flank=position;')
  shader.fragmentShader=`varying vec3 flank;uniform float hideDetail;uniform sampler2D hideGrain;uniform vec3 wetSun;uniform float wetNight,wetRain,wetDusk,rakeSeed;
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 toEye=normalize(vViewPosition);
   float mirror=max(0.,dot(reflect(-toEye,normal),mat3(viewMatrix)*wetSun));
   float edgeWet=pow(1.-clamp(dot(toEye,normal),0.,1.),3.);
   float glaze=pow(mirror,64.)*.36+.09*pow(mirror,11.);
   // Sky sheen on the curved back, strongest at grazing angles.
   float upward=smoothstep(-.25,.86,dot(normal,viewMatrix[1].xyz));
   outgoingLight+=mix(vec3(.09,.17,.225),vec3(.32,.37,.39),upward)*
    (.026+.31*edgeWet)*(.98-.68*wetNight);
   outgoingLight*=1.-.18*(1.-smoothstep(-.2,.68,hideHeight));
   if(hideDetail>.5){
    // Smooth wet skin. Only the fixed pigment follows the spine.
    vec2 uv=vec2(flank.z+.39*flank.x,flank.y+.31*flank.x);
    float pigment=texture2D(hideGrain,uv*.011).g;
    float skyArc=smoothstep(.08,.54,dot(reflect(-toEye,normal),viewMatrix[1].xyz));
    float sheen=(.13+.87*edgeWet)*(.4+.6*upward);
    // Follow the flexing skin. Filter fine speckling before it aliases.
    vec2 fleck=texture2D(hideGrain,uv*vec2(.074,.135)).gb;
    float micro=1.-smoothstep(.028,.16,length(fwidth(uv)));
    float wetBand=1.-smoothstep(.08,.84,abs(hideHeight+.19*(fleck.x-.5)));
    float film=smoothstep(.32,.81,pigment*.65+.35*fleck.y);
    outgoingLight*=1.+.16*(pigment-.5)+micro*.116*(fleck.x-.5)-.11*wetBand;
    outgoingLight+=vec3(.088,.124,.14)*(wetBand*.46+micro*film*edgeWet)*(.97-.83*wetNight);
    outgoingLight+=vec3(.13,.219,.28)*(1.-.84*wetNight)*(
      sheen*(.27+.42*skyArc));
    // A thin film drains down the flank after surfacing. Use the
    // deformed world height so this also works on a paused photo.
    float filmCover=1.-smoothstep(.36,6.8,hideHeight+1.4*(pigment-.5));
    float shine=mix(.31,1.,max(filmCover,wetRain));
    glaze*=.55+.45*shine;
    vec3 highlight=mix(vec3(.69,.82,.87),vec3(1.,.62,.34),wetDusk);
    outgoingLight+=highlight*pow(mirror,135.)*.29*shine*(1.-wetRain*.85)*(1.-wetNight);
    outgoingLight+=mix(vec3(.042,.091,.12),vec3(.147,.071,.042),wetDusk)*
     skyArc*shine*(.22+.78*edgeWet)*(1.-wetNight);
   }
   float line=flank.y+.25*flank.z+.17*sin(flank.z*.8)-rakeSeed;
   float scratch=abs(line-clamp(floor(line/.18+.5),-1.,1.)*.18);
   float scar=(1.-smoothstep(.014,.044+fwidth(line),scratch))*(1.-smoothstep(.27,1.6,abs(flank.z+4.-7.*rakeSeed)));
   scar*=1.-smoothstep(.045,.19,fwidth(line));
   outgoingLight+=vec3(.94,.96,1.)*(glaze*(1.-.82*wetRain)+.05*scar)*(1.-.81*wetNight);
   #include <opaque_fragment>
  `)
  shader.uniforms.spine={value:flex}
  shader.uniforms.finPose={value:gesture}
  shader.uniforms.flukeShape={value:body.userData.curl}
  shader.vertexShader=`
   uniform vec3 spine;uniform vec2 flukeShape;uniform vec4 finPose;
   mat2 bend(float angle){
    float c=cos(angle),s=sin(angle);
    return mat2(c,s,-s,c);
   }
  `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
   #include <beginnormal_vertex>
   vec3 angles=spine*smoothstep(vec3(-5.,2.,12.),vec3(2.,10.,16.),vec3(position.z));
   float tip=smoothstep(13.3,16.,position.z)*smoothstep(.55,8.6,abs(position.x));
   float sweep=tip*(sign(position.x)*flukeShape.x+flukeShape.y);
   float dorsal=finPose.x*smoothstep(4.5,11.,position.y);
   float paddle=(position.x<0.?finPose.y:finPose.z)*smoothstep(4.3,7.,abs(position.x))*(1.-smoothstep(0.,4.,position.z));
   mat2 trim=bend(dorsal+paddle);
   objectNormal.xy=bend(sweep*1.7)*trim*objectNormal.xy;
   objectNormal.yz=bend(angles.x+angles.y+angles.z)*objectNormal.yz;
  `).replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec2 stock=vec2(.12,14.),back=vec2(.08,6.),chest=vec2(0.,-1.);
   vec2 hinge=vec2(sign(position.x)*4.3,-1.6);
   if(position.y>4.5)hinge=vec2(0.,4.5);
   transformed.xy=hinge+trim*(transformed.xy-hinge);
   transformed.y+=finPose.w*smoothstep(.2,3.,position.y)*(1.-smoothstep(1.,8.,abs(position.z+5.)));
   transformed.xy=bend(sweep)*transformed.xy;
   transformed.yz=stock+bend(angles.z)*(transformed.yz-stock);
   transformed.yz=back+bend(angles.y)*(transformed.yz-back);
   transformed.yz=chest+bend(angles.x)*(transformed.yz-chest);
  `)
 }
}
function killerWhale(smaller,pale=false){
 const variation=Math.random()*2-1
 const m=new T.Group(),yard=shipyard(),ink=pale?0xb9bcb5:0x0c161f
 let last
 for(const [z,y,w,h] of [[-16,-.63,.06,.08],[-15.6,-.42,1.6,1.15],[-14.5,0,2.57,2.31],
 [-12,.23,3.21,3.29],[-9,.26,3.67,3.77],[-5,.17,4.03,4.23],[-1,0,3.95,4.26],
 [3,-.03,3.54,3.94],[7,.08,2.69,3.03],[11,.18,1.57,2.16],[15,.22,1.02,1.46],[17,.29,.82,.42]]){
  let ring=Array.from({length:24},(_,i)=>[w*cos(i*PI/12),y+h*sin(i*PI/12),z])
  if(last)yard.bridge(last,ring,ink)
  last=ring
 }
 const skin=yard.mesh()
 skin.material.onBeforeCompile=shader=>{
  shader.uniforms.marking={value:variation}
  shader.vertexShader='varying vec3 localSkin;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalSkin=position;')
  shader.fragmentShader='uniform float marking;varying vec3 localSkin;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float z=localSkin.z,y=localSkin.y;
   float eye=length(vec2((z+8.15)/2.62,(y-1.17-.19*(z+8.15)+.041*(z+8.15)*(z+8.15))/max(.2,.91+.072*(z+8.15))));
   float bib=-y-2.78+1.92*smoothstep(8.,16.,-z)+1.8*exp(-.084*(z-6.)*(z-6.));
   float saddle=length(vec2((z-4.4+.6*(y-2.)+.63*marking)/(2.7+.55*marking),(y-3.74)/1.79));
   saddle+=smoothstep(.1,.9,marking)*.46*exp(-2.*abs(z-4.3+.5*y));
   float side=sign(localSkin.x);
   eye*=1.+.09*marking+.035*side*marking;
   eye+=.16*smoothstep(-8.,-5.,z)*smoothstep(1.1,1.9,y);
   bib+=.54*sin(z*.65+.6*marking)*smoothstep(-6.,4.,z);
   // A saddle may be open or closed. One side can have a much deeper incursion.
   float notch=abs(z-3.57-.42*(3.8-y)-.48*side*marking);
   float opening=smoothstep(-.22,.67,marking+.29*side);
   saddle+=opening*(1.-smoothstep(.12,.86,notch))*smoothstep(2.35,3.9,y);
   saddle+=.14*side*marking+.08*sin(1.6*z+marking)+.044*sin(7.7*z+3.*y);
   eye+=.12*side*sin(2.4*z+marking*7.)*smoothstep(-8.,-5.,z);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.216,.24)*(.95+.22*marking),1.-smoothstep(.68,1.,saddle));
   float pale=max(1.-smoothstep(.93,1.,eye),smoothstep(-.09,.05,bib));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.96,.89),pale);
  `).replace('#include <opaque_fragment>',`
   vec3 view=normalize(vViewPosition);
   float rim=pow(1.-clamp(dot(view,normal),0.,1.),3.);
   float shine=pow(max(0.,dot(reflect(-view,normal),normalize(vec3(.4,.85,-.25)))),18.);
   outgoingLight+=vec3(.45,.67,.84)*(.095*rim+.15*shine);
   #include <opaque_fragment>
  `)
 }
 // Smooth only the continuous skin, retaining sharp trailing edges.
 const normals=skin.geometry.attributes.normal,positions=skin.geometry.attributes.position
 const sums=new Map()
 for(let i=0;i<positions.count;i++){
  const key=[positions.getX(i),positions.getY(i),positions.getZ(i)].join(',')
  if(!sums.has(key))sums.set(key,new V())
  sums.get(key).add(new V().fromBufferAttribute(normals,i))
 }
 for(let i=0;i<positions.count;i++){
  const key=[positions.getX(i),positions.getY(i),positions.getZ(i)].join(',')
  const n=sums.get(key).normalize()
  normals.setXYZ(i,n.x,n.y,n.z)
 }
 m.add(skin)
 const fins=shipyard()
 last=null
 // A tall, straighter dorsal on mature bulls and a swept sickle on
 // smaller whales. The trailing edge has its own individual nick.
 const juvenile=smaller&&variation<-.32
 const height=(juvenile?.43:smaller?.65:1)*(1+.09*variation)
 const notch=.39+.34*Math.abs(variation)
 const levels=[0,.09,.2,.38,.58,.78,.92,.98,1,notch-.04,notch,notch+.035].sort((a,b)=>a-b)
 for(const f of levels){
  const y=3+10*height*f
  // Keep a positive chord all the way through the nick and rounded tip.
  const tip=smaller?2.8:1.35
  const front=-3.35+(tip+3.35)*(.88*f+.12*f*f)
  const nick=f===notch?.08+.35*abs(variation):0
  const aft=front+max(.095,6.75*(1-Math.sqrt(f))+.42*f*(1-f)**.45-nick)
  const next=Array.from({length:14},(_,i)=>{
   const a=i*PI/7
   return [(.81*(1-f)**.68+.025)*cos(a)+.54*variation*f*f,y,(front+aft)/2+max(.025,(aft-front)/2)*sin(a)]
  })
  if(last)fins.bridge(last,next,ink)
  last=next
 }
 fins.cap(last,ink)
 for(let s of [-1,1]){
  last=null
  for(const [x,y,z,h,d] of [[0,.28,16,.73,1.69],[3,.16,16.2,.58,2.22],[5.4,.22,16.95,.4,1.57],[7.75,.9,18.67,.08,.09]]){
   const row=Array.from({length:8},(_,i)=>[s*x,y+h*cos(i*PI/4),z+d*sin(i*PI/4)])
   if(last)fins.bridge(last,row,ink)
   last=row
  }
  // Loft the pectorals into the same wave-clipped mesh as the flukes.
  // Unclipped flippers used to draw dark inverted Vs over submerged backs.
  let prior
  for(const [x,y,z,h,d] of [[2,-1.34,-7.4,.38,1.3],[4,-2.12,-6.4,.6,2.24],[6,-3.23,-5.5,.54,2.22],[7.84,-4.08,-4.4,.26,1.38],[8.51,-4.34,-4,.06,.12]]){
   const row=Array.from({length:12},(_,j)=>[s*x,y+h*cos(j*PI/6),z+d*sin(j*PI/6)])
   if(prior)fins.bridge(prior,row,ink)
   prior=row
  }
  fins.cap(prior,ink)
  oval(m,0x030609,s*3.31,.14,-11.05,.17,.2,.27).layers.set(1)
 }
 const appendages=fins.mesh()
 flexSkin(m,skin.material);flexSkin(m,appendages.material)
 m.add(appendages);m.scale.setScalar(juvenile?.92:smaller?1.12:1.35);S.add(m)
 return m
}

// Indexed rings keep the highlights continuous from the rostrum to the
// tail stock. The appendages share the skin draw and its wet finish.
function marineMammal(kind){
 const porpoise=kind==='porpoise',small=kind!=='whale'
 const m=new T.Group(),positions=[],colors=[],indices=[]
 const back=new T.Color(porpoise?0x405462:small?0x345978:0x34404b),pale=new T.Color(small?0xd1e6ec:0xc3c6bb)
 const shade=new T.Color()
 function loft(rows,n,point){
  const start=positions.length/3
  rows.forEach((row,i)=>{
   for(let j=0;j<n;j++){
    const angle=j*2*PI/n
    const [x,y,z,light]=point(row,cos(angle),sin(angle))
    positions.push(x,y,z)
    shade.copy(back).lerp(pale,light)
    colors.push(shade.r,shade.g,shade.b)
    if(i){
     const a=start+(i-1)*n+j,b=start+(i-1)*n+(j+1)%n
     indices.push(a,b,a+n,a+n,b,b+n)
    }
   }
  })
 }
 // Rows give longitudinal position, centre height and section radii.
 // Short blunt snout and a fuller midsection distinguish the porpoise.
 const body=porpoise?
 [[-15,-.7,0,0],[-14.6,-.59,1.03,.76],[-13.6,-.24,1.96,1.74],[-12,.03,2.61,2.53],
 [-9,.17,3.45,3.51],[-6,.21,3.91,4.02],[-2,.23,4.12,4.25],[2,.13,3.86,4.07],
 [6,.08,2.85,3.27],[10,.04,1.65,2.12],[14,.1,.91,1.17],[16,.1,.61,.38],[17,.1,0,0]]:
 small?
 [[-19,-.86,0,0],[-18.6,-.85,.78,.55],[-15,-.68,1.38,.79],[-14,-.14,1.95,1.59],
 [-12,.25,2.52,2.41],[-9,.34,3,3.05],[-5,.21,3.37,3.52],[0,0,3.29,3.45],
 [5,.03,2.41,2.64],[10,.07,1.42,1.74],[14,.13,.85,1.07],[16,.1,.58,.31],[17,.1,0,0]]:
 [[-16,0,0,0],[-15.6,.03,1.9,1.01],[-14,-.24,3.25,2.12],[-11,-.31,3.94,3.42],
 [-7,-.14,4.28,4.08],[-3,-.2,4.27,4.27],[1,-.18,3.81,3.98],[5,.21,3.07,3.34],
 [7,.34,2.62,3.04],[10,.1,1.77,2.42],[14,.06,1,1.5],[16,.09,.87,.56],[17,.08,0,0]]
 if(!small)m.userData.rostrum=body
 loft(body,32,([z,y,w,h],c,s)=>{
  const belly=smooth(.31,.74,-s)*smooth(0,10,12-z)
  const flank=small?.48*smooth(-.6,.1,s)*(1-smooth(.14,.41,s+.23*cos(z*.35))):0
  return [w*c,y+h*s,z,max(belly,flank)]
 })
 loft(porpoise?[[3.35,1,.61,3.23],[4.6,1.27,.44,2.12],[6.76,1.86,.24,.66],[7.41,2.03,0,0]]:
 small?[[2.8,.3,.66,2.55],[4,.19,.49,1.56],[5.6,.58,.37,.85],[6.9,1.4,.22,.46],[7.4,2.2,0,0]]:
 [[3,6.42,.51,2.1],[3.86,6.29,.39,1.09],[4.66,6.77,.28,.58],[5.06,7.5,0,0]],12,
 ([y,z,w,d],c,s)=>[w*c,y,z-d*s,0])
 for(const side of [-1,1]){
  function fin(rows,tail){
   loft(rows,12,([x,y,z,h,d],c,s)=>{
    const light=tail?.64*smooth(.15,.8,-c):small?.1:.38+.49*smooth(3,9,x)
    return [side*x,y+h*c,z+side*d*s,light]
   })
  }
  fin([[0,.08,16,.48,1.22],[1.7,.13,16,.59,2.19],[4,.18,16.19,.45,2.02],
    [6,.23,16.96,.28,1.37],[7.4,.63,18.24,0,0]].map(([x,...p])=>[x*(small?.8:1.19),...p]),true)
  fin(small?[[2,-1.2,-7,.47,1.6],[4,-2,-6.54,.49,1.42],[5.72,-2.54,-5.49,.28,1.01],[7,-2.85,-3.94,0,0]]:
    [[3,-1,-6,.61,2.02],[5,-1.86,-5.74,.62,1.94],[8,-2.85,-4.8,.57,1.64],
     [10.9,-3.46,-3.5,.44,1.38],[13.32,-3.6,-2.09,.23,.87],[14.46,-3.6,-.84,0,0]],false)
  oval(m,0x08111a,side*(porpoise?3.03:small?2.73:4.06),-.27,-10.25,.19,.23,.29)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 // Sweep a pale blaze along the dolphin flank.
 const pattern=Math.random()
 const tint=geo.attributes.color
 for(let j=0;j<tint.count;j++){
  const x=abs(positions[j*3]),y=positions[j*3+1],z=positions[j*3+2]
  const patch=small&&!porpoise&&x>1.51&&abs(y+.75-.072*z)<.39+pattern*.58
  if(patch){
   shade.fromBufferAttribute(tint,j).lerp(pale,.53)
   tint.setXYZ(j,shade.r,shade.g,shade.b)
  }
 }
 const skin=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x566976,shininess:44})
 if(!small){
  skin.onBeforeCompile=shader=>{
   shader.uniforms.flukeSeed={value:pattern}
   shader.uniforms.grain={value:grain}
   shader.vertexShader='varying vec3 hidePos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhidePos=position;')
   shader.fragmentShader='uniform float flukeSeed;varying vec3 hidePos;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float grooves=atan(hidePos.x,max(.2,-hidePos.y))*29.;
    float throat=smoothstep(1.,3.,-hidePos.y)*smoothstep(0.,7.,-hidePos.z);
    float pattern=pow(.5+.5*cos(grooves),4.)*(1.-smoothstep(.5,2.,fwidth(grooves)));
    float mottling=texture2D(grain,hidePos.xz*.042+hidePos.y*.013).r;
    diffuseColor.rgb*=.78+.44*mottling-.45*throat*pattern;
    // Broken black margin around the pale underside, unique to each tail.
    if(hidePos.z>13.5&&abs(hidePos.x)>1.){
     float x=abs(hidePos.x);
     float band=abs(hidePos.z-16.+.31*sin(x*2.+flukeSeed*21.)-.021*x*x);
     float white=1.-smoothstep(.78,1.56,band+.1*x+.62*(mottling-flukeSeed));
     float edge=sin(hidePos.x*3.26+flukeSeed*17.)*.23+.32*sin(hidePos.x*1.47+flukeSeed*9.);
     float island=length(vec2((x-3.9-.9*sign(hidePos.x))*1.6,hidePos.z-16.2+edge));
     white*=smoothstep(.09,.62+flukeSeed,island);
     white*=.63+.37*smoothstep(.02,.38,abs(edge)+mottling*.2);
     float lower=1.-smoothstep(.06,.28,hidePos.y);
     diffuseColor.rgb=mix(vec3(.032,.053,.064),vec3(.82,.83,.74),white*(.12+.88*lower));
    }
   `)
  }
  const blow=whaleBreath()
  m.add(blow);m.userData.blow=blow
 }else{
  skin.customProgramCacheKey=()=>porpoise?'harbour':'whiteSide'
  skin.onBeforeCompile=shader=>{
   shader.uniforms.stripeSeed={value:pattern}
   shader.vertexShader='varying vec3 swimPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n swimPos=position;')
   shader.fragmentShader='uniform float stripeSeed;varying vec3 swimPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float z=swimPos.z;
    float y=swimPos.y+.73-.065*z-.32*cos(.44*z+stripeSeed);
    float stripe=(1.-smoothstep(.17,.69,abs(y)))*smoothstep(-13.,-7.,z)*(1.-smoothstep(4.,13.,z));
    float cape=smoothstep(.3,1.85,y-.68*cos(z*.51));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.055,.084),cape*.53);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.77,.8),stripe*${porpoise?'.13':'.57'});
   `)
  }
 }
 flexSkin(m,skin)
 m.add(new T.Mesh(geo,skin))
 m.scale.setScalar(porpoise ? .84 : small ? 1.18 : 2.35)
 return m
}

// Small settlements follow the inland axis of each destination ramp.
// The dock group supplies the rotation, including on reverse departures.
// Match the pavement, verges and markings to a single continuous profile.
// The last section falls away below the tree line on the far side of the rise.
function paveApproach({triangle},{axis,bend,end,wide,main}){
 const start=wide?1000:320
 function height(v){
  const grade=main?15.2+6*smooth(1030,1610,v)+16*smooth(2020,2660,v):
   wide?15.2+12*smooth(1070,1350,v):14.67+9*smooth(565,805,v)
  return grade-(main?40:29)*smooth(end-136,end,v)
 }
 const width=v=>wide?(main?64:71)-13*smooth(bend,end,v):35-12*smooth(320,456,v)
 for(let v=start;v<end;v+=10){
  const x=axis(v),z=axis(v+10),h=height(v),k=height(v+10),w=width(v),q=width(v+10)
  function strip(l,r,dy,c,left=l,right=r,outer=dy){
   const A=[x+l,h+dy,v],B=[x+r,h+outer,v],C=[z+right,k+outer,v+10],D=[z+left,k+dy,v+10]
   triangle(A,B,C,c);triangle(A,C,D,c)
  }
  strip(-w,w,0,0x53595b,-q,q)
  strip(-.64,.64,.12,0xeab950)
  for(const s of [-1,1]){
   strip(s*(w-3),s*(w-2),.12,0xfaf0d8,s*(q-3),s*(q-2))
   if(wide&&v%30===0)strip(s*w*.5,s*(w*.5+1),.13,0xfaf0d8,s*q*.5,s*(q*.5+1))
   strip(s*w,s*(w+5),0,0x908978,s*q,s*(q+5))
   strip(s*(w+5),s*(w+17),0,main?0x76736c:0x727249,s*(q+5),s*(q+17),-18)
   if(main)strip(s*(w+17),s*(w+17),-18,0x686766,s*(q+17),s*(q+17),-40)
  }
 }
}
// Local -Z faces the inbound ferry. Keep the small-craft docks on the
// sheltered side of the existing approach, outside the docking channel.
function landingWaterfront(yard,index){
 const {tier,tube,triangle,bridge,cap}=yard
 const cream=0xffedc9,cedar=0xa3653f,rail=0x344d52,pine=0x23655d
 const box=(x,y,z,w,h,d,c)=>tier(y,h,w/2,z-d/2,z+d/2,c,0,x)
 const pole=(x,y,z,h,r,c)=>tube([x,y,z],[x,y+h,z],r,c,8)
 function deck(x,z,w,d,y){
  box(x,y-2,z,w,2,d,0x644b39)
  for(let j=0;j<d;j+=3)box(x,y,z-d/2+j+1.5,w,.34,2.9,j%2?0xb68a61:0xc0956f)
  for(let s of [-1,1])for(let j of [-1,1]){
   const u=x+s*(w/2-1.6),v=z+j*(d/2-1.6)
   pole(u,-6,v,y+11,1.25,rail);pole(u,y+4,v,1.2,1.34,cream)
  }
 }
 function skiff(x,y,z,length,width,paint,sail=false){
  const ring=(h,w,d)=>[[0,-.53],[.38,-.32],[.5,0],[.4,.44],[-.4,.44],[-.5,0],[-.38,-.32]].map(([a,b])=>[x+a*w,y+h,z+b*d])
  const top=ring(width*.28,width,length)
  bridge(ring(-width*.12,width*.65,length*.82),top,paint)
  bridge(top,ring(width*.32,width,length),cream)
  cap(ring(width*.32,width,length),cedar)
  box(x,y+width*.32,z+length*.19,width*.58,.4,length*.22,rail)
  if(!sail)return
  box(x,y+width*.32,z-3,width*.77,4,14,cream)
  box(x,y+width*.32+2,z-3,width*.79,1.35,12,rail)
  const tip=y+length*1.26
  pole(x,y+4,z-5,tip-y-4,.47,cream)
  tube([x,tip-3,z-5],[x,y+5,z-length*.48],.16,rail)
  tube([x,tip-2,z-5],[x,y+5,z+length*.42],.16,rail)
  tube([x,y+11,z-5],[x,y+11,z+14],1.3,paint)
  triangle([x,tip,z-5],[x,tip-5,z-5],[x+8,tip-3,z-4],0xe27a40)
 }
 function table(x,y,z){
  for(let s of [-1,1]){
   tube([x-6,y,z+s*4],[x+3,y+4,z+s*4],.55,cedar)
   tube([x+6,y,z+s*4],[x-3,y+4,z+s*4],.55,cedar)
   box(x+s*5,y+2,z,3,.7,12,cedar)
  }
  box(x,y+4,z,7,.65,13,0xc89b65)
 }
 if(index===0){
  // Fulford market veranda, produce stalls and striped parasols.
  deck(-109,168,124,62,14)
  for(let i=0;i<3;i++){
   const x=-148+i*38,z=154+(i%2)*16
   table(x,14.4,z);pole(x,18,z,14,.4,rail)
   for(let j=0;j<12;j++){
    const edge=a=>[x+14*cos(a),29,z+14*sin(a)]
    triangle([x,34,z],edge(j*PI/6),edge((j+1)*PI/6),j%2?cream:[0xbf4735,pine,0xd79634][i])
   }
   box(x,14.3,188,26,6,9,cedar)
   for(let k=0;k<6;k++)box(x-10+k*4,20.3,188,3.6,2,7,[0xd95936,0x89a644,0xeca64a][k%3])
  }
  for(let i=0;i<=10;i++)pole(-169+i*12,14,138,6,.41,cream)
  tube([-169,20,138],[-49,20,138],.55,cream)
 }else if(index===2){
  // Mayne's tidal launch and park picnic grove.
  const a=[-129,-2,164],b=[-99,-2,164],c=[-99,15,263],d=[-129,15,263]
  triangle(a,b,c,0xb1a899);triangle(a,c,d,0xb1a899)
  for(let i=0;i<=19;i++){
   const z=164+i*5,y=-2+17*(z-164)/99
   tube([-129,y,z],[-99,y,z],.35,0x847d70)
  }
  box(-114,1,280,30,14,35,0xadaba2)
  deck(-72,290,49,48,14)
  table(-64,14.4,283);table(-85,14.4,292)
 }else{
  const marina=index===1
  const z=marina?211:191
  deck(-58,z,22,23,14)
  for(let side of [-1,1]){
   const v=z+side*7
   for(let h of [0,6])tube([-69,14+h,v],[-112,3+h,v],.66,cream)
   for(let i=0;i<=6;i++)pole(-69-i*7,14-i*1.8,v,6,.37,rail)
  }
  for(let j=0;j<12;j++)box(-71-j*3.6,13.3-j*.92,z,3.8,.86,14,cedar)
  deck(-128,z,32,marina?108:69,3)
  if(marina){
   for(let i=0;i<3;i++){
    const v=z-43+i*38
    deck(-92,v,39,8,3)
    skiff(-92,.3,v+17,27,10,[0x327987,0xa63f32,cream][i])
   }
   skiff(-154,.2,z-22,42,15,0x265d80,true)
   skiff(-154,.2,z+20,37,14,cream,true)
   for(let i=0;i<4;i++)skiff(-137+i*5,4,z+26,22,4,[0xf8b337,0xc2462f,0x298b85,0xf08544][i])
  }else{
   skiff(-154,.2,z+6,43,15,0x91352c,true)
   skiff(-102,.2,z+26,24,9,0x426755)
   pole(-122,3,z-22,42,.58,cream)
   for(let i=0;i<5;i++)triangle([-122,42-i*5,z-22],[-122,38-i*5,z-22],[-114,40-i*5,z-22],i%2?cream:0xca5244)
   for(let i=0;i<3;i++)for(let j=0;j<2;j++)box(-135+i*5,3.5+j*4,z-20,4.7,3.8,6,j?cedar:pine)
  }
 }
}

function landingVillage(dock,index){
 const parking=parkingLot(dock)
 const {centre}=landings[index]
 const yard=shipyard(),{tier,triangle,tube,mesh}=yard
 landingWaterfront(yard,index)
 const chalk=0xfaf0d8,glass=0x203e4a,timber=0x745340,iron=0x344650,asphalt=0x555e61
 paveApproach({triangle},accessRoads[index])
 const palette=[0xa33e29,0x518a85,0xe1b15d,0xf5edda,0x4a7086,0xb06243]
 const shops=['FULFORD MARKET','OTTER BAY STORE','VILLAGE BAY CAFÉ','STURDIES BAY COFFEE']
 const plan=[
  [[-1,361],[-1,457],[1,508],[-1,549],[1,589],[-1,656],[1,690]],
  [[1,348],[-1,410],[1,502],[-1,553],[1,630]],
  [[-1,357],[1,399],[-1,485],[1,510],[1,624]],
  [[1,365],[-1,423],[1,480],[-1,545],[1,592],[-1,651]],

 ][index]
 for(let [i,[side,v]] of plan.entries()){
  const x=centre(v)+side*(86+(i%2)*8)
  const w=i===0?33:22+(i%3)*3,h=14.8+(i===0?27:18+((index+i)%3)*6)
  localBlock(dock,x,v,2*w+6,50,h+15)
  const wall=palette[(i+index*2)%palette.length],roof=i%3===2?0x8d3c2f:iron
  const part=(dx,y,dz,width,height,depth,c)=>tier(y,height,width/2,v+dz-depth/2,v+dz+depth/2,c,0,x+dx)
  // Footings, board siding, pitched roofs and seaward verandas.
  part(0,4,0,2*w+6,10.8,48,0x817a6a)
  part(0,14.8,0,w*2,h-14.8,39,wall)
  for(let s of [-1,1]){
   const a=[x+s*(w+3),h-1,v-25],b=[x+s*(w+3),h-1,v+23],c=[x,h+15,v+23],d=[x,h+15,v-25]
   triangle(a,b,c,roof);triangle(a,c,d,roof);tube(a,d,.88,chalk)
   triangle([x-w,h,v+s*19.5],[x+w,h,v+s*19.5],[x,h+15,v+s*19.5],wall)
   part(s*(w-.62),14.8,-19.8,1.2,h-15,.9,chalk)
   part(s*w,20,1,1.1,9,16,chalk)
   part(s*(w+.6),21,1,.6,7,14,glass)
   for(let offset of [10,w-5]){
    part(s*offset,19,-19.9,8.5,10,1,chalk)
    part(s*offset,20,-20.5,7,8,.56,glass)
    part(s*offset,20,-20.87,.42,8,.36,chalk)
    part(s*offset,25.6,-20.88,7,.38,.37,chalk)
    part(s*offset,18.68,-20.35,9.2,.52,2,chalk)
   }
   part(s*(w-2),15,-30,1.15,15,1.15,chalk)
   tube([x+s*(w-2),25,v-30],[x+s*(w-6),29.55,v-30],.44,chalk)
   part(s*4,15,-20.22,.83,14.4,1,chalk)
   // Cedar benches and slatted planter boxes at the village shops.
   if(!i){
    const b=s*16
    for(let k=-1;k<=1;k++)part(b,16.78,-25+k*.95,12,.43,.81,timber)
    for(let k=0;k<2;k++)part(b,17.65+k,-23.75,12,.76,.46,timber)
    for(const k of [-4,4])part(b+k,15.15,-25,.67,1.74,3.1,iron)
    part(s*26,15.18,-28,5.5,3.5,5.5,timber)
    for(const y of [15.68,18.16])part(s*26,y,-28,5.72,.36,5.72,iron)
    for(let k=0;k<13;k++){
     const a=k*2.4
     const foot=[x+s*26,18.52,v-28],tip=[foot[0]+3*cos(a),20+2*sin(k*1.41),foot[2]+3*sin(a)]
     triangle(foot,tip,[tip[0]+sin(a),tip[1]+1.4,tip[2]-cos(a)],k%2?0x759649:0x417345)
    }
   }
  }
  part(0,14,-26,w*2,1.26,13,timber)
  part(0,15,-20,7.4,14,1.1,iron)
  part(0,22,-20.75,5,6,.49,glass)
  part(2.71,19.3,-21,.37,2,.59,0xecbd76)
  part(0,15.31,-22.4,9.3,.18,3.26,0x453c36)
  part(0,28.56,-20,8.5,.91,1.6,chalk)
  for(let j=-2;j<=2;j++)part(0,h+5+j*.68,-20.8,4.68,.25,.48,chalk)
  part(0,29.6,-26,2*w+3,1.11,14,i%2?roof:0x377775)
  part(0,h+2,-19.9,6,6,.76,chalk);part(0,h+2.7,-20.4,4.7,4.6,.51,glass)
  part(w*.57,h-1,10,4,16,4,0x834a34)
  if(!i){
   for(let side of [-1,1])part(side*24,29,-32.8,1.5,10,1.5,timber)
   const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128
   const g=canvas.getContext('2d')
   g.fillStyle='#103946';g.fillRect(0,0,768,128)
   g.fillStyle='#ffedc5';g.font='bold 68px Georgia';g.textAlign='center'
   g.fillText(shops[index],384,86,724)
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
   const sign=new T.Mesh(new T.PlaneGeometry(61,10),new T.MeshBasicMaterial({map,polygonOffset:true,polygonOffsetUnits:-2}))
   sign.rotation.y=PI;sign.position.set(x,34,v-34.3);dock.add(sign)
  }
  const car=palette[(index+i+3)%6]
  const pad=14.7+9*smooth(565,805,v)
  part(-side*(w+11),5,-5,13,pad-5,23,0x777673)
  parking.add(x-side*(w+11),pad,v-5,(index+i)%4,car,i%2===1)
 }
 for(let v=350;v<700;v+=78){
  const u=centre(v)+37
  tube([u,11,v],[u,41,v],.68,iron)
  tube([u,41,v],[u-6,41,v],.52,iron)
  tier(39.4,1.5,2.4,v-1.65,v+1.65,0xeab46e,0,u-6)
 }
 parking.finish()
 const village=mesh()
 lightWindows(village.geometry,village.material,false,true)
 dock.add(village)
}

// A broad loading apron, Quay Market, passenger concourse and highway.
function tsawwassen({block,lanes,label,hall,parked,kiosk,bus}){
 const paving=0x535a5d,line=0xf5ebd2,blue=0x17638b,glass=0x214659,ochre=0xe9b750
 block(0,7,705,950,16,600,paving)
 for(const u of [-340,-172,0,172,340]){
  for(const side of [-1,1]){
   block(u+side*31,15.2,466,1,.2,120,ochre)
   block(u+side*49,16,460,9,2,100,line)
   for(let j=0;j<5;j++)block(u+side*11,15.19,421+j*21,1,.23,12,line)
  }
  for(let i=-2;i<=2;i++)for(let j=0;j<2+(i+2)%3;j++)parked(u+11*i,450+j*18)
 }
 for(let i=0;i<28;i++)block(-438+i*32,15.17,541,15,.2,1.2,line)
 lanes(-458,8,565,9,true)
 lanes(-316,10,565,21);lanes(-193,9,565,21)
 lanes(49,8,568,21);lanes(152,12,568,21)
 lanes(307,14,728,12,false,true)
 for(const u of [-331,-204,-86,30,140,288,459]){
  block(u,15.55,747,5,1,366,line)
  for(const v of [570,728,912]){
   block(u,43,v,1.6,56,1.6,glass)
   block(u,71,v,17,1.7,4,line)
  }
 }
 hall(381,615,157,94,35)
 label('PASSENGER TERMINAL',381,38,567,143,14)
 for(let i=0;i<5;i++)bus(326+24*i,695,12,42)
 // Split gables and clerestory above the market's waterfront windows.
 hall(86,462,75,88,37)
 for(const u of [66,106])block(u,56,414,38,9,2,glass)
 label('QUAY MARKET',86,36,410,73,10)
 hall(-254,466,91,84,34)
 hall(-270,470,39,45,70)
 block(-270,89,470,62,15,52,glass)
 block(-270,98,470,68,3,57,line)
 for(let u of [-285,-278,-256])block(u,107,472,1,28,1,glass)
 label('TSAWWASSEN',-254,36,423,88,13)
 for(const u of [-460,460])for(let i=0;i<11;i++)block(u,10,420+i*56,32,14,30,0x82827b,.2*i)
 for(let i=0;i<10;i++)kiosk(-148+i*18,966,i===8)
 block(-67,37,966,187,3,44,blue)
 label('VEHICLE CHECK-IN',-67,40,943,126,12)
 // A low operations building at the departure end of the apron.
 hall(-242,959,100,59,29)
}

// Fictional cedar carvings. Each form is assembled as one wood mesh.
// The water-facing side is local +Z, with relief above the round shaft.
function cedarCarving(design){
 const yard=shipyard(),{cap,bridge,tube,triangle,tier}=yard
 const wood=0xac673d,pale=0xe5ae73,cut=0x6c3826,black=0x211e20,
  vermilion=0xb93723,green=0x21847c,bone=0xffe6bb
 const sides=[-1,1]
 function form(rows,paint,x=0,n=20){
  let last
  for(const [y,w,d,z=0] of rows){
   const ring=Array.from({length:n},(_,i)=>[x+w*sin(2*PI*i/n),y,z+d*cos(2*PI*i/n)])
   if(last)bridge(last,ring,paint);else cap(ring,paint)
   last=ring
  }
  cap(last,paint)
 }
 function oval(x,y,z,w,h,paint,tilt=0){
  const rim=Array.from({length:20},(_,i)=>{
   const u=w*cos(PI*i/10)
   return [x+u,y+h*sin(PI*i/10)+u*tilt,z]
  })
  cap(rim,paint)
  bridge(rim,rim.map(([x,y,z])=>[x,y,z-.45]),paint)
 }
 function feather(a,b,w,paint){
  const [x,y,z]=a,[dx,dy]=[b[0]-x,b[1]-y],d=Math.hypot(dx,dy)
  const rim=Array.from({length:16},(_,i)=>{
   const f=(1+cos(i*PI/8))/2,h=w*sin(i*PI/8)*(1.3-.76*f)/d
   return [x+dx*f-dy*h,y+dy*f+dx*h,z]
  })
  cap(rim,paint);bridge(rim,rim.map(([x,y,z])=>[x,y,z-.58]),paint)
 }
 function eyes(y,accent){
  for(const s of sides){
   oval(3.34*s,y,6.42,3.58,2.55,black,.23*s)
   oval(3.34*s,y,6.57,3.04,1.96,accent,.23*s)
   oval(3.19*s,y,6.73,2.21,1.38,bone,.21*s)
   oval(3.02*s,y,6.89,1.23,1.23,black)
   oval(2.75*s,y+.42,7.02,.29,.29,pale)
   feather([.24*s,y+1.93,6.52],[7.18*s,y+4.22],.77,black)
  }
 }
 function mask(y,bird){
  form([[y-7,5,4],[y-5,7.2,6],[y+2,7.72,6.5],[y+5,7,5.8],[y+6,5,5]],wood)
  eyes(y+1,bird?green:vermilion)
  for(let s of sides){
   oval(5.19*s,y-2,5.43,1.83,1.4,bird?vermilion:green)
   oval(5.19*s,y-2,5.61,.88,.76,cut)
  }
  if(bird){
   form([[y-6,.22,.47,11],[y-4,1.13,3.8,8.4],[y-2,2.17,4.36,7.78],[y+.4,1.86,2.74,6.83],[y+2,.86,1.3,6]],pale)
   form([[y-6,.25,.3,11],[y-4,1,1,11.32],[y-2,1.55,1.35,10.85]],black)
   for(let s of sides)tube([s*.83,y-.89,10.05],[s*1.54,y-.91,9.89],.26,cut)
  }else{
   for(let s of sides){
    oval(s*5.23,y+5.1,2.15,2.42,3.05,wood)
    oval(s*5.23,y+5.1,2.32,1.62,2.18,black)
    oval(s*5.23,y+5.1,2.49,.91,1.42,vermilion)
   }
   form([[y-6.6,3.3,2,5.6],[y-4.1,5.36,3.76,6.1],[y-1.7,4.6,3.7,6.35],[y-.44,2.2,2.2,6.5]],pale)
   oval(0,y-4.22,9.95,4.5,1.78,vermilion)
   oval(0,y-4.22,10.1,3.88,1.18,black)
   for(let j=-3;j<=3;j++)tier(y-4.58,.87,.39,9.95,10.33,bone,0,j*.99)
   oval(0,y-1.83,10.18,2.73,1.24,black)
   for(let s of sides)oval(s*1.25,y-1.9,10.36,.58,.39,cut)
  }
 }
 function wings(y,wide){
  for(let s of sides){
   const reach=wide?30:10,drop=wide?4:21
   const front=[[4,y+4],[reach,y+drop*.18+4],[reach-1,y-drop],[6,y-12]].map(([x,h])=>[s*x,h,2])
   cap(front,black)
   const back=front.map(([x,h])=>[x,h,-2])
   bridge(front,back,wood);cap(back,cut)
   if(wide){
    for(let i=0;i<6;i++){
     const x=8+i*3.72,h=y-11+i*1.37
     feather([s*x,y+1,2.7],[s*(x+2),h],1.8,i%2?green:vermilion)
     feather([s*x,y,2.92],[s*(x+1.75),h+.84],.78,bone)
    }
    feather([s*7,y+2,2.67],[s*29,y+3],1,pale)
   }else{
    for(let i=0;i<3;i++)feather([s*(6.2+i*1.28),y+2,2.64],[s*(5.5+i*1.5),y-13-i*3],.63,i===1?bone:green)
   }
  }
 }
 form([[-.25,7.6,7.6],[0,7.28,7],[13,6.6,6.38],[27,6,5.7],[49,5.63,5.4]],wood)
 for(let y of [1,4,21,24,39])form([[y,7.06,6.83],[y+.94,7.06,6.83]],y%2?black:vermilion)
 for(let s of sides){
  for(let j=0;j<3;j++)feather([s*(1+j*1.95),4.8,7],[s*(2+j*1.95),design===1?8.3:10.3],.99,[cut,green,black][j])
  oval(4*s,31,5.77,2.6,6.4,cut)
  for(let j=0;j<3;j++)oval(s*(2.5+j*1.58),29,6.18,.59,2.98,pale)
 }
 if(design===0){
  mask(17,false);wings(43,true);mask(48,true)
  oval(0,32,6.62,4.65,5.3,black);oval(0,32,6.8,3.85,4.42,green)
  oval(0,32,7,2.85,3.31,pale);oval(0,32,7.15,1.93,2.4,vermilion)
 }else if(design===1){
  mask(15,true);mask(46,false)
  // A salmon clasped across the front of the shaft.
  oval(0,31,7.46,10.6,3.39,black)
  oval(-.4,31,7.63,9.26,2.8,green)
  for(let s of sides)feather([7.5,31,7.51],[14,31+s*4],1.73,vermilion)
  oval(-6.16,31.42,7.8,1.67,1.27,bone);oval(-6.16,31.42,8,.86,.88,black)
  for(let j=0;j<4;j++)feather([-3+j*2.31,33,7.89],[-1+j*2.31,29],.66,pale)
  for(let s of sides)for(let j=0;j<3;j++)oval(s*(3+j*1.34),34,8.15,.61,2,pale,.15*s)
 }else{
  mask(17,false);wings(41,false);mask(36,true)
  form([[41,6.5,5.6],[48,7,6],[50,6,5]],black)
  for(let s of sides){
   feather([s*6,43,5.8],[s*1,48],1.3,bone)
   feather([s*.5,48,6.1],[s*5,49],.87,green)
  }
  form([[49,4.7,4],[55,3.5,3],[63,1.64,2],[68,.32,.73]],cut)
  feather([0,50,4.18],[0,62],1.83,vermilion)
 }
 const pole=yard.mesh()
 pole.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 cedar;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncedar=position;')
  shader.fragmentShader='varying vec3 cedar;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 uvWood=vec2(cedar.x+.38*cedar.z,cedar.y*.083);
   float vein=texture2D(grain,uvWood*.062).g;
   diffuseColor.rgb*=(.73+.50*vein)*(.78+.22*smoothstep(-1.,6.,cedar.y));
  `)
 }
 return pole
}
