// Shoreline encounters. Build one reusable set, then choose banks per voyage.
function shoreDiscoveries(){
 const scenes=[]
 function scene(kind,r,eye,range){
  const body=new T.Group()
  body.visible=false;S.add(body)
  const actor={kind,body,r,eye,range,origin:new V(),regional:true,discovery:true}
  scenes.push(actor);coastScenes.push(actor)
  return actor
 }
 const bird=scene('Great blue heron',7.7,5.8,675)
 const seal=scene('Curious harbour seal',5.7,2.1,735)
 seal.species='Harbour seals'
 buildHeron(bird);buildSwimmingSeal(seal)
 return scenes
}
function buildHeron(actor){
 const {body}=actor,ash=0x738799,blue=0x475c73,ink=0x243343,ivory=0xe9e5d6,neck=0xb0a798
 // Low, uneven tide-washed cobbles with dark wet bases.
 const stones=figure(add=>{
  for(let i=0;i<56;i++){
   const a=i*2.4,x=sin(a)*(3+i*.21),z=-6-abs(cos(a))*(3+i*.14)
   const r=(1.15+.61*sin(i*4.3))*(1-i*.012)
   const shade=[0x504e49,0x575655,0x443f3b,0x62605c,0x555448][i%5]
   add(x,-.18,z,r*1.4,r*.65,r,shade,.25*cos(i),.27*sin(i))
   add(x,-.39,z,r*1.55,r*.57,r*1.14,0x303632,.19*cos(i))
   for(let k=0;k<4;k++)add(x+r*.53*sin(k+i),r*.54-.21,z+r*.3*cos(k),.12,.071,.105,k%2?0x898474:0x736f65)
  }
 })
 body.add(stones)
 const legs=shipyard(),chest=new T.Group(),head=new T.Group()
 for(const s of [-1,1]){
  const knee=[s*.59,2.55,.86+s*.7],foot=[s*.61,-1.85,.09+s*1.08]
  legs.tube([s*.53,5.8,0],knee,.14,0x6b674b)
  legs.tube(knee,foot,.092,0x80754b)
  legs.tube([s*.53,5.8,0],[s*.57,4.61,.33+s*.29],.33,0x935437)
 }
 body.add(legs.mesh(),chest)
 chest.position.set(0,5.9,0)
 chest.add(figure(add=>{
  add(0,.16,-.51,1.23,1.39,3,ash,0,.19)
  add(0,.63,1.32,.94,1.19,1.37,neck)
  for(const s of [-1,1]){
   add(.88*s,.25,-.56,.54,1.12,2.72,blue,0,.18)
   // Scalloped coverts over long, dark flight feathers.
   for(let row=0;row<3;row++)for(let j=0;j<9;j++){
    const f=j/8,h=1.04-1.64*f
    const x=.91+.5*sin(f*PI)-.075*row
    add(s*x,h+.09*row,-2.08+.97*row+f*.6,.15,.18,1.98-.56*row-.31*f,
     row===0?0x2e4257:row===1?0x546c83:0x70879c,0,.22+.12*f)
   }
   add(.97*s,.59,1.1,.29,.47,.63,0x945239,0,.38)
   for(let i=0;i<10;i++){
    const d=i/10
    add(s*(.08+.71*d),-.23+.34*d,2.49-.54*d,.066,1.29-.42*d+.13*cos(i*4),.094,i%3?ivory:ash,s*.19,.27)
   }
  }
 }))
 const bill=shipyard()
 // Slender swept-back head plumes and a dark culmen.
 bill.tube([0,.13,.96],[0,-.21,4.23],.037,0x845422)

 for(const s of [-1,1]){
  bill.triangle([0,.13,.96],[s*.29,-.08,1],[0,-.21,4.26],0xe99e24)
  bill.triangle([0,-.36,.97],[s*.29,-.08,1],[0,-.21,4.26],0xf7bc39)
  bill.tube([s*.28,-.08,1],[0,-.21,4.22],.024,0x804a24)
  for(let j=0;j<12;j++){
   const plume=u=>[s*(.37-.23*u),.29+.18*sin(u*PI)-.58*u*u,-.49-u*(2.95+.35*s)]
   bill.tube(plume(j/12),plume((j+1)/12),.094-.006*j,ink,5)
  }
 }
 head.add(bill.mesh(),figure(add=>{
  add(0,0,0,.69,.61,1.32,ivory)
  for(const s of [-1,1]){
   add(s*.47,.22,-.36,.26,.24,1.09,ink,0,.03)
   add(s*.58,.045,.59,.113,.156,.501,0xab9756,0,.11)
   add(s*.643,.09,.31,.135,.194,.214,ink)
   add(s*.66,.09,.31,.129,.176,.189,0xf5c041)
   add(s*.748,.11,.34,.05,.102,.09,0x131516)
   add(s*.79,.17,.37,.022,.03,.03,white)
  }
 }))
 chest.add(head)
 // Sweep a tapered neck along an S curve, which straightens for the strike.
 const spine=new T.CubicBezierCurve3(new V(0,.51,1.29),new V(),new V(),new V())
 // One continuous skin around the curve keeps the throat smooth when extended.
 const n=36,sides=24,skin=new T.BufferGeometry(),indices=[],colors=[]
 const pos=new T.BufferAttribute(new Float32Array(n*sides*3),3)
 for(let j=0;j<n;j++)for(let k=0;k<sides;k++){
  const i=j*sides+k,next=j*sides+(k+1)%sides
  if(j)indices.push(i-sides,next-sides,i,i,next-sides,next)
  const stripe=Math.min(k,sides-k)
  const tint=stripe===2&&j%5<3&&j<27?0x384356:stripe<3?ivory:stripe<6?0xb9aa99:0x938779
  colors.push(...new T.Color(tint).toArray())
 }
 skin.setIndex(indices);skin.setAttribute('position',pos)
 skin.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const collar=new T.Mesh(skin,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 collar.frustumCulled=false;chest.add(collar)
 const p=new V(),tangent=new V()
 const fish=figure(add=>{
  add(0,0,0,.74,.17,.14,0xb0c8c6)
  for(const s of [-1,1])add(-.72,s*.12,0,.23,.091,.07,blue,s*-.48)
  add(.49,.06,.12,.05,.05,.037,ink)
 })
 head.add(fish);fish.position.set(0,-.21,3.34)
 actor.animate=(clock=t)=>{
  const f=clock%13
  const coil=smooth(.4,2.94,f)*(1-smooth(3.24,3.51,f))+.56*smooth(7,9,f)*(1-smooth(10,12.9,f))
  const dip=smooth(3.24,3.52,f)*(1-smooth(3.59,4.23,f))
  const swallow=smooth(5.4,5.74,f)*(1-smooth(5.95,6.45,f))
  chest.rotation.y=1.08+.21*sin(clock*.74)
  chest.rotation.x=.09+.31*dip
  spine.v1.set(0,3.05-3*dip,4.37)
  spine.v2.set(0,3.68-4.15*dip-.32*coil,-1.73-.42*coil+5.33*dip)
  spine.v3.set(0,5.07-.85*coil+.23*sin(1.58*clock)-7.34*dip+.61*swallow,2.18-1.13*coil+2.57*dip)
  head.position.copy(spine.v3);head.rotation.x=.18+.32*coil+.67*dip-.88*swallow
  head.rotation.y=.22*sin(1.53*clock)*(1-dip)*(1-.9*coil)
  fish.visible=f>3.56&&f<5.89
  fish.rotation.z=.37*sin(f*23);fish.position.z=3.34-2.3*swallow
  fish.scale.setScalar(1-smooth(5.66,5.89,f))
  for(let j=0;j<n;j++){
   const u=j/(n-1),r=.77-.39*smooth(.02,.77,u)
   spine.getPoint(u,p);spine.getTangent(u,tangent)
   for(let k=0;k<sides;k++){
    const a=2*PI*k/sides,h=r*cos(a)
    pos.setXYZ(j*sides+k,r*sin(a),p.y-h*tangent.z,p.z+h*tangent.y)
   }
  }
  pos.needsUpdate=true;skin.computeVertexNormals()
 }
}
function buildSwimmingSeal(actor){
 const head=new T.Group()
 actor.body.add(head)
 const whiskers=shipyard()
 const eyes=[],nose=[],face=figure((add,count)=>{
  add(0,-2.68,-1,2.51,3.24,2.78,0x504a46)
  add(0,0,0,2.3,2.14,2.56,0x776b60)
  add(0,-1.23,2.11,1.38,.68,1.05,0xb7aba0)
  for(const s of [-1,1]){
   add(s*.65,-.61,2.22,.96,.74,1,0xc8bca8)
   add(s*.27,-.16,3,.39,.31,.38,0x302d2a,s*.26)
   nose.push(count())
   add(s*.25,-.1,3.33,.097,.15,.07,0x111419,s*.43)
   eyes.push(count())
   add(s*1.27,.33,1.95,.52,.474,.41,0x47362a)
   add(s*1.29,.34,2.05,.445,.412,.42,0x091019)
   add(s*1.21,.49,2.42,.081,.068,.062,white)
   add(s*1.32,.14,2.39,.132,.032,.032,0x648090)
   for(let j=0;j<9;j++){
    const dx=(j%3-1)*.215,dy=(Math.floor(j/3)-1)*.143
    add(s*(.65+dx),-.61+dy,2.22+Math.sqrt(1-(dx/.96)**2-(dy/.74)**2),.047,.042,.033,0x59493c)
   }
   for(let j=0;j<12;j++){
    const root=[s*(.55+(j%4)*.17),-.64+.14*sin(j*5),3.1]
    const length=1.82+.34*sin(j*5.13+s)
    let prev=root
    for(let k=1;k<=5;k++){
     const f=k/5
     const next=[root[0]+s*length*f,root[1]+(.05*j-.2)*f-.45*f*f,3.1+.52*sin(f*2.56)+.24*f*cos(j)]
     whiskers.tube(prev,next,.018-.00265*k,j%2?0xdad3ba:0xadab99,4);prev=next
    }
   }
  }
 })
 // The reflected camera looks up through the submerged neck. Clip
 // each instance after applying the animated head pose and wave lift.
 const mirrorLine=actor.body.userData.mirrorLine={value:-1e5}
 const pelt=new T.MeshPhongMaterial({shininess:39,specular:0x454446})
 pelt.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.uniforms.mirrorLine=mirrorLine
  shader.vertexShader='varying float sealHeight;varying vec3 skinUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   skinUV=position;
   sealHeight=(modelMatrix*instanceMatrix*vec4(transformed,1.)).y;
  `)
  shader.fragmentShader='uniform float mirrorLine;varying float sealHeight;varying vec3 skinUV;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   if(sealHeight<mirrorLine)discard;
   #include <color_fragment>
   if(diffuseColor.r>.046 && diffuseColor.r<.27){
    vec2 uv=skinUV.xy*.034+skinUV.z*.013;
    float fleck=texture2D(grain,uv).g;
    float fur=texture2D(grain,uv*vec2(7.,13.)).b;
    diffuseColor.rgb*=(.83+.32*fur)*(1.-.48*smoothstep(.59,.83,fleck));
    diffuseColor.rgb*=.65+.35*smoothstep(-.64,.32,skinUV.y);
   }
  `)
 }
 face.material=pelt
 const whisk=whiskers.mesh()
 whisk.layers.set(1) // Fine whiskers stay out of the lower-resolution reflection.
 head.add(face,whisk)
 const original=face.instanceMatrix.array.slice(),blinkPose=new T.Matrix4()
 const ring=ripples(actor.body)
 actor.react=(distance,blast)=>{
  const p=actor.body.position
  // A hunting pod can clear the water even when the player sits still.
  const predator=distance<2300&&pod.some(o=>o.kind==='orca'&&o.body.visible&&
   Math.hypot(o.body.position.x-p.x,o.body.position.z-p.z)<370)
  const alarm=predator||distance<140||distance<220+min(250,abs(speed)*9)&&abs(speed)>8
  if(actor.reactionAt===undefined&&(alarm||blast&&distance<670))actor.reactionAt=t+.16+distance/1800
  const age=t-(actor.reactionAt??Infinity)
  if(age>7&&alarm)actor.reactionAt=t-7
  else if(age>13)actor.reactionAt=undefined
  actor.away=age>.32&&(age<9.5||alarm)
 }
 actor.animate=(clock=t)=>{
  const f=clock%12,peek=smooth(.3,2.4,f)*(1-smooth(8.2,10.3,f))
  const p=actor.body.position
  const blink=1-.96*max(0,cos(clock*1.46))**104
  for(const i of eyes)for(let j=i;j<i+4;j++){
   blinkPose.fromArray(original,j*16)
   blinkPose.elements[5]*=blink
   blinkPose.elements[13]=.34+(blinkPose.elements[13]-.34)*blink
   face.setMatrixAt(j,blinkPose)
  }
  const inhale=peek*max(0,sin(2.36*clock))**4
  whisk.rotation.x=.034*peek*sin(clock*22)*max(0,cos(clock*2.36))**6
  for(const i of nose){
   blinkPose.fromArray(original,i*16)
   blinkPose.elements[0]*=.7+.72*inhale
   blinkPose.elements[5]*=.85+.25*inhale
   face.setMatrixAt(i,blinkPose)
  }
  face.instanceMatrix.needsUpdate=true
  const age=clock-(actor.reactionAt??Infinity)
  const dive=smooth(0,1.07,age)*(1-smooth(8.3,10.1,age))
  ring(0,0,age<8?(age-.22)/2.34:(age-9.24)/2.1,13)
  head.position.y=.11+1.87*peek+.23*sin(2.51*clock)-10*dive
  head.visible=dive<.8
  head.rotation.set(-.11-.16*peek+.064*cos(1.93*clock)+.67*sin(PI*dive),
   angleDiff(Math.atan2(x-p.x,z-p.z)-actor.body.rotation.y)+.71*(smooth(-.84,.84,sin(.74*clock))-.5),
   .27*sin(1.72*clock)*peek,'YXZ')
 }
}
// Select spots looking out towards navigable water, spread across the route.
function placeDiscoveries(list){
 const line=mission?route:sailings[4].points
 const slots=[]
 for(let i=1;i<line.length;i++){
  const [a,b]=line[i-1],[c,d]=line[i],steps=Math.ceil(Math.hypot(c-a,d-b)/460)
  for(let j=1;j<=steps;j++)slots.push([a+(c-a)*j/steps,b+(d-b)*j/steps])
 }
 const picks=[]
 for(const [a,b] of shores){
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
  if(len<40)continue
  const u=(a[0]+b[0])/2,v=(a[2]+b[2])/2,nx=dz/len,nz=-dx/len
  if(apronDistance(u,v)<360||line.some((p,j)=>(j===0||j===line.length-1)&&Math.hypot(u-p[0],v-p[1])<710))continue
  const index=slots.findIndex(([x,z])=>{
   const h=x-u,k=z-v,d=h*h+k*k
   return d<760**2&&d>215**2&&h*nx+k*nz>Math.sqrt(d)*.38
  })
  if(index<0||dry(u+nx*50,v+nz*50)||dry(u+nx*180,v+nz*180))continue
  if(coastScenes.some(s=>!s.discovery&&!s.local&&Math.hypot(s.origin.x-u,s.origin.z-v)<170))continue
  picks.push({u,v,nx,nz,index})
 }
 picks.sort((a,b)=>a.index-b.index)
 const used=[]
 const order=[...list]
 if(Math.random()<.5)order.reverse()
 for(const [i,scene] of order.entries()){
  const depth=scene.kind==='Great blue heron'?41:115
  const clear=picks.filter(({u,v,nx,nz,index})=>{
   const a=u+depth*nx,b=v+depth*nz
   const [x,z]=slots[index]
   const aim=new V(a,scene.eye,b)
   return !dry(a,b)&&!hitsPier(a,b,0)&&
    clearTerrain(new V(x,45,z),aim)&&clearTerrain(new V(a+nx*310,45,b+nz*310),aim)
  })
  let best,score=-Infinity
  for(const p of clear){
   const gap=used.reduce((n,q)=>min(n,Math.hypot(p.u-q.u,p.v-q.v)),2000)
   const clearance=min(Math.hypot(line[0][0]-p.u,line[0][1]-p.v),Math.hypot(line.at(-1)[0]-p.u,line.at(-1)[1]-p.v))
   const rank=min(1600,gap)/530+smooth(820,1780,clearance)*.66-abs(p.index-(picks.at(-1).index*(i+.5)/order.length))/slots.length+Math.random()*.22
   if(rank>score){score=rank;best=p}
  }
  scene.disabled=!best
  scene.body.visible=scene.nearby=false
  if(!best)continue
  used.push(best)
  const {u,v,nx,nz}=best
  scene.angle=scene.body.rotation.y=Math.atan2(nx,nz)
  scene.origin.set(u+nx*depth,0,v+nz*depth)
  scene.body.position.copy(scene.origin)
 }
}

// Reuse a single patch of rising bubbles and fleeing herring. The pod
// scheduler admits at most one humpback encounter at a time.
function makeBubbleNet(){
 const group=new T.Group()
 const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,5,3),
  new T.MeshBasicMaterial({color:0xa5c9c9,transparent:true,opacity:.41,depthWrite:false}),580)
 const fish=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshPhongMaterial({color:0xc2d9d8,shininess:56}),36)
 const pose=new T.Matrix4(),scale=new V()
 bubbles.frustumCulled=fish.frustumCulled=false
 bubbles.layers.set(1)
 group.add(bubbles,fish);group.visible=false;S.add(group)
 const seeds=Array.from({length:bubbles.count},(_,i)=>{
  const a=2*PI*i/bubbles.count
  return [cos(a),sin(a),4*sin(5*a)+2*cos(13*a)+7*sin(i*2.39),.13+.27*(.5+.5*cos(i*74))]
 })
 function animate(age){
  group.visible=age>0&&age<9.5
  if(!group.visible)return
  const form=smooth(0,3.9,age),fade=1-smooth(5.5,9.5,age)
  const spread=30+14*form+8*(1-fade)
  bubbles.count=Math.floor(seeds.length*form)
  for(let j=0;j<bubbles.count;j++){
   const [a,b,d,r]=seeds[j],u=(age*.83+j*.617)%1
   const radius=spread+d+u*3
   const k=fade*r*sin(PI*u)*1.85
   pose.makeScale(k*1.62,k*.72,k*1.62).setPosition(a*radius,.46+.26*sin(3*age+d),b*radius)
   bubbles.setMatrixAt(j,pose)
  }
  bubbles.instanceMatrix.needsUpdate=true
  const panic=smooth(3.4,5.28,age)
  for(let i=0;i<fish.count;i++){
   const u=(age*(.74+.17*cos(33*i))+i*.418)%1,angle=i*2.4+age*.27
   const r=8+panic*24+15*u+5*cos(i*1.7)
   const h=(2+panic*8+2*cos(i*21))*sin(PI*u)-1
   const k=fade*smooth(.9,2.2,age)*smooth(-.8,.2,h)
   pose.makeRotationFromEuler(new T.Euler(-.89*cos(PI*u),angle,.27*sin(i),'YXZ'))
   pose.scale(scale.set(.29*k,.52*k,1.69*k)).setPosition(sin(angle)*r,h,cos(angle)*r)
   fish.setMatrixAt(i,pose)
  }
  fish.instanceMatrix.needsUpdate=true
 }
 return {group,animate}
}
function feedPose(entry,age,portrait=false){
 const {body,heading,u,v,net}=entry
 const rise=smooth(3.59,5.16,age),fall=smooth(5.3,7.54,age)
 const reach=rise-fall
 const travel=-19+14*rise+21*fall-35*smooth(10.5,12.8,age)
 body.position.x=u+travel*sin(heading);body.position.z=v-travel*cos(heading)
 body.position.y=-4-3.8*(1-rise)+17*reach-3*fall+3*smooth(8,10,age)-29*(1-smooth(0,1.1,age))-(portrait?32*smooth(10,12.7,age):0)
 body.rotation.set(.13+.97*reach,-heading,.22*reach*sin(age*2),'YXZ')
 net.animate(age)
}
