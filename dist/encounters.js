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
  for(const side of [-1,1])add(-1.91,.13,side*.72,1.12,.88,.72,0x987452)
  add(.52,.12,1.12,.91,.54,.54,brown,.43)

 })
 const head=figure(add=>{
  add(0,0,0,1.58,1.42,1.49,cream)
  for(const s of [-1,1]){
   add(1.39*s,.31,.35,.38,.39,.31,brown)
   add(.69*s,.24,1.22,.252,.221,.222,0x211812)
   add(.69*s-.05,.327,1.421,.054,.046,.044,white)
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
 // A broad flattened tail lies along the mother's flank beneath the feet.
 const paddle=shipyard()
 let ring
 for(let j=0;j<=15;j++){
  const u=j/15,w=(.73-.39*u)*Math.sqrt(1-u**8)
  const next=Array.from({length:12},(_,l)=>{
   const a=l*PI/6
   return [-3.25*u,-.33*u+.16*sin(u*PI*2)+.63*w*cos(a),1.62*u+w*sin(a)]
  })
  if(ring)paddle.bridge(ring,next,j<4?0x886148:j<10?0x73503b:0x553a2b)
  ring=next
 }
 const tail=paddle.mesh()
 tail.position.set(-2.42,-.08,.24)
 pup.add(tail)
 const feet=[-1,1].map(side=>{
  const foot=figure(add=>{
   add(-.55,.25,0,.94,.49,.53,0x90684c,-.31)
   add(-1.27,.71,0,.79,.34,.55,0x5b3c2d,-.68)
   for(let j=-2;j<=2;j++)add(-1.72-.05*j*side,1.14+.05*j*side-.05*j*j,j*.204,.34,.177,.144,0x4a3023,-.78)
  })
  foot.material=pelt
  foot.position.set(-2.05,.12,side*.74)
  pup.add(foot)
  return foot
 })
 const eye=new T.Matrix4()
 scene.pup=pup;pup.visible=false
 // A ribbed scallop occasionally replaces the usual sea urchin.
 const shell=scene.shell=figure(add=>{
  add(0,.41,0,1.38,1.05,.32,0xe5a674)
  for(let i=-7;i<=7;i++){
   const a=i*.145
   add(.88*sin(a),.95*cos(a)-.41,.16,.205,1.08,.23,i%2?0xd78964:0xffdda9,-a)
  }
  add(0,-.61,0,.74,.31,.4,0xb76546)
 })
 shell.visible=false;scene.body.add(shell)
 scene.cradle=(clock,lift=0)=>{
  if(shell.visible){
   shell.position.set(1.08+1.21*lift,4.95+.85*lift,.24+.43*lift)
   shell.rotation.set(-.33,.1,.12*sin(clock*1.6))
  }
  pup.position.set(-.92+.88*lift,5.03+.09*sin(clock*2)+.71*lift,.78+.27*lift)
  tail.rotation.set(.1*cos(clock*1.26),.08*sin(clock*1.35),-.075*cos(clock*1.66))
  feet.forEach((foot,i)=>{
   const kick=sin(clock*2.7+i*2.3)
   foot.rotation.set(0,(i?1:-1)*.21,(i?.18:-.29)+.12*kick+.14*max(0,sin(clock*.97))**8*kick)
  })
  pup.rotation.z=.07+.045*sin(clock*2.4)+.17*lift
  head.rotation.set(.11*sin(clock*1.68),.39*sin(clock*.91),.14*cos(clock*1.72))
  const blink=1-.91*max(0,sin(clock*1.64))**122
  for(const index of [2,3,6,7]){
   head.getMatrixAt(index,eye)
   eye.elements[5]=(index%2?.046:.221)*blink
   eye.elements[13]=.24+(index%2?.087:0)*blink
   head.setMatrixAt(index,eye)
  }
  head.instanceMatrix.needsUpdate=true
 }
 scene.family=enabled=>{
  pup.visible=enabled
  shell.visible=!enabled&&Math.random()<.26
  const m=scene.body.children[0],i=scene.paws[0],matrix=new T.Matrix4()
  m.getMatrixAt(i,matrix);matrix.elements[13]=enabled||shell.visible?1:4.48
  m.setMatrixAt(i,matrix);m.instanceMatrix.needsUpdate=true
 }
}
// A steep stoop levels off just as the feet meet the wave crest.
function fishingPass(age){
 const dive=smooth(-2.55,-.06,age),up=smooth(.04,2.93,age)
 const low=dive*(1-up)
 const pitch=-.71*smooth(-2.5,-1,age)*(1-smooth(-.72,-.06,age))+
  .54*smooth(-.04,.54,age)*(1-smooth(1.43,2.94,age))
 const effort=smooth(-.41,.09,age)*(1-smooth(1.57,2.7,age))
 const flare=smooth(-.47,-.05,age)*(1-smooth(.24,.64,age))
 return {low,pitch,effort,flare}
}
function eagleCatch(bird){
 bird.kind="Bald eagle";bird.eye=0
 const catchGroup=new T.Group(),fish=salmon(),feet=shipyard()
 for(const side of [-1,1]){
  feet.tube([side*.57,-.75,.31],[side*.79,-2.01,-.54],.166,0xd7a328)
  for(const d of [-.28,0,.28]){
   const u=side*.79+d,v=d?-1.12:-1.35
   feet.tube([side*.79,-2.01,-.54],[u,-2.2,v],.106,0xeab438)
   feet.tube([u,-2.2,v],[u,-2.47,v-.05],.081,0x392c22)
   feet.tube([u,-2.47,v-.05],[u,-2.72,v+.17],.055,0x211e1c)
  }
  feet.tube([side*.79,-2.01,-.54],[side*.81,-2.29,-.03],.119,0xdf9b21)
  feet.tube([side*.81,-2.29,-.03],[side*.81,-2.67,-.24],.075,0x251f1e)
 }
 fish.position.set(0,-2.31,-.66)
 catchGroup.add(feet.mesh(),fish);bird.body.add(catchGroup);catchGroup.visible=false
 bird.materials.push(fish.material,catchGroup.children[0].material)
 const ring=ripples(S)
 bird.fish=fish;bird.talons=catchGroup
 let spray
 bird.hunt=(clock,q,lift)=>{
  const age=(clock+6)%33-11,{low,pitch,effort,flare}=fishingPass(age)
  const p=bird.body.position,weight=low*(1-lift)
  const lead=.19*age*Math.exp(-age*age*.66)*(1-lift)
  p.x+=(sin(q+lead)-sin(q))*bird.radius
  p.z+=(cos(q+lead)-cos(q))*bird.radius
  p.y+=(seaLevel(p.x,p.z,clock)+3.73-p.y)*weight
  bird.body.rotation.y+=lead
  bird.body.rotation.x=bird.body.rotation.x*(1-weight)+pitch*(1-lift)
  bird.body.rotation.z*=1-weight
  bird.effort=effort*(1-lift);bird.flare=flare*(1-lift)
  catchGroup.visible=age> -1.35&&age<10&&!lift
  catchGroup.scale.setScalar(smooth(-1.35,-.19,age)*(1-smooth(8,10,age)))
  fish.visible=age>=0
  fish.rotation.z=.23*sin(clock*12)
  const impact=q-age*.28
  const X=bird.a+sin(impact)*bird.radius,Z=bird.c+cos(impact)*bird.radius
  ring(X,Z,lift?-1:age/1.39,12)
  if(!lift&&age>=0&&age<.94&&bird.body.visible){
   if(!spray){
    spray=bird.spray=breachSpray('Bald eagle')
    spray.scale.set(.21,.34,.24)
   }
   spray.visible=true
   spray.position.set(X,.35,Z)
   spray.rotation.y=impact-PI/2
   spray.material.uniforms.age.value=age/.94
  }else if(spray)spray.visible=false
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
  add(0,5.5,.08,.47,.634,.466,0xb68161)
  portraitParts(add,0,6.34,.14,1,0xb68161,0x382526,1)
  add(0,6.45,-.28,.873,.867,.611,0x382526)
  add(0,4.11,.883,.063,1.54,.083,0x354248)
  for(const s of [-1,1]){
   add(.65*s,.16,.23,.557,.151,.95,0x14171b)
   add(s*.65,1,.05,.494,.267,.651,0x22262a)
   add(.55*s,4.95,.69,.28,.092,.12,0xffe29b)
   add(.73*s,3.5,1.99,.183,.214,.288,0x324656)
  }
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
function beachedHull(site,variant){
 const scene=shoreScene(site,'Shipwreck',44,11,14,1050)
 const {body,angle}=scene,{tube,mesh,triangle,bridge,cap,tier}=shipyard()
 const wood=0x95704d,dark=0x45332a,salt=0xd8c8a4,rope=0xb59866,iron=0x293738
 const paint=[0x398888,0x59738c,0x984d39][variant]
 const rib=(x,h,s)=>[x,-4+h*22+.002*x*x,s*(3+10*h)*Math.sqrt(max(.01,1-(x/42)**2))]
 const rail=(i,s)=>.88+.065*sin(i*1.6+s+variant)-(s>0&&i>5&&i<14?.39+.12*cos(i*2):0)
 function line(a,b,sag,r,c,n=10){
  let p=a
  for(let j=1;j<=n;j++){
   const f=j/n,q=a.map((v,k)=>v+(b[k]-v)*f)
   q[1]-=4*f*(1-f)*sag
   tube(p,q,r,c,5);p=q
  }
 }
 function hoop(x,y,z,r,w,c,n=16){
  const p=i=>[x+r*cos(i*2*PI/n),y+r*sin(i*2*PI/n),z]
  for(let i=0;i<n;i++)tube(p(i),p(i+1),w,typeof c==='number'?c:c(i),6)
 }
 // Split strakes have a top face, inner skin and exposed end grain.
 for(let i=0;i<=20;i++){
  const x=-40+i*4
  for(const s of [-1,1]){
   const top=rail(i,s)
   tube(rib(x,0,s),rib(x,top,s),.7,dark)
   if(i===20)continue
   if(i<5||i>=14||s<0)tube(rib(x,top,s),rib(x+4,rail(i+1,s),s),.56,salt)
   for(let j=0;j<9;j++){
    const broken=j>3&&sin(i*3.61+j*2+variant)>.72
    if(j/10>top||broken&&i%2)continue
    const edge=(u,h)=>{
     const p=rib(u,h,s),q=rib(u,h+.092,s)
     if(broken&&u>x){p[0]-=1.6;q[0]-=.4}
     return [p,q,[q[0],q[1],q[2]+s*.81],[p[0],p[1],p[2]+s*.81]]
    }
    const a=edge(x,j*.1),b=edge(x+4,j*.1)
    const tint=[wood,0x80624a,0x695949,0xac8966,0x634b38][(Math.floor(i/4)+3*j)%5]
    bridge(a,b,j===7?paint:j===8?salt:tint);cap(a,dark);cap(b,broken?salt:dark)
    if(s>0&&j>=4&&i%2===0){
     const p=rib(x+.44,j*.1+.045,s)
     tube(p,[p[0],p[1],p[2]+.99],.155,iron,5)
    }
   }
  }
  if(i%2===0)tube(rib(x,.49,-1),rib(x,.49,1),.64,wood)
 }
 // The deck opens onto the bilge around a collapsed hatch.
 for(let j=-4;j<=4;j++){
  const w=35-j*j*.8
  const row=(a,b,c)=>tier(7.6,.68,(b-a)/2,j*1.75-.83,j*1.75+.83,c,0,(a+b)/2)
  row(-w,abs(j)<3?-11:w,j%2?wood:0xb08a62)
  if(abs(j)<3)row(7+sin(j*8)*3,w,wood)
 }
 tube([-40,1,0],[40,1,0],1.1,dark)
 tube([-20,8.6,7],[13,4,11],.63,salt)
 tube([1,1,9],[18,12,7],.58,wood)
 for(let j=0;j<5;j++)tube([-2+j*2,6+j,8],[0+j*2,7+j,4],.33,dark)
 // Two old fishing boats and a dismasted wooden coaster.
 if(variant!==1){
  const roof=variant===2?18:22
  for(let j=0;j<5;j++)tier(8.3+j*1.31,1.24,8,-5,5,j===3?paint:salt,0,-21)
  for(let x=-29;x<=-13;x+=4)for(let s of [-1,1]){
   if(variant===2&&s>0&&x===-21)continue
   tube([x,14,s*5],[x+.54,roof,s*5],.36,wood,4)
   if(x< -13&&s<0)tier(14.83,roof-15,1.95,-5.1,-4.9,0x203439,0,x+2)
  }
  tier(roof,.65,9,-6,6,paint,0,-20.5)
  for(let j=0;j<7;j++)if(variant===0||j%3)tier(roof+.68,.4,1.25,-6,6,salt,0,-28+j*2.5)
  tube([-26,roof+1,-2],[-27,roof+5,-2],1.12,iron,10)
  tube([-27,roof+5,-2],[-27.1,roof+5.4,-2],1.44,dark,10)
  hoop(-24,17,5.68,2.41,.54,i=>i%4?0xc45630:salt)
  hoop(-16,11.7,5.12,1.18,.24,rope)
  tube([-16,11.7,5],[-16,11.7,5.15],1.08,iron,12)
 }else{
  for(let s of [-1,1])tube([-27,8,s*4],[-30,22,s*4],.59,wood)
  tube([-30,22,-5],[-30,22,5],.81,wood)
  line([-30,22,4],[-2,11,7],5,.25,rope)
  tube([-31,9,-4],[18,12,10],1.45,wood,9)
 }
 // Tapered broken spar, split crown, lashings and slack stays.
 const tip=variant===2?[22,24,2]:variant===1?[-3,34,0]:[6,36,0]
 const mast=f=>[-8+(tip[0]+8)*f,tip[1]*f,tip[2]*f]
 for(let j=0;j<6;j++)tube(mast(j/6),mast((j+1)/6),1.4-.11*j,wood,10)
 for(let j=-1;j<=1;j++)tube([tip[0]+j*.54,tip[1]-.5,tip[2]],[tip[0]+1+j*.91,tip[1]+2+j,tip[2]],.29,0xc59e70,4)
 for(const h of [.32,.74,.94])for(let j=0;j<3;j++)tube(mast(h+j*.012),mast(h+j*.012+.009),1.59-h*.68,rope,9)
 const boom=mast(.74)
 tube(boom,[29,13,1],.76,wood)
 line(tip,[29,13,1],3,.16,dark)
 line(tip,[-39,15,-2],4,.15,dark)
 line(tip,[35,15,5],6,.14,rope)
 line(boom,[-16,9,9],6,.19,rope)
 for(let j=0;j<3;j++)line(rib(20,.83,1),rib(32,.84,1),7+j*.7,.17,rope)
 // Tangled weed and pale barnacle colonies at the high-water mark.
 for(let i=0;i<44;i++){
  const x=-37+i*1.68,p=rib(x,.36+.08*cos(i*3),1)
  p[2]+=1
  if(i%3)tube(p,[x+.6*sin(i),p[1]-2-3*cos(i*7)**2,p[2]+.45],.29,i%2?0x757134:0x415126,4)
  if(i%4===0)for(let j=0;j<7;j++){
   const a=[x+.8*sin(j*7),p[1]+.63*cos(j*5),p[2]-.35]
   tube(a,[a[0],a[1]+.15,a[2]+.54],.14+.13*(j%3),j%2?salt:0x948871,5)
  }
 }
 const hull=mesh();hull.rotation.set(.23,0,variant===1 ? .072 : -.11)
 hull.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 timber;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n timber=position;')
  shader.fragmentShader='uniform sampler2D grain;varying vec3 timber;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 st=vec2(timber.x+timber.z,timber.y+.08*sin(timber.x*.37))/256.;
   vec2 fibres=texture2D(grain,st*vec2(.64,8.)).rg;
   float wet=1.-smoothstep(.6,7.,timber.y+fibres.g*1.37);
   float worn=smoothstep(.51,.76,texture2D(grain,st*vec2(2.,3.)).b*.7+fibres.g*.3);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.16,.09),worn*.62);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.067,.028),wet*.65);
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
 bear.position.set(-13,-4.98,0);body.add(bear,fish)
 const rest=bear.instanceMatrix.array.slice()
 bear.frustumCulled=false;fish.scale.setScalar(1.42)
 scene.animate=(clock=t)=>{
  const a=clock%8,jump=max(0,1-((a-3.78)/.75)**2)
  const swipe=smooth(2.8,3.68,a)-smooth(3.74,4.06,a)
  const lean=smooth(2,3.8,a)-smooth(4.38,6.3,a)
  const bite=smooth(4.12,4.56,a)*(1-smooth(6.51,7.1,a))*max(0,sin(12*a))
  const dip=lean*1.29+bite*.74
  bear.rotation.set(0,-.19,-.025+.031*sin(clock*2.2)-.1*lean)
  for(let i=head;i<bear.count;i++){
   m.fromArray(rest,i*16)
   if(i<end)m.elements[13]-=dip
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
  const caught=smooth(3.53,3.94,a),eaten=smooth(4.73,6.86,a)
  fish.position.lerp(new V(23.95,13.38-dip,3.97).applyQuaternion(bear.quaternion).add(bear.position),caught)
  fish.rotation.set(0,caught*.64,fish.rotation.z*(1-caught)+caught*(.17*sin(14*a)-.42*eaten))
  fish.scale.setScalar(1.42*(1-eaten))
  fish.visible=a>3.03&&a<6.86
  scene.catchFish=fish;scene.caughtFish=caught>.96&&eaten<.72
  ring(10,9,(a-3.96)/1.4,12)
 }
}
// Find low open banks off the sailing line. Do not cut a cove into the coast.
function coastalFinds(){
 const goals=[[-5100,7650,true],[-5500,6200,false],[1100,300,true],[2570,-7000,false],[0,-4000,true]]
 let variant=0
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
  if(site&&wreck)beachedHull(site,variant++)
  else if(site)fishingBear(site)
 }
}
// A shared broad light field keeps shade aligned across the bank and sea.
const cloudField=`
 float cloudCover(vec2 world,float seconds){
  // Slow banks and a thinner, faster trailing layer. All passes use the
  // same world coordinates so a clearing travels across the shoreline.
  vec2 q=world-vec2(28.,-13.)*seconds;
  float fold=sin(q.y*.0034+sin(q.x*.0015)*1.7);
  float curl=sin(q.x*.006-q.y*.004+1.2*fold);
  float fringe=sin(.014*q.x+.008*q.y+2.3*curl-.093*seconds);
  float mass=.48*fold+.39*sin(q.x*.0023+q.y*.0016)+.23*curl+.1*fringe;
  return smoothstep(-.31,.54,mass);
 }
 vec3 patchLight(float shade,float night,float rain,float mist,float dusk){
  float sun=(1.-night)*(1.-.68*rain)*(1.-.76*mist);
  vec3 warm=vec3(1.12,1.09,1.04)+vec3(.09,.027,0.)*dusk;
  return mix(vec3(1.),mix(warm,vec3(.60,.68,.79),shade),sun);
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
  fragmentShader:bankGLSL+`varying vec3 p;uniform sampler2D grain;uniform float weatherTime,mistLevel,rainfall,foreground,sheetLight;uniform vec3 haze,lightDir;
   void main(){
    vec2 q=p.xz-vec2(31.,-13.)*weatherTime;
    vec2 cell=(q+vec2(p.y*.36,-p.y*.22))/256.;
    vec2 cloud=texture2D(grain,cell/395.).rg;
    float curl=texture2D(grain,cell/113.+cloud*.0042).b;
    float height=p.y+32.*(curl-.5)+9.*sin(.012*q.x+.007*q.y);
    float bank=(1.-smoothstep(2.,26.+123.*cloud.r,height))*smoothstep(.29,.71,.74*cloud.g+.26*curl);
    float storm=smoothstep(.32,.72,.78*cloud.r+.22*curl);
    float streak=texture2D(grain,cell/vec2(17.,22.)+weatherTime*.001).g;
    float thread=texture2D(grain,vec2((q.x+.63*q.y+.42*p.y)*.00011,.38+weatherTime*.0006)).g;
    float sheet=storm*(.27+.41*streak+.58*thread)*smoothstep(-45.,64.,p.y)*(1.-smoothstep(290.,620.,p.y));
    float field=fogBank(p.xz,weatherTime);
    float drift=field*(1.-smoothstep(14.,67.+108.*cloud.r,height));
    float ribbon=field*exp(-abs(height-29.)*.048)*smoothstep(.25,.68,curl);
    float range=length(p.xz-cameraPosition.xz);
    float farBank=smoothstep(380.,1080.,range);
    float stratus=field*smoothstep(.28,.69,curl)*exp(-abs(height-92.-96.*cloud.g)*.024);
    float opacity=foreground*mistLevel*(.34*bank+.49*drift+.34*ribbon+.41*stratus*farBank);
    // Separate distant showers with clear shafts between the curtains.
    float shower=smoothstep(.24,.71,.68*field+.32*storm);
    opacity+=rainfall*sheet*mix(.21,.18+.64*shower,farBank);
    // Dissolve before the layer intersects the sea or ends above the camera.
    // Keep the fade broad even when the camera is almost at water level.
    float feather=smoothstep(0.,34.+48.*cloud.g,p.y)*(1.-smoothstep(490.,630.,p.y));
    float sunward=max(0.,dot(normalize(p-cameraPosition),lightDir));
    vec3 air=haze*(1.1-.66*rainfall+.11*curl+.46*sheetLight);
    air+=vec3(.48,.46,.41)*pow(sunward,8.)*(1.-shower)*farBank;
    gl_FragColor=vec4(air,min(.88,opacity)*feather);
    #include <colorspace_fragment>
   }`})
 for(const range of [285,626,1140]){
  const curtain=new T.Mesh(new T.CylinderGeometry(range,range,655,48,1,true),mat)
  curtain.position.y=312;group.add(curtain)
 }
 S.add(group);return group
}
