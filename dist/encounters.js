// Short behaviours use simulation seconds, including the separate viewfinder clock.
function salmon(){
 const fish=shipyard(),{triangle,tube}=fish
 let prev
 for(const [x,r] of [[-2,.08],[-1.52,.34],[-.52,.61],[.86,.54],[1.84,.18]]){
  const ring=Array.from({length:10},(_,i)=>[x,r*cos(i*PI/5),r*.61*sin(i*PI/5)])
  if(prev)for(let i=0;i<10;i++){
   const n=(i+1)%10,c=i===0||i===9?0x284545:i===1||i===8?0x54847d:i===2||i===7?0xb8a99c:0xdadeda
   triangle(prev[i],ring[i],prev[n],c);triangle(ring[i],ring[n],prev[n],c)
  }
  prev=ring
 }
 for(const s of [-1,1]){
  triangle([1.6,0,0],[2.79,s*.93,0],[2.39,0,0],0x486569)
  tube([-1.49,.08,s*.18],[-1.49,.08,s*.26],.09,0x151d21)
  triangle([-.94,0,s*.29],[.09,-.52,s*.54],[-.22,-.02,s*.37],0x536d75)
 }
 triangle([-.33,.53,0],[.37,1,0],[.55,.49,0],0x345451)
 return fish.mesh()
}
function ripples(parent){
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{age:{value:0},night:weather.night},
  vertexShader:`varying vec2 coord;
  void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 coord;uniform float age,night;
   void main(){
    float a=atan(coord.y,coord.x+.0001);
    float r=length(coord)+.018*sin(8.*a+age*3.)+.012*cos(15.*a);
    float d=r-.76*age;
    float line=1.-smoothstep(.008,.065,min(abs(d),abs(d+.18)));
    gl_FragColor=vec4(mix(vec3(.81,.91,.87),vec3(.08,.78,1.),night),line*(1.-age)*.37*smoothstep(0.,.08,age));
   }`})
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 mesh.rotation.x=-PI/2;mesh.visible=false;parent.add(mesh)
 return (x,z,age,width)=>{
  mesh.visible=age>=0&&age<1
  if(mesh.visible){mesh.position.set(x,.57,z);mesh.scale.setScalar(width);mat.uniforms.age.value=age}
 }
}
function otterFamily(scene){
 const pup=new T.Group(),tan=0xbc9972,cream=0xedd6af,brown=0x785339
 const coat=figure(add=>{
  add(-.33,0,0,2.96,1.35,1.27,tan)
  add(-1.9,.34,.69,1.21,1.04,.76,brown)
  add(.52,.12,1.12,.91,.54,.54,brown,.43)
  add(-2.58,.54,.91,.59,.43,.5,0x493327)
 })
 const head=figure(add=>{
  add(0,0,0,1.58,1.42,1.49,cream)
  for(const s of [-1,1]){
   add(1.39*s,.31,.35,.38,.39,.31,brown)
   add(.69*s,.24,1.22,.247,.241,.233,0x150f0c)
   add(.69*s-.05,.34,1.43,.063,.06,.06,white)
   add(.42*s,-.28,1.37,.53,.42,.43,0xf4e1bd)
  }
  add(0,-.01,1.75,.39,.23,.2,0x231916)
  add(0,-.56,1.62,.29,.072,.06,0x332520)
 })
 const pelt=new T.MeshPhongMaterial({shininess:9,specular:0x282120})
 pelt.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 tuft;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n tuft=position;')
  shader.fragmentShader='varying vec3 tuft;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 dir=vec2(atan(tuft.y,tuft.z+.0001)*.159155,tuft.x*.067);
   vec2 fibre=texture2D(grain,dir).rg;
   float curl=texture2D(grain,dir*vec2(.41,.63)).b;
   diffuseColor.rgb*=.32+.71*fibre.g+.62*curl;
  `)
 }
 coat.material=head.material=pelt
 head.position.set(1.56,.86,.24)
 pup.add(coat,head);scene.body.add(pup)
 const eye=new T.Matrix4()
 scene.pup=pup;pup.visible=false
 scene.cradle=clock=>{
  pup.position.set(-.92,5.03+.09*sin(clock*2),.78)
  pup.rotation.z=.07+.045*sin(clock*2.4)
  head.rotation.set(.11*sin(clock*1.68),.39*sin(clock*.91),.14*cos(clock*1.72))
  const blink=1-.91*max(0,sin(clock*1.64))**122
  for(const index of [2,3,6,7]){
   head.getMatrixAt(index,eye)
   eye.elements[5]=(index%2?.06:.241)*blink
   eye.elements[13]=.24+(index%2?.1:0)*blink
   head.setMatrixAt(index,eye)
  }
  head.instanceMatrix.needsUpdate=true
 }
 scene.family=enabled=>{
  pup.visible=enabled
  const m=scene.body.children[0],i=scene.paws[0],matrix=new T.Matrix4()
  m.getMatrixAt(i,matrix);matrix.elements[13]=enabled?1:4.48
  m.setMatrixAt(i,matrix);m.instanceMatrix.needsUpdate=true
 }
}
function eagleCatch(bird){
 bird.kind="Bald eagle";bird.eye=0
 const catchGroup=new T.Group(),fish=salmon(),feet=shipyard()
 for(const side of [-1,1]){
  feet.tube([side*.57,-.75,.31],[side*.79,-2.01,-.54],.166,0xd7a328)
  for(const d of [-.22,.22])feet.tube([side*.79,-2.01,-.54],[side*.79+d,-2.43,-.87],.079,0x513622)
 }
 fish.position.set(0,-2.31,-.66)
 catchGroup.add(feet.mesh(),fish);bird.body.add(catchGroup);catchGroup.visible=false
 bird.materials.push(fish.material,catchGroup.children[0].material)
 const ring=ripples(S)
 bird.fish=fish;bird.talons=catchGroup
 bird.hunt=(clock,q,lift)=>{
  const age=(clock+6)%33-11,descent=smooth(-5,0,age)*(1-smooth(0,5,age))*(1-lift)
  const p=bird.body.position
  p.y+=(3.83-p.y)*descent
  bird.body.rotation.x+=.71*sin(age*.77)*descent
  bird.body.rotation.z*=1-descent
  catchGroup.visible=age> -1.6&&age<10
  catchGroup.scale.setScalar(smooth(-1.6,-.4,age)*(1-smooth(8,10,age)))
  fish.visible=age>=0
  fish.rotation.z=.23*sin(clock*12)
  const impact=q-age*.28
  ring(bird.a+sin(impact)*bird.radius,bird.c+cos(impact)*bird.radius,lift?-1:age/1.86,15)
 }
}
function workDeck(body){
 const crew=new T.Group(),oilskin=0xe19428
 const person=figure(add=>{
  for(let s of [-1,1]){
   add(.65*s,1.72,0,.47,1.81,.63,0x263e48)
   add(.65*s,.46,.23,.54,.45,.93,0x22262a)
   add(.99*s,4.11,.69,.47,1.42,.51,oilskin,0,-.86)
   add(.99*s,3.39,1.86,.46,.47,.49,0x324656)
  }
  add(0,4.17,0,1.25,1.75,.91,oilskin)
  add(0,6.34,.14,.86,1.02,.89,0xb68161)
  add(0,7.05,.17,.98,.56,.97,0x193548)
  add(0,6.92,.91,.85,.12,.59,0x193548)
 })
 crew.add(person);body.add(crew)
 const gulls=[0,1].map(()=>{
  const g=shipyard()
  for(const s of [-1,1]){
   g.triangle([0,0,-1],[s*3.4,.82,-1],[0,.1,1],0xe2e0d7)
   g.triangle([s*3.4,.82,-1],[s*5.61,.25,.58],[0,.1,1],0xc2c6c7)
  }
  g.tube([0,0,-1.66],[0,0,1.5],.39,0xe8e5d9)
  const m=g.mesh();body.add(m);return m
 })
 return (clock,phase)=>{
  crew.position.set(4.6,8.25,26)
  crew.rotation.set(.07+.27*phase,-.34,.044*sin(clock*1.8))
  gulls.forEach((g,i)=>{
   const a=clock*(.64+i*.18)+i*PI
   g.position.set(22*sin(a),27+i*6+2*sin(a*2.6),46+17*cos(a))
   g.rotation.set(.12*cos(a),a-PI/2,.26*sin(a*2),'YXZ')
  })
 }
}
function beachedHull(site){
 const scene=shoreScene(site,'Shipwreck',42,7,14,1050)
 const {body,angle}=scene,{tube,mesh,triangle}=shipyard()
 const wood=0x72553d,dark=0x392f28,salt=0xb9a585
 const rib=(x,h,s)=>[x,-4+h*22+.002*x*x,s*(3+10*h)*Math.sqrt(max(.01,1-(x/42)**2))]
 for(let i=0;i<=20;i++){
  const x=-40+i*4
  for(const s of [-1,1]){
   const top=.84+.13*sin(i*12.9+s)-(s>0&&i>5&&i<14?.39:0)
   tube(rib(x,0,s),rib(x,top,s),.65,dark)
   for(let j=0;j<9;j++){
    if(i===20||j/10>top||j>4&&sin(i*3.61+j*2)> .71)continue
    const plank=(u,f)=>{const p=rib(u,f,s);p[2]+=s*.66;return p}
    const a=plank(x,j*.1),b=plank(x+4,j*.1),c=plank(x+4,j*.1+.092),d=plank(x,j*.1+.092)
    const tint=[wood,0x80624a,0x695949,0x826e56,0x574636][(Math.floor(i/4)+3*j)%5]
    triangle(a,b,c,tint);triangle(a,c,d,tint)
   }
  }
  if(i%3===0)tube(rib(x,.49,-1),rib(x,.49,1),.61,wood)
 }
 tube([-8,0,0],[6,36,0],1.29,wood)
 tube([0,23,-1],[20,15,-1],.81,salt)
 tube([6,36,0],[-39,15,0],.16,dark)
 tube([6,36,0],[35,8,0],.16,dark)
 // Snapped rail, a length of slack rigging and low-water weed.
 for(let i=0;i<20;i++){
  const x=-40+i*4
  if(i<5||i>14)tube(rib(x,.87,1),rib(x+4,.87,1),.48,salt)
  const cord=f=>[-35+41*f,16+20*f-7*sin(PI*f),4-4*f]
  tube(cord(i/20),cord((i+1)/20),.13,0xb5a37d)
  if(i%3)for(let j=0;j<4;j++){
   const p=rib(x+.73*j,.35+.08*cos(i*3),1)
   p[2]+=.87
   tube(p,[p[0]+.37*sin(i),p[1]-2-3*cos(j*7)**2,p[2]+.45],.32,j%2?0x54592a:0x394928,4)
  }
 }
 for(let r=0;r<7;r++)tube([-8+r*.12,6+r*.38,0],[-7.86+r*.12,6.39+r*.38,0],1.51,0xae9874,10)
 const hull=mesh();hull.rotation.set(.27,0,-.13)
 hull.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 timber;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n timber=position;')
  shader.fragmentShader='uniform sampler2D grain;varying vec3 timber;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 st=vec2(timber.x+timber.z,timber.y+.08*sin(timber.x*.37))/256.;
   vec2 fibres=texture2D(grain,st*vec2(.64,8.)).rg;
   float wet=1.-smoothstep(.6,7.,timber.y+fibres.g*1.37);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.067,.028),wet*.71);
   diffuseColor.rgb*=(.47+.97*fibres.x)*(1.-.58*smoothstep(.69,.91,fibres.y));
  `)
 }
 body.add(hull)
 obstacle([body.position.x,body.position.z],-angle,84,28)
}
function fishingBear(site){
 const scene=shoreScene(site,'Fishing bear',21,6,18,860),bear=shoreAnimal(false)
 const {body}=scene,fish=salmon(),ring=ripples(body)
 const {torso,head,end}=bear.userData.bearJoints[0]
 bear.count=bear.userData.bearJoints[1].torso
 const m=new T.Matrix4()
 for(let i=0;i<torso;i++)bear.setMatrixAt(i,m.makeScale(0,0,0))
 bear.position.set(-13,-4.1,0);body.add(bear,fish)
 const rest=bear.instanceMatrix.array.slice()
 bear.frustumCulled=false;fish.scale.setScalar(1.42)
 scene.animate=(clock=t)=>{
  const a=clock%8,jump=max(0,1-((a-3.78)/.75)**2)
  const swipe=smooth(2.8,3.68,a)-smooth(3.74,4.06,a)
  const lean=smooth(2,3.8,a)-smooth(4.38,6.3,a)
  bear.rotation.set(0,-.19,-.025+.031*sin(clock*2.2)-.1*lean)
  for(let i=head;i<bear.count;i++){
   m.fromArray(rest,i*16)
   if(i<end)m.elements[13]-=lean*1.29
   if(i>=end+9){
    const f=(i-end-8)/3
    m.elements[12]+=f*(3*swipe+3*lean)
    m.elements[13]+=f*9*swipe
    m.elements[14]+=f*2.4*lean
   }
   bear.setMatrixAt(i,m)
  }
  bear.instanceMatrix.needsUpdate=true
  fish.position.set(12+10*(a-3.78),-1.64+7.6*jump,10.2)
  fish.rotation.z=PI-.91*(a-3.78)*2
  fish.visible=jump>0
  ring(10,9,(a-3.96)/1.4,12)
 }
}
// Find low open banks off the sailing line. Do not cut a cove into the coast.
function coastalFinds(){
 const goals=[[-5100,7650,true],[-5500,6200,false],[1100,300,true],[2570,-7000,false],[0,-4000,true]]
 for(const [x,z,wreck] of goals){
  let best=1750,site
  for(const [a,b] of shores){
   const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
   if(len<(wreck?86:46)||a[1]+b[1]>74)continue
   const u=Math.round((a[0]+b[0])/2),v=Math.round((a[2]+b[2])/2),d=Math.hypot(x-u,z-v)
   if(d>=best||apronDistance(u,v)<650||dry(u+dz/len*25,v-dx/len*25))continue
   if(coastScenes.some(p=>Math.hypot(u-p.origin.x,v-p.origin.z)<340)||haulouts.some(p=>Math.hypot(u-p.x,v-p.z)<290))continue
   if(sailings.some(trip=>trip.points.some(([px,pz],i)=>{
    if(!i)return false
    const [ax,az]=trip.points[i-1],x=px-ax,z=pz-az
    const f=max(0,min(1,((u-ax)*x+(v-az)*z)/(x*x+z*z||1)))
    return Math.hypot(u-ax-f*x,v-az-f*z)<280
   })))continue
   best=d;site=[u,v]
  }
  if(site)(wreck?beachedHull:fishingBear)(site)
 }
}
// A shared broad light field keeps shade aligned across the bank and sea.
const cloudField=`
 float cloudCover(vec2 world,float seconds){
  vec2 q=world-vec2(23.,-11.)*seconds;
  float fold=sin(q.y*.0034+sin(q.x*.0015)*1.7);
  return smoothstep(-.22,.57,.53*fold+.42*sin(q.x*.0023+q.y*.0016)+.18*cos(q.x*.006-q.y*.004));
 }
`
// Depth-tested curtains sample the moving air in world space, so ridges
// occlude distant rain and a nearer bank can pass in front of a headland.
function airLayers(){
 const group=new T.Group()
 const mat=new T.ShaderMaterial({uniforms:{...weather,foreground:{value:1},grain:{value:grain}},transparent:true,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 p;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:bankGLSL+`varying vec3 p;uniform sampler2D grain;uniform float weatherTime,mistLevel,rainfall,foreground;uniform vec3 haze;
   void main(){
    vec2 q=p.xz-vec2(31.,-13.)*weatherTime;
    vec2 cell=(q+vec2(p.y*.36,-p.y*.22))/256.;
    vec2 cloud=texture2D(grain,cell/395.).rg;
    float curl=texture2D(grain,cell/113.+cloud*.0042).b;
    float height=p.y+18.*(curl-.5);
    float bank=(1.-smoothstep(2.,26.+123.*cloud.r,height))*smoothstep(.29,.71,.74*cloud.g+.26*curl);
    float storm=smoothstep(.32,.72,.78*cloud.r+.22*curl);
    float streak=texture2D(grain,cell/vec2(17.,22.)+weatherTime*.001).g;
    float sheet=storm*(.56+.44*streak)*smoothstep(-45.,64.,p.y)*(1.-smoothstep(290.,620.,p.y));
    float field=fogBank(p.xz,weatherTime);
    float drift=field*(1.-smoothstep(14.,67.+108.*cloud.r,height));
    float opacity=foreground*mistLevel*(.38*bank+.58*drift)+rainfall*.41*sheet;
    // Dissolve before the layer intersects the sea or ends above the camera.
    // Keep the fade broad even when the camera is almost at water level.
    float feather=smoothstep(0.,62.+42.*cloud.g,p.y)*(1.-smoothstep(490.,630.,p.y));
    gl_FragColor=vec4(haze*(1.14-.58*rainfall+.11*curl),opacity*feather);
    #include <colorspace_fragment>
   }`})
 for(const range of [285,626,1140]){
  const curtain=new T.Mesh(new T.CylinderGeometry(range,range,655,48,1,true),mat)
  curtain.position.y=312;group.add(curtain)
 }
 S.add(group);return group
}
