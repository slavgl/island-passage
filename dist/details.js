// Small regional fittings share their host mesh. Airborne details use the
// scene clock so their motion continues during a viewfinder exposure.
function garden(yard,x,y,z,half){
 const {tier,tube}=yard
 tier(y,1.85,half,z-1.45,z+1.45,0x785039,0,x)
 tier(y+1.85,.35,half+.21,z-1.63,z+1.63,0xbd8d63,0,x)
 for(let i=0;i<half*2;i++){
  const u=x-half+i+.5,v=z+sin(i*6.8),h=y+3.3+.77*cos(i*5.7)
  tube([u,y+2,v],[u+.3,h,v+.32],.83,i%2?0x42633c:0x638145,5)
  tube([u+.3,h,v+.32],[u+.42,h+.59,v+.48],.42,[0xd9455e,0xffbc47,0xffeedc][i%3],5)
 }
}
// Layer loose sprays of leaves around twig tips. The darker bases
// keep some volume when viewed against a bright bank.
function gardenCrown({triangle},x,y,z,r,shade,leaf,count=40){
 for(let i=0;i<count;i++){
  const a=2.39996*i+x,b=sin(i*13.34+z),k=.23+.54*(.5+.5*cos(i*6.83))
  const u=x+r*k*cos(a),v=z+r*k*sin(a),h=y+r*(.43*b-.31*k)
  const t=a+.82*sin(i*3.63),w=r*(.13+.061*sin(i*7.3)),length=r*(.37+.16*cos(i*4.8))
  const root=[u-.24*r*cos(t),h-.18*r,v-.24*r*sin(t)]
  const end=[u+length*cos(t),h+r*(.29+.24*cos(i*1.98)),v+length*sin(t)]
  const mid=[u,h+.13*r,v]
  const tint=b<-.26?shade:leaf
  for(const side of [-1,1]){
   const edge=[u-side*w*sin(t),h+.036*r,v+side*w*cos(t)]
   triangle(root,edge,mid,shade,tint,leaf)
   triangle(mid,edge,end,leaf,tint,tint)
  }
 }
}
// An open-centre, pruned apple tree. Each fork carries several
// smaller shoots rather than a single solid crown.
function orchardTree(yard,x,y,z,seed){
 const bark=0x614333
 const fork=[x+.38,y+3.47,z-.17]
 yard.tube([x,y-1.2,z],fork,.32,bark,8)
 const tips=[]
 for(let i=0;i<6;i++){
  const a=seed+i*2.4,r=3.86+.71*sin(i*7.71)
  const h=y+6.7+1.2*cos(i*3.72)+i*.33
  const elbow=[x+r*.63*cos(a-.29),h-1.87,z+r*.63*sin(a-.29)]
  yard.tube(fork,elbow,.195,bark,6)
  for(let j=-1;j<=1;j++){
   const b=a+j*.6,d=j===0?r*.6:r
   const twig=[x+d*cos(b),h+(j===0?1.69:.66*sin(i+j)),z+d*sin(b)]
   const mid=elbow.map((p,k)=>p*.45+twig[k]*.55)
   mid[1]-=.41
   yard.tube(elbow,mid,.115,bark,5)
   yard.tube(mid,twig,.074,0x735033,5)
   tips.push(twig)
  }
 }
 return tips
}
// A shared cutout of individual leaf sprays on intersecting, tilted
// branches. The six forks stay anchored as the camera circles the tree.
let orchardPaint,vinePaint
function fruitBoughs(tips,vine=false){
 let material=vine?vinePaint:orchardPaint
 if(!material){
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=256
  const ctx=sheet.getContext('2d')
  let state=385
  const next=()=> (state=state*16807%2147483647)/2147483647
  for(let j=0;j<51;j++){
   const a=2.4*j,r=101*Math.sqrt(next()),x=128+r*cos(a),y=124+.91*r*sin(a)
   ctx.beginPath();ctx.moveTo(128,137);ctx.quadraticCurveTo(128+(x-128)*.69,y+26,x,y)
   ctx.lineWidth=1.35;ctx.strokeStyle='#53432a';ctx.stroke()
   for(let k=0;k<16;k++){
    const angle=next()*PI*2,d=next()*22,u=x+d*cos(angle),v=y+d*sin(angle)
    const l=.45+next()*.53+.41*(1-v/256)
    ctx.save();ctx.translate(u,v);ctx.rotate(angle-.5)
    ctx.fillStyle='rgb('+[104,142,57].map(n=>Math.round(n*l)).join(',')+')'
    ctx.beginPath()
    if(vine){
     ctx.fillStyle='rgb('+[124,157,48].map(n=>Math.round(n*l)).join(',')+')'
     ctx.moveTo(-7,0)
     for(const [a,b] of [[-9,-7],[-4,-5],[0,-11],[3,-5],[12,0],[3,5],[0,11],[-4,5],[-9,7]])ctx.lineTo(a,b)
    }else{
     ctx.moveTo(-6,0);ctx.quadraticCurveTo(0,-7,9,0);ctx.quadraticCurveTo(1,6,-6,0)
    }
    ctx.fill()
    ctx.restore()
   }
   if(!vine&&j%6===1){
    const apple=ctx.createRadialGradient(x-2,y+3,1,x,y+6,6)
    apple.addColorStop(0,'#f8be63');apple.addColorStop(.47,'#c14b2c');apple.addColorStop(1,'#76261e')
    ctx.fillStyle=apple;ctx.beginPath();ctx.ellipse(x,y+6,5.4,5.7,0,0,PI*2);ctx.fill()
   }
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  material=new T.MeshLambertMaterial({map,alphaTest:.39,side:T.DoubleSide,vertexColors:true})
  material.onBeforeCompile=facadeLight
  if(vine)vinePaint=material;else orchardPaint=material
 }
 const positions=[],uv=[],colors=[],indices=[]
 tips.forEach(([x,y,z],j)=>{
  for(let i=0;i<4;i++){
   const a=i*PI/4+j*2.4,r=(vine?1.94:2.77)+.34*sin(j*3.7+i),tilt=i===3?.96:.58*sin(i+j)
   const n=positions.length/3
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    positions.push(x+r*(u*cos(a)-v*sin(a)*sin(tilt)),y+.82*r*v*cos(tilt),z+r*(u*sin(a)+v*cos(a)*sin(tilt)))
    const light=(vine?.62:.8)+v*.23+.12*cos(j)
    colors.push(light,light,light);uv.push(.5+.5*u,.5+.5*v)
   }
   indices.push(n,n+1,n+2,n,n+2,n+3)
  }
 })
 const g=new T.BufferGeometry().setIndex(indices)
 for(const [key,data,n] of [['position',positions,3],['uv',uv,2],['color',colors,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,n))
 g.computeVertexNormals()
 return new T.Mesh(g,material)
}
// Survey side lots on the same terrain as the cottages. Across a field
// X follows the fence, positive Z faces downhill toward the lane.
function surveyFarms(homes){
 const fields=[],probe=new V(),below=new V()
 const built=homes.filter(p=>!p.unbuilt&&p.heading!==undefined)
 // Keep isolated cottages between farms, with the busiest routes first.
 built.sort((a,b)=>Math.hypot(a[0],a[2])-Math.hypot(b[0],b[2]))
 function height(x,z){
  probe.set(x,240,z);below.set(x,0,z)
  return 240-clearTerrain(probe,below,'ground')
 }
 for(const home of built){
  if(fields.length>=16)break
  const [a,,b]=home
  if(!nearShore([a,0,b],255))continue
  const angle=home.heading,c=cos(angle),s=sin(angle)
  for(const dir of [-1,1]){
   const x=a+c*dir*78+s*9,z=b-s*dir*78+c*9
   if(siteClear(x,z)||nearShore([x,0,z],55)||apronDistance(x,z)<90)continue
   if(fields.some(f=>Math.hypot(f.x-x,f.z-z)<950))continue
   if(built.some(p=>p!==home&&Math.hypot(p[0]-x,p[2]-z)<85))continue
   const ground=(u,v)=>height(x+c*u+s*v,z-s*u+c*v)
   let good=true
   const levels=[]
   for(let j=-3;j<=3&&good;j++)for(let i=-4;i<=4;i++){
    const u=i*10,v=j*9,h=ground(u,v)
    if(!(h>5&&h<145)||siteClear(x+c*u+s*v,z-s*u+c*v)||
      (i>-4&&abs(h-levels.at(-1))>4.8)||(j>-3&&abs(h-levels[levels.length-9])>4.5)){good=false;break}
    levels.push(h)
   }
   if(!good||max(...levels)-min(...levels)>27)continue
   // Leave an opening down to the beach so conifers don't fill the
   // view from the rail. Stop at water rather than cutting across a cove.
   let reach=45
   while(reach<285&&ground(0,reach)>0)reach+=12
   const inside=(u,v)=>{
    const lateral=abs(c*(u-x)-s*(v-z)),depth=s*(u-x)+c*(v-z)
    return depth> -41&&depth<reach&&lateral<55-.073*max(0,depth-35)+4*sin(depth*.09+x)
   }
   fields.push({x,z,angle,dir,inside,ground,kind:['sheep','vines','horse','cow'][fields.length%4]})
   break
  }
 }
 return fields
}
// Low open-front field shelter, a braced gate and a small galvanized trough.
function fieldShelter(yard,field){
 const {tube,tier,triangle}=yard,{dir,ground,kind}=field
 const x=dir*22,z=-15,base=max(...[-9,9].flatMap(u=>[-6,6].map(v=>ground(x+u,z+v))))+.24
 const red=kind==='horse'?0x865c3f:0x903d2f,cream=0xe6d6af,beam=0x51392c,slate=0x374c51
 tier(base-8,8,9.26,z-6.1,z+6.1,0x514939,0,x)
 // A timber apron down to the actual pasture, with joists on the side.
 const apron=(u,t)=>[x+u,base+.24+t*(ground(x+u,z+13)-base-.27),z+6.42+t*6.58]
 for(let i=0;i<10;i++){
  const a=i/10,b=a+.098,deck=i%3?0x957354:0x85654a
  triangle(apron(-8,a),apron(8,a),apron(8,b),deck)
  triangle(apron(-8,a),apron(8,b),apron(-8,b),deck)
 }
 for(const side of [-1,1]){
  const u=side*8
  tube(apron(u,0),apron(u,1),.19,0x5a4839,5)
  triangle(apron(u,0),apron(u,1),[x+u,ground(x+u,z+6)-1,z+6],0x574533)
 }
 tier(base,.24,9.57,z-6.4,z+6.43,0xab9069,0,x)
 tier(base,9,9,z-6,z-5.4,red,0,x)
 for(const side of [-1,1]){
  const u=x+side*9
  tier(base,9,.28,z-6,z+6,red,0,u)
  for(const k of [2.4,6.81])tube([u,base+k,z-5.7],[u,base+k,z+5.7],.18,beam,4)
  tier(base+.31,7.83,.34,z+5.4,z+6.06,beam,0,x+side*4.04)
  tube([x+side*4,base+6.1,z+5.76],[x+side*6.3,base+8.38,z+5.76],.24,cream,4)
  tier(base+9.04,.31,4.58,z+6.02,z+6.21,cream,0,x+side*4.58)
  for(let j=-5;j<=5;j++)tier(base,9,.12,z+j-.08,z+j+.08,0xb97150,0,u+side*.34)
  for(const v of [z-6,z+6])tier(base,9.21,.42,v-.41,v+.41,cream,0,u)
  if(side===1)tier(base+8.26,.75,9.44,z+5.63,z+6.41,cream,0,x)
  for(const v of [z-6,z+6]){
   triangle([u,base+9,v],[x,base+13,v],[x,base+9,v],red)
   tube([u+side*1.31,base+8.62,v+.78],[x,base+13.2,v+.78],.26,cream,4)
  }
  const at=(d,v)=>[x+side*d,base+13.23-d*.45,z+v]
  triangle(at(0,-7),at(0,7),at(10.5,7),slate)
  triangle(at(0,-7),at(10.5,7),at(10.5,-7),slate)
  for(let j=-6;j<=6;j+=1.5)tube(at(0,j),at(10.42,j),.091,0x718082,4)
  tube([u,base+5,z+5.92],[u-side*3,base+8.41,z+5.92],.3,beam,4)
 }
 tube([x,base+13.29,z-7.11],[x,base+13.29,z+7.11],.22,slate)
 tier(base+9.66,1.53,1.17,z+5.91,z+6.17,beam,0,x)
 for(let j=0;j<4;j++)tier(base+9.68+j*.38,.147,1.17,z+6.14,z+6.32,cream,0,x)
 for(let j=-8;j<=8;j+=2)tier(base,8.46,.091,z-5.49,z-5.32,beam,0,x+j)
 for(let j=0;j<3;j++){
  const a=x+dir*(j===2?4.55:2.26+4.55*j),h=base+.24+(j===2?2.28:0)
  tier(h,2.27,2.23,z-3,z+.62,j===1?0xc49a49:0xddb959,.14,a)
  for(const k of [-1,1])tier(h,2.29,.064,z-3.02,z+.65,0x917331,0,a+k)
  for(let k=0;k<21;k++){
   const u=a+1.61*sin(k*3.38),v=h+1.09+.99*cos(k*4.65)
   tube([u-.38,v,z+.64],[u+.44,v+.1*sin(k),z+.63],.033,k%2?0xb6813f:0xf5cd71,3)
  }
 }
 const u=x-dir*15,v=z+3,h=ground(u,v)
 tier(h-1,2.91,4.21,v-1.86,v+1.86,0x667479,0,u)
 tier(h+1.91,.19,4.36,v-2,v+2,0x9bafb3,0,u)
 tier(h+2.1,.04,4.02,v-1.68,v+1.68,0x25474d,0,u)
 for(const k of [.58,1.48])tier(h+k,.11,4.27,v-1.91,v+1.91,0x849799,0,u)
 tube([u+3,h-1,v-2.24],[u+3,h+3.21,v-2.24],.138,0x425052)
 tube([u+3,h+3.17,v-2.24],[u+3,h+3.17,v-.67],.137,0x425052)
 tube([u+3,h+3.16,v-.67],[u+3,h+2.67,v-.67],.127,0x425052)
}
function buildFarm(field){
 const {ground,kind,angle,x,z,dir}=field
 const yard=shipyard(),{tube,tier,triangle}=yard
 const vine=kind==='vines',wood=vine?0x7b6243:0xa8815c
 let state=91+Math.floor(abs(x))
 const next=()=> (state=state*16807%2147483647)/2147483647
 // Mortised split rails follow ground level between every pair of posts.
 function run(u,v,dx,dz,n,gate=-1){
  let prev
  for(let i=0;i<=n;i++){
   const a=u+i*dx,b=v+i*dz,y=ground(a,b),latch=i===gate||i===gate-1
   const w=latch?.4:.264
   tier(y-1.1,5.24,w,b-w,b+w,latch?0x604437:0x7d6146,.037,a)
   if(prev){
    const [px,h,pz]=prev
    for(const r of i===gate?[.81,1.8,2.79,3.78]:[1.42,3.31])
     tube([px,h+r,pz],[a,y+r,b],i===gate?.135:.196,i===gate?0x667779:wood,4)
    if(i===gate){
     tube([px,h+.84,pz],[a,y+3.81,b],.116,0xbac2b5,5)
     for(const r of [1.1,3.48])tube([a,y+r,b],[a,y+r+.32,b],.456,0x3f3d37,6)
    }
   }
   prev=[a,y,b]
  }
 }
 run(-40,-27,10,0,8);run(-40,27,10,0,8)
 for(const s of [-1,1])run(s*40,-27,0,9,6,s===-dir?5:-1)
 if(!vine)fieldShelter(yard,field)
 // Leave the animal tracks short. Taller grasses and seed heads gather
 // along the rails, with small patches of white yarrow.
 for(let j=0;j<290;j++){
  const u=(next()-.5)*79,v=(next()-.5)*53
  if(abs(u-dir*22)<11&&v< -7)continue
  const edge=abs(u)>35||abs(v)>22,y=ground(u,v)
  const size=(edge?1.78:.67)*(.51+next()*.63)
  for(let k=0;k<8;k++){
   const a=next()*PI*2,d=next()*1.1,p=u+d*cos(a),q=v+d*sin(a),h=size*(.6+next()*.51)
   triangle([p-.14,y-.46,q],[p+.14,y-.46,q+.14],[p+.64*cos(a),y+h,q+.64*sin(a)],0x45512a,0x667032,k%3?0x99a44d:0xceb263)
  }
  if(edge&&j%4===0)for(let k=0;k<3;k++){
   const a=u+.6*cos(k*2),b=v+.6*sin(k*2)
   tube([a,y-.37,b],[a,y+size+.43,b],.038,0x697631,3)
   tube([a,y+size+.41,b],[a,y+size+.6,b],.197,0xeadece,5)
  }
 }
 const trellis=vine? vineyard(yard,field,next):null
 const mesh=yard.mesh()
 mesh.position.set(x,0,z);mesh.rotation.y=angle
 mesh.material.onBeforeCompile=facadeLight
 mesh.userData.range=1630
 mesh.userData.worldBounds=new T.Sphere(new V(x,ground(0,0),z),62)
 sceneryTiles.push(mesh);S.add(mesh)
 if(vine)mesh.add(...trellis)
 else pastureAnimals(field,mesh)
 // The mesh uses absolute terrain heights. Aim just above the pasture,
 // keeping the marker offset independent of the elevation of the farm.
 const name={sheep:'Sheep farm',horse:'Horse paddock',cow:'Cattle farm',vines:'Vineyard'}[kind]
 return {kind:name,body:mesh,origin:mesh.position.clone(),angle,eye:ground(0,0)+(vine?3:5),
  r:27,range:1120,sceneryTile:true,markerLift:vine?6:14}
}
function vineyard(yard,field,next){
 const {tube,tier}=yard,{ground}=field,tips=[],grapes=[],shade=[]
 for(let row=0;row<6;row++){
  const z=-21+row*8.37
  let prev
  for(let j=0;j<=12;j++){
   const x=-34+5.6*j,y=ground(x,z),h=4.7+.28*sin(row+j*.3)
   if(!(j%2))tube([x,y-.4,z],[x,y+5.67,z],.22,0x725438,6)
   if(j===0||j===12){
    const side=j?1:-1
    tube([x,y+4.87,z],[x+3.08*side,ground(x+3.08*side,z),z],.103,0x95866a,5)
   }
   if(prev){
    const [u,v]=prev
    for(const k of [2.37,4.57])tube([u,v+k,z],[x,y+k,z],.045,0x605c4e,3)
    const a=x-2.8,b=ground(a,z)
    tube([a-.55,b-.31,z],[a,b+2.58,z],.159,0x483422)
    for(const side of [-1,1]){
     tube([a,b+2.46,z],[a+side*2.39,b+3,z],.104,0x654426,4)
     const cx=a+side*1.31,cy=b+h-1.15+next()*.52
     tips.push([cx,cy+.43,z])
     if(next()<.23)continue
     const az=z+.63+next()*.31,ax=cx+.29*cos(j),ay=cy-1.05
     tube([cx,cy,z],[ax,ay,az],.044,0x806a39,4)
     for(let k=0;k<13;k++){
      const phase=2.4*k,r=.206*(1-k/15)
      grapes.push([ax+r*cos(phase),ay-.051*k,az+r*sin(phase),.097+next()*.042])
     }
    }
   }
   prev=[x,y]
   shade.push([x,0,z,4.3,1.91,.32])
  }
 }
 // Slatted picking crates left beside the headland.
 for(let j=0;j<3;j++){
  const x=32-j*4.58,z=24,y=ground(x,z)
  tier(y-.51,1.81,2,z-1.36,z+1.36,0x70482d,0,x)
  for(let k=0;k<3;k++)tier(y+k*.53,.43,2.06,z-1.43,z+1.43,0xb17b45,0,x)
  if(j)for(let i=0;i<74;i++)grapes.push([x+3.69*(next()-.5),y+1.46+.21*next(),z+2.36*(next()-.5),.16])
 }
 const leaves=fruitBoughs(tips,true)
 const fruit=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshLambertMaterial(),grapes.length)
 const m=new T.Matrix4()
 grapes.forEach(([x,y,z,r],i)=>{
  fruit.setMatrixAt(i,m.makeScale(r,r*1.07,r).setPosition(x,y,z))
  fruit.setColorAt(i,new T.Color([0x493654,0x614365,0x382c47][i%3]))
 })
 contactPads(leaves,shade,ground)
 return [leaves,fruit]
}
// Build tapered cross sections along the spine and each articulated limb.
// Dimensions here are in local animal units, nose toward positive X.
const pastureModels=new Map()
function pastureModel(kind,variant){
 const key=kind+variant
 if(pastureModels.has(key))return pastureModels.get(key)
 const goat=kind==='goat',sheep=kind==='sheep',horse=kind==='horse',dog=kind==='dog',cow=kind==='cow'
 const white=0xefe4cb,black=0x282326,brown=0x834427
 const coat=goat?[0xeee3ca,0x91572f,0x39312d,0xc4ad91][variant]:sheep?(variant===3?0x654f40:white):dog?0x292933:horse?[brown,0x4b3025,0xb69a70][variant%3]:variant%2?0x8e492d:0x342a26
 const leg=sheep?0x3c3028:coat,hair=variant===2&&horse?0xefe1ae:0x251c19
 const positions=[],colors=[],indices=[],hinges=[]
 let joint=0
 function sweep(rows,color,N=9,wool=false){
  const first=positions.length/3
  for(let i=0;i<rows.length;i++){
   const [x,y,z,w,d]=rows[i],a=rows[max(0,i-1)],b=rows[min(rows.length-1,i+1)]
   const angle=Math.atan2(b[1]-a[1],b[0]-a[0]),c=cos(angle),s=sin(angle)
   for(let j=0;j<N;j++){
    const q=2*j*PI/N,f=wool?1+.056*sin(j*5.82+i*3.7):1
    const p=x-s*w*cos(q)*f,h=y+c*w*cos(q)*f,t=z+d*sin(q)*f
    const ink=new T.Color(color).multiplyScalar((.81+.19*cos(q)*c)*(wool?1+.075*cos(i*3+j*1.77):1))
    positions.push(p,h,t);colors.push(ink.r,ink.g,ink.b);hinges.push(joint)
    if(i){
     const u=first+i*N+j,v=first+i*N+(j+1)%N
     indices.push(u-N,v-N,u,u,v-N,v)
    }
   }
  }
  const end=first+N*(rows.length-1)
  for(let k=1;k<N-1;k++)indices.push(first,first+k+1,first+k,end,end+k,end+k+1)
 }
 const H=horse?3.24:dog?2.12:sheep?2.16:2.85
 const depth=goat?.81:dog?.63:horse?.97:1.09
 const span=dog?1.45:horse?2.04:1.83
 const sections=[[-1.07,.08,.26],[-1,.03,.67],[-.8,.03,.97],[-.55,0,1],[-.24,-.05,1.04],[.13,-.063,1.07],[.47,0,1.02],[.73,.04,.97],[.92,.09,.78],[1,.07,.36]]
 sweep(sections.map(([x,y,r])=>[x*span,H+y,0,r*depth,r*depth*.77]),coat,16,sheep)
 for(const s of [-1,1])for(const front of [-1,1]){
  const x=front*span*.69+.18*s*front,z=s*depth*.47,hind=front<0
  const knee=x+(hind?-.31:.05),toe=x+(hind?-.22:.18)
  const size=dog?.71:goat?.82:1
  sweep([[x,H,z,.51*size,.324*size],[x+(hind?.23:0),H*.68,z,.34*size,.251*size],
   [knee,H*.43,z,.16*size,.158*size],[toe-.08,.46,z,.097*size,.11*size],[toe,.18,z,.125*size,.13*size]],leg,7)
  if(horse&&s===1)sweep([[toe-.062,.8,z,.135,.145],[toe,.24,z,.132,.14]],white,8)
  sweep([[toe,.38,z,.12,.13],[toe+.03,.16,z,.168,.154],[toe+.08,-.055,z,.202,.17]],dog?white:black,7)
 }
 joint=2
 if(goat)sweep([[-span,H+.32,0,.15,.14],[-span-.4,H+.76,0,.18,.16],[-span-.53,H+1,0,.04,.04]],coat,7)
 else sweep([[-span,H+.4,0,.114,.12],[-span-.33,H+.16,0,.175,.174],
  [-span-.5,H-(dog?-.18:.66),.03,.17,.18],[-span-.76,H-(dog?-.54:horse?2.46:sheep?.87:1.73),.14,.067,.082]],dog?white:sheep?coat:hair,8)
 joint=1
 const lift=goat?1.07:horse?1.94:dog?1.03:sheep?.82:.6
 const neck=span+(horse?1.05:cow?.83:.53),eye=neck+.45,Y=H+lift
 sweep([[span*.56,H,0,depth*.88,depth*.56],[span*.87,H+.41*lift,0,depth*.65,depth*.49],
  [neck,Y,0,horse?.39:.46,.381]],dog?white:coat,11,sheep)
 if(horse){
  sweep([[1.22,H+.85,0,.15,.19],[1.97,H+1.47,0,.22,.23],[neck,Y+.37,0,.09,.13]],hair,7)
  for(let j=0;j<10;j++){
   const f=j/10,x=1.33+f*1.69,h=H+.94+f*1.45
   sweep([[x,h,0,.137,.13],[x-.21,h-.32,.36,.118,.097],[x-.44,h-.92,.47,.024,.03]],hair,5)
  }
 }
 if(goat){
  for(const s of [-1,1])sweep([[neck,Y+.28,s*.21,.156,.14],[neck-.12,Y+.83,s*.34,.118,.098],[neck-.51,Y+1.25,s*.43,.079,.071],[neck-.98,Y+1.38,s*.51,.01,.01]],0x47362b,8)
  sweep([[eye,Y-.28,0,.19,.18],[eye-.19,Y-1,0,.037,.08]],hair,6)
 }
 const face=sheep?black:coat
 sweep([[neck-.22,Y,0,.26,.31],[neck+.16,Y+.02,0,.51,.433],[eye,Y-.09,0,.43,.39],
  [neck+.85,Y-.33,0,.27,.316],[neck+(horse?1.34:1.11),Y-(horse?.68:.44),0,.227,.27]],face,11)
 const nose=neck+(horse?1.34:1.11),ny=Y-(horse?.68:.44)
 sweep([[nose-.13,ny+.04,0,.24,.26],[nose+.08,ny,0,.225,.295],[nose+.17,ny,0,.139,.24]],cow?0xcc9680:black,8)
 for(const s of [-1,1]){
  sweep([[neck+.07,Y+.24,s*.23,.119,.108],[neck+.05,Y+.42,s*.46,.16,.12],
   [neck+(dog?-.24:.18),Y+(horse||dog?.84:.44),s*(horse?.48:.87),.03,.034]],horse?hair:face,7)
  sweep([[eye-.07,Y+.03,s*.389,.046,.028],[eye+.01,Y+.04,s*.4,.083,.042],[eye+.082,Y+.033,s*.39,.04,.017]],0x160f0c,7)
  sweep([[eye+.006,Y+.073,s*.441,.017,.013],[eye+.035,Y+.079,s*.443,.014,.012]],white,5)
  sweep([[nose+.133,ny+.07,s*.164,.036,.03],[nose+.189,ny+.03,s*.164,.032,.03]],black,6)
 }
 const g=new T.BufferGeometry().setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('joint',new T.Float32BufferAttribute(hinges,1))
 g.computeVertexNormals()
 g.userData.hinge=[span*.57,H]
 pastureModels.set(key,g)
 return g
}
function pastureAnimals(field,mesh,spots){
 const {ground,kind,dir}=field
 const stock=spots?spots.length-1:kind==='sheep'?8:kind==='horse'?3:5,shadows=spots?[]:[[dir*22,0,-15,11.83,8.44,.54,0,1],[dir*7,0,-12,5.32,2.86,.45,0,1]]
 for(let i=0;i<=stock;i++){
  const dog=!spots&&i===stock,type=dog?'dog':kind
  const u=spots?spots[i][0]:dog?-dir*35:dir*(-24+i%3*21+3*sin(i*5)+Math.floor(i/3)*4),v=spots?spots[i][1]:dog?14:-2+Math.floor(i/3)*10.4+2.63*cos(i*3.5)
  const model=pastureModel(type,i%4),material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const animal=new T.Mesh(model,material),yaw=dog?(dir>0?0:PI):.28+2.69*i+field.x*.015
  const size=(dog?.83:type==='goat'?1.37:type==='horse'?1.59:type==='sheep'?1.16:1.57)*(i%4===2?.78:1)
  const y=ground(u,v)
  shadows.push([u,0,v,size*3.34,size*1.45,.55,yaw])
  animal.position.set(u,y,v)
  animal.rotation.order='YXZ';animal.rotation.y=yaw
  const c=cos(yaw),s=sin(yaw)
  animal.rotation.z=Math.atan((ground(u+c*2,v-s*2)-ground(u-c*2,v+s*2))/4)
  animal.rotation.x=-Math.atan((ground(u+s,v+c)-ground(u-s,v-c))/2)
  animal.scale.setScalar(size)
  const params=new T.Vector4(...model.userData.hinge,field.angle+i*1.72,dog?0:type==='horse'?1.46:type==='cow'?1.41:1.21)
  material.onBeforeCompile=shader=>{
   facadeLight(shader)
   shader.uniforms.graze={value:params}
   shader.uniforms.fleece={value:grain}
   shader.uniforms.coatType={value:type==='cow'?2:type==='sheep'?1:0}
   shader.fragmentShader='uniform sampler2D fleece;uniform float coatType;varying vec3 coatSite;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uvFur=(coatSite.xy+vec2(.4,.7)*coatSite.z)/256.;
    if(coatType>1.5&&coatSite.x<2.56&&coatSite.y>.42){
     float edge=texture2D(fleece,uvFur*1.2).r+.25*texture2D(fleece,uvFur*3.4).r;
     float coatPatch=smoothstep(.61,.69,edge+.08*sin(coatSite.x*4.+coatSite.y));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.716,.59),coatPatch);
    }
    if(coatType>.5&&coatType<1.5){
     float curl=texture2D(fleece,uvFur*9.).r+.52*texture2D(fleece,uvFur*22.).g;
     diffuseColor.rgb*=.64+.46*curl;
    }
   `)
   shader.vertexShader='varying vec3 coatSite;attribute float joint;uniform vec4 graze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    coatSite=position;
    float phase=skyTick*(.64+.091*sin(graze.z))+graze.z*4.3;
    if(joint>.5&&joint<1.5){
     float nod=-graze.w*smoothstep(-.7,.3,sin(phase))+.039*sin(phase*6.);
     float turn=.24*sin(phase*1.7);
     vec3 p=transformed-vec3(graze.xy,0.);
     p.xy=mat2(cos(nod),sin(nod),-sin(nod),cos(nod))*p.xy;
     p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz;
     transformed=p+vec3(graze.xy,0.);
    }else if(joint>1.5){
     transformed.z+=.48*sin(phase*5.)*smoothstep(.02,.72,-position.x-graze.x*1.79);
    }
   `)
  }
  mesh.add(animal)
 }
 contactPads(mesh,shadows,ground)
}
function cottageGrounds(){
 const step=shipyard(),veg=shipyard(),flowers=shipyard(),arbour=shipyard(),tree=shipyard()
 const stairs=shipyard(),post=shipyard(),gate=shipyard(),border=shipyard()
 for(const y of [4.43,7])gate.tier(y-.21,.42,3.1,17.77,18.23,0xf3e7cd)
 for(const x of [-2,-1,0,1,2])gate.tier(4.5,2.4,.083,17.91,18.09,0xf3e7cd,0,x)
 // Weathered stepping stones with chipped corners and a recessed base.
 const edge=[[-2,-.29],[-1.47,-.59],[1.39,-.61],[1.94,-.26],[1.77,.43],[.91,.62],[-1.74,.53]]
 const slab=(y,k)=>edge.map(([x,z])=>[x*k,y,z*k])
 step.bridge(slab(-1,1),slab(-.14,1),0x554f43)
 step.bridge(slab(-.14,1),slab(0,.91),0x8e8878)
 step.cap(slab(0,.91),0xafa797)
 for(let i=0;i<8;i++){
  const u=2.4*sin(5*i),v=1.14*cos(1.7*i)
  gardenCrown(border,u,.41,v,1.18+.51*cos(i),0x324225,i%2?0x718240:0x4d7039,21)
  for(let j=0;j<7;j++){
   const h=1.3+.79*sin(i+2.38*j),x=u+.53*cos(j*4)
   border.triangle([x-.08,-.65,v],[x+.09,-.65,v],[x+.55*sin(4*j),h,v+.38*cos(j)],0x596527,0x65743b,0xc7b568)
  }
 }
 for(const z of [-.34,.34])stairs.tier(-.24,.24,2.36,z-.32,z+.32,0xb58253,.025)
 for(const side of [-1,1]){
  const x=side*2.08
  post.tier(-1,1,.19,-.17,.17,0x593c2c,0,x)
  stairs.tube([x,-.75,.7],[x,.09,-.7],.24,0x68422d,4)
  stairs.tube([x,2.71,.72],[x,3.56,-.72],.136,0xe6c097,6)
  stairs.tier(-.33,3.54,.105,-.09,.09,0x704428,0,x)
 }
 const tips=orchardTree(tree,0,0,0,2)
 for(const bed of [veg,flowers,arbour]){
  for(let j=0;j<8;j++)bed.tier(.48-j*.73,.71,5,-2,2,j%2?0x85553a:0x75492f)
  for(let j=-2;j<=2;j++)bed.tier(-3.6,4.95,.16,1.98,2.18,0x603821,0,j*2.25)
  bed.tier(1.26,.31,5.17,-2.14,2.14,0xb68052)
  bed.tier(1.57,.09,4.78,-1.83,1.83,0x473126)
  for(const side of [-1,1])bed.tier(-3.6,5.3,.28,1.86,2.26,0x875e40,0,side*4.61)
 }
 for(let i=-2;i<=2;i++){
  for(const row of [-1,1])gardenCrown(veg,i*1.88,2,.89*row,.92,0x365329,row>0?0x729348:0x789759)
  const x=i*1.79,h=3.16+.62*sin(i*1.45)
  gardenCrown(flowers,x,h,0,1.95,0x24543d,0x4f7940)
  for(let j=0;j<4;j++)gardenCrown(flowers,x+cos(j*2),h+.62+.53*sin(j*2),1.02,.61,0x78588c,i%2?0x9282c9:0xe3acca,12)
  gardenCrown(arbour,x,2.7,.25,1.57,0x335536,0x729148)
  arbour.tier(1.58,6.6,.11,-1.2,-.89,0x865033,0,x)
  if(i%2)for(let j=0;j<4;j++)gardenCrown(arbour,x+.6*sin(j*2),4+j*1.39,-.73,1.19,0x294b28,0x587337)
 }
 for(const h of [4,6,8])arbour.tier(h,.29,5,-1.42,-1.11,0xac754f)
 return [step,veg,flowers,arbour,tree,stairs,post,gate,border,{mesh:()=>fruitBoughs(tips)}]
}
function deckChair(yard,x,y,z,paint){
 const {tube,tier}=yard
 for(let i=-2;i<=2;i++){
  tube([x+i*.75,y+1.45,z-1.36],[x+i*.86,y+5.9-.24*abs(i),z-2.54],.39,paint,4)
  tier(y+1.48,.4,.35,z-1.42,z+1.88,paint,0,x+i*.76)
 }
 for(let s of [-1,1]){
  tube([x+s*1.94,y,z+1.36],[x+s*1.94,y+2.82,z+1.36],.27,paint)
  tube([x+s*1.76,y,z-2.74],[x+s*1.76,y+1.65,z+.4],.29,paint)
  tier(y+2.82,.34,.55,z-2,z+2.04,paint,0,x+s*2)
 }
}
// Patio fittings share the host's geometry and lighting.
function porchCoffee({tier,tube},x,y,z){
 const oak=0xa96f47
 tier(y+2.22,.32,1.57,z-1.17,z+1.17,oak,.06,x)
 for(const s of [-1,1]){
  tier(y,2.23,.17,z-.96,z+.96,0x61402f,0,x+s*1.19)
  const u=x+s*.73,v=z+.28*s,c=s>0?0xf4dfbf:0x2d7976
  tube([u,y+2.54,v],[u,y+3.31,v],.41,c,9)
  tube([u,y+3.31,v],[u,y+3.33,v],.33,0x432515,9)
  tube([u+s*.31,y+2.85,v],[u+s*.66,y+3.07,v],.12,c,5)
 }
}
function logStack({tier,tube},x,y,z){
 tier(y,.44,4.42,z-1.48,z+1.53,0x604937,0,x)
 for(const s of [-1,1])tier(y,4.7,.23,z-1.3,z+1.33,0x855235,0,x+s*4.2)
 for(let j=0;j<3;j++)for(let i=0;i<6-j;i++){
  const u=x+(i-2.5+j*.5)*1.29,h=y+1.09+j*1.09,v=z+1.53+.18*cos(i*8+j)
  tube([u,h,z-1.34],[u,h,v],.68,0x563e32,6)
  tube([u,h,v],[u,h,v+.08],.54,[0xb7784e,0xd2a36b,0xe0bc8c][(i+j*2)%3],6)
 }
}
function kayakRack({tier,tube,bridge},x,y,z,paint){
 for(const s of [-1,1]){
  tier(y,3.7,.25,z-.56,z+.17,0x66412d,0,x+s*4.8)
  tier(y+1.22,.4,.24,z-.49,z+2.99,0x986348,0,x+s*4.8)
 }
 let last
 for(const u of [-1,-.83,-.53,-.28,0,.28,.53,.83,1]){
  const h=y+2.52+.77*u**4,w=1.32-1.29*u*u
  const ring=Array.from({length:10},(_,j)=>[x+u*9.6,h+.83*w*cos(j*PI/5),z+1.41+w*sin(j*PI/5)])
  if(last)bridge(last,ring,paint)
  last=ring
 }
 tier(y+3.45,.3,2.33,z+.74,z+2.08,0x292e33,.13,x)
 tube([x-7,y+.53,z+1.3],[x+7,y+.53,z+1.3],.11,0xe9c38c)
 for(const s of [-1,1])tier(y+.38,.29,1.36,z+.65,z+1.95,0x365f67,.12,x+s*6)
}
function parasol({tube,triangle},x,y,z,color){
 tube([x,y,z],[x,y+.4,z],1.76,0x424544,10)
 tube([x,y,z],[x,y+13,z],.15,0xe8d8af)
 for(let i=0;i<12;i++){
  const hem=j=>[x+1.55*cos(j*PI/6),y+3.2+.63*(j%2),z+1.55*sin(j*PI/6)]
  triangle([x,y+12.62,z],hem(i),hem(i+1),i%2?color:0xffefcf)
 }
 tube([x,y+6,z],[x,y+6.49,z],1.18,0x9f653e,12)
}
function tender(yard,x,z){
 const {bridge,tube,cap}=yard
 const ring=(y,w)=>[[-3,-8],[-4,-1],[-3,5],[0,9],[3,5],[4,-1],[3,-8]].map(([a,b])=>[x+w*a,y+.014*b*b,z+b])
 bridge(ring(-1,.59),ring(2.15,1),0x327776)
 bridge(ring(2.15,1),ring(2.57,1),0xfff2cd)
 bridge(ring(2.57,1),ring(.61,.78),0x9a704a);cap(ring(.61,.78),0x754934)
 for(const k of [-4,2])tube([x-3.4,1.84,z+k],[x+3.4,1.84,z+k],.47,0xe2b077,5)
 tube([x,2.5,z+9],[x,4,z+13],.15,0xb8a076)
}
function keeperGrounds(yard,body,side,u,h){
 const {tier,tube}=yard,ivory=0xfff5d7,iron=0x2c3940
 // The station is set into the bank. Meet the sea independently of cliff height.
 const h0=body.position.y
 for(let i=0;i<14;i++){
  const k=i/13
  tier(1.4,2+.6*sin(i*2.4),3.9,6+sin(k*4)*2,10+sin(k*4)*2,0x978b76,0,u*k)
 }
 tier(-23,26,16,1,14,0x66645c,0,u)
 garden(yard,u+side*9,3,7,5)
 garden(yard,u-side*8,3,4,4)
 for(let i=-3;i<=3;i++){
  const x=u+i*4.4
  tube([x,2,13],[x,7,13],.31,ivory)
  if(i<3)for(const y of [4.6,6.4])tube([x,y,13],[x+4.4,y,13],.19,ivory)
 }
 tier(4,11,2.51,1,1.5,0x2b5556,0,u)
 tier(9,4,1.69,1.5,1.7,0x203e4a,0,u)
 const steps=Math.ceil(max(5,h0+1)/.93)
 for(let i=0;i<steps;i++){
  const y=3-(1+h0)*i/steps,z=20+25*i/steps
  tier(y-.79,.8,4.18,z,z+25/steps+.1,0xa48a68)
 }
 for(const s of [-1,1]){
  tube([s*4,3,20],[s*4,2-h0,45],.44,iron)
  tube([s*4,7,20],[s*4,6-h0,45],.26,ivory)
  for(let j=0;j<=6;j++){
   let z=20+25*j/6,y=3-(1+h0)*j/6
   tube([s*4,y-.8,z],[s*4,y+4,z],.22,iron)
  }
  for(const z of [45,55]){
   tube([s*9,-4-h0,z],[s*9,6-h0,z],.86,0x534639)
   tube([s*9,6-h0,z],[s*9,7-h0,z],.91,ivory)
  }
 }
 for(let j=0;j<9;j++)tier(.67-h0,1.33,9.3,44+j*1.4,45.31+j*1.4,0x90694b)
 for(let i=0;i<12;i++){
  const a=i*PI/6,b=a+PI/6
  for(const y of [h+6.5,h+10.4,h+14.5])tube([6.97*sin(a),y,6.97*cos(a)],[6.97*sin(b),y,6.97*cos(b)],.18,iron)
 }
 for(let i=0;i<7;i++)tube([0,h+8.3+i*.66,0],[0,h+8.64+i*.66,0],3.1+.41*sin(i*.52),i%2?0xeab46e:0xeee3be,16)
 for(let i=-3;i<=3;i++)tube([u+i*3.3,25.14-abs(i)*3.3*8/15,3],[u+i*3.3,25.14-abs(i)*3.3*8/15,-21],.13,0x7b261e)
}
function airDrift(parent,x,y,z,size,fire=false){
 const seeds=[]
 for(let i=0;i<(fire?44:17);i++)seeds.push((i+.5)/ (fire?44:17),sin(i*771),fire&&i>=17?1:0)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
 geo.boundingSphere=new T.Sphere(new V(0,12*size,0),32*size)
 const mat=new T.ShaderMaterial({
  uniforms:{...weather,size:{value:size}},depthWrite:false,transparent:true,
  vertexShader:`uniform float weatherTime,breeze,size,night,rainfall;
   varying vec4 ink;
   void main(){
    float spark=position.z;
    float f=fract(position.x+weatherTime*mix(.14,.66,spark));
    vec3 p=vec3((sin(f*6.+position.y)*2.+f*(4.+10.*breeze))*f,24.*f,position.y*(1.+f*4.));
    if(spark>.5){
     float id=position.x*371.;
     f=fract(position.x+weatherTime*(.54+.21*sin(id)));
     p=vec3((2.4*sin(id)+f*(3.+9.*breeze))+1.3*f*sin(13.*f+id),
       f*(17.+6.*sin(id*4.)),position.y*(1.+f*4.));
    }
    p*=size*(1.-spark*.48);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    float scale=400.*projectionMatrix[1][1]*size/max(1.,-eye.z);
    gl_PointSize=clamp(mix(4.+f*10.,.14+.066*position.y,spark)*scale,1.,100.);
    float fade=smoothstep(0.,.13,f)*(1.-smoothstep(.23,1.,f));
    ink=vec4(mix(vec3(.84,.85,.83)*(1.-.64*night),vec3(1.,.52,.14),spark),
     fade*mix(.083,.65+.24*position.y,spark)*(1.-.6*rainfall)*(1.-smoothstep(720.,1560.,-eye.z)));
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`varying vec4 ink;
   void main(){gl_FragColor=vec4(ink.rgb,ink.a*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));}`
 })
 const puff=new T.Points(geo,mat)
 puff.position.set(x,y,z);parent.add(puff)
}
// The resting pose uses a continuous hide from hindquarters to brow.
// Rings are [height, longitudinal position, half width, vertical and aft radii].
function pinnipedProfile(tall,seal,j){
  const high=tall&&!seal,H=high?12.2:seal?4.75+1.31*cos(j*2.4):6.7,Z=high?-6:seal?-8.9:-8.5
  const rings=[
   [1,10,.12,.13,0],[1.23,8.4,1.56,1.36,0],[1.82,6,2.68,2.15,0],
   [2.53,3,3.54,2.87,0],[2.97,0,3.74,3.22,0],
   ...(high?[[3.69,-2.9,3.68,3.55,1.35],[5.47,-4.4,3.36,2.45,2.95],[7.9,-4.92,2.88,1.25,2.84],[10,-5.41,2.31,1.02,2.52]]:
   [[3.05,-3,3.5,3.07,.36],[H*.65,-5.15,2.94,2.61,.93],[H-.78,Z+1.87,2.27,2.09,.97]]),
   [H,Z,2.42,2.22,high?1.25:.48],[H+.12,Z-1.46,2.17,1.96,.1],
   [H-.13,Z-2.53,1.61,1.28,0],[H-.31,Z-3.46,1.22,.86,0],[H-.27,Z-3.97,.35,.39,0]]
  return {H,Z,rings}
}
// Shared low-detail profiles keep the colony recognizable from the helm.
// Each rock only needs a few instanced draws, even with multiple pups.
function colonyModels(){
 const models=new Map()
 function model(form){
  if(models.has(form))return models.get(form)
  const yard=shipyard(),grey=0xf9f8f7
  if(form==='ledge'){
   let prev
   for(const [w,d,h] of [[31,14,5.4],[41,19,4.3],[44,22,1],[41,20,-3]]){
    const rim=Array.from({length:19},(_,j)=>{
     const a=j*PI*2/19,f=1+.082*sin(53*a)
     return [w*f*sin(a),h+.28*sin(7*a),d*f*cos(a)]
    })
    if(prev)yard.bridge(prev,rim,0x5d594f)
    else yard.cap(rim,0x666351)
    prev=rim
   }
  }else{
   const seal=form==='seal'||form==='pup'
   const {H,Z,rings}=pinnipedProfile(form==='tall',seal,form==='pup'?1:0)
   let last
   for(const [y,z,w,h,d] of rings){
    const row=Array.from({length:12},(_,j)=>{
     const a=j*PI/6
     return [w*sin(a),y+h*cos(a),z+d*cos(a)]
    })
    if(last)yard.bridge(last,row,grey)
    last=row
   }
   yard.cap(last,0x202024)
   yard.tube([0,H-.06,Z-3.7],[0,H-.09,Z-4.18],.56,0x181619)
   for(const s of [-1,1]){
    yard.tube([s*1.42,H+.42,Z-2],[s*1.82,H+.46,Z-2.48],.42,0x0c0c12)
    yard.tube([s*2.8,.89,-1],[s*4.11,.44,-4.5],.77,0xa09790)
    yard.tube([s*.42,.96,8],[s*1.52,.42,12],.85,0x8f8478)
   }
  }
  const mesh=yard.mesh()
  mesh.material.customProgramCacheKey=()=> 'shoreWildlife'+form
  mesh.material.onBeforeCompile=shader=>{
   shader.uniforms.clockTime=weather.weatherTime
   shader.uniforms.grain={value:grain}
   shader.vertexShader='uniform float clockTime;varying vec3 loc;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    loc=position;
    ${form==='ledge'?'':`
    float phase=instanceMatrix[3].x*4.28;
    float neck=smoothstep(2.,8.,-position.z);
    transformed.y+=.16*sin(clockTime*1.66+phase)*smoothstep(.2,4.,position.y);
    transformed.x+=.51*neck*sin(clockTime*.88+phase);
    `}`)
   shader.fragmentShader='uniform sampler2D grain;varying vec3 loc;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uv=(loc.xz+loc.y*vec2(.52,.78))/256.;
    float field=texture2D(grain,uv*.63).r;
    float grit=texture2D(grain,uv*4.).g;
    ${form==='ledge'?`
    diffuseColor.rgb*=(.42+.63*field+.52*grit)*(.47+.53*smoothstep(0.,5.,loc.y));
    `:`
    diffuseColor.rgb*=.67+.58*grit+.23*field;
    diffuseColor.rgb*=.58+.42*smoothstep(.0,2.2,loc.y);
    `}
    ${form==='seal'||form==='pup'?'diffuseColor.rgb*=1.-.63*smoothstep(.56,.8,grit);':''}
   `)
  }
  models.set(form,mesh)
  return mesh
 }
 return site=>{
  const forms=new Map([['ledge',[new T.Matrix4()]]])
  const seal=site.kind==='Harbour seals'
  site.heads.forEach(({u,k,shift,yaw,tall,skin},j)=>{
   const form=seal?(cos(j*2.4)<0?'pup':'seal'):tall?'tall':'low'
   if(!forms.has(form))forms.set(form,[])
   const pose=new T.Matrix4().makeRotationY(yaw).scale(new V(k,k,k)).setPosition(u,5.48-.00057*u*u,shift)
   pose.skin=skin
   forms.get(form).push(pose)
  })
  const tile=new T.Group()
  tile.position.set(site.x,0,site.z);tile.rotation.y=site.axis
  tile.boundingSphere=new T.Sphere(tile.position,56);tile.userData.range=2200
  site.anchor=tile;site.eye=10
  const group=site.mesh=new T.Group();tile.add(group)
  for(const [key,rows] of forms){
   const {geometry,material}=model(key)
   const m=new T.InstancedMesh(geometry,material,rows.length)
   rows.forEach((pose,i)=>{
    m.setMatrixAt(i,pose)
    if(pose.skin)m.setColorAt(i,new T.Color(pose.skin))
   })
   group.add(m)
  }
  sceneryTiles.push(tile);S.add(tile)
 }
}
function hauloutPortrait(site,restore,updates){
 const group=new T.Group(),seal=site.kind==='Harbour seals'
 group.position.set(site.x,0,site.z);group.rotation.y=site.axis
 S.add(group)
 site.photoGroup=group
 const visible=site.mesh.visible
 site.mesh.visible=false
 restore.push(()=>{
  delete site.photoGroup
  site.mesh.visible=visible;S.remove(group)
  group.traverse(o=>{
   if(o.geometry&&o.geometry!==photoSphere)o.geometry.dispose()
   if(o.material&&o.material!==detailPaint)o.material.dispose()
   if(o.isInstancedMesh)o.dispose()
  })
 })
 site.heads.forEach(({u,k,shift,yaw,tall,skin},j)=>{
  const pup=new T.Group(),face=new T.Group()
  group.add(pup);pup.position.set(u,5.48-.00057*u*u,shift);pup.rotation.y=yaw
  pup.scale.setScalar(k);pup.add(face)
  const {H,Z,rings}=pinnipedProfile(tall,seal,j)
  const curves=rings[0].map((_,i)=>new T.CatmullRomCurve3(rings.map((r,n)=>new V(n,r[i],0)),false,'catmullrom'))
  const pos=[],colors=[],indices=[],blend=[],sides=36,steps=52
  const base=new T.Color(skin),belly=new T.Color(seal?0xd7cfc1:0xc49e71)
  for(let i=0;i<=steps;i++){
   const f=i/steps,[cy,cz,w,h,d]=curves.map(c=>c.getPoint(f).y)
   for(let b=0;b<sides;b++){
    const a=b*2*PI/sides,n=pos.length/3,next=b===sides-1?n+1-sides:n+1
    pos.push(w*sin(a),cy+h*cos(a),cz+d*cos(a))
    const c=base.clone().lerp(belly,.63*smooth(.03,.96,-cos(a))+.26*smooth(.78,1,f))
    colors.push(c.r,c.g,c.b);blend.push(smooth(.45,.82,f))
    if(i<steps)indices.push(n,next,n+sides,next,next+sides,n+sides)
   }
  }
  const geo=new T.BufferGeometry()
  for(const [key,data] of [['position',pos],['color',colors]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  geo.setAttribute('neckWeight',new T.Float32BufferAttribute(blend,1))
  // Deform the neck in the vertex stage. Head furnishings use the same
  // pivot on the CPU, and the coat coordinates stay fixed to the skin.
  const neckPose=new T.Matrix4(),breath={value:0}
  const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0x413d38,shininess:28,side:T.DoubleSide})
  mat.customProgramCacheKey=()=> 'pelt'+seal
  mat.onBeforeCompile=s=>{
   s.uniforms.grain={value:grain}
   s.uniforms.peltSeed={value:j*17.41}
   s.uniforms.neckPose={value:neckPose};s.uniforms.breath=breath
   s.vertexShader='uniform mat4 neckPose;uniform float breath;attribute float neckWeight;varying vec3 furPos;\n'+s.vertexShader
    .replace('#include <beginnormal_vertex>',`
     #include <beginnormal_vertex>
     objectNormal=normalize(mix(normal,mat3(neckPose)*normal,neckWeight));
    `).replace('#include <begin_vertex>',`
     #include <begin_vertex>
     furPos=position;
     transformed=mix(position,(neckPose*vec4(position,1.)).xyz,neckWeight);
     transformed.y+=breath*(1.-neckWeight)*smoothstep(.3,3.2,position.y);
    `)
   s.fragmentShader='uniform sampler2D grain; uniform float peltSeed; varying vec3 furPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 st=(furPos.xy+furPos.z*vec2(.34,.83))/256.;
    vec3 coord=furPos*.0078;
    vec3 axis=abs(normalize(cross(dFdx(furPos),dFdy(furPos))));
    axis*=axis;
    float speck=dot(axis,vec3(texture2D(grain,coord.yz).r,texture2D(grain,coord.xz).r,texture2D(grain,coord.xy).r));
    float hair=texture2D(grain,st*vec2(21.,9.)).b;
    diffuseColor.rgb*=.68+.58*hair+.18*speck;
    diffuseColor.rgb*=.58+.42*smoothstep(0.,1.85,furPos.y);
    float damp=1.-smoothstep(.6,4.5,furPos.y+1.43*(speck-.5)+.7*sin(peltSeed));
    float neck=smoothstep(2.,5.,-furPos.z)*(1.-smoothstep(6.,9.,-furPos.z));
    float fold=sin(6.7*furPos.z+1.42*furPos.y+speck);
    diffuseColor.rgb*=(1.-.23*damp)*(1.+.094*neck*fold);
    `+(seal?`// Scattered pigmented rosettes follow the curved flank. The
    // angular seam runs along the belly, hidden against the ledge.
    vec2 cell=vec2(furPos.z,3.23*atan(furPos.x,furPos.y-2.77))*.91+peltSeed;
    cell+=vec2(hair-.5,speck-.5)*.15;
    vec3 pattern=texture2D(grain,(floor(cell)+.5)/256.).rgb;
    float radius=.035+pattern.z*(.22+.075*sin(peltSeed));
    cell.y+=.08*sin(3.*cell.x+peltSeed);
    float dist=length((fract(cell)-.5-(pattern.xy-.5)*.54)*vec2(.88,1.18));
    float spot=1.-smoothstep(radius*.48,radius+.095,dist);
    float halo=1.-smoothstep(.0,.086,abs(radius+.04-dist));
    float fade=smoothstep(-10.,-6.,furPos.z)*smoothstep(.05,.43,pattern.y);
    diffuseColor.rgb*=1.+fade*(.33*halo-.69*spot);`:''))
   s.fragmentShader=s.fragmentShader.replace('#include <specularmap_fragment>','#include <specularmap_fragment>\n specularStrength*=.38+1.28*damp;')
  }
  pup.add(new T.Mesh(geo,mat))
  const wires=shipyard(),mouth=shipyard(),nose=[]
  const mask=figure((add,count)=>{

   for(const s of [-1,1]){
    add(s*.63,-.34,-3.55,.82,.7,.73,seal?0xcac0ac:0xb19777)
    add(s*.23,.11,-4.03,.335,.29,.34,0x282526,-s*.38)
    nose.push(count())
    add(s*.22,.12,-4.35,.095,.19,.053,0x09090a,s*.43)
    for(let row=0;row<3;row++)for(let i=0;i<4;i++){
     const dx=i*.17-.18,dy=row*.21-.22
     add(s*(.63+dx),dy-.34,-3.55-.73*Math.sqrt(1-(dx/.82)**2-(dy/.7)**2),.047,.039,.05,0x524135)
    }
    if(!seal)add(s*2.32,.14,.34,.23,.55,.29,skin,0,.44)
    for(let l=0;l<15;l++){
     const v=(l%5)*.13,b=-.05-.2*Math.floor(l/5),a=.6+v
     const mid=[s*(a+.89),b+.03,-4.58+v*.43]
     wires.tube([s*a,b,-4.09+v*.27],mid,.025,0xd9c9ae,4)
     wires.tube(mid,[s*(2.75+v*1.46),b-.41+.39*sin(l*8+s),-4.86+v*1.9],.015,0xe0d7c6,4)
    }
    mouth.tube([0,-.91,-4.01],[s*1.26,-.79,-3.63],.053,0x2f2320)
   }
  })
  const whisk=wires.mesh(),original=mask.instanceMatrix.array.slice(),pose=new T.Matrix4()
  mask.geometry=photoSphere;face.add(mask,whisk,mouth.mesh())
  const jaw=figure(add=>{
   add(0,-.25,-1.62,1.12,.47,.96,seal?0xb6ada0:0x917158)
   add(0,.02,-1.59,1.03,.32,.93,0x322023)
   add(0,.19,-1.58,.68,.16,.75,0x9c585a)
  })
  jaw.geometry=photoSphere;jaw.position.set(0,-.77,-1.61);face.add(jaw)
  const eyes=[]
  for(const s of [-1,1]){
   const eye=figure(add=>{
    add(0,0,0,.448,.411,.36,0x46352a)
    add(0,.01,-.07,.382,.342,.36,0x0d1115)
    add(.086,.132,-.395,.067,.058,.043,0xfff8de)
    add(-.091,-.119,-.389,.069,.021,.022,0x70828d)
    add(.021,-.21,-.329,.196,.028,.028,0x495363)
    add(.161,.062,-.383,.023,.026,.021,0xe2e8e8)
   })
   eye.geometry=photoSphere;eye.position.set(s*1.64,.42,-2.24);face.add(eye);eyes.push(eye)
  }
  const fins=[],hind=[]
  for(const s of [-1,1]){
   const fin=figure(add=>{
    add(s*.22,.21,.28,1.25,.82,2.32,skin)
    add(s*.92,-.08,-1.54,1.11,.45,2.36,seal?0x625c55:0x483329)
    for(let l=0;l<5;l++){
     const reach=2.78-l*.24
     add(s*(.25+l*.37),-.19,-reach,.31,.265,1.47,seal?0x716759:0x47332b)
     add(s*(.25+l*.37),-.14,-reach-1.38,.085,.128,.31,0x342e26)
    }
   })
   fin.geometry=photoSphere;fin.position.set(s*2.72,.62,-1.97)
   pup.add(fin);fins.push(fin)
   const rear=figure(add=>{
    for(let l=0;l<5;l++)add(s*(.16+l*.39),0,.64,.43,.36,2.25+.44*cos(l*1.39),0x514840)
   })
   rear.geometry=photoSphere;rear.position.set(s*.13,.59,9.55);rear.rotation.y=s*.32
   pup.add(rear);hind.push(rear)
  }
  const root=new V(0,H,Z),bind=new T.Matrix4().makeTranslation(0,-H,-Z)
  const tempo=.76+.29*cos(3.78*j+.84),phase=j*2.73+.82
  updates.push(seconds=>{
   const a=seconds*tempo+phase
   const inhale=max(0,sin(2*a))**3
   for(const i of nose){
    pose.fromArray(original,i*16)
    pose.elements[0]*=.72+.65*inhale
    pose.elements[5]*=.83+.26*inhale
    mask.setMatrixAt(i,pose)
   }
   mask.instanceMatrix.needsUpdate=true
   whisk.rotation.x=.029*cos(19*a)*max(0,sin(2*a+.7))**5
   const itch=max(0,sin(.83*a))**(seal?14:6)
   // Neighbours turn towards one another, then settle in sequence.
   const social=smooth(0,1,sin(seconds*.56-.28*j))**3
   const stretch=max(0,cos(.49*a+2.7))**8
   const look=smooth(-.83,.88,sin(a*.94))-.5
   const yawn=k>1?max(0,cos((seconds-3.18)*.68+j*2.31))**8:0
   const rest=max(0,sin(a*.74))**6
   face.position.copy(root)
   face.position.y+=.21*sin(a*1.48)+.46*yawn-.49*rest
   face.rotation.set(.13*sin(a*1.41)+.06+.23*yawn-.13*rest,look*.99-yaw*.48,.085*cos(a*1.25)+.19*itch,'YXZ')
   face.rotation.y+=social*(j%2?.39:-.39)
   face.position.y+=stretch*(seal?.46:.89)-.21*itch
   pup.rotation.z=.067*stretch-.049*itch
   fins[1].rotation.x=-.36*stretch
   for(const [i,foot] of hind.entries()){
    foot.rotation.x=-.23*stretch-.16*itch*(1+sin(11*a+i))
    foot.rotation.y=(i?1:-1)*(.32+.24*stretch+.12*itch*cos(14*a))
   }
   jaw.rotation.x=-.07-(seal?.34:.57)*yawn
   for(const eye of eyes)eye.scale.y=1-.95*max(max(0,cos(a*1.61))**140,.79*yawn)
   face.updateMatrix();neckPose.multiplyMatrices(face.matrix,bind)
   breath.value=.118*sin(a*2)
   pup.position.z=shift+.34*itch
   fins[0].rotation.x=itch*((seal?.92:1.23)+.21*sin(16*a))
   fins[0].rotation.y=-itch*.5
   fins[1].rotation.y=-.18+.1*sin(a*.9)
  })
 })
}
// A single band of rounded corners. The broad faces stay flat and the
// original outer dimensions still meet adjacent panes and deck slabs.
function easeFerryEdges(part,radius){
 const {width:w,height:h,depth:d}=part.geometry.parameters
 const g=new T.BoxGeometry(w,h,d,3,3,3)
 const {position,normal}=g.attributes
 const p=new V(),n=new V()
 for(let i=0;i<position.count;i++){
  p.fromBufferAttribute(position,i)
  n.set(abs(p.x)>w*.4?Math.sign(p.x):0,abs(p.y)>h*.4?Math.sign(p.y):0,abs(p.z)>d*.4?Math.sign(p.z):0).normalize()
  position.setXYZ(i,Math.sign(p.x)*(w*.5-radius)+radius*n.x,
   Math.sign(p.y)*(h*.5-radius)+radius*n.y,Math.sign(p.z)*(d*.5-radius)+radius*n.z)
  normal.setXYZ(i,n.x,n.y,n.z)
 }
 part.geometry.dispose()
 part.geometry=g
}
// Bake soft footprints from the static deck fittings once, in ship space.
// Each channel stores a different deck. No per-frame offscreen AO pass.
function ferryDeckShade(group){
 const width=256,height=896,data=new Uint8Array(width*height*4)
 const bounds=new T.Box3()
 const levels=[15,41,47,58.3]
 for(const part of group.children){
  if(part.userData.person)continue
  part.updateMatrix()
  if(!part.geometry.boundingBox)part.geometry.computeBoundingBox()
  bounds.copy(part.geometry.boundingBox).applyMatrix4(part.matrix)
  const a=bounds.min,b=bounds.max
  if(b.y-a.y<.38||b.z-a.z>90)continue
  const layer=levels.findIndex(y=>a.y>=y-.65&&a.y<y+.82&&b.y>y+.34)
  if(layer<0)continue
  const radius=min(2.9,.56+(b.y-a.y)*.26)
  const strength=min(141,42+22*(b.y-a.y))
  for(let j=max(0,Math.floor((a.z-radius+112)*4));j<height&&j<(b.z+radius+112)*4;j++){
   const z=(j+.5)*.25-112,dz=max(a.z-z,0,z-b.z)
   for(let i=max(0,Math.floor((a.x-radius+32)*4));i<width&&i<(b.x+radius+32)*4;i++){
    const x=(i+.5)*.25-32,dx=max(a.x-x,0,x-b.x)
    const fade=max(0,1-(dx*dx+dz*dz)/(radius*radius))
    const k=(j*width+i)*4+layer
    data[k]=max(data[k],strength*fade*fade)
   }
  }
 }
 const map=new T.DataTexture(data,width,height)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=map.needsUpdate=true
 return map
}
// One mipmapped sheet and one draw for all exterior lettering and symbols.
function ferryMarkings(group){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=512
 const ctx=canvas.getContext('2d'),vertices=[],uv=[]
 const ink='#122e40',ivory='#fff6da'
 ctx.textAlign='center';ctx.textBaseline='middle'
 function stencil(label,x,y,w,h,colour,ground){
  if(ground){ctx.fillStyle=ground;ctx.fillRect(x,y,w,h)}
  ctx.font='bold '+Math.floor(h*.74)+'px Arial'
  ctx.fillStyle=colour;ctx.fillText(label,x+w*.5,y+h*.53,w*.91)
 }
 function panel(side,x,y,z,w,h,u,v,du,dv){
  for(const [i,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
   vertices.push(side*x,y+h*(j-.5),z-side*w*(i-.5))
   uv.push((u+i*du)/1024,1-(v+(1-j)*dv)/512)
  }
 }
 stencil('BRIDGE  1',0,0,288,66,ivory,ink)
 stencil('BRIDGE  2',0,76,288,66,ivory,ink)
 stencil('CREW ONLY',0,152,286,56,ivory,'#a32f24')
 stencil('LIFERAFT',0,218,282,64,ink,ivory)
 stencil('ISLAND PASSAGE',0,294,454,72,ink)
 stencil('MUSTER',0,376,236,62,ivory,'#126150')
 for(let j=0;j<6;j++){
  ctx.fillStyle=ivory;ctx.fillRect(516,12+j*80,41,8)
  ctx.fillRect(516,52+j*80,23,5)
  stencil(String(8-j),561,j*80,55,64,ivory)
 }
 // Load line and draught scale are decorative and follow the hull in a roll.
 ctx.strokeStyle=ivory;ctx.lineWidth=8;ctx.beginPath();ctx.arc(800,150,75,0,2*PI);ctx.stroke()
 ctx.fillRect(678,146,244,8)
 for(const side of [-1,1]){
  for(const [end,row] of [[-65,0],[40,76]]){
   panel(side,19.62,46.47,end-4.59,4.08,.94,0,row,288,66)
   panel(side,19.83,44.56,end,2.33,.47,0,152,286,56)
   panel(side,19.62,45.66,end+4.31,2.55,.72,0,376,236,62)
  }
  for(const z of [-34,19])panel(side,24.07,45,z,4.82,1.04,0,218,282,64)
  for(const z of [-78,78])panel(side,28.61,4.04,z,1.29,5.2,506,0,120,480)
  panel(side,28.61,4.75,-1.6,3.4,3,660,38,280,226)
  panel(side,29.34,17.94,-54,10.9,1.74,0,294,454,72)
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=min(4,R.capabilities.getMaxAnisotropy())
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 const marks=new T.Mesh(g,new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2}))
 marks.receiveShadow=true
 group.add(marks)
}
function ferryDetails(){
 // Keep small fittings in the static ferry batch, including the grab lines.
 function ring(x,y,z,r,section,colour,flat=false){
  const part=new T.Mesh(new T.TorusGeometry(r,section,5,20),new T.MeshLambertMaterial({color:colour}))
  if(flat)part.rotation.x=-PI/2
  else part.rotation.y=PI/2
  part.position.set(x,y,z);boat.add(part)
 }
 for(const s of [-1,1]){
  // Bridge roof handrails, raised GPS domes and grilles on the vent boxes.
  const end=s<0?-65:40
  for(const side of [-1,1]){
   for(const j of [-12,-6,0,6,12])roundPart(side*22.2,59.59,end+j,.135,2.63,rail)
   for(const above of [59.6,60.86])roundPart(side*22.2,above,end,.132,24.3,rail,'z')
   const pole=side*10.8,at=end-6*s
   roundPart(pole,59.6,at,1.14,2.72,steel)
   roundPart(pole,60.94,at,1.76,.44,navy)
   const dome=new T.Mesh(new T.SphereGeometry(1.7,12,7),new T.MeshLambertMaterial({color:pearl}))
   dome.scale.y=1.11;dome.position.set(pole,61.62,at);boat.add(dome)
   for(const j of [-7,0,7])for(let k=-1;k<=1;k++)
    box(side*19,59.72,end+j+k*.87,1.47,.11,.33,0x48616d)
   // Recessed, shielded lights above each side exit.
   box(side*20.07,48.29,end,1.21,.33,3.54,navy)
   box(side*20.11,48.01,end,.96,.29,2.73,0xffefc5).userData.lamp=9
   for(const j of [-1,1]){
    roundPart(side*19.89,44.51,end+j*2.23,.104,4.13,steel)
    for(const y of [42.5,46.52])roundPart(side*19.69,y,end+j*2.23,.117,.48,steel,'x')
   }
   // Mooring bitts sit outboard of the striped vehicle threshold.
   const x=side*20.7,z=s*93
   // Recessed base, fasteners, rope collars and a raised keeper lip.
   box(x,15.14,z,5,.27,6.6,rubber)
   box(x,15.39,z,4.76,.31,6.36,steel)
   for(const u of [-1.93,1.93])for(const v of [-2.7,0,2.7])roundPart(x+u,15.61,z+v,.18,.16,rail)
   for(const v of [-1.67,1.67]){
    roundPart(x,15.7,z+v,1.16,.32,navy)
    roundPart(x,17.69,z+v,1.04,.22,steel)
    roundPart(x,18.23,z+v,.83,.11,0xd79b28)
    for(const h of [16.02,16.38])ring(x,h,z+v,.99,.175,0xc5ac7b,true)
   }
   for(const h of [16.02,16.38])for(const u of [-.99,.99])roundPart(x+u,h,z,.17,3.34,0xc5ac7b,'z')
   // Taper the toe board and handrails around the working end.
   const rim=[[27.48,84],[26.79,88],[25.38,92],[23.55,96],[21.63,100],[19.47,104]]
   for(let j=0;j<rim.length;j++){
    const [a,b]=rim[j]
    roundPart(side*a,16.83,s*b,.15,3.65,rail)
    roundPart(side*a,15.25,s*b,.32,.48,navy)
    if(!j)continue
    const [u,v]=rim[j-1],angle=Math.atan2(side*(a-u),s*(b-v))
    for(const h of [15.26,16.72,18.59]){
     const foot=h<16
     box(side*(u+a)/2,h,s*(b+v)/2,.27,foot?.49:.21,Math.hypot(a-u,b-v)+.09,foot?navy:rail).rotation.y=angle
    }
   }
   if(s>0){
    const wx=side*22
    roundPart(wx,16.94,83,1.38,.25,steel)
    for(let k=0;k<4;k++)ring(wx,17.25+.29*k,83,1.08,.147,0xc4a87a,true)
    roundPart(wx,18.59,83,1.29,.26,navy)
    roundPart(wx,18.78,83,.55,.15,yellow)
    box(side*20,16.41,72,2.02,2.84,2.02,pearl)
    box(side*20,15.32,72,2.64,.55,2.64,steel)
    box(side*20,20.44,73.06,2.05,.47,.19,rubber)
    box(side*20,22.57,73.06,2.05,.47,.19,rubber)
    for(const d of [-.65,0,.65])box(side*20+d,21.5,73.3,.27,1.61,.08,rubber).rotation.z=-.36
    box(side*20,23.87,73.17,1.47,.81,.55,navy)
    box(side*20,23.87,73.48,1.21,.55,.12,0xffe8ac).userData.lamp=4
   }
   for(const offset of [-1.67,1.67]){
    roundPart(x,16.72,z+offset,.88,2.48,navy)
    roundPart(x,18,z+offset,1.19,.39,yellow)
   }
   for(const r of [1.02,1.45,1.88])ring(x,15.28,s*87.6,r,.20,0xbca279,true)
   // Recessed roller fairlead and its rubber surround.
   box(side*19.02,18.04,s*101,.18,2.69,6.67,rubber)
   for(const h of [17.12,18.96])roundPart(side*19.31,h,s*101,.29,5.93,steel,'z')
   for(const j of [-2.57,2.57])roundPart(side*19.48,18.04,s*101+j,.34,1.86,rail)
  }
  // Raised frame and rubber weather seal around each saloon bay.
  for(let bay=-7;bay<=5;bay++){
   const z=bay*10
   for(const y of [32.27,36.73])box(s*25.21,y,z,.39,.23,9.61,0x2c4650)
   for(const edge of [-4.77,4.77])box(s*25.21,34.5,z+edge,.39,4.52,.17,0x405a61)
   box(s*25.36,32.08,z,.74,.17,9.74,steel)
  }
  // Steel end plates and captive fasteners in the rubber fenders.
  for(const z of [-68,-42,-16,10,36,62]){
   for(const y of [6.38,12.12]){
    box(s*30.63,y,z,.17,.89,1.72,0x51636a)
    for(const k of [-1,1])roundPart(s*30.77,y,z+k*.49,.17,.18,0xb5bbad,'x')
   }
  }
  // Vertical service ladder on the aft face of the stack.
  for(const k of [-1,1])roundPart(s*12+k*1.36,56.3,9.28,.154,18.6,rail)
  for(let step=0;step<12;step++)roundPart(s*12,48.16+step*1.42,9.28,.127,2.86,steel,'x')
  for(const h of [48,55,62])for(const k of [-1,1])roundPart(s*12+k*1.36,h,8.66,.167,1.29,steel,'z')
  // Lifebuoys, white reflective bands and grab lines on the promenade rail.
  for(const z of [-55,-12,35]){
   ring(s*26.58,42.82,z,1.1,.314,0xef5116)
   ring(s*26.54,42.82,z,1.55,.068,0xe5c498)
   for(const k of [-1,1]){
    box(s*26.61,42.82+k*1.1,z,.66,.68,.46,pearl)
    box(s*26.61,42.82,z+k*1.1,.66,.46,.68,pearl)
   }
  }
  // Freeing ports and the narrow toe rail below the handrail.
  box(s*26,41.26,-10,.41,.51,124,steel)
  for(let j=-7;j<=6;j++){
   box(s*29.24,16.14,j*10,.16,.78,3.1,navy)
   box(s*29.35,15.69,j*10,.29,.14,3.46,steel)
  }
  // Alternating hazard paint, hinge plates and rubber loading buffers.
  for(let j=-7;j<=7;j++)box(j*2,15.43,s*110,.85,.095,1.17,rubber)
  for(const u of [-11,-6,0,6,11]){
   box(u,13.55,s*112.09,3.4,1.29,.33,steel)
   roundPart(u,13.65,s*112.51,.42,3.06,navy,'x')
  }
  for(const z of [-9,1]){
   box(s*21,41.72,z,4.3,1.4,8.7,steel)
   roundPart(s*21,43.75,z,2.08,8.4,white,'z')
   // Raised lashings and recessed end caps on the life-raft canisters.
   for(const d of [-1.88,1.88])roundPart(s*21,43.75,z+d,2.13,.14,0xbcb395,'z')
   for(const end of [-1,1]){
    roundPart(s*21,43.75,z+end*4.24,1.49,.13,0xc9d2cf,'z')
    roundPart(s*21,43.75,z+end*4.33,.62,.15,steel,'z')
   }
   for(const d of [-2.7,2.7])roundPart(s*21,43.75,z+d,2.16,.39,navy,'z')
  }
  for(let i=0;i<4;i++)box(s*24,41.14,-17+i*6,.47,.12,4,0xf2c352)
  for(const z of [-96,96])box(s*17,15.12,z,.42,.1,17,0xffdf77)
 }
}
// One secondary batch, with a continuous fade based on angular size.
function inspectFittings(parent,kit,reach){
 const mesh=kit.mesh(),level=new T.LOD(),point=new V(),eye=new V()
 mesh.geometry.computeBoundingSphere()
 const bounds=mesh.geometry.boundingSphere
 level.addLevel(mesh,0)
 level.layers.set(1);mesh.layers.set(1)
 mesh.material.transparent=true
 mesh.material.forceSinglePass=true
 level.update=function(camera){
  point.copy(bounds.center).applyMatrix4(this.matrixWorld)
  eye.setFromMatrixPosition(camera.matrixWorld)
  const range=reach*Math.min(7,Math.max(.7,camera.projectionMatrix.elements[5]/2.1))
  const distance=Math.max(0,point.distanceTo(eye)-bounds.radius)
  mesh.visible=!!enhanced.value&&distance<range
  if(mesh.visible)mesh.material.opacity=1-smooth(.69,1,distance/range)
 }
 parent.add(level)
 return level
}
// Soft deck contact shadows in one draw, attached to the parent transform.
function contactPads(parent,spots,surface){
 const xyz=[],rgba=[],indices=[]
 for(const [x,y,z,w,d,strength=.38,yaw=0,box=0] of spots){
  const base=xyz.length/3,c=cos(yaw),s=sin(yaw)
  const edge=t=>box?Math.sign(t)*Math.abs(t)**.3:t
  xyz.push(x,y,z);rgba.push(.013,.019,.023,strength)
  for(let ring=0;ring<2;ring++)for(let i=0;i<12;i++){
   const a=i*PI/6,k=ring?1:box||.48,j=base+i+1,l=base+1+(i+1)%12
   const u=w*k*edge(cos(a)),v=d*k*edge(sin(a))
   xyz.push(x+u*c+v*s,y,z+v*c-u*s);rgba.push(.013,.019,.023,ring?0:strength*(box?.89:.6))
   if(!ring)indices.push(base,l,j)
   else indices.push(j,l,j+12,j+12,l,l+12)
  }
 }
 if(surface)for(let j=0;j<xyz.length;j+=3)xyz[j+1]=surface(xyz[j],xyz[j+2],xyz[j+1])+.045
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgba,4));g.setIndex(indices)
 const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
 m.layers.set(1);parent.add(m)
}
function deckHardware({tier,tube},x,y,z,k=1){
 const alloy=0xbac6c5
 tier(y,.14*k,.71*k,z-1.5*k,z+1.5*k,0x263645,0,x)
 for(const s of [-1,1])tube([x,y,z+s*.68*k],[x,y+.68*k,z+s*.68*k],.24*k,alloy)
 tube([x,y+.7*k,z-1.62*k],[x,y+.7*k,z+1.62*k],.21*k,alloy)
}
function quayGear(dock){
 const kit=shipyard(),{tier,tube}=kit,spots=[]
 for(const s of [-1,1]){
  for(const z of [151,206,268,299]){
   spots.push([s*41,16.18,z,5.9,6.6])
   for(const u of [-1,1])for(const v of [-1,1]){
    const p=s*42+u*1.9,q=z+v*2.3
    tube([p,17,q],[p,17.42,q],.31,0xbcc3bc)
   }
  }
  // Hinge drums, retaining pins, edge reflectors and expansion joints.
  for(let i=0;i<4;i++){
   const u=s*(3.6+i*7.2)
   tube([u-3.4,15,144],[u+3.4,15,144],.49,i%2?0x727f83:0x303d43,8)
   tier(14.64,.22,2.1,144,146,0x35434a,0,u)
  }
  for(let z=138;z<318;z+=13)tier(16.16,.33,.4,z,z+2,0xf8bd36,0,s*33.2)
  for(const z of [130,182,234]){
   for(let j=0;j<5;j++)tier(3+j*3.65,2.95,.64,z-4.6,z+4.6,0x172027,0,s*47.2)
   tube([s*47,20,z],[s*48.3,20,z],1.28,0xaab3ab,10)
   tube([s*48,20,z],[s*48.6,20,z],.69,0x29343b)
  }
 }
 inspectFittings(dock,kit,1450)
 contactPads(dock,spots)
}

function airframe(body){
 const decal=(w,h,paint)=>{
  const c=document.createElement('canvas');c.width=512;c.height=h===w?512:112
  paint(c.getContext('2d'))
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2,side:T.DoubleSide}))
  body.add(m);return m
 }
 for(const s of [-1,1]){
  const mark=decal(1.87,.42,c=>{c.font='bold 112px sans-serif';c.fillStyle='#132f48';c.fillText('C-IPSG',10,96)})
  mark.position.set(.977*s,.39,1.66);mark.rotation.y=s*(PI/2-.093)
 }
 const wingMark=decal(4.48,1.02,c=>{c.font='bold 117px sans-serif';c.fillStyle='#182f43';c.fillText('C-IPSG',35,99)})
 wingMark.position.set(4.1,1.028,-.61);wingMark.rotation.x=PI/2
 const blur=decal(3.54,3.54,c=>{
  c.translate(256,256)
  for(let j=0;j<180;j++){
   c.rotate(PI/180);c.fillStyle='rgba(39,52,62,'+(.05+.37*(j/180)**5)+')'
   c.fillRect(-2,-249,4,498)
  }
 })
 blur.position.z=-4.69
 oval(body,0xd99568,1.04,.45,-1.52,.115,.151,.132)
 oval(body,navy,1.04,.59,-1.55,.13,.071,.18)
 oval(body,rubber,1.144,.46,-1.47,.05,.094,.076)
 oval(body,white,1.035,.169,-1.43,.091,.164,.22)
 return blur
}
// Layer vertex motion over existing lighting without duplicating geometry.
const clothClock={value:0}
function windMotion(material,mode,wrist={value:0}){
 const setup=material.onBeforeCompile
 material.customProgramCacheKey=()=>mode
 material.onBeforeCompile=shader=>{
  setup.call(material,shader)
  shader.uniforms.windClock=mode==="feather"?weather.weatherTime:clothClock
  shader.uniforms.windForce=weather.breeze
  shader.uniforms.wrist=wrist
  const movement=mode==='feather'?`
   float tip=smoothstep(7.,18.,abs(position.x));
   transformed.y+=max(0.,abs(position.x)-8.)*wrist;
   transformed.y+=tip*(.7*sin(windClock*6.2-position.z*.26-abs(position.x)*.21)+.4*windForce);
   transformed.z+=tip*.24*cos(windClock*5.-position.z*.5);`:`
   ${mode==='signal'?`
    // Shear the signal and both markings together, anchored at the mast.
    if(position.y>38. && position.z>0. && position.z<=17.1 && abs(position.x-position.z*2./17.)<.13){
     transformed.x+=position.z*.13*sin(windClock*5.4);
     transformed.y+=position.z*.044*cos(windClock*4.1);
    }`:`
   float cloth=smoothstep(16.,24.,position.y)*smoothstep(.8,4.,position.x);
   float gust=.55+.45*sin(windClock*.85+modelMatrix[3].x*.019);
   float leech=smoothstep(7.,18.,abs(position.z));
   float billow=sin(clamp(abs(position.z)/24.,0.,1.)*3.14159);
   transformed.x+=cloth*((.34+.74*windForce)*sin(windClock*2.5+position.y*.14+position.z*.18)
      +billow*gust*(.48+windForce)+.38*gust*leech*sin(windClock*7.+position.y*.51));
   ${mode==='mainsail'?`
    if(position.y>=57. && position.z>0. && abs(position.x)<.01){
     transformed.x+=position.z*(.14+.08*windForce)*sin(windClock*6.7);
     transformed.y+=position.z*.071*sin(windClock*4.8);
    }`:''}`}`
  shader.vertexShader='uniform float windClock,windForce,wrist;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+movement)
 }
}
// Scatter small clusters on the same barycentric anchors as the trees.
// A single shared model and one instanced draw per nearby grove.
// Keep the atlas for the crown. Near the camera, fill in the lower trunk,
// buttress roots and broken limbs with a single bounded instanced draw.
const trunkSources=[]
const trunkView={x:Infinity,y:0,z:0,angle:0,zoom:0,reach:0}
// Curved sprays, arranged around the trunk in world space. The same
// silhouettes remain behind them as the lens moves away from the shore.
const crowns=[]
function createCrowns(){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=256
 const g=canvas.getContext('2d')
 let seed=1327
 const roll=()=> (seed=seed*16807%2147483647)/2147483647
 const stroke=(x,y,u,v,w,c)=>{
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 stroke(3,128,246,128,5,'#61533a')
 for(let i=0;i<46;i++){
  const x=12+4.8*i,s=i%2?1:-1,l=(.56+.43*roll())*(1-i/53)
  stroke(x,128,x+54*l,128+s*109*l,2,'#3d522e')
  for(let j=0;j<40;j++){
   const t=roll(),u=x+54*l*t,v=128+s*109*l*t
   const shade=.39+.38*roll()+.23*t
   const c='rgb('+[88,142,99].map(k=>Math.floor(k*shade)).join(',')+')'
   stroke(u,v,u+7+23*roll()*l,v+s*(roll()-.27)*27*l,2+3*roll(),c)
  }
 }
 for(let j=0;j<42;j++){
  const a=j*2.4,r=roll()*93,x=384+r*cos(a),y=128+r*sin(a)
  for(let i=0;i<65;i++){
   const u=x+roll()*52-26,v=y+roll()*44-22
   g.fillStyle=['#354526','#748442','#505c30','#84904b','#596932'][i%5]
   g.beginPath();g.ellipse(u,v,4+roll()*6,2+roll()*3,roll()*PI,0,2*PI);g.fill()
  }
 }
 // Reserve an opaque swatch for the branch wood in the same draw.
 g.fillStyle='#ffffff';g.fillRect(0,0,16,16)
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 const needles=new T.MeshBasicMaterial({map:texture,alphaTest:.45,side:T.DoubleSide,vertexColors:true})
 needles.onBeforeCompile=shader=>{
  for(const key of ['weatherTime','breeze','gustDir','rainfall','dusk','night'])shader.uniforms[key]=weather[key]
  shader.fragmentShader='uniform float night,rainfall,dusk;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   diffuseColor.rgb/=max(.52,diffuseColor.a);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.88,.69,.55),dusk)*(1.-rainfall*.32)*mix(vec3(1.),vec3(.1,.17,.31),night);
  `)
  shader.vertexShader='uniform float weatherTime,breeze; uniform vec2 gustDir;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   vec3 anchor=instanceMatrix[3].xyz;
   float front=dot(anchor.xz,vec2(.015,-.007))-weatherTime*1.19;
   float wave=sin(front)*.56+.44*sin(weatherTime*2.37+4.2*position.x+8.*position.z+anchor.x);
   vec2 axis=normalize(instanceMatrix[0].xz);
   transformed.xz+=vec2(dot(axis,gustDir),dot(vec2(-axis.y,axis.x),gustDir))*
     (.006+.037*breeze)*wave*position.y*position.y;
   // Decouple fine tip flutter from wind bending the whole tree.
   float tip=smoothstep(.041,.19,length(position.xz));
   float rustle=sin(front*2.35+weatherTime*4.27+position.y*37.+position.x*21.);
   transformed.y+=tip*(.0012+.0052*breeze)*rustle;
   #include <project_vertex>
  `)
 }
 for(let type=0;type<3;type++){
  const broad=type===2,pine=type===1,points=[],uv=[],colors=[]
  if(broad){
   // Crooked, tapering arbutus forks. Vary the colour around each
   // stem to catch the illuminated strips of peeling bark.
   const stem=(p,q,r,s)=>{
    const ring=(v,w,j)=>[v[0]+w*cos(j*PI/3),v[1],v[2]+w*sin(j*PI/3)]
    for(let j=0;j<6;j++){
     const light=.72+.23*cos(j*2.1)+.08*sin(q[1]*21.)
     const a=ring(p,r,j),b=ring(p,r,j+1),c=ring(q,s,j),d=ring(q,s,j+1)
     for(const point of [a,b,c,b,d,c]){
      points.push(...point);uv.push(.016,.97)
      colors.push(.215*light,.108*light,.052*light)
     }
    }
   }
   const fork=[.032,.204,-.014]
   stem([0,-.054,0],[-.017,.088,.009],.041,.027)
   stem([-.017,.088,.009],fork,.027,.023)
   for(let i=0;i<5;i++){
    const a=i*2.4,elbow=[.086*cos(a),.35+.05*sin(a),.081*sin(a)]
    const bend=[.13*cos(a+.46),.47+.051*cos(a),.13*sin(a+.46)]
    stem(fork,elbow,.014,.011);stem(elbow,bend,.011,.008)
    for(const s of [-1,1])stem(bend,[.21*cos(a+s*.53),.61+.12*cos(a+s),.21*sin(a+s*.53)],.008,.002)
   }
  }
  const count=broad?30:pine?41:66
  for(let j=0;j<count;j++){
   const t=j/count,a=j*2.4+.59*roll(),h=(broad?.42:pine?.39:.21)+t*(broad?.41:pine?.54:.72)
   const reach=(.74+.45*roll())*(broad?.32-.17*t:pine?.23-.16*t:.225*Math.pow(1-t,.74))
   const tilt=broad?.071:pine?.008:-.077*roll()
   const width=broad?.109:.064*(1.26-.84*t)
   const shade=(.32+.65*t)*(.81+.39*roll())
   const vertex=(f,k)=>{
    const r=reach*f,w=width*k,y=h+tilt*f+(.012+rollBias)*f*f-.021*Math.abs(k)
    points.push(r*cos(a)-w*sin(a),y,r*sin(a)+w*cos(a))
    uv.push((broad?.51:.035)+(broad?.48:.45)*f,.5+k*.46)
    const s=shade*(.68+.5*f)
    colors.push(s,s,s)
   }
   const rollBias=.026*roll()
   for(const k of [-1,1]){
    vertex(0,0);vertex(0,k*.84);vertex(.52,0)
    vertex(.52,0);vertex(0,k*.84);vertex(.52,k)
    vertex(.52,0);vertex(.52,k);vertex(1,k*.85)
    vertex(.52,0);vertex(1,k*.85);vertex(1,0)
   }
  }
  const geo=new T.BufferGeometry()
  for(const [key,array,size] of [['position',points,3],['uv',uv,2],['color',colors,3]])
   geo.setAttribute(key,new T.Float32BufferAttribute(array,size))
  geo.computeVertexNormals()
  const mesh=new T.InstancedMesh(geo,needles,(handheld?1:2)*(broad?22:pine?32:78))
  mesh.layers.set(1);mesh.count=0;mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  crowns.push(mesh);S.add(mesh)
 }
}
let trunkBatch
function registerTrunks(mesh){
 if(!trunkBatch){
  createCrowns()
  const yard=shipyard()
  const ring=(y,r)=>Array.from({length:9},(_,i)=>{
   const a=i*2*PI/9,w=r*(1+.16*sin(i*4))
   return [w*cos(a),y,w*sin(a)]
  })
  const foot=ring(-.035,.029),waist=ring(.083,.014),neck=ring(.54,.006)
  for(let i=0;i<9;i++){
   const j=(i+1)%9,tone=[0x544032,0x635243,0x453933,0x706050][i%4]
   yard.triangle(foot[i],foot[j],waist[i],0x292a20,0x384128,tone)
   yard.triangle(foot[j],waist[i],waist[j],0x374128,tone,tone)
   yard.triangle(waist[i],waist[j],neck[i],tone)
   yard.triangle(waist[j],neck[i],neck[j],tone)
   const y=.132+i*.038,a=i*2.4,w=.046+.051*abs(sin(i*4.5))
   const limb=[w*cos(a),y+.021*sin(a),w*sin(a)]
   yard.tube([0,y,0],limb,.0037,0x574434,3)
   if(i===1||i===3){
    // Broken, forked limbs below the live crown.
    const end=[1.32*limb[0],limb[1]-.045,1.32*limb[2]]
    yard.tube(limb,end,.0028,0x6e5341,3)
    yard.tube(limb,[end[0]+.023*sin(a),end[1]+.053,end[2]-.023*cos(a)],.0019,0x80614b,3)
   }
   if(i>3){
    const tip=[limb[0]*1.57,limb[1]+.013,limb[2]*1.57]
    for(let j=1;j<=3;j++){
     const r=.48+j*.19,u=tip[0]*r,v=tip[2]*r
     const span=.026-.004*j
     yard.triangle([u-span*sin(a),y-.012,v+span*cos(a)],[u+span*sin(a),y-.012,v-span*cos(a)],
      [u*1.17,y-.046+.005*j,v*1.17],0x324c30,0x526c3b,0x182e22)
    }
    for(const s of [-1,1])yard.triangle([0,y,0],tip,
     [limb[0]-s*.03*sin(a),limb[1]-.028,limb[2]+s*.03*cos(a)],0x192e22,0x48613a,0x284837)
   }
  }
  // The upper trunk is visible through gaps between mature fir boughs.
  yard.bridge(neck,ring(.89,.0018),0x483c31)
  for(let j=0;j<8;j++){
   const a=j*2.4
   const length=.051+.017*sin(j*4)
   if(j%2===0){
    // Split buttresses sink into the slope at staggered distances.
    const fork=[length*cos(a),.008,length*sin(a)]
    yard.tube([0,.057,0],fork,.006,0x5e4937,4)
    for(const side of [-1,1]){
     const k=a+side*.31,r=length*(1.32+.24*side)
     yard.tube(fork,[r*cos(k),-.031,r*sin(k)],.0037,0x413d28,3)
    }
   }
   const knee=[.027*cos(a),.003,.027*sin(a)]
   yard.tube([0,.034,0],knee,.007,0x43392b,4)
   yard.tube(knee,[length*cos(a+.22),-.046,length*sin(a+.22)],.004,0x414029,3)
  }
  const model=yard.mesh()
  model.material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 trunkPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n trunkPoint=position;')
   shader.fragmentShader='varying vec3 trunkPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float groove=dot(trunkPoint.xz,vec2(1260.,-817.))+1.7*sin(trunkPoint.y*37.);
    float grain=sin(groove)+.52*sin(groove*1.53+trunkPoint.y*81.);
    diffuseColor.rgb*=1.+.26*grain*(1.-smoothstep(.7,3.,fwidth(groove)));
   `)
  }
  trunkBatch=new T.InstancedMesh(model.geometry,model.material,handheld?240:460)
  // The lower-resolution reflection already has the atlas trunks.
  trunkBatch.layers.set(1)
  C.layers.enable(1)
  trunkBatch.count=0;trunkBatch.frustumCulled=false
  trunkBatch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  S.add(trunkBatch)
 }
 trunkSources.push(mesh)
}
function updateTrunks(){
 if(!trunkBatch)return
 C.updateMatrixWorld()
 const lens=min(2.6,max(1,C.projectionMatrix.elements[5]*.46))
 const reach=(handheld?340*(lens>1.3?1:sailingScale):460)*lens
 const eye=C.position,view=C.matrixWorldInverse.elements
 const heading=Math.atan2(view[2],view[10]),zoom=C.projectionMatrix.elements[0]
 // Roots are fixed. Don't refresh GPU buffers for each wave or a tiny
 // camera movement. The extra margin keeps trunks outside the crop.
 if(abs(reach-trunkView.reach)<3&&eye.distanceToSquared(trunkView)<9&&abs(heading-trunkView.angle)*zoom<.035&&
    abs(trunkView.zoom-zoom)<.015)return
 Object.assign(trunkView,{x:eye.x,y:eye.y,z:eye.z,angle:heading,zoom,reach})
 let count=0
 const candidates=crowns.map(()=>[])
 for(const mesh of trunkSources){
  const {center,radius}=mesh.boundingSphere
  if(center.distanceToSquared(eye)>(reach+radius)**2)continue
  const data=mesh.instanceMatrix.array,col=mesh.instanceColor.array
  for(let i=0;i<mesh.count;i++){
   const species=col[3*i]%8
   const j=i*16,x=data[j+12],y=data[j+13],z=data[j+14],h=data[j+5]
   const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z,d2=dx*dx+dy*dy+dz*dz
   if(h<(species===4||species===5?17:29)||d2>=reach*reach)continue
   const depth=-(dx*view[2]+dy*view[6]+dz*view[10])
   if(depth< -h||abs(dx*view[0]+dy*view[4]+dz*view[8])>1.06*depth/zoom+h*.42)continue
   const blend=1-smooth(.54,1,d2/(reach*reach)),w=h*blend,a=x*.35+z*.82
   if(d2<reach*reach*.67){
    const type=species>=4?2:species===2?1:0
    if(species<6&&col[3*i]!==13)candidates[type].push({x,y,z,h,a,d2,width:data[j]})
   }
   if(species>=4||count===trunkBatch.instanceMatrix.count)continue
   const m=trunkBatch.instanceMatrix.array,k=count*16
   m[k]=m[k+10]=cos(a)*w;m[k+2]=sin(a)*w;m[k+8]=-m[k+2];m[k+5]=h
   m[k+12]=x;m[k+13]=y;m[k+14]=z;m[k+15]=1
   count++
  }
 }
 for(const [index,mesh] of crowns.entries()){
  const list=candidates[index].sort((a,b)=>a.d2-b.d2)
  const n=mesh.count=min(list.length,mesh.instanceMatrix.count)
  // Taper before the edge of the pool to avoid swapping entire trees.
  const limit=list[n]?.d2??reach*reach*.67
  for(let i=0;i<n;i++){
   const {x,y,z,h,a,d2,width}=list[i]
   const w=max(.01,(.39*h+.74*width)*(1-smooth(.55,1,d2/max(1,limit))))
   const m=mesh.instanceMatrix.array,k=i*16
   m[k]=m[k+10]=cos(a)*w;m[k+2]=sin(a)*w;m[k+8]=-m[k+2];m[k+5]=h
   m[k+12]=x;m[k+13]=y;m[k+14]=z;m[k+15]=1
  }
  mesh.instanceMatrix.needsUpdate=n>0
 }
 trunkBatch.count=count
 trunkBatch.instanceMatrix.needsUpdate=count>0
}
let fernCluster
function groundPlants(anchors){
 if(!fernCluster){
  const yard=shipyard()
  for(let i=0;i<11;i++){
   const a=i*2.4,h=3.4+2*cos(4*i),w=5+2*sin(i*8)
   const point=(d,y,r)=>[d*cos(a)-r*sin(a),y,d*sin(a)+r*cos(a)]
   const root=point(0,-1,0),tip=point(w,h*.73,0)
   const l=point(w*.51,h,-.73),r=point(w*.51,h,.73)
   yard.triangle(root,l,r,0x557331)
   yard.triangle(l,tip,r,i%2?0x789843:0x99a34e)
   if(i%2===0)for(const side of [-1,1])for(let j=1;j<=3;j++){
    const k=j*.18
    yard.triangle(point(w*k,h*k*1.4,0),point(w*(k+.16),h*(k+.26),0),
     point(w*(k+.25),h*(k+.27),side*1.48),0x688536)
   }
  }
  // A fringe of fine seed heads breaks the silhouette at clearing edges.
  for(let j=0;j<15;j++){
   const a=j*2.4,x=5*cos(a),z=5*sin(a),h=2.9+1.7*sin(j*4)
   yard.triangle([x-.26,-1,z-.13],[x+.26,-1,z+.13],[x*1.38,h,z*1.38],0x58652a,0x737e33,0xd9bd73)
  }
  fernCluster=yard.mesh()
 }
 if(!fernCluster.material.userData.windy){
  fernCluster.material.userData.windy=true
  fernCluster.material.onBeforeCompile=shader=>{
   shader.uniforms.gustDir=weather.gustDir;shader.uniforms.breeze=weather.breeze;shader.uniforms.weatherTime=weather.weatherTime
   shader.vertexShader=`uniform float weatherTime,breeze;uniform vec2 gustDir;
   `+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float front=dot(instanceMatrix[3].xz,vec2(.015,-.007))-weatherTime*1.19;
    float wave=.72*sin(front)+.28*sin(position.x*.39+front*2.3+weatherTime);
    transformed.xz+=transpose(mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))*gustDir*(.016+.091*breeze)*max(position.y,0.)*wave;
   `)
  }
 }
 const batch=new T.InstancedMesh(fernCluster.geometry,fernCluster.material,anchors.length)
 const pose=new T.Matrix4(),scale=new V(),color=new T.Color()
 anchors.forEach(([x,y,z,gap],i)=>{
  const a=x*.041+z*.053,h=(1.38+.63*sin(a)+.24*cos(i*3))*(1-.51*gap)
  pose.makeRotationY(a*5).scale(scale.set(h,h*(.93+.21*cos(a)),h)).setPosition(x,y-.46,z)
  batch.setMatrixAt(i,pose)
  batch.setColorAt(i,color.setHex(gap>.68?0xffbd73:sin(x*.014-z*.021)>.56?0xffc997:0xc1e3aa))
 })
 batch.computeBoundingSphere();batch.userData.range=870
 sceneryTiles.push(batch);S.add(batch)
}
function forestFloor(group){
 let yard,n=0
 for(let i=4;i<group.length&&n<(handheld?26:40);i+=9){
  const [x,y,z,h,young,,dry=0]=group[i]
  if(young||y<14||y>105||h<24)continue
  yard??=shipyard()
  const {tube}=yard,a=x*.17+z*.03,r=min(2.3,h*.027)
  const foot=[x,y-1,z],bark=0x685344
  for(let j=0;j<5;j++){
   const b=a+j*2.4
   const elbow=[x+3*cos(b),y+.7,z+3*sin(b)]
   tube([x,y+3,z],elbow,r*.56,bark,4)
   tube(elbow,[x+8*cos(b+.21),y-2,z+8*sin(b+.21)],r*.31,0x594937,4)
  }
  // Broken twigs and litter among the roots, with sparse flowers on dry margins.
  for(let j=0;j<13;j++){
   const b=a+2.4*j,u=x+(3+j*.58)*cos(b),v=z+(3+j*.58)*sin(b)
   yard.triangle([u,y-.54,v],[u+.22,y+.4,v+.21],[u+2*cos(b),y+.31,v+2*sin(b)],0x59432e,0x95764c,0x725434)
   if(dry>.53&&j<7){
    const tip=[u+.34,y+1.6+.56*sin(b),v]
    yard.triangle([u,y-1,v],[u+.23,y-1,v+.12],tip,0x667139)
    for(let k=0;k<5;k++){
     const q=k*1.257
     yard.triangle(tip,[tip[0]+.42*cos(q),tip[1]+.18,v+.42*sin(q)],
      [tip[0]+.39*cos(q+.98),tip[1]+.21,v+.39*sin(q+.98)],0xd79b31,0xf7d579,0xf0c94d)
    }
   }
  }
  // Faceted, moss-capped erratics sit among roots in the same culled batch.
  if(n%3===0){
   const ring=(k,dy)=>Array.from({length:7},(_,j)=>{
    const b=a+j*PI*2/7,w=k*(6+1.6*cos(4*j+a))
    return [x+7+w*cos(b),y+dy+.81*sin(j*4),z+4+w*.73*sin(b)]
   })
   const lip=ring(.71,3),cap=ring(.46,4)
   yard.bridge(ring(1,-4),lip,0x58574b);yard.bridge(lip,cap,0x76745a);yard.cap(cap,0x667342)
  }
  if(n++%2){
   const top=[x+4,y+h*(.38+.24*abs(sin(a))),z+2]
   for(let j=0;j<6;j++){
    const s=j*PI/3
    yard.triangle([top[0]+r*cos(s),top[1]-.6,top[2]+r*sin(s)],
     [top[0]+r*cos(s+1),top[1]-.6,top[2]+r*sin(s+1)],
     [top[0]+r*cos(s),top[1]+.4+2.4*abs(sin(a+j)),top[2]+r*sin(s)],0x705545,0x867462,0xc1a077)
   }
   tube(foot,top,r,0x847568)
   for(let j=0;j<3;j++){
    const k=.53+.08*j
    const level=y+(top[1]-y)*k
    tube([x+4*k,level,z+2*k],[x+4*k+r,level,z+2*k+r*.46],r*.26,0x241e18,6)
   }
   for(let j=0;j<6;j++){
    const k=.38+j*.117
    const level=y+(top[1]-y)*k
    tube([x+4*k,level,z+2*k],[x+4+8*sin(j*3),level+4,z+2+9*cos(j*3)],r*.31,0x948878,4)
   }
  }else{
   tube([x,y+1,z],[x+21*sin(a),y-3,z+21*cos(a)],r,bark)
   // Moss cushions and small shelf fungi on decomposing wood.
   for(let j=0;j<6;j++){
    const t=2.8*j,u=x+t*sin(a),v=z+t*cos(a),h=y+1-t*.19+r*.79
    tube([u,h,v],[u+2.6*sin(a),h-.34,v+2.6*cos(a)],r*(.24+.13*cos(j)),j%2?0x53632d:0x425329,5)
    if(j%2)yard.triangle([u,h-r*.4,v],[u+r*1.55,h-r*.61,v+.43],[u+.46,h-r*.5,v+1.3],0x674332,0xc4986c,0x886542)
   }
   for(let j=1;j<4;j++){
    const u=x+4*j*sin(a),v=z+4*j*cos(a)
    tube([u,y+1-j*.76,v],[u+6*cos(j),y+3-j,v+6*sin(j)],r*.42,0x87654b,5)
   }
  }
 }
 if(!yard)return
 const mesh=yard.mesh()
 mesh.geometry.computeBoundingSphere();mesh.boundingSphere=mesh.geometry.boundingSphere
 mesh.userData.range=1050;sceneryTiles.push(mesh);S.add(mesh)
}
// A fractured cap and undercut strata replace the distant rounded ledge in
// the lens. The central pad stays level at the height of the animals' feet.
function portraitLedge(shore,actor){
 const seal=!!actor.heads
 const yard=shipyard(),h=seal?5.4:1.38,w=seal?42:30,d=seal?21:25
 const tint=[0x676356,0x5f5d52,0x847c6a,0x524f4a,0x595d56]
 let prev
 const edge=Array.from({length:33},(_,i)=>1+.075*sin(i*8.1)+.065*cos(i*4.95))
 for(let [j,[r,y]] of [[.69,h],[.92,h-.48],[1,h-2],[.99,h-4.35],[.87,h-4.94],[1.07,h-6.5],[1.15,h-10],[1.1,h-14.8],[1.26,h-23],[1.35,h-42]].entries()){
  const ring=edge.map((width,i)=>{
   const a=i*2*PI/edge.length,f=r*width+.038*sin(j*.65+i*52)
   return [w*f*sin(a),y+(j?1:.03)*(.47*sin(i*1.62)+.34*sin(i*4.81+j)),d*f*cos(a)]
  })
  if(!prev)yard.cap(ring,0x656554)
  else for(let i=0;i<ring.length;i++){
   const k=(i+1)%ring.length,tone=tint[j===4?3:(i*13+Math.floor(j/3))%5]
   yard.triangle(prev[i],prev[k],ring[k],tone)
   yard.triangle(prev[i],ring[k],ring[i],tone)
  }
  prev=ring
 }
 if(seal)shellBeds(yard)
 const bluff=yard.mesh()
 const shadows=Array.from({length:5},()=>new T.Vector4(0,0,0,0))
 if(seal){
  actor.heads.forEach(({u,k,shift,yaw},j)=>shadows[j].set(u,shift,yaw,k))
 }else{
  const eye=actor.body.worldToLocal(C.position.clone())
  const yaw=Math.atan2(eye.x,eye.z)-.33
  for(const [i,x] of [7,-18].entries())shadows[i].set(x*cos(yaw),-x*sin(yaw),yaw+PI/2,i?1.12:1.93)
 }
 bluff.material.customProgramCacheKey=()=> 'stonePad'

 bluff.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.uniforms.shadows={value:shadows}
  shader.vertexShader='varying vec3 slab;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n slab=position;')
  shader.fragmentShader='uniform sampler2D grain; uniform vec4 shadows[5]; varying vec3 slab;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 site=(slab.xz+slab.y*vec2(.37,.74))/256.;
   vec3 field=texture2D(grain,site*.35).rgb;
   vec3 grit=texture2D(grain,site*6.).rgb;
   float strata=slab.y*1.33+slab.x*.23+slab.z*.18+field.g*3.4+grit.r*.57;
   float top=abs(normalize(cross(dFdx(slab),dFdy(slab))).y);
   float split=smoothstep(.85,.993,sin(strata))*(1.-smoothstep(.3,1.8,fwidth(strata)));
   float moss=smoothstep(.45,.74,field.r*.8+grit.g*.35)*smoothstep(-4.,1.,slab.y);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.112,.146,.043),moss);
   diffuseColor.rgb*=(.35+.54*field.b+.83*grit.r)*(1.-(.56-.44*top)*split);
   for(int i=0;i<5;i++){
    vec4 shadow=shadows[i];
    if(shadow.w>0.){
     float c=cos(shadow.z),s=sin(shadow.z);
     vec2 delta=mat2(c,s,-s,c)*(slab.xz-shadow.xy)/shadow.w;
     float shade=1.-smoothstep(.29,1.19,length(delta/vec2(5.9,11.1)));
     diffuseColor.rgb*=1.-.71*shade;
    }
   }
   diffuseColor.rgb*=.55+.45*smoothstep(-11.,1.,slab.y+field.g*2.);
  `)
 }
 shore.add(bluff)
}
// Tiny insects dart among the leaves only while the shore is in focus.
function undergrowth(parent,restore,updates){
 const insects=figure(add=>{
  for(let i=0;i<9;i++)add(0,0,0,.109,.071,.095,i%3?0x463520:0xcca551)
 })
 insects.frustumCulled=false
 parent.add(insects)
 const m=new T.Matrix4()
 updates.push(time=>{
  for(let i=0;i<9;i++){
   const a=i*31.62+time*(1.42+.27*i)
   insects.getMatrixAt(i,m)
   m.setPosition((i%2?1:-1)*(16+i*.99)+sin(a)*2,4+1.9*cos(a*.58)+.31*sin(a*3),-5+4*cos(a+.56*i))
   insects.setMatrixAt(i,m)
  }
  insects.instanceMatrix.needsUpdate=true
 })
 restore.push(()=>{parent.remove(insects);insects.dispose()})
}
function bearPaws(mesh,joint,fittings,follow){
 const {end,k}=joint,m=new T.Matrix4()
 for(let j=0;j<4;j++){
  const index=end+j*3+2
  mesh.getMatrixAt(index,m)
  const p=new V().setFromMatrixPosition(m)
  const claws=fittings(mesh,add=>{
   for(let l=-2;l<=2;l++){
    const x=p.x+(1.86-.13*l*l)*k,z=p.z+l*.64*k
    add(x,p.y-.26,z,.84*k,.72,.49*k,0x252123)
    add(x+.77*k,p.y-.54,z,.39*k,.15,.13*k,0x998878,-.32)
   }
  })
  follow(claws,mesh,index)
 }
}
function bearGrass(mesh,restore,updates){
 const clumps=[],pos=new V(),base=new T.Matrix4()
 for(const {end,k} of mesh.userData.bearJoints){
  mesh.getMatrixAt(end+11,base);pos.setFromMatrixPosition(base)
  const leaves=shipyard()
  for(let i=0;i<34;i++){
   const a=i*2.4,h=1.2+1.44*cos(i*25.43)**2,d=1.4+sin(i*2)
   const x=d*sin(a),z=d*cos(a)
   leaves.triangle([x*.28-.19,0,z*.27],[x,h,z],[x*.28+.19,0,z*.27],i%2?0x8a983f:0x4e702e)
  }
  const plant=leaves.mesh();plant.scale.setScalar(k)
  mesh.add(plant);clumps.push({plant,end,k,foot:pos.clone()})
 }
 updates.push(s=>{
  for(const {plant,end,k,foot} of clumps){
   mesh.getMatrixAt(end+11,base)
   const p=pos.setFromMatrixPosition(base)
   const yaw=Math.atan2(-base.elements[2],base.elements[0])
   plant.position.set(foot.x+1,1.18,foot.z+2.1*k).applyAxisAngle(new V(0,1,0),yaw)
   plant.rotation.z=-.21*k-.11*sin(s*3)-.44*max(0,p.y-foot.y)
  }
 })
 restore.push(()=>clumps.forEach(({plant})=>{mesh.remove(plant);plant.geometry.dispose();plant.material.dispose()}))
}
// Restrict wake interaction to the nearest three moving vessels. Project
// the ferry's wake into the same local coordinates as each boat's bow wave.
function crossingTracks(uniforms,fleet){
 const poses=uniforms.crossPose.value,scales=uniforms.crossScale.value
 let n=0
 for(const ship of fleet){
  const {wake,heading}=ship
  if(!wake.visible||!ship.pace)continue
  const p=wake.position,dist=(p.x-x)**2+(p.z-z)**2
  if(dist>1800**2)continue
  let index=n
  while(index>0&&scales[index-1].w>dist){
   if(index<3){poses[index].copy(poses[index-1]);scales[index].copy(scales[index-1])}
   index--
  }
  if(index===3)continue
  poses[index].set(p.x,p.z,cos(heading),sin(heading))
  scales[index].set(1/wake.scale.x,1/wake.scale.z,wake.material.uniforms.power.value,dist)
  if(ship.kind==='Tug and log boom')scales[index].z*=-1
  n=min(3,n+1)
 }
 uniforms.crossCount.value=n
}
// Clusters sit on the intertidal lip, away from the resting animals.
// Geometry is batched with the photo bluff. A thin pool catches the sky.
function shellBeds(yard){
 let seed=1977
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 for(let j=0;j<12;j++){
  const x=-30+5*j+rand()*3,z=-12.7+rand()*1.9
  for(let i=0;i<30;i++){
   const u=x+rand()*3.72,v=z+rand()*1.67
   const r=.083+.19*rand(),h=5.26+.17*rand()
   if(j%3){
    yard.tube([u,h-.21,v],[u+.32,h+.22,v+.15],r,rand()>.52?0x262432:0x383843,5)
   }else{
    yard.tube([u,h-.23,v],[u,h+.24,v],r,0xbcad92,6)
    yard.tube([u,h+.24,v],[u,h+.27,v],r*.52,0x4c463c,5)
   }
  }
 }

}
// Warm local spill is confined to the camp's existing batches. It does
// not add another light to the rest of the islands.
function hearthStones(scene,index){
 const kit=shipyard(),base=new T.IcosahedronGeometry(1,1),p=base.attributes.position
 const palette=[0x796b5f,0x534e4a,0x837e73,0x514645,0x9c9285,0x605958,0x807362]
 for(let i=0;i<88;i++){
  const ring=i<14,seed=i*19.723+index*3.41,a=ring?i*PI/7+.044*sin(seed):i*2.4
  const r=ring?3.94+.18*cos(seed):4.9+10*(.5+.5*sin(seed*.33))
  const x=r*cos(a),z=6+r*sin(a),y=scene.sandHeight(x,z)
  if(!ring&&(y<1.2||z<0))continue
  const w=ring?1.04+.17*sin(seed):.06+.19*(.5+.5*cos(seed))
  const color=new T.Color(palette[(i+index)%7])
  const point=j=>{
   const u=p.getX(j),v=p.getY(j),k=p.getZ(j)
   const chip=1+.13*sin(u*3.7+v*6.5+k*4.5+seed)+.064*cos(v*5.6+u*3.4-seed)
   const depth=(u*(.82+.13*sin(seed))+v*.12)*w*chip,along=k*w*chip
   const top=(v*(.73+.23*cos(seed*5))+.15*k+.19)*w*chip
   return [x+depth*cos(a)-along*sin(a),y+top,z+depth*sin(a)+along*cos(a)]
  }
  for(let j=0;j<p.count;j+=3){
   const tri=[point(j),point(j+1),point(j+2)]
   kit.triangle(...tri,...tri.map(q=>color.clone().multiplyScalar(.32+.73*smooth(-.15,.61,(q[1]-y)/w))))
  }
 }
 base.dispose()
 const stones=kit.mesh()
 stones.material.onBeforeCompile=shader=>{
  shader.uniforms.rockNoise={value:grain}
  shader.fragmentShader='uniform sampler2D rockNoise;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 uv=campsite.xz+vec2(.37,.83)*campsite.y;
   vec3 grit=texture2D(rockNoise,uv*.125).rgb;
   float stratum=sin(campsite.y*29.+uv.y*6.+grit.r*6.);
   diffuseColor.rgb*=.42+.81*grit.g+.39*texture2D(rockNoise,uv*.032).b+.092*stratum;
  `)
 }
 return stones
}
function firelight(mesh,finish=''){
 const mat=mesh.material,original=mat.onBeforeCompile
 mat.customProgramCacheKey=()=> 'firelight'+finish+(mesh.isInstancedMesh?'people':mesh.geometry.type)
 mat.onBeforeCompile=shader=>{
  original.call(mat,shader)
  shader.uniforms.hearthTime=weather.weatherTime;shader.uniforms.afterDark=weather.night
  if(finish==='canvas'){
   shader.uniforms.flysheet={value:grain}
   shader.uniforms.flyDay=weather.lightDir
   shader.uniforms.flyRain=weather.rainfall
   shader.uniforms.flyDetail=enhanced
  }
  shader.vertexShader='varying vec3 toHearth,campsite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   #ifdef USE_INSTANCING
    campsite=(instanceMatrix*vec4(position,1.)).xyz;
   #else
    campsite=position;
   #endif
   toHearth=mat3(modelViewMatrix)*(vec3(0.,5.6,6.)-campsite);
  `)
  shader.fragmentShader=(finish==='canvas'?'uniform sampler2D flysheet;uniform vec3 flyDay;uniform float flyRain,flyDetail;':'')+'uniform float hearthTime,afterDark;varying vec3 toHearth,campsite;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   ${finish==='canvas'?`
   if(flyDetail>.5){
    vec2 clothUV=vec2(campsite.x+.52*campsite.z,campsite.y);
    vec2 nap=texture2D(flysheet,clothUV*vec2(.018,.036)).rg;
    float dist=abs(abs(campsite.x)-17.);
    float pull=dist/(1.+.13*(14.-campsite.y));
    float crease=sin(6.*pull+.64*campsite.z+.8*nap.g);
    float aa=1.-smoothstep(.08,.54,fwidth(pull));
    float through=max(0.,-dot(normal,mat3(viewMatrix)*flyDay));
    outgoingLight+=diffuseColor.rgb*vec3(.41,.29,.14)*through*(1.-afterDark)*(1.-flyRain);
    outgoingLight*=mix(.58,1.,smoothstep(2.3,5.6,campsite.y))*(1.+aa*(.053*crease+.175*(nap.r-.5)));
   }`:''}
   float warmth=1.-smoothstep(1.1,20.,length(campsite-vec3(0.,5.1,6.)));
   float glow=.84+.092*sin(hearthTime*11.)+.075*cos(hearthTime*17.9)+.148*sin(hearthTime*3.6);
   vec3 lightDir=normalize(toHearth);
   float lit=.105+.895*max(0.,dot(normal,lightDir));
   outgoingLight+=vec3(1.,.34,.066)*(.078+diffuseColor.rgb)*lit*glow*warmth*warmth*(.95+afterDark*2.8);
   #include <opaque_fragment>
  `)
 }
}
// An arched backpacking tent and a longer two-hoop tunnel. The inner
// tent sits behind the fly, so the doorway has depth even in profile.
function campTent(side,tunnel){
 const kit=shipyard(),{triangle,tube}=kit
 const x=side*17,base=2.18,top=tunnel?10.1:10.85
 const fly=tunnel?(side<0?0xc26332:0x26767b):(side<0?0x728243:0xb74e38)
 const binding=0xe8d6ad,foot=0x203139,door=0x354249
 function surface(i,j){
  const a=i*PI/32,v=j/12
  const end=tunnel?.93+.07*sin(PI*v):.69+.31*sin(PI*v)
  const taut=1-.021*sin(v*PI*2)**2
  const w=9.35*(.94+.06*end)*cos(a)*(1-.09*sin(a))
  return [x-w,base+top*end*sin(a)*taut,5.2-18.4*v+(2*v-1)*sin(a)*(tunnel?.76:1.21)]
 }
 function quad(a,b,c,d,tint){
  triangle(a,b,c,tint);triangle(a,c,d,tint)
 }
 for(let i=0;i<32;i++){
  for(let j=0;j<12;j++){
   const a=surface(i,j),b=surface(i+1,j),c=surface(i+1,j+1),d=surface(i,j+1)
   const tint=i<4||i>=28?foot:j===0||j===11?0x344449:fly
   quad(a,b,c,d,tint)
  }
  // Reinforced pole sleeves follow the actual fabric.
  for(const reverse of [false,true]){
   const j=tunnel?(reverse?9:1):reverse?12-i*12/32:i*12/32
   const k=tunnel?j:j+(reverse?-1:1)*12/32
   tube(surface(i,j),surface(i+1,k),.101,binding,5)
  }
  const a=surface(i,0),b=surface(i+1,0)
  const inner=p=>[x+.51*(p[0]-x),base+.82*(p[1]-base),p[2]+.44]
  const u=inner(a),v=inner(b)
  quad(a,b,v,u,i<4||i>=28?foot:fly)
  tube(u,v,.104,binding,5)
  const inset=p=>[p[0],p[1],p[2]-3.65]
  quad(u,v,inset(v),inset(u),0x383a35)
  triangle(inset(u),inset(v),[x,base,1.18],door)
  triangle(surface(i,12),surface(i+1,12),[x,base,-13.2],fly)
 }
 // A mesh liner, folded sleeping mat, and rolled quilt sit inside
 // the vestibule. Keep them in the same draw as the opaque fly.
 const kitColor=side<0?0x457279:0x996039
 kit.tier(3.15,.29,3.84,1.93,4.97,0x576661,0,x)
 kit.tube([x-3.12,3.98,2.87],[x+.94,3.98,2.87],.72,kitColor,10)
 for(const dx of [-2.4,.33])kit.tube([x+dx,3.98,2.87],[x+dx+.17,3.98,2.87],.742,foot,10)
 kit.tube([x+1.62,3.79,2.93],[x+3.3,3.79,2.93],.52,0xb6a489,9)
 // The parted flap rolls up along one jamb. A low storm skirt
 // runs along the ground and guy lines terminate at short stakes.
 for(let i=4;i<15;i++)tube(surface(i,0),surface(i+1,0),.19,0xc19c65,6)
 kit.tier(base,.99,8.94,-13.2,5.32,foot,0,x)
 for(const s of [-1,1])for(const j of [1,11]){
  const pin=[x+s*12.37,2.81,j===1?5.67:-13.5]
  tube(surface(s<0?8:24,j),pin,.048,0xd9ae64,4)
  tube(pin,[pin[0]+s*.19,2.1,pin[2]],.109,0x4f4c45,5)
 }
 const tent=kit.mesh()
 firelight(tent,'canvas')
 return tent
}
function dayCampKit({tube,tier}){
 for(let i=0;i<7;i++){
  let a=-17+1.48*(i%4)+(i>=4?.77:0),h=i<4?2.9:4.1
  tube([a,h,6],[a,h,10+.62*sin(i)],.81,0x705036,7)
  tube([a,h,10+.62*sin(i)],[a,h,10.11+.62*sin(i)],.64,0xd4b07b,7)
 }
 tier(3.3,.6,1.1,9,9.3,0xc0b99e,0,15)
 for(const x of [13,16.3]){
  tube([x,5.6,7],[x,6.73,7],.58,x===13?0xd0d0bd:0x932d22,10)
  tube([x,6.73,7],[x,6.79,7],.48,0x312723,10)
  for(const y of [5.8,6.5])tube([x+.52,y,7],[x+.92,y,7],.09,0xf5dfb7)
  tube([x+.92,5.8,7],[x+.92,6.5,7],.09,0xf5dfb7)
 }
}
// Share one 128 KiB tile of interpolated vector noise across every fire.
let hearthNoise
function campFlames(index){
 if(!hearthNoise){
  let seed=72891
  const bytes=new Uint8Array(32**3*4)
  for(let i=0;i<bytes.length;i++)bytes[i]=(seed=seed*16807%2147483647)>>>23
  hearthNoise=new T.Data3DTexture(bytes,32,32,32)
  hearthNoise.wrapS=hearthNoise.wrapT=hearthNoise.wrapR=T.RepeatWrapping
  hearthNoise.minFilter=hearthNoise.magFilter=T.LinearFilter
  hearthNoise.needsUpdate=true
 }
 const mat=new T.ShaderMaterial({
  uniforms:{eddies:{value:hearthNoise},time:weather.weatherTime,wind:weather.breeze,seed:{value:index},quality:enhanced},
  transparent:true,depthWrite:false,premultipliedAlpha:true,
  vertexShader:`varying vec3 entry,eye;
   void main(){
    entry=position;
    eye=inverse(modelViewMatrix)[3].xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec3 entry,eye;
   uniform highp sampler3D eddies;
   uniform float time,wind,seed,quality;
   void main(){
    vec3 ray=normalize(entry-eye);
    vec3 farEdge=(vec3(4.)-sign(ray)*entry)/max(abs(ray),vec3(1e-7));
    float distanceToExit=min(farEdge.x,min(farEdge.y,farEdge.z));
    float steps=quality>.5?32.:16.;
    float ds=min(11.,distanceToExit)/steps;
    float clock=time+seed*1.72;
    float pulse=.092*sin(time*11.)+.075*cos(time*17.9)+.148*sin(time*3.6);
    vec3 emission=vec3(0.);
    float transmittance=1.;
    for(int i=0;i<32;i++){
     if(float(i)>=steps||transmittance<.018)break;
     vec3 p=entry+ray*((float(i)+.5)*ds);
     float h=p.y+4.;
     // The three top logs block the interior fire when seen side-on.
     float dx=abs(p.x-.165-.08*p.z);
     if(h<.83&&abs(p.z)<2.08&&length(vec2(min(dx,abs(dx-1.34)),h-.23))<.43)break;
     if(length(p.xz)>3.88)continue;
     vec3 uv=(p-vec3(.48*wind*clock,4.2*clock,.19*clock))/32.;
     vec4 swirl=texture(eddies,uv*.88)-.5;
     vec4 curl=texture(eddies,uv*2.07+swirl.xyz*.023)-.5;
     vec4 wisps=texture(eddies,uv*4.81+curl.xyz*.022)-.5;
     vec2 q=p.xz-vec2(.046*wind*h*h,.0);
     q+=vec2(sin(h*1.6-clock*4.1),cos(h*1.25-clock*3.))*.087*h;
     q+=(swirl.xz+.51*curl.xz+.21*wisps.xy)*(.94+.24*h);
     float plume=min(length(q)*.77,length(q-vec2(1.29,.49))+.44);
     plume=min(plume,length(q+vec2(1.24,.65))+.36);
     float thermal=1.18-plume*.63-h*(.186-.038*pulse)+swirl.w*.88+curl.w*.48+wisps.z*.2;
     float mask=(1.-smoothstep(3.05,3.88,length(p.xz)))*(1.-smoothstep(6.,7.86,h));
     float opacity=1.-exp(-ds*mask*smoothstep(.015,.51,thermal)*1.78);
     vec3 tint=mix(vec3(1.,.13,.014),vec3(1.,.58,.043),smoothstep(.04,.51,thermal));
     tint=mix(tint,vec3(1.,.973,.72),smoothstep(.44,.94,thermal));
     emission+=transmittance*opacity*tint;
     transmittance*=1.-opacity;
    }
    gl_FragColor=vec4(emission,1.-transmittance);
   }`
 })
 const flame=new T.Mesh(new T.BoxGeometry(8,8,8),mat)
 flame.position.y=4
 flame.renderOrder=1
 return flame
}

// Driftwood heart on the unlit side terrace. Sample by arc length so the
// individual bulbs stay evenly spaced around both lobes and the notch.
function heartGarden(parent){
 const frame=shipyard(),path=[],glow=[],wood=[0xb48e69,0x816049,0xcbb08e,0x957962,0xd7bc94]
 for(let i=0;i<192;i++){
  const a=2*PI*i/192
  path.push(new V(32+17*sin(a)**3,28+1.08*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)),28))
 }
 const curve=new T.CatmullRomCurve3(path,true)
 const lights=new T.MeshBasicMaterial({color:0xffe3bc})
 const count=84
 const gems=new T.InstancedMesh(new T.SphereGeometry(.52,8,6),lights,count)
 for(let i=0;i<count;i++){
  const v=curve.getPointAt(i/count)
  // Cross-lay sun-bleached branches so the daylight silhouette
  // remains continuous even where the individual pieces fork.
  for(let j=-1;j<=1;j++){
   const start=v.toArray(),end=curve.getPointAt(((i+2+i%3)%count)/count).toArray()
   for(const p of [start,end]){
    const f=j*.92+.23*sin(i*6.83+j)
    p[0]+=(p[0]-32)*f*.067;p[1]+=(p[1]-26)*f*.067
    p[2]+=j*.23+.29*cos(i*4.1)
   }
   frame.tube(start,end,.44+.14*cos(i+j*4),wood[(i+j+1)%5],6)
   if(!j&&i%4===1)frame.tube(start,[end[0]+1.36,end[1]-.96,28.1],.28,wood[i%5],5)
  }
  gems.setMatrixAt(i,new T.Matrix4().setPosition(v.x,v.y,29.12))
  glow.push(v.x,v.y,29.8)
 }
 for(const side of [-1,1])frame.tube([32+side*5,6,28],[32,10,28],.45,0x714735)
 frame.tier(6,1,7,26,30,0x805f47,0,32)
 const dots=new T.BufferGeometry()
 dots.setAttribute('position',new T.Float32BufferAttribute(glow,3))
 const halo=new T.ShaderMaterial({uniforms:weather,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`uniform float night,dusk,density;varying float power;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(3600.*projectionMatrix[1][1]/max(1.,-p.z),2.,88.);
    power=(.92*night)*exp(-p.z*p.z*density*density);
   }`,
  fragmentShader:`varying float power;
   void main(){
    float r=length(gl_PointCoord-.5);
    gl_FragColor=vec4(1.,.116,.072,power*(.7*exp(-8.*r)+.32*exp(-36.*r))*(1.-smoothstep(.32,.5,r)));
   }`})
 const bulbs=new T.Points(dots,halo)
 bulbs.renderOrder=12
 const arch=new T.Group()
 arch.position.x=-111
 arch.add(frame.mesh(),gems,bulbs)
 lights.transparent=true
 gems.renderOrder=11
 parent.add(arch)
 return ()=>{
  bulbs.visible=gems.visible=weather.night.value>.001
  lights.opacity=weather.night.value
 }
}

// Each cross-section describes the centre of a bundle, its vertical
// radius and depth. Broken, overlapping sticks follow the animal's form.
// Broad, chipped bearing faces keep the stacked stones in contact.
function stoneFigure(site,index){
 const scene=shoreScene(site,'Inukshuk',22,16,-13,1300)
 const kit=shipyard(),ray=new T.Raycaster(),land=new T.Mesh(geo,ground)
 const pos=scene.body.position
 ray.set(new V(pos.x,300,pos.z),new V(0,-1,0))
 pos.y=ray.intersectObject(land,false)[0]?.point.y??pos.y
 scene.origin.copy(pos)
 const granite=[0x797775,0x948a7f,0x595c61,0x847465,0xaaa49a,0x636664]
 let id=index*13
 function slab(x,y,w,h,d){
  const seed=++id*4.27,color=granite[id%6]
  let prev
  for(const [height,scale] of [[0,.78],[.23,1],[.76,.96],[1,.74]]){
   const ring=Array.from({length:10},(_,j)=>{
    const a=PI*(j*.2+.036*sin(seed+j)),r=scale*(1+.11*sin(seed+j*3+height*2))
    return [x+w*r*cos(a),y+h*(height+.048*sin(a*3+seed)),d*r*sin(a)+.31*cos(seed)]
   })
   if(prev)kit.bridge(prev,ring,color)
   else kit.cap(ring,color)
   prev=ring
  }
  kit.cap(prev,color)
 }
 slab(0,-8,14,11,9)
 for(const s of [-1,1]){
  slab(s*5,2.65,4.1,5,4)
  slab(s*4.8,7.3,3.61,5.2,3.88)
 }
 slab(0,12,10,4,5)
 slab(index-1,15.6,6.4,5,4.75)
 slab(.4,20.15,17+index,3.7,4.25)
 slab(-.3,23.55,4.6,2.46,3.76)
 slab(index-.8,25.7,4.32,6+index,4)
 const rock=kit.mesh()
 rock.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 stone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstone=position;')
  shader.fragmentShader='varying vec3 stone; uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 st=stone.xy+stone.z*vec2(.6,.2);
   diffuseColor.rgb*=.55+.56*texture2D(grain,st*.026).r+.34*texture2D(grain,st*.16).b;
  `)
 }
 scene.body.add(rock)
}
function driftwoodArt(site,index){
 const name=['orca','bear and cub','humpback','bald eagle'][index]
 const scene=shoreScene(site,'Driftwood '+name,[24,21,25,25][index],[23,17,20,20][index],-11,1000)
 const yard=shipyard(true)
 // Seat a low, level timber deck on the original sloping bank.
 const landMesh=new T.Mesh(geo,ground),ray=new T.Raycaster()
 scene.body.updateMatrix()
 function groundAt(x,z){
  const top=new V(x,300,z).applyMatrix4(scene.body.matrix)
  ray.set(top,new V(0,-1,0))
  return (ray.intersectObject(landMesh,false)[0]?.point.y??scene.origin.y)-scene.origin.y
 }
 const centre=[8,-1,1,0][index],half=index===1?18:index===2?14:10
 const posts=[]
 let level=groundAt(centre,0)
 for(let i=0;i<=4;i++)for(const z of [-5.6,5.6]){
  const x=centre+(i-2)*(half-1)/2,h=groundAt(x,z)
  if(z>0)level=max(level,h)
  posts.push([x,h,z])
 }
 level+=1.45
 scene.body.position.y+=level;scene.origin.copy(scene.body.position);scene.body.updateMatrix()
 for(const [x,h,z] of posts){
  if(h-level>-.48)continue
  yard.tube([x,h-level-1,z],[x,-.48,z],.63,0x665343,8)
  if(h-level< -4&&x!==centre)yard.tube([x,-3.8,z],[x+Math.sign(centre-x)*2.86,-.84,z],.38,0x6c5237)
 }
 for(const z of [-5.6,5.6])yard.tier(-1.25,.84,half-.4,z-.49,z+.49,0x594338,0,centre)
 for(let j=0;j<10;j++){
  const z=j*1.4-7
  yard.tier(-.44,.44,half,z,z+1.36,[0x947c60,0xa58f77,0x89765e,0x97826d][j%4],0,centre)
 }
 let shiftX=0,base=index===0?8:0,k=1,turn=0
 function fit([x,y,z]){
  if(index===1){
   // Short plantigrade hind legs, a deep belly and a forward-leaning neck.
   const hip=smooth(0,13,y),neck=smooth(16,26,y)
   x*=1+.14*hip-.14*neck
   z+=3.1*neck-.95*hip
   y-=3.4*hip+neck*(k<1?0:1.3)
  }
  const u=x*cos(turn)+z*sin(turn)
  z=k*(z*cos(turn)-x*sin(turn));x=shiftX+u*k;y=y*k+base
  return [x,y,z]
 }
 const tube=(a,b,r,...args)=>yard.tube(fit(a),fit(b),k*r,...args)
 let seed=387+index
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const sun=[0xd5b789,0xc2a077,0xe1c899,0xb59672,0xd9b989]
 const dark=[0x74523d,0x936b4e,0x836349,0x674e40,0xa28060]
 const bleached=[0xffedc5,0xf3dcae,0xead6b5]
 // Bark, grey weathered fir, reddish cedar and exposed heartwood.
 const mixed=index===1||index===3
 if(mixed){
  dark.push(0x483228,0xb77b51,0x92877b,0x655e56,0xb09a7e,0x894d32)
  sun.push(0xbf855e,0xe0cfae,0xa89989,0xcb9063,0xd4c4ad)
  bleached.push(0xd7caba,0xe8ceb1,0xc4b8a3)
 }
 function bundle(rows,n,width,palette=dark,rise=false){
  for(let i=0;i<n;i++){
   const phase=2*PI*(i+.29*random())/n
   const wood=typeof palette==='function'?palette(phase):palette
   const cut=Math.floor(random()*(mixed?7:5)),tone=wood[Math.floor(random()*wood.length)]
   let prev
   for(let j=0;j<rows.length;j++){
    const [x,y,z,h,d]=rows[j],a=phase+.11*sin(j*2+i)+.07*random()
    const r=width*(.58+.59*random())*min(1,.5+.35*h)
    const shift=j&&j<rows.length-1?(random()-.5)*width*2.2:0
    const offset=h*cos(a),pt=[x+(rise?offset:shift),y+(rise?shift:offset),z+d*sin(a)]
    if(prev){
     const color=cut===3&&wood===dark?0x514036:cut===2&&wood===sun?0xb2a490:tone
     const end=pt.map((v,k)=>v+(v-prev[k])*(.03+.09*random()))
     const mid=end.map((v,k)=>(v+prev[k])*.5+(random()-.5)*r*.92)
     if(cut===5){
      // Broken half-round with a sliver of pale sapwood.
      mid[2]+=r*.72
      tube(prev,mid,r*1.14,color,5);tube(mid,end,r*.65,color,5)
      tube(prev,mid.map((v,l)=>l===2?v+r:v),r*.18,0xe4c8a2,4)
     }else if(cut===0){
      // Flattened cedar splits with exposed edges and irregular end grain.
      const plank=(pt,w)=>[-1,1].flatMap(s=>[s,-s].map(t=>{
       const v=pt.slice()
       v[rise?0:1]+=s*w;v[2]+=t*w*.46
       return fit(v)
      }))
      const a=plank(prev,r*1.23),b=plank(mid,r*1.45),c=plank(end,r*.88)
      yard.bridge(a,b,color);yard.bridge(b,c,color);yard.cap(c,0xb69470)
     }else{
      const crook=cut===1?1.25:.36
      mid[rise?0:1]+=r*crook*sin(phase*4+j)
      tube(prev,mid,r,color,cut===3?5:7);tube(mid,end,r*.86,color,6)
      if(cut===1&&j%2){
       const spur=mid.map((v,l)=>v+.48*(end[l]-v))
       spur[rise?0:1]+=1.9*r;spur[2]+=r*sin(phase)
       tube(mid,spur,r*.45,color,5)
      }
     }
     if(random()<.42)tube(mid,end.map((v,k)=>v+.16*(end[k]-mid[k])),r*.49,wood[0],5)
     if(random()<.13&&h>1.6){
      const knot=end.map((v,k)=>v*.42+prev[k]*.58)
      tube(knot,[knot[0]+.91,knot[1]+.79,knot[2]+.7*sin(a)],r*.43,color,5)
     }
    }
    prev=pt
   }
  }
 }
 if(index===0){
  // Weathered spars splay into the bank and cradle the tail.
  for(let j=0;j<9;j++){
   const a=j*2*PI/9
   const root=[8+4*cos(a),-9,3.6*sin(a)],knee=[8+2.2*cos(a),1,2.2*sin(a)]
   const top=[6+3*cos(a),12+2*sin(a),1.8*sin(a)]
   tube(root,knee,.83,dark[j%5],7);tube(knee,top,.74,sun[j%5],7)
   if(j%2===0)tube(knee,[15+2*cos(a),9,2*sin(a)],.57,dark[j%5])
  }
  for(const y of [-1,0,1,2])for(let i=0;i<16;i++){
   const ring=a=>[8+3.21*cos(a),y+.24*sin(a),3.21*sin(a)]
   tube(ring(i*PI/8),ring((i+1)*PI/8),.23,0x685134,5)
  }
  bundle([[-21,24,0,.6,.68],[-19,24,0,3,3],[-15,24,0,5.1,4.5],[-9,23,0,6.1,5.3],[-3,21,0,6,5.4],[3,18,0,5.2,4.2],[8,14,0,3.6,3],[12,10,0,2,1.8],[16,9,0,1,1.5]],32,.61,a=>cos(a)<-.49?bleached:dark)
  bundle([[-3,25,0,4,1.2],[-2,29,0,2.5,.81],[-1,34,0,1.2,.57],[1,38,0,.16,.14]],10,.54,dark,true)
  for(const s of [-1,1]){
   bundle([[-11,21,3*s,2,1.2],[-8,17,6*s,2.6,1.1],[-5,13,8*s,1.65,.7],[-3,12,9*s,.3,.3]],9,.46,dark,true)
   bundle([[14,9,0,1,1],[17,10,s*4,1.51,2],[19,12,s*7,.81,1],[22,14,s*9,.15,.2]],8,.38,sun)
   bundle([[-15,25,4.4*s,.2,.2],[-12,25.5,5*s,1.08,.3],[-9,26.1,4.7*s,.39,.18]],7,.36,bleached)
   tube([-16,23.8,4.1*s],[-16,23.8,5*s],.49,0x2b2119,9)
  }
 }else if(index===1){
  // Standing pair with tucked forepaws and an upturned cub muzzle.
  for(const cub of [false,true]){
   shiftX=cub?-11:7;k=cub?.58:1;turn=cub?.66:-.47
   const coat=cub?sun:dark
   for(const side of [-1,1]){
    const x=side*3.1
    bundle([[x,.4,0,2.06,2.27],[x,4,.38,1.81,1.92],[x,7,.82,2.33,2.61],[x*.79,12,0,3.1,3.56]],12,.63,coat,true)
    for(let j=-2;j<=2;j++){
     const toe=x+j*.7
     tube([toe,.67,-.4],[toe,.88,3.3-.13*j*j],.61,coat[j+2])
     tube([toe,.91,3-.13*j*j],[toe,.52,3.82-.13*j*j],.21,0x362619)
    }
    bundle([[side*4.35,21,0,2.38,2.26],[side*5.35,18.8,2.8,1.92,2.18],
     [side*4.51,17,5.5,1.62,1.75],[side*3.46,15+side*.7,6.42,1.31,1.3]],12,.56,coat,true)
    for(let j=-1;j<=1;j++){
     const y=15+side*.7,x=side*3.46+j*.69
     tube([x,y,6.42],[x,y-1.34,6.8],.42,0x594531)
    }
   }
   bundle([[0,8,0,3.3,3.51],[0,11,.16,5.48,5.3],[0,15,.73,6.34,5.92],[0,19,.32,5.66,5.28],[0,22,0,5.3,4.57],[0,24,0,3.67,3.9]],31,.82,coat,true)
   const lift=cub?1.88:-1.13
   bundle([[0,22.41,1,3.4,3.35],[0,25,1.4,4.6,4.14],[0,28,1,4.13,3.61],[0,30.28,1,2.43,2.17],[0,30.8,1,.6,.5]],25,.67,coat,true)
   for(const side of [-1,1]){
    const x=side*3.35
    bundle([[x,28,.87,1.41,1.35],[x,30.4,.83,1.49,1.03],[x,31.78,.84,.68,.67]],10,.49,coat,true)
    tube([x,30.32,1.5],[x,30.34,2.21],.91,0x442f24,10)
    tube([side*2.11,27,4],[side*2.11,27,5.42],.59,0x1f1713,12)
    tube([side*2.03,27.19,5.42],[side*2.03,27.19,5.54],.15,0xf8e5bf)
    tube([side*1.51,27.95,5],[side*3.07,28.08,4.47],.24,0xbc9f7c)
    for(let i=0;i<7;i++){
     const x=side*(.35+i*.53)
     tube([x,22.3,4.67],[x*.72,19.38+abs(x)*.72,5.87],.36,sun[i%5])
    }
   }
   for(let j=0;j<16;j++){
    const a=PI*j/8
    tube([2.41*cos(a),25.35+1.8*sin(a),3.68],[1.52*cos(a),25.4+lift+sin(a),7],.54,bleached[j%3])
   }
   tube([0,25.97+lift,6.47],[0,26.17+lift,7.58],1.28,0x31251f,12)
   tube([-.96,24.78+lift,7.21],[.96,24.78+lift,7.21],.15,0x49311f)
  }
 }else if(index===2){
  // Curl the tail stock along the planks, twisting the flukes toward the water.
  bundle([[5,4,0,3.3,3.1],[1,2.8,.5,2.36,2.7],[-4,2.55,1,1.99,2.16],
   [-8,3.5,1.8,1.68,1.87],[-11,5.6,2.4,1.45,1.55],[-12,8,3,1.25,1.32]],18,.53,dark)
  for(const side of [-1,1]){
   // Laid spars follow the swept leading edge and separate at the centre notch.
   for(let j=0;j<10;j++){
    const u=j/9,tone=j===9?bleached[1]:j%3?dark[j%5]:sun[j%5]
    let last
    for(const [span,low,high] of [[0,7.3,9],[2,7.8,11.2],[5,8.65,12.2],[8,10.4,12.65],[11,14.1,14.25]]){
     const point=[-12+side*span,low+u*(high-low)-side*span*.1+.18*random(),3+side*span*.39+.74*sin(PI*u)+.22*random()]
     if(last)tube(last,point,span===11?.21:.28+.09*random(),tone,6)
     last=point
    }
   }
  }
  // Humpback rising vertically, pleated throat and long scalloped flippers.
  bundle([[4,2.8,0,2.9,3],[6,6,0,3.9,3.9],[3,13,0,6,5],[0,21,0,8.2,7],[-3,30,0,7.1,6.5],[-6,36,0,4.9,5],[-8,39,0,1.9,3]],37,.84,a=>cos(a)>.08?bleached:dark,true)
  for(const side of [-1,1]){
   bundle([[-2,24,side*5.5,3,1.9],[4,22,side*8,2.51,1.7],[11,19,side*11,2.28,1.34],[18,18,side*13,1.71,.98],[24,20,side*14,.38,.4]],10,.56,side>0?sun:bleached)
   tube([-5,30,side*5.45],[-5,30,side*7.33],.57,0x1a1714,10)
   for(let j=0;j<8;j++){
    const x=-10+.78*j,y=37.9-.93*j,z=side*(3.39+.47*j)
    tube([x,y,z-.52*side],[x,y,z+.4*side],.48,sun[j%5])
    tube([x,y,z],[x+.78,y-.93,z+.47*side],.22,0x463226)
   }
  }
  for(let j=-4;j<=4;j++){
   const z=j*1.06
   tube([1,31,z],[6,21,z],.24,0x94724d)
   tube([6,21,z],[7.8,11,z*.62],.24,0x94724d)
  }
 }else{
  // Bald eagle on a forked snag. Individual split tips fan out like primaries.
  bundle([[0,-1,0,3.8,3],[1,7,0,2.16,2],[-2,14,0,1.88,1.7]],13,.68,dark,true)
  tube([-6,13,0],[7,15,0],1.19,dark[0])
  for(let j=-3;j<=3;j++)tube([j*.58,20,-1],[j*1.04,9,-5],.72,bleached[(j+3)%3])
  bundle([[0,15,0,2,2],[0,20,1,4.42,4.39],[0,25,1,4.56,4.12],[0,28,1,2.82,2.6]],23,.67,dark,true)
  for(const side of [-1,1]){
   bundle([[side*2,24,0,3,2.4],[side*9,22,-2,5.5,2.14],[side*17,25,-2,4.9,1.88],[side*22,30,0,3.5,1.5],[side*25,32,1,1.46,1.24]],17,.74,dark)
   for(let i=0;i<10;i++){
    const x=side*(15+i),y=21+i*1.04
    const reach=32-abs(i-4)*1.12+random()*1.6,tipY=y+i*.97-2+random()*1.3
    const bend=[side*(reach-3.5),tipY-.62-random()*1.4,-1.5]
    const bark=dark[(i*3+1)%dark.length]
    tube([x,y,0],bend,.67+.16*cos(i*2),bark)
    tube(bend,[side*reach,tipY,-2],.28+random()*.22,bark,5)
    // Overlapping split cedar feathers follow the curve of each wing.
    const root=4.1+i*1.62,tip=root+1.6+i*.55+random()*.95
    const top=23.4+5.1*(i/9)**2+.76*random(),bottom=15.4+7.8*(i/9)**1.7+random()*1.52
    const width=.77+.41*random(),z=1.05+.52*random(),twist=.36*(random()-.5)
    function split(u,x,y,depth,w){
     return [[-1,0],[0,1],[1,0],[.51,-.69],[-.64,-.66]].map(([a,b])=>
      fit([side*(x+w*a),y+a*u,depth+b*w*.53+a*twist]))
    }
    const a=split(0,root,top,z,width*.72)
    const b=split(.21,root*.64+tip*.36+.46*sin(i),top*.55+bottom*.45,z+.55,width)
    const c=split(random()-.5,tip,bottom,z+.27,width*(i%3===0?.42:.17))
    const tone=sun[Math.floor(random()*sun.length)]
    yard.bridge(a,b,tone);yard.bridge(b,c,tone);yard.cap(c,0xd6bd92)
    if(i%3!==1)tube(b[1],[side*(tip-.11),bottom+.52,z+.43],.085,0x936847,4)
   }
   for(let j=-1;j<=1;j++)tube([side*2+j*.5,16,1.6],[side*2+j*.66,13.6+side*.26,1.1],.36,0xca8533)
  }
  bundle([[0,25,2,3.58,3.2],[0,29,3,3.85,3.4],[.37,32,3,3,2.62],[.52,33,3,1,1]],21,.64,bleached,true)
  tube([1,29.5,5],[5.83,29.4,6],1.24,0xd09a3b)
  tube([5.83,29.4,6],[6.19,27.6,6],.63,0xb27a29)
  tube([1.46,30.86,5],[1.46,30.86,6.66],.49,0x201816)
 }
 // Soft contact shadows sit just above the planks.
 const shade=new T.MeshBasicMaterial({color:0x171309,transparent:true,opacity:.44,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:T.DoubleSide})
 const mask=document.createElement('canvas');mask.width=mask.height=64
 const ctx=mask.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'#fff');gradient.addColorStop(1,'#000')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);shade.alphaMap=new T.CanvasTexture(mask)
 for(const [x,w] of index===1?[[7,19],[-11,12]]:[[centre,17]]){
  const pad=new T.PlaneGeometry(w,12,3,2).rotateX(-PI/2),p=pad.attributes.position
  for(let i=0;i<p.count;i++)p.setXYZ(i,x+p.getX(i),.055,p.getZ(i))
  scene.body.add(new T.Mesh(pad,shade))
 }
 const art=yard.mesh()
 art.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='attribute vec4 cut;varying vec4 logPoint;varying vec3 wood;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlogPoint=cut;wood=position;')
  shader.fragmentShader='varying vec4 logPoint;varying vec3 wood;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 fibre=texture2D(grain,vec2(wood.x*.003,(wood.y+.48*wood.z)*.034)).rg;
   // Align grain with each split branch and expose growth rings only at cuts.
   vec3 q=logPoint.xyz;
   float knot=length(vec2(mod(q.x+2.,4.)-2.,q.y-.22)*vec2(1.85,2.6));
   float wave=q.y+.36*q.z+.087*sin(q.x*1.8)+.16*exp(-knot*knot);
   float lines=logPoint.w>1.5?length(q.yz+vec2(.09,-.13))*32.:wave*41.;
   float visible=1.-smoothstep(.55,3.,fwidth(lines));
   float streak=cos(lines+fibre.g*2.)*.15-.39*(1.-smoothstep(.1,.56,knot));
   diffuseColor.rgb*=.66+.59*fibre.x+.17*fibre.y;
   if(logPoint.w>.5)diffuseColor.rgb*=1.+visible*streak+(logPoint.w>1.5?.12:0.);
  `)
 }
 scene.body.add(art)
}


// Build each floating home and powered houseboat as one moving batch.
function liveaboard(home,site,side){
 const yard=shipyard(),{tier,tube,triangle,bridge,cap}=yard
 const paint=home?(site<2000?0xb55b41:0x378481):(site>2000?0x267980:0x345174)
 const ivory=0xffedd0,teak=0xa8784b,iron=0x283843,glass=0x304a57
 if(home){
  tier(-2,4,7.8,-17,17,iron)
  tier(2,.59,8,-17,17,teak)
  tier(2.59,10,7,-15,8,paint)
  for(let j=0;j<9;j++)tier(3+j, .12,7.08,-15.12,8.12,0x653c32)
  for(const z of [-15,8])triangle([-7,12.59,z],[7,12.59,z],[0,18,z],paint)
  for(const s of [-1,1]){
   const a=[0,18.6,-16],b=[0,18.6,9],c=[8*s,12,9],d=[8*s,12,-16]
   triangle(a,b,c,iron);triangle(c,d,a,iron);tube(b,c,.32,ivory)
   tube([s*6.8,2.6,8.23],[s*6.8,12.65,8.23],.32,ivory)
  }
  tier(13,2.8,1.5,8,8.1,ivory)
  tier(13.25,2.3,1.2,8.1,8.2,glass)
  tier(13,6,1,-12,-10,0x794536,0,4)
  // Side rails, a rain barrel and a little breakfast nook.
  for(const s of [-1,1]){
   for(let j=0;j<4;j++)tube([7.47*s,3,-14+j*4],[7.47*s,5.61,-14+j*4],.11,ivory,4)
   tube([7.47*s,5.61,-14],[7.47*s,5.61,-2],.13,ivory)
  }
  tube([5.91,2.59,10],[5.91,6,10],1.36,0x496957,10)
  tube([5.91,6,10],[5.91,6.28,10],1.41,iron,10)
  tube([6.92,6.14,10],[6.92,12,8.53],.19,iron)
  porchCoffee(yard,.32,2.59,13)
  garden(yard,3.6,2.59,14.8,3);deckChair(yard,-3.6,2.59,12,0xebae45)
 }else{
  const ring=(h,w)=>[[-w,h,-18],[w,h,-18],[w,h,13],[w*.75,h,19],[-w*.75,h,19],[-w,h,13]]
  bridge(ring(-2,4.9),ring(2.6,7),paint);cap(ring(2.6,7),teak)
  bridge(ring(1.79,6.8),ring(2.26,7.1),ivory)
  tier(2.6,8.7,6,-14,9,ivory)
  tier(11.3,.71,6.86,-15,10,paint)
  tier(12,1.3,4,-11,-8,teak)
  tier(13.3,1.33,4,-11,-10,ivory)
  for(const s of [-1,1]){
   for(let j=-13;j<=7;j+=5)tube([6*s,12,j],[6*s,15,j],.12,ivory)
   tube([6*s,15,-13],[6*s,15,7],.13,ivory)
   tube([5*s,12,-8],[5*s,18,-8],.14,iron)
   tube([5*s,12,0],[5*s,18,0],.14,iron)
   for(let j=0;j<4;j++)tube([s*7,1.35,-11+7*j],[s*7,3.3,-11+7*j],.47,ivory)
  }
  deckChair(yard,-2.63,12,-4,paint)
  porchCoffee(yard,1.3,12,-4)
  for(const x of [-2.32,2.32]){
   tube([x,12,5],[x,12.69,5],1.31,ivory,10)
   tube([x,12.69,5],[x,12.89,5],1.17,0x253e45,10)
  }
  tier(18,.45,5.35,-9,1,side>0?0xd89337:paint)
  for(let j=-4;j<=4;j+=2)tube([j,2.6,18],[j,5.7,18],.12,ivory)
  tube([-4,5.7,18],[4,5.7,18],.16,ivory)
  deckChair(yard,-2.6,2.6,13,paint)
  tube([3,2.6,14],[3,6,14],.28,iron)
  tube([3,6,14],[3,6.3,14],1.68,teak)
  tube([3,6.31,14],[3,7.34,14],.44,0x318674)
  for(let j=0;j<4;j++)tube([3,7.25,14],[3+.64*cos(3*j),8.24+.24*sin(j),14+.33*sin(j)],.27,0x648340,4)
 }
 const f=home?8.23:9.1
 tier(2.6,7.7,1.63,f-.2,f+.15,home?ivory:teak)
 tier(6,3.83,1.23,f+.15,f+.23,glass)
 for(const s of [-1,1]){
  tier(5.65,4.8,1.81,f,f+.26,glass,0,4*s)
  tier(5.61,5,.12,f+.26,f+.32,ivory,0,4*s)
  for(let j=-11;j<=4;j+=5)tier(5.77,4.4,.17,j,j+3.92,glass,0,(home?7.12:6.08)*s)
 }
 const m=yard.mesh();lightWindows(m.geometry,m.material,true)
 m.name=home?'Floating home':'Houseboat'
 return m
}

function terraceDinner(parent,index){
 const yard=shipyard(),{tier,tube}=yard,guests=[]
 // A short cantilever tied into the house foundation, clear of the cliff face.
 const steel=0x35434a
 tier(4.3,1.7,19,24,35,0x775337,0,30)
 tier(3,.95,19,33,35,steel,0,30)
 for(const x of [13,30,47]){
  tier(2.7,1.35,.72,8,35,steel,0,x)
  tube([x,-7,9],[x,3,31],.72,steel,8)
 }
 for(let x=11;x<=49;x+=38){
  for(let z=24;z<35;z+=5)tube([x,6,z],[x,10,z],.18,steel)
  tube([x,10,24],[x,10,35],.27,steel)
 }
 for(let x=11;x<=49;x+=4.75)tube([x,6,35],[x,10,35],.16,steel)
 tube([11,10,35],[49,10,35],.27,steel)
 const wood=0x77442b,linen=0xf6e3bc
 tier(8.69,.45,10.8,22,28,linen,0,30)
 for(const s of [-1,1])for(const x of [21,39])tube([x,6,25+s*2],[x,8.69,25+s*2],.31,wood)
 for(const s of [-1,1])for(let i=0;i<3;i++){
  const x=23+i*7+(s>0?1.45:-1.45),z=25+4.24*s,j=guests.length
  const coat=[0x43898c,0xb14938,0x284568,0xcc883d,0x873f5c,0xeddab4][(j+index)%6]
  guests.push([x,6,z,s>0?0:PI,coat,coat,[0xf2bc8a,0x935433,0xbd8259][(j+index)%3],wood,'dine'])
  tier(7.45,.28,1.52,z-1.36,z+1.36,wood,0,x)
  tier(7.5,2.92,1.47,z+s*1.28-.12,z+s*1.28+.12,wood,0,x)
  for(const side of [-1,1])for(const v of [-1,1])tube([x+side,6,z+v],[x+side,7.5,z+v],.16,wood)
  const plate=25+1.79*s
  tube([x,9.14,plate],[x,9.3,plate],1.07,0xfff8e9,12)
  tube([x,9.3,plate],[x,9.52,plate],.69,j%2?0xbe6328:0x768138,8)
  tube([x+1.65,9.15,plate],[x+1.65,10.31,plate],.31,0x892f28,8)
 }
 for(let j=-1;j<=1;j++){
  tube([30+j*6,9.15,25],[30+j*6,10.4,25],.38,0xffd792)
  tube([30+j*6,10.4,25],[30+j*6,10.85,25],.19,0xeab46e)
 }
 for(const x of [14,46])tube([x,6,31],[x,20,31],.22,wood)
 const line=i=>[14+2*i,20-2.45*sin(PI*i/16),31]
 for(let i=1;i<=16;i++){
  tube(line(i-1),line(i),.073,0x39302a,4)
  const [x,y,z]=line(i)
  tube([x,y-.12,z],[x,y-.76,z],.34,0xeab46e,7)
 }
 const table=yard.mesh(),people=crewRig(guests)
 lightWindows(table.geometry,table.material)
 const dinner=new T.Group();dinner.add(table,people);parent.add(dinner)
 dinner.position.z=11
 return time=>{
  people.visible=weather.rainfall.value<.55
  if(people.visible)people.userData.pose(time)
 }
}


// Samples come from the same sloping triangles as the terrain. Cluster
// sword ferns in damp patches and scatter flowers on open rocky ledges.
function coastalPlants(){
 const plants=new Map()
 let seed=557
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<wallStart*3;i+=9){
  const lo=min(pos[i+1],pos[i+4],pos[i+7]),hi=max(pos[i+1],pos[i+4],pos[i+7])
  if(lo>32||hi<9||hi-lo>68)continue
  const ax=pos[i],az=pos[i+2],bx=pos[i+3]-ax,bz=pos[i+5]-az,cx=pos[i+6]-ax,cz=pos[i+8]-az
  const count=min(9,Math.floor(abs(bx*cz-bz*cx)/530+random()))
  for(let j=0;j<count;j++){
   let f=random(),g=random()
   if(f+g>1){f=1-f;g=1-g}
   const x=ax+bx*f+cx*g,z=az+bz*f+cz*g,y=pos[i+1]*(1-f-g)+pos[i+4]*f+pos[i+7]*g
   if(y<8||y>43||siteClear(x,z)||apronDistance(x,z)<50)continue
   const key=Math.floor(x/1400)+','+Math.floor(z/1400)
   if(!plants.has(key))plants.set(key,[])
   const batch=plants.get(key)
   if(batch.length<225)batch.push([x,y,z,sin(x*.063+z*.052)+.47*cos(x*.118-z*.092)])
  }
 }
 const yard=shipyard()
 for(let i=0;i<7;i++){
  const a=i*2.4
  const p=(d,h,v=0)=>[cos(a)*d-sin(a)*v,h,sin(a)*d+cos(a)*v]
  const root=p(0,-.7),tip=p(3.4,2.3+.6*sin(i*5)),bud=p(1.7,2.8)
  yard.triangle(root,bud,p(1.7,2.5,.46),0x627d35)
  yard.triangle(bud,tip,p(1.7,2.5,.46),0x98ad52)
  for(const s of [-1,1])for(let j=1;j<=3;j++){
   const f=j/4
   yard.triangle(p(f*2.8,2.8*f),p(f*2.8+.94,3.7*f,s*.91),p(f*2.8+.52,2.8*f+.43),0x72913d)
  }
  if(i%2===0)for(let k=0;k<5;k++){
   const b=k*PI*.4
   yard.triangle(tip,[tip[0]+.48*cos(b),tip[1]+.27,tip[2]+.48*sin(b)],
    [tip[0]+.4*cos(b+.98),tip[1]+.11,tip[2]+.4*sin(b+.98)],i%4?0xf8d366:0xffefd8)
  }
 }
 const model=yard.mesh(),pose=new T.Matrix4(),scale=new V(),tint=new T.Color()
 for(const anchors of plants.values()){
  const patch=new T.InstancedMesh(model.geometry,model.material,anchors.length)
  anchors.forEach(([x,y,z,light],i)=>{
   const h=.82+.43*random()+.23*light
   pose.makeRotationY(i*2.4).scale(scale.set(h,h,h)).setPosition(x,y-.3,z)
   patch.setMatrixAt(i,pose);patch.setColorAt(i,tint.setHex(light>.7?0xffd899:0xabcba2))
  })
  patch.computeBoundingSphere();patch.userData.range=670;sceneryTiles.push(patch);S.add(patch)
 }
}

// Surface nets fuse the underlying pose guides into one pelt. Cache the
// neutral geometry and only move six bones per animal in the viewfinder.
const bearSkins=[]
function bearSkin(index){
 if(bearSkins[index])return bearSkins[index]
 const guides=shoreAnimal(false),{torso,head,eyes,end,k}=guides.userData.bearJoints[index]
 const bones=[torso,head,end+2,end+5,end+8,end+11]
 const inverse=bones.map(i=>{const m=new T.Matrix4();guides.getMatrixAt(i,m);return m.invert()})
 const x0=index?-18:7,step=.4*k,nx=99,ny=68,nz=48,plane=nx*ny
 const field=new Float32Array(plane*nz).fill(100),ids=new Int32Array(field.length)
 const profile=new T.Matrix4(),size=new V(),p=new V(),details=[]
 const vertex=(x,y,z)=>p.set(x0+(x-43)*step,(y-5)*step+1.32,(z-22)*step)
 for(let i=torso;i<end+12;i++){
  const f=i-head
  if(i>=head&&i<end&&![0,1,2,3,5,6,9,14,17].includes(f)){
   details.push(i);continue
  }
  guides.getMatrixAt(i,profile);size.setFromMatrixScale(profile)
  const e=profile.elements,r=min(size.x,size.y,size.z),band=(i<head?2.08:i<end?.73:1.04)*k
  const bounds=(a,b,h)=>[max(0,Math.floor(a-(b+band)/step)),min(h,Math.ceil(a+(b+band)/step))]
  const [l,u]=bounds(43+(e[12]-x0)/step,max(size.x,size.y),nx)
  const [b,t]=bounds(5+(e[13]-1.32)/step,size.y+abs(e[1]),ny)
  const [near,far]=bounds(22+e[14]/step,size.z,nz)
  profile.invert()
  for(let z=near;z<far;z++)for(let y=b;y<t;y++)for(let x=l;x<u;x++){
   const at=x+y*nx+z*plane
   const d=(vertex(x,y,z).applyMatrix4(profile).length()-1)*r
   const h=max(0,band-abs(d-field[at]))
   field[at]=min(d,field[at])-h*h/(4*band)
  }
 }
 guides.dispose()
 const xyz=[],faces=[],weights=[],joints=[],colors=[]
 const stride=[1,nx,plane],corners=[0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1]
 const shadow=new T.Color(),tan=new T.Color(0x946e52)
 for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
  const at=x+y*nx+z*plane,d=field[at]
  if(abs(d)>step*2)continue
  let X=0,Y=0,Z=0,n=0
  for(let i=0;i<8;i++)for(let j=0;j<3;j++){
   if(i&(1<<j))continue
   const a=field[at+corners[i]],b=field[at+corners[i]+stride[j]]
   if((a<0)===(b<0))continue
   const u=a/(a-b)
   X+=(i&1)+(j===0?u:0);Y+=((i>>1)&1)+(j===1?u:0);Z+=(i>>2)+(j===2?u:0);n++
  }
  if(!n)continue
  vertex(x+X/n,y+Y/n,z+Z/n)
  const id=ids[at]=xyz.length/3
  xyz.push(p.x,p.y,p.z)
  const A=(p.x-x0)/k,B=(p.y-3)/k,D=p.z/k
  const muzzle=(A-12.93)*.887+(D-1)*.461
  const face=smooth(6.3,13.44,A+.26*D+.17*(B-10))*smooth(4,8,B)
  const leg=(1-smooth(2.1,9.5,B))*(1-face)
  joints.push(0,1,2+(A>0?2:0)+(D>0?1:0),0)
  weights.push(1-leg-face,face,leg,0)
  const mask=smooth(2.52,4.92,muzzle+.36*(12-B))*(1-smooth(12.12,13.25,B))
  const noise=.92+.15*sin(17*A+7*D)*cos(4*B+12*D)
  shadow.setRGB(noise,noise,noise).multiplyScalar(.64+.45*smooth(0,12,B))
  colors.push(shadow.r,mask,1-smooth(9.42,10.12,B))
  for(let j=0;j<3;j++){
   if((d<0)===(field[at+stride[j]]<0))continue
   const a=stride[(j+1)%3],b=stride[(j+2)%3],u=ids[at-a],v=ids[at-b],w=ids[at-a-b]
   if(d<0)faces.push(id,u,w,id,w,v)
   else faces.push(id,v,w,id,w,u)
  }
 }
 // Follow the blended surface normals with short tapered guard hairs.
 // Each tuft inherits the skin weights of its root.
 const normals=new Float32Array(xyz.length)
 const edge1=new V(),edge2=new V(),root=new V()
 for(let j=0;j<faces.length;j+=3){
  root.fromArray(xyz,faces[j]*3)
  edge1.fromArray(xyz,faces[j+1]*3).sub(root)
  edge2.fromArray(xyz,faces[j+2]*3).sub(root)
  edge1.cross(edge2)
  for(let l=j;l<j+3;l++){
   const id=faces[l]*3
   normals[id]+=edge1.x;normals[id+1]+=edge1.y;normals[id+2]+=edge1.z
  }
 }
 const normalData=[],width=new V(),normal=new V(),tip=new V()
 for(let v=0;v<normals.length;v+=3){
  normal.fromArray(normals,v).normalize()
  normals[v]=normal.x;normals[v+1]=normal.y;normals[v+2]=normal.z
 }
 for(let v=0;v<normals.length;v+=3){
  if(xyz[v+1]<2.5)continue
  const muzzle=colors[v+1]>.14
  normal.fromArray(normals,v);root.fromArray(xyz,v)
  width.set(normal.z,0,-normal.x).normalize().multiplyScalar(.065*k)
  const shoulder=smooth(2,6,(root.x-x0)/k)*(1-smooth(7,11,(root.x-x0)/k))*smooth(9,15,(root.y-3)/k)
  const length=k*(muzzle?.43:1+.86*shoulder)*(1+.26*cos(root.z*2.3+root.x))
  tip.copy(root).addScaledVector(normal,length*(.19+.11*sin(v*7.4)))
  tip.y-=length*(.19+.1*cos(v));tip.x-=length*(.11+.13*sin(v))
  const start=xyz.length/3,id=4*v/3
  for(const dir of [-1,1,0]){
   const site=dir?edge1.copy(root).addScaledVector(width,dir):tip
   xyz.push(site.x,site.y,site.z);normalData.push(normal.x,normal.y,normal.z)
   colors.push(colors[v]*(dir?.91:1.52),colors[v+1],colors[v+2])
   for(let j=0;j<4;j++){weights.push(weights[id+j]);joints.push(joints[id+j])}
  }
  faces.push(start,start+1,start+2)
 }
 const geometry=new T.BufferGeometry()
 geometry.setIndex(faces)
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setAttribute('normal',new T.Float32BufferAttribute([...normals,...normalData],3))
 return bearSkins[index]={geometry,bones,inverse,details,tan}
}
function dressBear(mesh,restore,updates,paint){
 const old=mesh.material
 const hidden=new T.MeshBasicMaterial({visible:false})
 mesh.material=hidden
 restore.push(()=>{mesh.material=old;hidden.dispose()})
 const keep=[]
 for(const [i,joint] of mesh.userData.bearJoints.entries()){
  if(joint.torso>=mesh.count)break
  const {geometry,bones,inverse,details,tan}=bearSkin(i)
  keep.push(...details)
  const tone=new T.Color()
  mesh.getColorAt(joint.torso,tone)
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  mat.onBeforeCompile=shader=>{
   shader.uniforms.coat={value:tone};shader.uniforms.tanFur={value:tan};shader.uniforms.grain={value:grain}
   shader.vertexShader='varying vec3 root;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n root=position;')
   shader.fragmentShader='uniform vec3 coat,tanFur;uniform sampler2D grain;varying vec3 root;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    vec2 hair=vec2(root.x+root.z*.59,root.y+.18*root.z);
    vec3 fibres=texture2D(grain,hair*vec2(.12,.031)).rgb;
    vec3 fine=texture2D(grain,hair*vec2(.33,.11)).rgb;
    vec3 muzzle=tanFur*(1.-vColor.b*.74);
    muzzle+=vec3(.18,.126,.077)*smoothstep(.61,.86,fine.r)*(1.-vColor.b);
    diffuseColor.rgb=mix(coat,muzzle,vColor.g)*vColor.r*(.35+.81*fibres.r+.54*fine.b);
   `)
  }
  bearFill(mat)
  const animal=new T.SkinnedMesh(geometry,mat),rig=bones.map(()=>new T.Bone())
  for(const bone of rig){bone.matrixAutoUpdate=false;animal.add(bone)}
  const skeleton=new T.Skeleton(rig,bones.map(()=>new T.Matrix4()))
  animal.bind(skeleton,new T.Matrix4());animal.frustumCulled=false;mesh.add(animal)
  updates.push(()=>{
   bones.forEach((part,j)=>{
    mesh.getMatrixAt(part,rig[j].matrix)
    rig[j].matrix.multiply(inverse[j]);rig[j].matrixWorldNeedsUpdate=true
   })
  })
  restore.push(()=>{mesh.remove(animal);mat.dispose();skeleton.dispose()})
 }
 const face=new T.InstancedMesh(photoSphere,paint,keep.length),m=new T.Matrix4(),c=new T.Color()
 face.frustumCulled=false
 keep.forEach((part,j)=>{mesh.getColorAt(part,c);face.setColorAt(j,c)})
 mesh.add(face)
 updates.push(()=>{
  keep.forEach((part,j)=>{mesh.getMatrixAt(part,m);face.setMatrixAt(j,m)})
  face.instanceMatrix.needsUpdate=true
 })
 restore.push(()=>{mesh.remove(face);face.dispose()})
}


// A single close-range batch per design. Share geometry across traffic but
// keep the distance fade independent for each vessel.
const fittingPlans=new Map()
function fleetFittings(parent,kind){
 if(!fittingPlans.has(kind))fittingPlans.set(kind,makeFittingPlan(kind))
 const {geometry,pads,reach,finish}=fittingPlans.get(kind)
 const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 paint.onBeforeCompile=finish
 const level=inspectFittings(parent,{mesh:()=>new T.Mesh(geometry,paint)},reach)
 level.name='Deck fittings'
 if(pads.length)contactPads(parent,pads)
}
function makeFittingPlan(kind){
 const kit=shipyard(),{tier,tube}=kit,pads=[],sides=[-1,1]
 const steel=0xc5d2d2,ink=0x192d39,glass=0x203e4a,cream=0xf7ecda,teak=0xbb8856,sea=0x137980
 let reach=990
 function hatch(x,y,z,w,d){
  tier(y,.23,w,z-d,z+d,ink,0,x)
  tier(y+.23,.16,w-.1,z-d+.1,z+d-.1,steel,0,x)
  tier(y+.39,.12,w-.31,z-d+.31,z+d-.31,glass,0,x)
  for(const s of sides)tube([x+s*w*.49,y+.43,z-d+.19],[x+s*w*.77,y+.43,z-d+.19],.13,ink)
  tube([x-.49,y+.54,z+d-.47],[x+.49,y+.54,z+d-.47],.11,steel)
  pads.push([x,y+.052,z,w*1.7,d*1.7])
 }
 function ring(x,y,z,r){
  const at=i=>[x,y+r*cos(i*PI/8),z+r*sin(i*PI/8)]
  for(let i=0;i<16;i++)tube(at(i),at(i+1),r*.23,i%4?0xf45924:cream,7)
  for(const s of sides)tube([x,y+r*.66,z+s*r*.76],[x,y+r*1.19,z+s*r*.76],.105,steel)
 }
 function wipers(y,z,h,slope,xs){
  for(const x of xs){
   const p=(u,v)=>[x+u*h,y+v*h,z+slope*v-.18]
   tube(p(0,.98),p(.23,.38),.103,ink)
   tube(p(.28,.13),p(.13,.75),.117,ink)
   tube(p(0,.98),p(0,.92),.2,steel)
  }
 }
 function louver(x,y,z,d,n){
  const s=Math.sign(x)
  tier(y,n*.54+.4,.18,z-d,z+d,ink,0,x)
  for(let j=0;j<n;j++)tier(y+.33+j*.54,.17,.186,z-d+.17,z+d-.17,steel,0,x+s*.16)
 }
 function cushion(x,y,z,w,d){
  tier(y,.4,w,z-d,z+d,teak,0,x)
  tier(y+.4,.91,w,z-d,z+d,cream,.16,x)
  tier(y+1.31,.73,w-.29,z-d+.34,z-d+1.68,sea,.21,x)
  for(const s of sides)tier(y+1.31,.07,w-.2,z+d-1.66+s*.2,z+d-1.52+s*.2,sea,0,x)
  pads.push([x,y+.05,z,w+1.05,d+1.12,.52,0,.8])
 }
 if(kind==='Superyacht'){
  // Recessed hull glazing, teak stair treads, polished rails and aft lounges.
  wipers(23,-25,6,1.5,[-4.5,.5,5.5])
  for(const s of sides){
   for(const z of [-30,-12,6,24,42]){
    for(const h of [5.51,8.04])tier(h,.13,.13,z-.13,z+7.43,steel,0,s*16.16)
    for(const a of [z,z+7.3])tier(5.56,2.57,.14,a-.12,a+.12,ink,0,s*16.15)
   }
   louver(s*15.62,6,34,3.62,5)
   // Recessed trim below the flybridge, bare teak landing at the stern.
   tier(36.27,.24,.09,-10.8,25.8,ink,0,s*9)
   tier(29.51,.23,.09,-22.8,41.8,sea,0,s*11)
   for(let j=0;j<4;j++)tube([s*5.19,10.93,64+j*1.48],[s*5.19,13.96,64+j*1.48],.119,steel)
   tube([s*5.19,13.86,72.4],[s*5.19,13.96,64],.19,teak)
   tube([s*5.19,13.96,64],[s*11.9,13.96,64],.19,teak)
   tube([s*11.9,13.96,64],[s*11.9,11,64],.15,steel)
   tube([s*11.9,13.96,64],[s*13.6,16,62],.16,steel)
   tube([s*5,37,5],[s*5,37.38,5],1.96,steel,12)
   for(const [x,y,a,b] of [[13,12.92,-39,45],[10,22.92,-25,30]]){
    tube([s*x,y,a],[s*x,y,b],.15,steel)
    tube([s*(x+.21),y+6.91,a],[s*(x+.21),y+6.91,b],.14,ink)
   }
   cushion(s*5,13.5,52.5,2.92,3.43)
   cushion(s*5,14.7,-50,3.68,1.93)
   deckHardware(kit,s*10,3.67,77,1.06)
   for(let i=0;i<6;i++)tube([s*5.17,4.72+i*1.24,79.5-i*1.42],[s*5.17,7.66+i*1.24,79.5-i*1.42],.128,steel)
   tube([s*5.17,7.66,79.5],[s*5.17,13.86,72.4],.19,teak)
   for(let i=0;i<3;i++)tier(23.98,.53,.52,49.4+i*.61,49.89+i*.61,i===1?cream:sea,.04,s*1.23)
   for(let z=47;z<=57;z+=5)tube([s*13.8,21.6,z],[s*13.8,21.84,z],.41,steel)
   pads.push([s*7,21.65,50,4.6,7,.53,0,.8],[s*11,11.06,56,3,3],[s*5,11.06,52,5,6])
  }
  for(let j=0;j<5;j++)tier(4.91+j*1.24,.09,4.96,78.65-j*1.42,79.99-j*1.42,teak)
  pads.push([0,21.65,50,3.7,3.7],[0,21.65,31,13,3.6])
 }else if(kind==='Fishing boat'){
  wipers(10,-24,8,1.5,[-4.5,.5,5.5])
  hatch(0,20,-17,3,2.28)
  for(const s of sides){
   ring(s*10.14,14.25,-5.79,1.88)
   if(s===1)for(let j=0;j<6;j++){
    const z=5.6+j*1.12
    for(let i=0;i<3;i++)tier(9.03+i*2.4,.46,.114,z,z+.76,ink,0,9.01)
   }
   for(let i=0;i<6;i++){
    const a=i*PI/3,y=13+.83*cos(a),z=20+.83*sin(a)
    tube([s*7.84,y,z],[s*8.05,y,z],.15,steel)
   }
   tube([s*8.98,28.39,29],[s*6.42,15.4,21],.115,0xc19d65,5)
   deckHardware(kit,s*8.9,8,32,1)
   pads.push([s*6,8.05,20,4,8],[s*9.9,8.05,25,2,3])
  }
  pads.push([6,8.05,8.5,5,6,.52,0,.79],[0,8.05,20,10,8,.59],[0,8.05,-3,11,4])
 }else if(kind==='Catamaran'){
  wipers(9.2,-12,3.7,1.4,[-3,3])
  for(let x=-7;x<=7;x+=1.4)tube([x,5.85,-31],[x,5.85,-15],.064,cream,4)
  for(const s of sides){
   cushion(s*5.71,6.36,24,1.85,6)
   hatch(s*5,13.53,15.6,1.76,2.24)
   ring(s*14.13,7.28,23,1.22)
   tube([s*5,9.21,-12],[s*5,12.9,-10.6],.19,steel)
  }
  tube([0,6.36,24],[0,8.59,24],.28,steel)
  tier(8.59,.28,1.85,21,27,teak,.12)
  pads.push([0,6.41,24,3,4])
 }else if(kind==='Tug and log boom'){
  wipers(22,-145,8,1,[-5,0,5])
  for(const s of sides){
   ring(s*13.82,23.97,-132,1.74)
   deckHardware(kit,s*10.7,10,-101,1.5)
   pads.push([s*5.5,10.06,-104,4.4,7])
  }
 }else if(kind==='Vintage schooner'){
  hatch(0,14.88,34.5,3.6,4)
  for(let j=-2;j<=2;j++)tube([-3.5,15.49,34.5+j*1.4],[3.5,15.49,34.5+j*1.4],.12,0xd9ae63)
  for(const s of sides){
   const x=s*5.61
   tube([x,14.88,40],[x,17.1,40],.59,teak)
   tube([x,17,40],[x,17.22,38.66],.85,0xcf9c54,10)
   tube([x,17.22,38.66],[x,17.25,38.53],.66,ink,10)
  }
 }else if(kind==='Navy frigate'){
  for(const s of sides){
   louver(s*13.66,25,30,3,9)
   for(let j=0;j<6;j++)tube([s*10.7,12.11,64+j*7],[s*11.85,12.11,64+j*7],.12,0xe9b644)
   ring(s*14.28,19,50,1.88)
   hatch(s*9,37.1,33,2,3)
  }
 }else if(kind==='Cruise ship'){
  reach=1800
  wipers(74.5,-142,4,2,[-12,-6,0,6,12])
  for(const s of sides){
   hatch(s*24,79.5,-126,3,5)
   for(const z of [-57,104]){
    for(let k=-16;k<=16;k+=4)tier(70.99,.06,.41,z+k-.21,z+k+.21,cream,0,11.41*s)
    for(const j of [-12,0,12])pads.push([s*18,69.57,z+j,5,5])
   }
   for(let j=-99;j<138;j+=12){
    const x=22*s
    tier(70.61,.11,1.61,j+.2,j+4.92,j%24===-3?0xe8ba75:cream,0,x)
    tube([x-1.51,71.07,j+4.35],[x+1.51,71.07,j+4.35],.4,sea,8)
    pads.push([x,69.56,j+3,3.1,5.4])
   }
  }
 }else if(kind==='Container ship'){
  reach=1800
  wipers(74,99,4,1,[-12,-6,0,6,12])
  for(const s of sides){
   hatch(s*20,79,115,3.43,4)
   for(const j of [0,1,2]){
    const y=47+j*6
    tier(y,.46,2.3,105,122,steel,0,20*s)
    for(let z=105;z<=122;z+=4)tube([s*22,y,z],[s*22,y+2.5,z],.14,ink)
    tube([s*22,y+2.5,105],[s*22,y+2.5,122],.17,0xffb428)
   }
  }
 }else{
  const {wing,bridgeY,bridgeZ}=ferryTypes[kind]
  reach=1340
  for(const z of bridgeZ?[bridgeZ,-bridgeZ]:[0])for(const s of sides){
   const y=bridgeY+.9,x=s*(wing-5)
   hatch(x,y,z+3,1.96,2.63)
   tube([x,y,z-5],[x,y+1.68,z-5],.42,steel)
   tube([x,y+1.73,z-5],[x,y+1.73,z-6.64],.89,ink,10)
   tube([x,y+1.73,z-6.64],[x,y+1.73,z-6.8],.75,cream,10)
  }
 }
 const mesh=kit.mesh()
 marineWindows(mesh.geometry,mesh.material)
 return {geometry:mesh.geometry,pads,reach,finish:mesh.material.onBeforeCompile}
}
