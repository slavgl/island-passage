// Fictional places anchored on measured shoreline segments. Local +Z faces the sea.
const waterfronts=[
 [-6384,4552,'Salt Spring studios','studio'],
 [-5894,7702,'Salt Spring marina','marina'],
 [2402,938,'Pender boathouses','cottage'],
 [1776,-1592,'Pender float homes','cottage'],
 [1152,-4672,'Mayne fishing wharf','fish'],
 [542,-6528,'Active Pass chandlery','fish'],
 [6730,3716,'South Pender landing','cottage'],
 [-3086,5153,'Salt Spring pottery','studio']
]
const headlands=[
 [386,-7356,'Galiano sea cave'],[2830,-8052,'Galiano sandstone'],
 [1912,-6201,'Mayne tide pools'],[-6506,5522,'Fulford rock pools'],
 [-2772,8232,'Portland sea cave'],[9844,890,'Saturna bluffs'],
 [1563,-479,'Pender rock pools'],[1637,7654,'Moresby cliffs']
]
function coastalLocation(a,b){
 // Resolve half-metre rounding at the midpoint, without moving the shore.
 const edge=shores.find(([p,q])=>abs((p[0]+q[0])/2-a)<=.51&&abs((p[2]+q[2])/2-b)<=.51)
 return [0,2].map(i=>Math.round((edge[0][i]+edge[1][i])/2))
}
function waterfront([a,b,name,style]){
 const site=coastalLocation(a,b),bank=shoreAnchor(site)
 const residential=style==='cottage',fishing=style==='fish',studio=style==='studio'
 const scene=shoreScene(site,name,83,19,50,1020),{body,angle}=scene
 scene.regional=true
 const {tier,tube,triangle,bridge,cap,mesh}=shipyard()
 const trim=0xffedcc,post=0x51433c,dock=0x956e52,roof=0x344351
 const palette=studio?[0xb64e38,0x318e86,0xe3a23e,0x62829b]:residential?[0x855039,0x547266]:fishing?[0x9e3826,0x426078,0xc4b689]:[0x2c6c86,0x8a5142,0xe6c694]
 const half=residential?45:77
 const point=(x,z)=>[body.position.x+x*cos(angle)+z*sin(angle),body.position.z-x*sin(angle)+z*cos(angle)]
 function dockBox(x,z,w,d){obstacle(point(x,z),-angle,w,d)}
 function pile(x,z,h){
  tube([x,-5,z],[x,h,z],1.25,post)
  tube([x,h,z],[x,h+1.2,z],1.31,trim)
 }
 // Treated timber deck, inclined gangway and the floating fingers.
 tier(3,2,half,-24,1,dock)
 dockBox(0,-12,half*2,26)
 dockBox(0,-36,12,24)
 for(let s of [-1,1]){
  tube([s*4,bank.y+1,-53],[s*4,5,-19],1.3,dock)
  tube([s*4,bank.y+5,-53],[s*4,9,-19],.39,trim)
  for(let j=0;j<=6;j++){
   let y=bank.y+1+(4-bank.y)*j/6,z=-53+34*j/6
   tube([s*4,y,z],[s*4,y+4,z],.35,trim)
   if(s>0)tube([-4,y,z],[4,y,z],1.22,dock)
  }
 }
 for(let x=-half;x<=half;x+=14){pile(x,-1,9);pile(x,-23,10)}
 for(let i=0;i<palette.length;i++){
  let x=(i-(palette.length-1)*.5)*(residential?42:35)
  let h=studio?17+i%2*5:residential?14+i*3:19+(i*5)%8,w=residential?13:14
  const siding=new T.Color(palette[i]).multiplyScalar(.62).getHex()
  tier(5,h,w,-26,-5,palette[i],0,x)
  for(let z of [-26,-5])triangle([x-w,h+5,z],[x+w,h+5,z],[x,h+15,z],palette[i])
  for(let s of [-1,1]){
   const edge=x+s*(w+2)
   const A=[edge,h+4,-28],B=[edge,h+4,-3],C=[x,h+15,-3],D=[x,h+15,-28]
   triangle(A,B,C,roof);triangle(A,C,D,roof);tube(B,C,.65,trim)
   tier(10,7,3.6,-5,-4.45,trim,0,x+s*8)
   tier(10.6,5.8,3,-4.45,-4.2,0x203e4a,0,x+s*8)
   tier(10.6,5.8,.19,-4.2,-4,trim,0,x+s*8)
  }
  // Clapboard shadows, corner boards and a small loft window.
  for(let j=7;j<h+5;j+=2.35)tier(j,.23,w,-5.15,-4.67,siding,0,x)
  for(let s of [-1,1]){
   tier(5,h,.46,-5.55,-4.86,trim,0,x+s*(w-.5))
   tier(9.44,.64,4.17,-5.05,-3.83,trim,0,x+s*8)
   tier(13.8,.28,3.3,-4.38,-4,trim,0,x+s*8)
  }
  tier(h+5.4,4.55,2.6,-5.52,-4.8,trim,0,x)
  tier(h+5.92,3.53,2.05,-4.84,-4.61,0x203e4a,0,x)
  tier(h+5.92,3.53,.16,-4.65,-4.45,trim,0,x)
  if(!studio){
   tier(16,1,4.25,-5.32,-1.32,roof,0,x)
   for(let s of [-1,1])tube([x+s*3.57,13,-5],[x+s*3.57,16,-1.7],.26,trim)
  }
  tier(5,11,2.8,-5,-4.3,roof,0,x)
  tier(11,4,2,-4.3,-4,0x203e4a,0,x)
  tier(h+7,9,1.7,-21,-18,0x835340,0,x+6)
  if(studio)for(let j=-5;j<=5;j++)tier(17,1,1.24,-5,1,j%2?trim:palette[(i+1)%4],0,x+j*2.5)
 }
 for(let i=-1;i<=1;i++){
  if(residential&&i===0)continue
  let x=i*(residential?28:50)
  tier(.9,1.5,4,0,49,dock,0,x)
  for(let j=2;j<49;j+=4)tier(2.41,.1,3.9,j,j+.36,post,0,x)
  for(let j of [8,46])pile(x-3,j,6)
  dockBox(x,24,9,49)
  const side=i===1?-1:1,u=x+side*13
  const boatColor=i===0?0xc35127:i===1?0x215573:0x26756b
  const hull=(y,k)=>[[-4,9],[-6,16],[-5.8,25],[-4,32],[0,37],[4,32],[5.8,25],[6,16],[4,9]]
   .map(([dx,z])=>[u+dx*k,y+max(0,z-25)*.106,z])
  bridge(hull(-2,.69),hull(3,1),boatColor)
  bridge(hull(3,1),hull(4,1),trim);cap(hull(4,1),dock)
  tier(4,1.68,4,14,26,trim,.34,u)
  tier(5.68,2.68,3.66,15,24,0x203e4a,.44,u)
  tier(8.36,.66,4.12,14,25,trim,0,u)
  for(let s of [-1,1]){
   for(let v of [16,20,23])tube([u+s*3.67,5.67,v],[u+s*3.27,8.36,v],.21,trim)
   tube([u+s*4,5,31],[u,6.9,37],.15,trim)
   for(let v of [16,23])tube([u+s*6,1.36,v],[u+s*6,3.96,v],.72,trim)
  }
  dockBox(u,23,12,28)
  if(!fishing){
   const mast=34+6*(i+1)
   tube([u,4,22],[u,mast,22],.42,trim)
   for(let v of [10,36])tube([u,4,v],[u,mast-2,22],.14,roof)
   triangle([u,mast,22],[u,mast-4,22],[u+6,mast-2,22],boatColor)
  }else{
   tube([u,7,18],[u,18,18],.5,trim)
   for(let j=0;j<3;j++)tier(4+1.6*j,1.5,3,10,14,j%2?0xf0a32a:0x177a81,0,u)
  }
 }
 if(fishing){
  tube([66,5,-10],[66,39,-10],1.7,0xdc8b29)
  tube([66,38,-10],[39,45,22],1.3,0xe9aa40)
  tube([39,45,22],[39,12,22],.27,roof)
  tier(7,5,4,18,26,0x3e6451,0,39)
 }
 const buildings=mesh()
 lightWindows(buildings.geometry,buildings.material)
 body.add(buildings)
 // A few people on the piers give scale without individual draw calls.
 body.add(figure(add=>{
  for(let i=0;i<(residential?2:5);i++){
   const u=residential?(i?-28:28):i%2?-3:2,v=7+i*6
   for(let s of [-1,1])add(u+s*.56,4,v,.46,1.7,.55,roof)
   add(u,6.7,v,1.15,1.64,.86,[0xd87540,0x326278,0xeeb842][i%3])
   add(u,9,v,.9,1,.84,0xd1976b)
  }
 }))
}


// Undercuts and pockets are cut into the added rock skin. Its back edge
// remains on land and the navigable coast polygon stays untouched.
function sandstone([a,b,name]){
 const site=coastalLocation(a,b),{y}=shoreAnchor(site)
 const scene=shoreScene(site,name,66,13,9,820),{body}=scene
 const {triangle,mesh}=shipyard()
 scene.regional=true
 const H=min(54,y+8)
 const palette=[0x927353,0xa58a67,0x79624f,0xb29672]
 const dark=new T.Color(0x191c1a),stone=new T.Color()
 function vertex(i,j){
  const x=i*1.5,h=j*H/32,v=h+.039*x+1.2*sin(x*.18)+.7*cos(x*.49)
  const strata=sin(v*1.37)+.5*sin(v*2.91)
  const u=x+2.7*sin(h*.27)+.82*sin(x+h)
  const cave=smooth(0,.76,1-(u/17)**2-((h-2)/max(7,H*.54))**2)
  const taper=1-smooth(19,54,abs(x+4*sin(v*.19)))
  const curl=sin(x*.23+v*.12)+sin(x*.56-h*.27)
  const pocket=smooth(.45,1.7,cos(x*1.23+.54*sin(h*2))+cos(v*1.55+sin(x*.5)))
  const ledge=.72+.13*sin(x*.11+a)+.09*cos(x*.22+b)
  let z=-31+taper*(1-smooth(H*(ledge-.18),H*ledge,h))*(41+strata*.77+curl*1.23-1.58*pocket)
  if(cave>0)z=max(-3,z-14*cave)
  stone.set(palette[Math.floor(abs(v)*.53)%4])
  stone.lerp(dark,min(.97,1.6*cave+.35*pocket+.17*(1-smooth(1,7,h))))
  return {p:[x,h-1,z],color:stone.getHex()}
 }
 let last
 for(let i=-36;i<=36;i++){
  const column=Array.from({length:33},(_,j)=>vertex(i,j))
  if(last)for(let j=0;j<32;j++){
   const A=last[j],B=column[j],C=column[j+1],D=last[j+1]
   triangle(A.p,B.p,C.p,A.color);triangle(C.p,D.p,A.p,D.color)
  }
  last=column
 }
 const cliff=mesh()
 cliff.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 facePos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfacePos=position;')
  shader.fragmentShader='varying vec3 facePos;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 fleck=texture2D(grain,facePos.xy*.017).rgb;
   float beds=sin(facePos.y*5.2+facePos.x*.35+fleck.r);
   diffuseColor.rgb*=.82+.35*fleck.g+.13*beds*(1.-smoothstep(.2,1.,fwidth(facePos.y)));
  `)
 }
 body.add(cliff)
 const pools=new T.Group()
 body.add(pools)
 for(let j=0;j<3;j++){
  const x=j===1?22:-27+j*4,z=j===2?24:17
  const ring=new T.TorusGeometry(5,1.7,5,16)
  const p=ring.attributes.position
  for(let i=0;i<p.count;i++){
   const angle=Math.atan2(p.getY(i),p.getX(i)),k=1+.09*sin(5*angle)+.13*cos(3*angle)
   p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*.63+.27*sin(6*angle))
  }
  ring.computeVertexNormals()
  const rim=new T.Mesh(ring,new T.MeshLambertMaterial({color:0x666041,flatShading:true}))
  rim.rotation.x=-PI/2;rim.scale.set(1.68,1,1);rim.position.set(x,.83,z);pools.add(rim)
  const pool=new T.Mesh(new T.CircleGeometry(4.55,20),new T.MeshPhongMaterial({color:0x368383,specular:0xd6efdc,shininess:68,envMap:null}))
  pool.rotation.x=-PI/2;pool.position.set(x,1.12,z);pool.scale.x=1.64;pools.add(pool)
 }
 scene.animate=(time=t)=>{
  pools.visible=scene.distance<800
  pools.position.y=.53+.95*cos(time*.012+tidePhase*1.5)
  for(let j=1;j<pools.children.length;j+=2)pools.children[j].rotation.x=-PI/2+.016*sin(time*2+j)
 }
}

// All dimensions below are local to the vessel. The tow and hull share
// one course and one collision envelope including the taut towline.
function tugAndBoom(){
 const group=new T.Group(),{tier,tube,bridge,cap,mesh}=shipyard()
 const deck=0x293735,orange=0xe26d31,paint=0xffedda,ink=0x182331
 const outline=(y,w)=>[[-w,y,-91],[-w,y,-148],[-w*.67,y,-161],[0,y,-166],[w*.67,y,-161],[w,y,-148],[w,y,-91]]
 const top=outline(10,16)
 bridge(outline(-3,13),top,0x172632);cap(top,deck)
 bridge(top,outline(12,16),orange)
 tier(10,10,12,-149,-117,paint)
 tier(20,2,14,-151,-115,orange)
 tier(22,8,10,-145,-124,0x203e4a,1)
 tier(30,2,12,-147,-122,paint)
 tube([0,31,-135],[0,48,-135],.65,paint)
 tube([-6,42,-135],[6,42,-135],.52,paint)
 for(let s of [-1,1]){
  tube([s*9,11,-112],[s*9,31,-108],2.7,orange,10)
  tube([s*9,31,-108],[s*9,35,-107],2.7,ink,10)
  for(let j=0;j<5;j++)tube([s*16,7,-102-j*11],[s*17,7,-102-j*11],4.1,ink,10)
  for(let z of [-144,-137,-130,-124])tube([s*10,22,z],[s*9,30,z],.48,paint)
  tube([s*5,11,-97],[s*21,2,-22],.42,0xc7b48a)
 }
 for(let row=0;row<3;row++){
  const z=-23+row*62
  for(let i=-6;i<=6;i++){
   const d=sin(i*39+row*4)
   tube([i*3.46,.78,z+2+d],[i*3.46,.8,z+58-2*d],1.62,[0x92522b,0x643f2e,0xb27c49,0x885932][(i+6+row)%4],7)
  }
  for(let l of [z,z+60])tube([-24,1.3,l],[24,1.3,l],1.45,0xd09758)
  for(let s of [-1,1])tube([s*23,1.6,z],[s*23,1.6,z+60],1.23,0x5e4429)
 }
 const hull=mesh();lightWindows(hull.geometry,hull.material);group.add(hull)
 return group
}
function tallShip(){
 const group=new T.Group(),{tier,tube,bridge,cap,triangle,mesh}=shipyard()
 const wood=0x623723,brass=0xc99751,canvas=0xffefca
 function hull(y,k){
  return [[-10,49],[-14,25],[-14,-22],[-9,-44],[0,-64],[9,-44],[14,-22],[14,25],[10,49]].map(([a,b])=>[a*k,y+.0012*b*b,b*k])
 }
 const navy=0x122d39,rope=0x594332,oak=0xad6938,ivory=0xffedc6
 // Sheer, boot stripe, rubbing strakes and open rail with turned posts.
 let last=hull(-7,.74)
 for(const [y,w,c] of [[-.1,.9,0x8f3822],[.65,.92,ivory],[5,1,navy],[5.66,1.012,brass],[7,1,navy],[7.45,1.02,wood]]){
  const next=hull(y,w);bridge(last,next,c);last=next
 }
 cap(last,oak)
 for(let i=0;i<last.length;i++){
  const A=last[i],B=last[(i+1)%last.length]
  function rail(f,h){return A.map((v,k)=>v+(B[k]-v)*f+(k===1?h:0))}
  for(let y of [1.4,3])tube(rail(0,y),rail(1,y),y===3?.32:.13,y===3?wood:brass)
  const n=Math.ceil(Math.hypot(A[0]-B[0],A[2]-B[2])/6)
  for(let j=0;j<n;j++)tube(rail(j/n,0),rail(j/n,3),.19,ivory,4)
 }
 tier(8,5.5,8,25,44,wood)
 tier(13.5,.88,8.8,24,45,ivory)
 tier(14.38,.5,7,26,43,oak)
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
  triangle([0,h-3,z],[1,h-15,z],[9,h-6,z+w*.61],z>0?0xc57240:ivory)
  for(let j=0;j<10;j++){
   for(let k=0;k<4;k++){
    const a=j/10,b=(j+1)/10,c=k/4,d=(k+1)/4
    const A=panel(a,c),B=panel(b,c),C=panel(b,d),D=panel(a,d)
    const cloth=j%2?0xf4deb6:canvas
    triangle(A,B,C,cloth);triangle(A,C,D,cloth)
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
   triangle(edge(j/8),edge((j+1)/8),tip,col)
  }
 }
 const crew=deckCrew(true)
 crew.position.y=1.55
 group.add(mesh(),crew)
 return group
}
function fishingGear(body){
 const davit=shipyard()
 davit.tube([0,29,29],[0,32,40],.48,0xe5922b)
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
 const gear=mesh()
 body.add(davit.mesh(),gear)
 const rope=new T.Mesh(new T.CylinderGeometry(.14,.14,1,5),new T.MeshLambertMaterial({color:0xccc6a4}))
 body.add(rope)
 body.userData.haul=()=>{
  const phase=.5+.5*sin(.58*t+body.id)
  const h=-3+15*smooth(.1,.9,phase)
  gear.position.set(0,h,40)
  rope.position.set(0,(39+h)/2,40);rope.scale.y=25-h
 }
}


// Compact civilian rescue helicopter. Like the floatplane, it crosses
// the player's course once and fades only at the distant ends of its run.
function rescueFlight(){
 const body=new T.Group(),red=0xd82a22,cream=0xf6f1df,ink=0x192b36
 const {bridge,cap,tier,tube,triangle,mesh}=shipyard()
 function ring(z,y,w,h){
  return Array.from({length:12},(_,i)=>[w*cos(i*PI/6),y+h*sin(i*PI/6),z])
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

// Project submerged bodies onto the sea surface in their true world
// positions. Keep the small uniform arrays fixed for mobile WebGL.
function syncSeaLife(uniforms){
 let count=0
 for(const animal of pod){
  if(animal.dove||!animal.body.visible||count===5)continue
  const p=animal.body.position
  const depth=max(0,-p.y)
  if(depth>=32||p.y>7)continue
  uniforms.divers.value[count].set(p.x,p.z,sin(animal.heading),-cos(animal.heading))
  uniforms.dives.value[count].set(animal.length,depth,animal.kind==='dolphin'?1:0)
  count++
 }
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
 const foam=new T.InstancedMesh(new T.RingGeometry(.77,1,16).rotateX(-PI/2),
  new T.MeshBasicMaterial({color:0xdafafa,transparent:true,depthWrite:false,side:T.DoubleSide}),fish.count)
 fish.frustumCulled=foam.frustumCulled=false
 body.add(fish,foam);body.visible=false;S.add(body)
 function animate(age=t-this.start,framing=false){
  body.visible=framing||age>=0&&age<14
  if(!body.visible)return
  const fade=smooth(0,2,age)*(framing?1:smooth(0,2,14-age))
  foam.material.opacity=.64*fade
  for(let i=0;i<fish.count;i++){
   const f=(age*(.87+.33*sin(i))+i*.618)%1
   const a=i*2.4+age*.5,r=6+30*(.5+.5*cos(i*7))
   const x=r*sin(a),z=r*cos(a)
   const h=(4+7*(.5+.5*sin(i*23)))*4*f*(1-f)*fade
   pose.position.set(x+cos(a)*15*(f-.5),h-1.6,z-sin(a)*15*(f-.5))
   pose.rotation.set(Math.atan(2.6-5.2*f),a-PI/2,0,'YXZ')
   pose.scale.set(.52,.72,2.42);pose.updateMatrix();fish.setMatrixAt(i,pose.matrix)
   pose.position.set(x,.52,z)
   pose.rotation.set(0,a,0);pose.scale.set(5*f,1,3.6*f);pose.updateMatrix();foam.setMatrixAt(i,pose.matrix)
  }
  fish.instanceMatrix.needsUpdate=foam.instanceMatrix.needsUpdate=true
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
function seabird(eagle){
 const body=new T.Group(),wings=[],materials=[]
 const umber=0x3a2b24,black=0x201e21,white=0xfcf9ef,grey=0xa7b5c1
 const coat=eagle?umber:white
 function mount(parent,yard){
  const m=yard.mesh()
  m.material.transparent=true
  parent.add(m);materials.push(m.material)
 }
 const torso=shipyard()
 let last
 for(let [z,y,w,h,c] of [[-7,.28,.04,.04,0xeeab26],[-6.4,.42,.42,.32,0xeeab26],[-5.06,.62,.59,.46,0xffc13b],
 [-4.65,.73,1.06,1.02,white],[-3.95,.7,1.21,1.17,white],[-2.9,.32,1.19,1.12,white],
 [-1.6,.1,1.54,1.37,coat],[.2,0,1.6,1.47,coat],[2.5,.02,1.05,.79,coat],[4,.24,.34,.24,coat]]){
  const section=Array.from({length:12},(_,i)=>[w*cos(i*PI/6),y+h*sin(i*PI/6),z])
  if(last)torso.bridge(last,section,c)
  last=section
 }
 if(eagle)torso.tube([0,.32,-6.75],[0,-.23,-6.64],.21,0xc47b19)
 for(let s of [-1,1]){
  torso.tube([s*.93,.96,-4.46],[s*1.15,.96,-4.46],.21,black,9)
  const wing=new T.Group(),yard=shipyard()
  body.add(wing);wings.push(wing)
  last=null
  const span=eagle?[[.55,0,-2,2.4],[4,.51,-2.23,2.25],[8,.85,-2.5,2.1],[11,.94,-2.08,1.8],[14,.99,-1.38,1.33]]:
   [[.55,0,-1.7,2],[4,.77,-1.6,1.74],[8,1.68,-2.45,1.17],[11,1,-1.66,1.36],[14,.33,.02,1.77],[17,-.15,2.27,2.48]]
  for(let [x,y,a,b] of span){
   const ring=[[s*x,y,a],[s*x,y+.36,(a+b)*.35],[s*x,y-.08,b],[s*x,y-.25,(a+b)*.41]]
   if(last)yard.bridge(last,ring,eagle?(x>11?0x352a24:0x513c2c):x>11?black:grey)
   last=ring
  }
  function vane(yard,x,y,z,u,v,w,width,color){
   const len=Math.hypot(u-x,w-z),dx=(z-w)*width/len,dz=(u-x)*width/len
   const A=[s*x,y,z],B=[s*u,v,w]
   for(const side of [-1,1]){
    const mid=[s*(x*.35+u*.65+dx*side),.35*y+.65*v+.09,z*.35+w*.65+dz*side]
    const tip=[s*(x*.09+u*.91+dx*side*.56),.09*y+.91*v+.045,z*.09+w*.91+dz*side*.56]
    yard.triangle(A,tip,mid,color);yard.triangle(A,B,tip,color)
   }
  }
  for(let j=0;j<13;j++){
   const f=j/12,x=1.3+f*10.9,y=eagle?.83*sin(f*1.82):1.56*sin(f*2.56)
   vane(yard,x,y,-.34,x+1,y-.24,(eagle?4.1:3.08)-f,.93,
    eagle?(j%2?0x352c27:0x453731):j>10?black:j%2?0xe1e2df:0xd1d6d8)
  }
  for(let j=0;j<6;j++){
   const f=j/5
   vane(yard,11,1,-1.4+f*2,eagle?18.6-3.1*f*f:17.4-f*3,eagle?1.54-.75*f:-.24,
    eagle?-1.56+5.27*f:2.45+.96*f,.67,eagle?j%2?black:0x352c28:black)
  }
  for(let j=0;j<5;j++)vane(torso,.15,.12,1.6,j*.62,.12,7-j*j*.061,.58,j%2?white:0xeae8de)
  mount(wing,yard)
 }
 mount(body,torso)
 body.scale.setScalar(eagle?1.65:.85);S.add(body)
 return {body,wings,eagle,materials}
}

// A single, continuous body with surface markings that follow the skin.
function killerWhale(smaller){
 const m=new T.Group(),yard=shipyard(),ink=0x0c161f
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
  shader.vertexShader='varying vec3 localSkin;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalSkin=position;')
  shader.fragmentShader='varying vec3 localSkin;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float z=localSkin.z,y=localSkin.y;
   float eye=length(vec2((z+8.15)/2.62,(y-1.17-.19*(z+8.15)+.041*(z+8.15)*(z+8.15))/max(.2,.91+.072*(z+8.15))));
   float bib=-y-2.78+1.92*smoothstep(8.,16.,-z)+1.8*exp(-.084*(z-6.)*(z-6.));
   float saddle=length(vec2((z-4.4+.6*(y-2.))/2.7,(y-3.74)/1.79));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.216,.24),1.-smoothstep(.68,1.,saddle));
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
 for(const [y,z,w,d] of [[3,-.25,.88,3.5],[5,-.11,.62,2.04],[8,.24,.39,1.19],[11,.77,.24,.71],[13,1.41,.09,.18]]){
  const next=Array.from({length:10},(_,i)=>[w*cos(i*PI/5),smaller?3+(y-3)*.6:y,z+d*sin(i*PI/5)+(smaller?(y-3)*.2:0)])
  if(last)fins.bridge(last,next,ink)
  last=next
 }
 for(let s of [-1,1]){
  last=null
  for(const [x,y,z,h,d] of [[0,.28,16,.73,1.69],[3,.16,16.2,.58,2.22],[5.4,.22,16.95,.4,1.57],[7.75,.9,18.67,.08,.09]]){
   const row=Array.from({length:8},(_,i)=>[s*x,y+h*cos(i*PI/4),z+d*sin(i*PI/4)])
   if(last)fins.bridge(last,row,ink)
   last=row
  }
  oval(m,ink,s*5.05,-2.58,-5.7,3.97,.58,2.33).rotation.set(0,-s*.4,-s*.48)
  oval(m,0x030609,s*3.31,.14,-11.05,.17,.2,.27)
 }
 m.add(fins.mesh());m.scale.setScalar(smaller?1.12:1.35);S.add(m)
 return m
}

// Indexed rings keep the highlights continuous from the rostrum to the
// tail stock. The appendages share the skin draw and its wet finish.
function marineMammal(dolphin){
 const m=new T.Group(),positions=[],colors=[],indices=[]
 const back=new T.Color(dolphin?0x345978:0x34404b),pale=new T.Color(dolphin?0xd1e6ec:0xc3c6bb)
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
 const body=dolphin?
 [[-19,-.86,0,0],[-18.6,-.85,.78,.55],[-15,-.68,1.38,.79],[-14,-.14,1.95,1.59],
 [-12,.25,2.52,2.41],[-9,.34,3,3.05],[-5,.21,3.37,3.52],[0,0,3.29,3.45],
 [5,.03,2.41,2.64],[10,.07,1.42,1.74],[14,.13,.85,1.07],[16,.1,.58,.31],[17,.1,0,0]]:
 [[-16,0,0,0],[-15.6,.03,1.9,1.01],[-14,-.24,3.25,2.12],[-11,-.31,3.94,3.42],
 [-7,-.14,4.28,4.08],[-3,-.2,4.27,4.27],[1,-.18,3.81,3.98],[5,.21,3.07,3.34],
 [7,.34,2.62,3.04],[10,.1,1.77,2.42],[14,.06,1,1.5],[16,.09,.87,.56],[17,.08,0,0]]
 loft(body,32,([z,y,w,h],c,s)=>{
  const belly=smooth(.31,.74,-s)*smooth(0,10,12-z)
  const flank=dolphin?.48*smooth(-.6,.1,s)*(1-smooth(.14,.41,s+.23*cos(z*.35))):0
  return [w*c,y+h*s,z,max(belly,flank)]
 })
 loft(dolphin?[[2.8,.3,.66,2.55],[4,.19,.49,1.56],[5.6,.58,.37,.85],[6.9,1.4,.22,.46],[7.4,2.2,0,0]]:
 [[3,6.42,.51,2.1],[3.86,6.29,.39,1.09],[4.66,6.77,.28,.58],[5.06,7.5,0,0]],12,
 ([y,z,w,d],c,s)=>[w*c,y,z-d*s,0])
 for(const side of [-1,1]){
  function fin(rows,tail){
   loft(rows,12,([x,y,z,h,d],c,s)=>{
    const light=tail?.64*smooth(.15,.8,-c):dolphin?.1:.38+.49*smooth(3,9,x)
    return [side*x,y+h*c,z+side*d*s,light]
   })
  }
  fin([[0,.08,16,.48,1.22],[1.7,.13,16,.59,2.19],[4,.18,16.19,.45,2.02],
    [6,.23,16.96,.28,1.37],[7.4,.63,18.24,0,0]].map(([x,...p])=>[x*(dolphin?.8:1.19),...p]),true)
  fin(dolphin?[[2,-1.2,-7,.47,1.6],[4,-2,-6.54,.49,1.42],[5.72,-2.54,-5.49,.28,1.01],[7,-2.85,-3.94,0,0]]:
    [[3,-1,-6,.61,2.02],[5,-1.86,-5.74,.62,1.94],[8,-2.85,-4.8,.57,1.64],
     [10.9,-3.46,-3.5,.44,1.38],[13.32,-3.6,-2.09,.23,.87],[14.46,-3.6,-.84,0,0]],false)
  oval(m,0x08111a,side*(dolphin?2.73:4.06),-.27,-10.25,.19,.23,.29)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 const skin=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x566976,shininess:44})
 if(!dolphin){
  skin.onBeforeCompile=shader=>{
   shader.uniforms.grain={value:grain}
   shader.vertexShader='varying vec3 hidePos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhidePos=position;')
   shader.fragmentShader='varying vec3 hidePos;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float grooves=atan(hidePos.x,max(.2,-hidePos.y))*29.;
    float throat=smoothstep(1.,3.,-hidePos.y)*smoothstep(0.,7.,-hidePos.z);
    float pattern=pow(.5+.5*cos(grooves),4.)*(1.-smoothstep(.5,2.,fwidth(grooves)));
    float mottling=texture2D(grain,hidePos.xz*.042+hidePos.y*.013).r;
    diffuseColor.rgb*=.78+.44*mottling-.45*throat*pattern;
   `)
  }
  const blow=whaleBreath()
  m.add(blow);m.userData.blow=blow
 }
 m.add(new T.Mesh(geo,skin))
 m.scale.setScalar(dolphin?1.18:2.35);S.add(m);return m
}

// Small settlements follow the inland axis of each destination ramp.
// The dock group supplies the rotation, including on reverse departures.
function landingVillage(dock,index){
 const {centre}=landings[index]
 const {tier,triangle,tube,mesh}=shipyard()
 const chalk=0xfaf0d8,glass=0x203e4a,timber=0x745340,iron=0x344650,asphalt=0x555e61
 // Paved turnout narrows to a two-lane island road.
 for(let v=320;v<920;v+=10){
  const u=centre(v),q=centre(v+10),w=35-12*smooth(320,456,v)
  const h=14.67+6*smooth(565,798,v)
  const next=14.67+6*smooth(565,798,v+10)
  const strip=(l,r,lift,c)=>{
   const A=[u+l,h+lift,v],B=[u+r,h+lift,v],C=[q+r,next+lift,v+10],D=[q+l,next+lift,v+10]
   triangle(A,B,C,c);triangle(A,C,D,c)
  }
  strip(-w,w,0,asphalt)
  strip(-.61,.61,.12,0xeab950)
  for(const side of [-1,1]){
   strip(side*(w-3),side*(w-2),.12,chalk)
   strip(side*w,side*(w+6),0,0xa19b87)
   const A=[u+side*(w+6),h,v],B=[q+side*(w+6),next,v+10]
   const C=[B[0],6,v+10],D=[A[0],6,v]
   triangle(A,B,C,0x736954);triangle(A,C,D,0x736954)
  }
 }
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
   }
   part(s*(w-2),15,-30,1.15,15,1.15,chalk)
  }
  part(0,14,-26,w*2,1.26,13,timber)
  part(0,15,-20,7.4,14,1.1,iron)
  part(0,22,-20.75,5,6,.49,glass)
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
   const sign=new T.Mesh(new T.PlaneGeometry(61,10),new T.MeshBasicMaterial({map}))
   sign.rotation.y=PI;sign.position.set(x,34,v-33.2);dock.add(sign)
  }
  const car=palette[(index+i+3)%6]
  part(-side*(w+11),13,-5,8,4,18,car)
  part(-side*(w+11),17,-4,7,3,10,glass)
  part(-side*(w+11),20,-4,7.3,.69,10,car)
 }
 for(let v=350;v<700;v+=78){
  const u=centre(v)+37
  tube([u,11,v],[u,41,v],.68,iron)
  tube([u,41,v],[u-6,41,v],.52,iron)
  tier(39.4,1.5,2.4,v-1.65,v+1.65,0xeab46e,0,u-6)
 }
 const village=mesh()
 lightWindows(village.geometry,village.material)
 dock.add(village)
}

// A broad loading apron, Quay Market, passenger concourse and highway.
function tsawwassen({block,lanes,label,hall,parked}){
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
 for(let i=0;i<5;i++){
  const u=326+24*i
  block(u,22,695,12,13,42,line)
  block(u,24,695,12.3,5,42.3,glass)
  block(u,18,695,12.4,3,42.4,blue)
 }
 // Split gables and clerestory above the market's waterfront windows.
 hall(86,462,75,88,37)
 for(let u of [66,106]){
  for(let side of [-1,1])for(let i=0;i<12;i++)
   block(u+side*(i*1.75+.8),70-i,462,2,2.6,99,blue)
  block(u,56,411,28,7,2,glass)
 }
 label('QUAY MARKET',86,36,416,73,10)
 hall(-254,466,91,84,34)
 hall(-270,470,39,45,70)
 block(-270,89,470,62,15,52,glass)
 block(-270,98,470,68,3,57,line)
 for(let u of [-285,-278,-256])block(u,107,472,1,28,1,glass)
 label('TSAWWASSEN',-254,36,423,88,13)
 for(const u of [-460,460])for(let i=0;i<11;i++)block(u,10,420+i*56,32,14,30,0x82827b,.2*i)
 for(let i=0;i<10;i++){
  const u=-44+i*18
  block(u,16,966,5,2,55,line)
  block(u,22,966,6,12,13,line)
  block(u,25,966,6.2,5,13.4,glass)
  block(u,34,944,6,3,1,i===8?0xcb4034:0x4fc684)
 }
 block(37,37,966,187,3,44,blue)
 label('VEHICLE CHECK-IN',37,40,943,126,12)
 // Follow the axis of the long, narrow strip of land east of the apron.
 const angle=-Math.atan(.233),length=3300
 const road=(u,y,w,h,color)=>block(-67+sin(angle)*length/2+u*cos(angle),y,
  998+cos(angle)*length/2-u*sin(angle),w,h,length,color,angle)
 road(0,8,128,13.9,paving)
 road(0,16,5,2,line)
 for(const side of [-1,1]){
  road(side*57,16,3,2,line)
  road(side*52,15.14,1,.2,ochre)
  road(side*27,15.14,1,.2,line)
 }
}
