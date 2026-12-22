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
    p*=size*(1.-spark*.48);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    float scale=400.*projectionMatrix[1][1]*size/max(1.,-eye.z);
    gl_PointSize=clamp(mix(4.+f*10.,.35,spark)*scale,1.,100.);
    float fade=smoothstep(0.,.13,f)*(1.-smoothstep(.23,1.,f));
    ink=vec4(mix(vec3(.84,.85,.83)*(1.-.64*night),vec3(1.,.52,.14),spark),
     fade*mix(.1,.91,spark)*(1.-.6*rainfall)*(1.-smoothstep(720.,1560.,-eye.z)));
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
    `+(seal?`// Scattered pigmented rosettes follow the curved flank. The
    // angular seam runs along the belly, hidden against the ledge.
    vec2 cell=vec2(furPos.z,3.23*atan(furPos.x,furPos.y-2.77))*.91+peltSeed;
    cell+=vec2(hair-.5,speck-.5)*.15;
    vec3 pattern=texture2D(grain,(floor(cell)+.5)/256.).rgb;
    float radius=.045+pattern.z*.24;
    float dist=length(fract(cell)-.5-(pattern.xy-.5)*.54);
    float spot=1.-smoothstep(radius*.48,radius+.095,dist);
    float halo=1.-smoothstep(.0,.086,abs(radius+.04-dist));
    float fade=smoothstep(-10.,-6.,furPos.z)*smoothstep(.05,.43,pattern.y);
    diffuseColor.rgb*=1.+fade*(.33*halo-.69*spot);`:''))
  }
  pup.add(new T.Mesh(geo,mat))
  const wires=shipyard()
  const mask=figure(add=>{

   for(const s of [-1,1]){
    add(s*.63,-.34,-3.55,.82,.7,.73,seal?0xcac0ac:0xb19777)
    add(s*.23,.11,-4.03,.335,.29,.34,0x282526,-s*.38)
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
     wires.tube(mid,[s*(2.75+v*1.46),b-.52+.33*sin(l*8),-4.86+v*1.9],.015,0xe0d7c6,4)
    }
    wires.tube([0,-.91,-4.01],[s*1.26,-.79,-3.63],.053,0x2f2320)
   }
  })
  mask.geometry=photoSphere;face.add(mask,wires.mesh())
  const jaw=figure(add=>{
   add(0,-.25,-1.62,1.12,.47,.96,seal?0xb6ada0:0x917158)
   add(0,.02,-1.59,1.03,.32,.93,0x322023)
   add(0,.19,-1.58,.68,.16,.75,0x9c585a)
  })
  jaw.geometry=photoSphere;jaw.position.set(0,-.77,-1.61);face.add(jaw)
  const eyes=[]
  for(const s of [-1,1]){
   const eye=figure(add=>{
    add(0,0,0,.41,.435,.36,0x342923)
    add(0,.01,-.07,.389,.384,.36,0x0d1115)
    add(.086,.15,-.394,.085,.077,.043,0xfff8de)
   })
   eye.geometry=photoSphere;eye.position.set(s*1.64,.42,-2.24);face.add(eye);eyes.push(eye)
  }
  const fins=[]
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
   pup.add(rear)
  }
  const root=new V(0,H,Z),bind=new T.Matrix4().makeTranslation(0,-H,-Z)
  const tempo=.76+.29*cos(3.78*j+.84),phase=j*2.73+.82
  updates.push(seconds=>{
   const a=seconds*tempo+phase
   const itch=max(0,sin(.83*a))**14
   // Neighbours turn towards one another, then settle in sequence.
   const social=smooth(0,1,sin(seconds*.56-.28*j))**3
   const stretch=max(0,cos(.49*a+2.7))**8
   const look=smooth(-.83,.88,sin(a*.94))-.5
   const yawn=k>1?max(0,cos((seconds-3.18)*.68))**12:0
   const rest=max(0,sin(a*.74))**6
   face.position.copy(root)
   face.position.y+=.21*sin(a*1.48)+.46*yawn-.49*rest
   face.rotation.set(.13*sin(a*1.41)+.06+.23*yawn-.13*rest,look*.99-yaw*.48,.085*cos(a*1.25)+.19*itch,'YXZ')
   face.rotation.y+=social*(j%2?.39:-.39)
   face.position.y+=stretch*.52
   pup.rotation.z=.067*stretch-.049*itch
   fins[1].rotation.x=-.36*stretch
   jaw.rotation.x=-.07-(seal?.34:.57)*yawn
   for(const eye of eyes)eye.scale.y=1-.95*max(max(0,cos(a*1.61))**140,.79*yawn)
   face.updateMatrix();neckPose.multiplyMatrices(face.matrix,bind)
   breath.value=.118*sin(a*2)
   pup.position.z=shift+.34*itch
   fins[0].rotation.x=itch*(.92+.21*sin(16*a))
   fins[0].rotation.y=-itch*.5
   fins[1].rotation.y=-.18+.1*sin(a*.9)
  })
 })
}
function ferryDetails(){
 for(const s of [-1,1]){
  for(const z of [-9,1]){
   box(s*21,41.72,z,4.3,1.4,8.7,steel)
   roundPart(s*21,43.75,z,2.08,8.4,white,'z')
   for(const d of [-2.7,2.7])roundPart(s*21,43.75,z+d,2.16,.39,navy,'z')
  }
  for(let i=0;i<4;i++)box(s*24,41.14,-17+i*6,.47,.12,4,0xf2c352)
  for(const z of [-96,96])box(s*17,15.12,z,.42,.1,17,0xffdf77)
 }
}
function airframe(body){
 const decal=(w,h,paint)=>{
  const c=document.createElement('canvas');c.width=512;c.height=h===w?512:112
  paint(c.getContext('2d'))
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide}))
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
    float wave=sin(dot(instanceMatrix[3].xz,vec2(.046,.023))-weatherTime*2.1);
    transformed.xz+=transpose(mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))*gustDir*(.02+.085*breeze)*max(position.y,0.)*wave;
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
 for(let i=4;i<group.length&&n<14;i+=15){
  const [x,y,z,h,young]=group[i]
  if(young||y<14||y>105||h<24)continue
  yard??=shipyard()
  const {tube}=yard,a=x*.17+z*.03,r=min(2.3,h*.027)
  const foot=[x,y-1,z],bark=0x685344
  for(let j=0;j<5;j++){
   const b=a+j*2.4
   tube([x,y+3,z],[x+8*cos(b),y-2,z+8*sin(b)],r*.46,bark,5)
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
   const top=[x+4,y+h*.58,z+2]
   tube(foot,top,r,0x847568)
   for(let j=0;j<6;j++){
    const k=.38+j*.117
    tube([x+4*k,y+h*.58*k,z+2*k],[x+4+8*sin(j*3),y+h*.58*k+4,z+2+9*cos(j*3)],r*.31,0x948878,4)
   }
  }else{
   tube([x,y+1,z],[x+21*sin(a),y-3,z+21*cos(a)],r,bark)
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
 if(seal)tidalLip(shore,yard)
 const bluff=yard.mesh()
 const shadows=Array.from({length:5},()=>new T.Vector4(0,0,0,0))
 if(seal){
  actor.heads.forEach(({u,k,shift,yaw},j)=>shadows[j].set(u,shift,yaw,k))
 }else{
  const eye=actor.body.worldToLocal(C.position.clone())
  const yaw=Math.atan2(eye.x,eye.z)-.51
  for(const [i,x] of [7,-15].entries())shadows[i].set(x*cos(yaw),-x*sin(yaw),yaw+PI/2,i?1.12:1.93)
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
function tidalLip(shore,yard){
 const water=shipyard()
 let seed=1977
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 for(const [x,z,r] of [[-14,-11,4.5],[9,-12,3.3],[23,-9,2.13]]){
  const edge=[]
  for(let i=0;i<30;i++){
   const a=i*PI/15,q=r*(1+.15*sin(a*3.7)+.13*sin(a*6.1))
   const u=x+q*cos(a),v=z+.52*q*sin(a)
   edge.push([u,5.47,v])
   const k=.42+.55*rand()
   yard.tube([u,4.55,v],[u,5.35+k*.48,v],k,i%4?0x525249:0x63584b,6)
  }
  for(let i=0;i<edge.length;i++)water.triangle([x,5.47,z],edge[i],edge[(i+1)%edge.length],0x5b8984)
 }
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
 const pools=water.mesh()
 pools.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain};shader.uniforms.surge=weather.weatherTime
  shader.vertexShader='varying vec2 pool;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pool=position.xz;')
  shader.fragmentShader='varying vec2 pool;uniform sampler2D grain;uniform float surge;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 st=pool*vec2(.013,.042);
   float sparkle=texture2D(grain,st+surge*.003).r;
   outgoingLight*=.56+.9*sparkle+smoothstep(.65,.86,sparkle)*1.46;
   #include <opaque_fragment>
  `)
 }
 shore.add(pools)
}
// Warm local spill is confined to the camp's existing batches. It does
// not add another light to the rest of the islands.
function firelight(mesh){
 const mat=mesh.material,original=mat.onBeforeCompile
 mat.customProgramCacheKey=()=> 'firelight'+(mesh.isInstancedMesh?'people':mesh.geometry.type)
 mat.onBeforeCompile=shader=>{
  original.call(mat,shader)
  shader.uniforms.hearthTime=weather.weatherTime;shader.uniforms.afterDark=weather.night
  shader.vertexShader='varying vec3 campsite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   #ifdef USE_INSTANCING
    campsite=(instanceMatrix*vec4(position,1.)).xyz;
   #else
    campsite=position;
   #endif
  `)
  shader.fragmentShader='uniform float hearthTime,afterDark;varying vec3 campsite;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float warmth=1.-smoothstep(1.1,20.,length(campsite-vec3(0.,5.1,6.)));
   float glow=.88+.14*sin(hearthTime*11.)+.09*cos(hearthTime*17.9)+.11*sin(hearthTime*3.6);
   outgoingLight+=vec3(1.,.35,.075)*(.34+diffuseColor.rgb)*glow*warmth*warmth*(.48+afterDark*1.63);
   #include <opaque_fragment>
  `)
 }
}
function campKit({tube,tier,triangle}){
 for(const s of [-1,1]){
  const x=s*17
  for(const j of [-1,1]){
   tube([x+j*5,2,5.18],[x,11,5.18],.13,0xefce91)
   tube([x+j*12.7,1.55,8.6],[x+j*13.1,3,9.13],.2,0x715637)
   tube([x+j*9.9,2.15,-12.8],[x+j*9.9,2.15,5],.38,0x423a34)
   for(let m=0;m<3;m++){
    const v=-10.6+5.56*m
    tube([x+j*10,2,v],[x,14,v],.115,0xe4b974)
   }
  }
  tube([x-9.92,2.09,5.1],[x+9.92,2.09,5.1],.26,0x3e342c)
  triangle([x-4.23,2.49,5.21],[x,10.6,5.22],[x-1.36,3.2,5.94],0xb16c32)
 }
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
// A small camera-facing plume, sampled in hearth coordinates so its
// tongues of fire stay rooted among the logs from either direction.
function campFlames(index){
 const mat=new T.ShaderMaterial({
  uniforms:{grain:{value:grain},time:weather.weatherTime,wind:weather.breeze,seed:{value:index}},
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec2 v;
   void main(){
    v=uv;
    vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
    eye.xy+=vec2(position.x,position.y+4.05);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`varying vec2 v;uniform sampler2D grain;uniform float time,wind,seed;
   void main(){
    float t=time+seed*4.78;
    vec2 p=vec2(v.x*2.-1.,v.y);
    vec2 uv=p*vec2(.014,.029)-vec2(0.,t*.036);
    vec2 flicker=texture2D(grain,uv).rg-.5;
    float curl=texture2D(grain,uv*2.67+flicker*.003).b-.5;
    float y=p.y;
    float x=p.x-.38*y*wind+y*(.17*sin(y*6.-t*4.)+.43*flicker.x)+.08*curl;
    float edge=abs(x)*1.65+y+.43*flicker.y+.28*curl+.042*sin(21.*x+t*6.);
    float alpha=(1.-smoothstep(.63,.84,edge))*smoothstep(.01,.09,y)*(1.-smoothstep(.82,.97,y));
    vec3 color=mix(vec3(1.,.23,.04),vec3(1.,.78,.12),1.-smoothstep(.21,.75,edge));
    color=mix(color,vec3(1.,.97,.72),1.-smoothstep(.19,.34,edge));
    gl_FragColor=vec4(color,alpha);
   }`
 })
 const flame=new T.Mesh(new T.PlaneGeometry(9.4,8.1),mat)
 flame.renderOrder=1
 return flame
}
