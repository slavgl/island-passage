const handheld=matchMedia('(pointer:coarse)').matches
const T=THREE,$=id=>document.getElementById(id),V=T.Vector3, S=new T.Scene(),gl=$('sea').getContext('webgl2',{antialias:!handheld}),R=gl?new T.WebGLRenderer({canvas:$('sea'),context:gl}):null,C=new T.PerspectiveCamera(49,1,2,34000)
const {sin,cos,PI,abs,min,max}=Math
function resize(){if(!R){$('sea').width=innerWidth;$('sea').height=innerHeight;return}R.setPixelRatio(min(devicePixelRatio,handheld?1.25:1.6));R.setSize(innerWidth,innerHeight,false);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()}
resize()
S.background=new T.Color(0xb7e8ef);S.fog=new T.FogExp2(0xb7e8ef,.000127)
const ambient=new T.HemisphereLight(0xfff8ec,0xbaddf5,1.76);S.add(ambient)
let sun=new T.DirectionalLight(0xffebc9,2.1);sun.position.set(-7,10,4);S.add(sun)
let seed=37;function rand(){return (seed=seed*16807%2147483647)/2147483647}
// Local axes follow the departure lane. Grade the terminal apron without
// moving any of the coastline's horizontal coordinates.
const swartz=[-4490,11950],channel=[-3980,10680]
const bayAngle=Math.atan2(channel[0]-swartz[0],swartz[1]-channel[1])
function bayPoint(u,v){
 return [swartz[0]+u*cos(bayAngle)-v*sin(bayAngle),swartz[1]+u*sin(bayAngle)+v*cos(bayAngle)]
}
function apronDistance(x,z){
 let dx=x-swartz[0],dz=z-swartz[1]
 let u=dx*cos(bayAngle)+dz*sin(bayAngle),v=dz*cos(bayAngle)-dx*sin(bayAngle)
 return max(abs(u+40)-510,abs(v-680)-495)
}
let pos=[],col=[],trees=[],lots=[],shoreLots=[]
// The forest has an independent seed so changing its density leaves
// terrain heights, buildings and other seeded scenery in place.
let forestSeed=217
function forestRand(){return (forestSeed=forestSeed*16807%2147483647)/2147483647}
// Use the terrain triangulation's boundary edges, including any extra
// collinear vertices. Only elevations change, never chart or collision X/Z.
const shores=[],surfaceTypes=[],villageGrass=[]
const smooth=(a,b,v)=>{let f=max(0,min(1,(v-a)/(b-a)));return f*f*(3-2*f)}
// Local metres, east / south. Final legs define the berth axes.
const outbound=[swartz,channel,[-4120,9770]]
const islands=[...outbound,[-3540,7460],[-2520,5900],[-240,3820],[720,1780]]
const north=[...islands,[730,-1100],[630,-3060]]
const pass=[...north,[-320,-5360],[-270,-6280],[270,-7000],[920,-6890],[1680,-6520],[2570,-6410],[2970,-7160],[3090,-7860]]
// Timetable seconds in the accelerated game. The timed targets include
// normal yields, manoeuvring, harbour speed limits and securing lines.
// traffic is the expected difference between clear and traffic test runs.
const sailings=[
 {name:'Fulford Harbour',schedule:{standard:165,challenging:140,traffic:84},island:'Salt Spring Island',points:[...outbound,[-5480,6450],[-6230,5440],[-7010,4510],[-7320,3910]]},
 {name:'Otter Bay',schedule:{standard:175,challenging:150,traffic:57},island:'Pender Island',points:[...islands,[1480,720],[2250,330],[2960,330]]},
 {name:'Village Bay',schedule:{standard:230,challenging:200,traffic:71},island:'Mayne Island',points:[...north,[365,-4250],[610,-5010],[1680,-4960]]},
 {name:'Sturdies Bay',schedule:{standard:315,challenging:275,traffic:71},island:'Galiano Island',points:[...pass,[3780,-8520],[3750,-9040],[2710,-8530]]},
 {name:'Tsawwassen',schedule:{standard:405,challenging:350,traffic:86},island:'Strait of Georgia',fast:true,points:[...pass,[4170,-9930],[7950,-14100],[12300,-18600],[14900,-21400],[15970,-22940]]}
]
const rad=PI/180
const course=([a,b],[u,v])=>Math.atan2(u-a,b-v)
const angleDiff=a=>Math.atan2(sin(a),cos(a))
const departure=bayAngle
// Plan access roads in ramp coordinates. Only procedural elevations
// are graded. Coastline coordinates and the collision chart stay fixed.
const landings=sailings.map(({points,name},i)=>{
 const [a,b]=points.at(-1),angle=course(points.at(-2),points.at(-1))+PI
 const c=cos(angle),s=sin(angle)
 function local(x,z){return [(x-a)*c+(z-b)*s,(z-b)*c-(x-a)*s]}
 const centre=v=>i===0?-175*smooth(320,535,v)+78*smooth(620,960,v):
  i===4?-55*smooth(450,820,v):(i%2?1:-1)*78*smooth(405,815,v)
 return {a,b,name,centre,local,angle}
})
function landingDistance(x,z){
 let near=Infinity
 for(const {a,b,local,centre} of landings){
  if(abs(x-a)>1700||abs(z-b)>1700)continue
  const [u,v]=local(x,z)
  near=min(near,max(abs(u-centre(v)),140-v,v-715))
 }
 return near
}
function shapeIsland(vs,fs){
 const boundary=new Map(),neighbors=vs.map(()=>new Set())
 for(let [a,b,c] of fs)for(let [i,j] of [[a,b],[b,c],[c,a]]){
  neighbors[i].add(j);neighbors[j].add(i)
  let key=min(i,j)*vs.length+max(i,j)
  if(boundary.has(key))boundary.delete(key)
  else boundary.set(key,[i,j])
 }
 const rim=new Set([...boundary.values()].flat())
 // Estimate exposure from local relief and whether the coastline bends
 // inward. Blend over several edges so a beach spans a whole cove.
 let kind=vs.map(([x,y,z],i)=>{
  let grade=0
  for(let j of neighbors[i]){
   let [u,h,v]=vs[j]
   grade=max(grade,(h-y)/max(1,Math.hypot(u-x,v-z)))
  }
  let relief=1-smooth(.29,.68,grade)
  return .45*relief+.23+.24*sin(x/301+z/455)+.16*cos(z/186-x/262)
 })
 const incoming=new Map(),outgoing=new Map()
 for(let [i,j] of boundary.values()){incoming.set(j,i);outgoing.set(i,j)}
 for(let i of rim){
  let [a,,b]=vs[incoming.get(i)],[x,,z]=vs[i],[u,,v]=vs[outgoing.get(i)]
  let bend=((x-a)*(v-z)-(z-b)*(u-x))/max(1,Math.hypot(x-a,z-b)*Math.hypot(u-x,v-z))
  kind[i]-=.29*bend
 }
 for(let pass=0;pass<2;pass++){
  let next=kind.slice()
  for(let i of rim)next[i]=.54*kind[i]+.23*(kind[incoming.get(i)]+kind[outgoing.get(i)])
  kind=next
 }
 const points=vs.map(([x,y,z],i)=>{
  if(!rim.has(i)){
   let border=[...neighbors[i]].filter(j=>rim.has(j))
   if(border.length)kind[i]=border.reduce((s,j)=>s+kind[j],0)/border.length
  }
  let k=.4*smooth(.36,.79,kind[i])+.6*smooth(.74,.91,kind[i])
  let bluff=.5+.28*cos(x/235-z/189)+.22*sin(x/110+z/192)
  let ridge=.5+.25*sin(x/780+z/445)+.25*cos(x/395-z/680)
  let headland=smooth(.48,.91,ridge)*(1-smooth(.12,.51,k))
  let lip=.35+(5+35*bluff*bluff)*(1-smooth(.08,.63,k))+headland*(42+64*bluff)
  let height=rim.has(i)?lip:max(.5,y*(.82+.48*ridge)+(lip-10)*(1-smooth(10,155,y)))
  height=10+(height-10)*smooth(206,400,apronDistance(x,z))
  height=12+(height-12)*smooth(228,540,landingDistance(x,z))
  return [x,height,z,k]
 })
 for(let [i,j] of boundary.values())shores.push([points[i],points[j]])
 return points
}
function face(a,b,c,color,k=1){let q=new T.Color(color).multiplyScalar(k);for(let p of [a,b,c]){pos.push(p[0],p[1],p[2]);surfaceTypes.push(p[3])}for(let i=0;i<3;i++)col.push(q.r,q.g,q.b)}
for(let [original,fs] of land){
 let vs=shapeIsland(original,fs)
 for(let [i,j,k] of fs){
 let a=vs[i],b=vs[k],c=vs[j],h=(a[1]+b[1]+c[1])/3
 for(const p of [a,b,c])villageGrass.push(1-smooth(145,320,landingDistance(p[0],p[2])))
 face(a,b,c,h<15?0xb8aa85:h<37?0x819052:h>300?0x305d49:0x497547,.82+rand()*.22)
 if(h>15||apronDistance(a[0],a[2])<600){
  let area=abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))*.5
  let count=min(25,Math.floor(area/1460+rand()))
  for(let n=0;n<count;n++){
   let u=rand(),v=rand()
   if(u+v>1){u=1-u;v=1-v}
   let point=a.slice(0,3).map((q,l)=>q+u*(b[l]-q)+v*(c[l]-q))
   if(apronDistance(point[0],point[2])<12)continue
   if(point[1]>24&&point[1]<96&&n===0){
    const chance=rand()
    if(chance<(Math.hypot(point[0]+5000,point[2]-7300)<5000?.54:.223)){
     const normal=new V().subVectors(new V(...b),new V(...a)).cross(new V().subVectors(new V(...c),new V(...a))).normalize()
     if(chance<.138&&abs(normal.y)>.85){lots.push(point);continue}
     if(R&&point[1]<75&&abs(normal.y)>.91)shoreLots.push(point)
    }
   }
   if(point[1]>23||apronDistance(point[0],point[2])<520&&point[1]>=9){
    const h=27+rand()*52
    trees.push([...point,h])
    // Keep the root of every sapling on this exact triangle. A short
    // displacement toward a random corner follows even steep slopes.
    if(R&&forestRand()<.46){
     const q=[a,b,c][Math.floor(forestRand()*3)]
     const f=min(.78,(12+forestRand()*16)/max(1,Math.hypot(q[0]-point[0],q[2]-point[2])))
     const [x,y,z]=point.map((v,i)=>v+(q[i]-v)*f)
     if(y>19&&apronDistance(x,z)>12)trees.push([x,y,z,h*(.29+.39*forestRand()),true])
    }
   }
  }
 }
 }}
const wallStart=pos.length/3,cliffTiles=new Map()
// Split the vertical wall into fitted, fractured faces. The top lip and
// waterline still follow the source boundary; only the relief varies.
for(let [a,b] of shores){
 const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)||1
 const relief=min(1,(a[1]+b[1])/42,1-(a[3]+b[3])*.5)
 const key=Math.floor((a[0]+b[0])/7600)+','+Math.floor((a[2]+b[2])/7600)
 if(!cliffTiles.has(key))cliffTiles.set(key,[])
 const startIndex=pos.length/3
 const cuts=relief>.23?min(9,max(2,Math.ceil(len/33))):1
 let last
 for(let i=0;i<=cuts;i++){
  const f=i/cuts,u=a[0]+dx*f,v=a[2]+dz*f,h=a[1]+(b[1]-a[1])*f,k=a[3]+(b[3]-a[3])*f
  const bend=i&&i<cuts?relief*min(1,len/45):0
  const joint=sin(u*.16+v*.08)
  const point=(y,d)=>[u+dz/len*d*bend,y,v-dx/len*d*bend,k]
  const edge=cuts===1?[point(h,0),point(-6,0)]:[
   point(h,0),point(h*(.66+.11*joint),1.8+4*joint),
   point(h*(.48+.09*joint),-2.4+2*joint),point(h*.17,4+2*joint),point(-6,0)]
  if(last)for(let j=1;j<edge.length;j++){
   face(last[j-1],edge[j-1],edge[j],0x586044)
   face(last[j-1],edge[j],last[j],0x586044)
  }
  last=edge
 }
 const indices=cliffTiles.get(key)
 for(let i=startIndex;i<pos.length/3;i++)indices.push(i)
}
let geo=new T.BufferGeometry()
for(let [n,d] of [['position',pos],['color',col]])geo.setAttribute(n,new T.Float32BufferAttribute(d,3))
// Tileable noise shared by the shoreline and moving wave layers.
const pixels=new Uint8Array(256*256*4)
for(let i=0;i<pixels.length;i++)pixels[i]=rand()*256
const grain=new T.DataTexture(pixels,256,256)
grain.wrapS=grain.wrapT=T.RepeatWrapping
grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter
grain.generateMipmaps=grain.needsUpdate=true

const turfMask=new Float32Array(pos.length/3)
turfMask.set(villageGrass);villageGrass.length=0
geo.setAttribute('village',new T.BufferAttribute(turfMask,1))
geo.setAttribute('shoreType',new T.Float32BufferAttribute(surfaceTypes,1))
// Scene inputs: wind (knots), rain, fog, dusk and cloud cover.
const weatherPresets={
 morning:[6,0,.77,0,.53,0],
 storm:[29,1,0,0,.94,0],
 sunset:[4,0,0,1,.39,0],
 night:[5,0,0,0,0,1]
}
const weather={
 aurora:{value:0},rainbow:{value:0},
 haze:{value:S.fog.color},density:{value:.000127},breeze:{value:.3},
 night:{value:0},rainfall:{value:0},dusk:{value:0},clouds:{value:.3},lightDir:{value:new V()},
 gustDir:{value:new T.Vector2()},weatherTime:{value:0},rainTravel:{value:new T.Vector2()},mistLevel:{value:0}
}
// Angular tracks fixed in the sky once a shower begins. The voyage clock
// freezes in menus, so a photo or chart check cannot skip the display.
const meteors=Array.from({length:4},()=>new T.Vector4(0,0,0,0))
const trails=meteors.map(()=>new V())
let rainbowAt=-Infinity,homeHalos,shower,nightTime=0,nextShower=0
function resetSky(){
 rainbowAt=-Infinity;nightTime=0;nextShower=13+Math.random()*13;shower=null
 for(let m of meteors)m.w=0
}
function updateSky(dt){
 const bow=t-rainbowAt,breakAt=t%97
 weather.rainbow.value=max(smooth(1,6,bow)*smooth(0,12,33-bow)*conditions[3],
  .64*conditions[1]*smooth(20,31,breakAt)*(1-smooth(45,57,breakAt)))
 const glow=nightTime%112
 weather.aurora.value=smooth(5,19,glow)*(1-smooth(52,75,glow))
 if(!weather.night.value||opening)return
 if(sceneKey==='night'&&weather.night.value>.94&&logbook.started&&!secured)nightTime+=dt
 if(!shower&&nightTime>=nextShower&&mode!==1&&leg<goal&&!highlight?.danger&&sceneKey==='night'){
  let forward=C.getWorldDirection(new V()),az=Math.atan2(forward.x,-forward.z)
  let side=Math.random()<.5?1:-1
  shower={start:t,tracks:[]}
  for(let i=0;i<8;i++){
   let angle=az+side*(Math.random()*.22-.16),height=.14+Math.random()*.085
   let head=new V(sin(angle),height,-cos(angle)).normalize()
   let motion=new V(side*cos(angle),-.52-Math.random()*.5,side*sin(angle)).normalize()
   shower.tracks.push({head,motion,delay:i*.67+Math.random()*.33,life:.84+Math.random()*.6})
  }
  nextShower=nightTime+65+Math.random()*45
 }
 if(!shower)return
 for(let m of meteors)m.w=0
 let age=t-shower.start
 shower.tracks.forEach(({head,motion,delay,life},i)=>{
  let f=(age-delay)/life
  if(f<0||f>=1)return
  let p=meteors[i%4],tail=trails[i%4]
  tail.copy(motion).multiplyScalar(.15*f)
  p.set(head.x+tail.x,head.y+tail.y,head.z+tail.z,smooth(0,.15,f)*(1-smooth(.48,1,f)))
  tail.copy(motion).multiplyScalar(.063*smooth(0,.42,f))
 })
 if(age>6.6)shower=null
}
let windKnots=0,windAngle=0,leeway=0
// Blend the shared physical inputs so lighting, visibility and handling
// stay in sync. Interrupted transitions start from the displayed mixture.
const transitionSeconds=6
let sceneKey='sunset'
let conditions=weatherPresets[sceneKey],originWeather=conditions,transitionAge=transitionSeconds
function blendWeather(from,to,f){
 return from.map((value,i)=>value+(to[i]-value)*f)
}
function beginTransition(){
 if(sceneKey==='sunset'&&conditions[1]>.4)rainbowAt=t
 originWeather=conditions
 transitionAge=0
}
const air=new T.Color(),horizon=new T.Color(),direct=new T.Color()
function changeWeather(dt){
 let target=weatherPresets[sceneKey]
 transitionAge=min(transitionSeconds,transitionAge+dt)
 conditions=transitionAge===transitionSeconds?target:
  blendWeather(originWeather,target,smooth(0,transitionSeconds,transitionAge))
 let [wind,rain,fog,evening,cloud,night]=conditions
 weather.night.value=night
 if(homeHalos)homeHalos.visible=night>.001
 updateSky(dt)
 if(incident&&!incident.ship){
  let bank=smooth(0,5,t-incident.start)*smooth(0,6,incident.end-t)
  fog+=max(0,.72-fog)*bank
 }
 windKnots=wind*(1+.14*sin(.91*t)+.09*sin(2.2*t)+.055*sin(3.14*t))
 windAngle=1.12+.48*sin(.091*t)+.18*sin(.43*t)
 let gust=windKnots/32
 weather.breeze.value=gust;weather.gustDir.value.set(sin(windAngle),-cos(windAngle))
 weather.rainfall.value=rain;weather.dusk.value=evening;weather.clouds.value=cloud
 weather.mistLevel.value=fog;weather.weatherTime.value=t
 weather.lightDir.value.set(.44-evening*.79-night*.08,.57-evening*.465-fog*.49-night*.45,-1).normalize()
 // Keep the chart-like overhead view legible even above a fog bank.
 let opacity=mode===1?.000093:.000124+.000057*cloud+.00049*rain+.00122*fog*(1-.66*intro)
 S.fog.density=weather.density.value=opacity
 let storm=rain*.93+fog*.48
 horizon.setHex(0xc4e4ed).lerp(air.setHex(0x758995),storm).lerp(air.setHex(0xf6d6bc),fog*.55).lerp(air.setHex(0xffa16d),evening)
 S.fog.color.copy(horizon.lerp(air.setHex(0x254766),night))
 ambient.color.setHex(0xfff9ed).lerp(air.setHex(0xa6bdd0),storm).lerp(air.setHex(0xe4adc2),evening)
 ambient.groundColor.setHex(0x9fbace).lerp(air.setHex(0x635976),evening)
 ambient.intensity=1.65-.49*rain-.46*evening
 sun.color.setHex(0xffedce).lerp(direct.setHex(0xff9550),evening)
 sun.position.copy(weather.lightDir.value)
 sun.intensity=(2.26-1.94*rain-1.81*fog)*(1-.32*cloud)
 ambient.color.lerp(air.setHex(0x9abff9),night)
 ambient.groundColor.lerp(air.setHex(0x52688b),night)
 ambient.intensity-=.78*night
 sun.color.lerp(direct.setHex(0xb4d5ff),night)
 sun.intensity*=1-.72*night
 rainField.visible=rain>.01
 let label=document.querySelector('[data-scene='+sceneKey+']').textContent
 let tooltip=label+' · '+Math.round(windKnots)+' kn'
 if($('forecast').title!==tooltip)$('forecast').title=tooltip
}
const sky=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
 uniforms:{...weather,grain:{value:grain},meteors:{value:meteors},trails:{value:trails}},side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 skyDir;
 void main(){
  skyDir=position;
  vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=p.xyww;
 }`,
 fragmentShader:`varying vec3 skyDir;uniform sampler2D grain;
 uniform float rainfall,dusk,clouds,mistLevel,weatherTime,breeze,night,aurora,rainbow;
 uniform vec4 meteors[4];uniform vec3 trails[4];
 uniform vec3 lightDir,haze;
 void main(){
  vec3 dir=normalize(skyDir);
  float alt=max(0.,dir.y);
  float facing=max(0.,dot(dir,lightDir));
  vec3 top=mix(vec3(.072,.36,.69),vec3(.078,.092,.15),rainfall);
  top=mix(top,vec3(.135,.075,.24),dusk);
  vec3 color=mix(haze,top,1.-exp(-alt*4.5));
  vec3 glow=mix(vec3(1.,.88,.68),vec3(1.,.35,.072),dusk);
  color+=glow*(.5*pow(facing,13.)+.78*pow(facing,125.))*(1.-rainfall);
  // Two altitudes share the same grain texture. Rotate octaves
  // to break up the square noise grid and shear the high cloud layer.
  vec2 sky=dir.xz/(alt+.195);
  vec2 drift=vec2(.00048,.00018)*weatherTime;
  vec2 uv=sky*.009+cameraPosition.xz*.000003-drift;
  mat2 spin=mat2(.8,.6,-.6,.8);
  vec2 warp=texture2D(grain,spin*uv*.64).gb-.5;
  uv+=warp*.0024;
  vec2 mid=spin*uv*2.13;
  float bank=texture2D(grain,uv).r*.58+texture2D(grain,mid).g*.42;
  float curls=texture2D(grain,spin*mid*2.12).b*.67+texture2D(grain,mid*4.72).r*.23+texture2D(grain,spin*mid*10.1).g*.10;
  float mass=bank*.74+curls*.26;
  float threshold=.64-clouds*.39;
  float cover=smoothstep(threshold,threshold+.155,mass);
  vec2 high=spin*sky*vec2(.004,.023)-drift*.38;
  float veil=texture2D(grain,high+warp*.002).g;
  float wisps=smoothstep(.4,.85,veil*.64+.36*curls);
  vec2 edge=vec2(.0006,-.0011);
  float lit=texture2D(grain,uv+edge).r*.58+texture2D(grain,mid+spin*edge*2.13).g*.42;
  float contour=clamp(.53+1.85*(bank-lit)+.46*(curls-.5),0.,1.);
  float rim=4.*cover*(1.-cover);
  vec3 shade=mix(vec3(.29,.37,.49),vec3(.102,.048,.116),dusk);
  vec3 bright=mix(vec3(1.,.97,.89),vec3(1.,.36,.126),dusk);
  shade=mix(shade,vec3(.028,.045,.079),rainfall);
  bright=mix(bright,vec3(.29,.36,.42),rainfall);
  color=mix(color,bright,wisps*.31);
  vec3 lining=mix(shade,bright,contour*contour);
  lining+=glow*(.22+rim*.64)*pow(facing,21.)*(1.-rainfall);
  color=mix(color,lining,cover);
  float disc=1.-smoothstep(.019,.0215,length(dir-lightDir));
  color+=vec3(1.,.93,.59)*disc*1.7*(1.-.75*cover)*(1.-rainfall);
  color=mix(haze,color,smoothstep(.0,.108+.058*rainfall,alt)*(1.-.58*mistLevel));
  if(rainbow>.001){
   float radius=dot(dir,-lightDir);
   vec3 band=(vec3(.734,.744,.754)-radius)*125.;
   vec3 echo=(vec3(.603,.616,.629)-radius)*95.;
   color+=rainbow*smoothstep(.0,.13,alt)*(.24*exp(-band*band)+.057*exp(-echo*echo));
  }
  if(night>0.){
   vec2 cell=vec2(atan(dir.x,-dir.z),asin(clamp(dir.y,-1.,1.)))*71.;
   vec3 seed=fract(floor(cell).xyx*vec3(.1031,.1030,.0973));
   seed+=dot(seed,seed.yzx+33.33);
   seed=fract((seed.xxy+seed.yzz)*seed.zyx);
   float size=length(fract(cell)-.5-(seed.xy-.5)*.68);
   float pixel=min(.26,.5*length(fwidth(cell)));
   float star=(1.-smoothstep(.014,.107+pixel,size))*smoothstep(.72,1.,seed.z)*(.107/(.107+pixel));
   float r=length(dir-lightDir);
   vec3 dark=mix(vec3(.021,.067,.137),vec3(.001,.005,.023),smoothstep(0.,.39,alt));
   dark+=vec3(.62,.8,1.)*(star*smoothstep(.03,.22,alt)+.12*exp(-12.*r)+.36*exp(-66.*r));
   dark+=vec3(.95,.97,1.)*disc*(.78+.35*texture2D(grain,dir.xy*4.).g);
   for(int i=0;i<4;i++){
    if(meteors[i].w>0.){
     vec3 head=normalize(meteors[i].xyz);
     vec3 line=normalize(meteors[i].xyz-trails[i])-head;
     float f=clamp(dot(dir-head,line)/max(dot(line,line),.000001),0.,1.);
     float d=length(dir-normalize(head+line*f));
     float streak=(1.-smoothstep(.0001,.0014,d))+.15*exp(-410.*d);
     dark+=vec3(.69,.87,1.)*meteors[i].w*(streak*(1.-f)*(1.-f)+1.8*exp(-520.*length(dir-head)));
    }
   }
   if(aurora>.001&&dir.z<0.){
    float time=weatherTime*.17;
    float u=dir.x+.13*alt+.09*sin(dir.x*6.+time*.31);
    float edge=.143+.038*sin(7.*u+time)+.022*sin(23.*u-time)+.009*sin(56.*u+time);
    float h=alt-edge;
    vec2 rays=texture2D(grain,vec2(.27*u+.006*time,.23+.007*h)).rg;
    float veil=smoothstep(-.043,.014,h)*exp(-max(0.,h)*10.);
    vec3 tint=mix(vec3(.016,.41,.19),vec3(.235,.07,.39),smoothstep(.02,.19,h));
    dark+=tint*aurora*smoothstep(0.,.79,-dir.z)*veil*(.19+.85*rays.r*rays.g+.2*sin(u*83.+time));
   }
   color=mix(color,dark,night);
  }
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
 }`
}))
sky.frustumCulled=false;sky.renderOrder=5
if(R)S.add(sky)

// Depth-tested rain streaks surround the view. The mirrored water pass
// excludes them so streaks are never reflected into the sky.
function makeRain(){
 let geo=new T.BufferGeometry(),samples=[],seed=219
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<3700;i++){
  let a=random(),b=random(),c=random()
  samples.push(a,b,c,a,b,c)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(samples,3))
 let material=new T.ShaderMaterial({uniforms:weather,transparent:true,depthWrite:false,
  vertexShader:`uniform float rainfall,breeze; uniform vec2 gustDir,rainTravel;
   varying float alpha;
   void main(){
    float depth=12.+position.z*160.;
    float edge=mod(float(gl_VertexID),2.);
    vec3 velocity=mat3(viewMatrix)*vec3(gustDir.x*breeze*.56,-1.,gustDir.y*breeze*.56);
    vec2 flow=vec2(velocity.x,min(-.42,velocity.y));
    vec2 uv=fract(position.xy+rainTravel*(.29+.61*(1.-position.z)))-.5;
    vec2 extent=vec2(2.4,2.4*projectionMatrix[0][0]/projectionMatrix[1][1]);
    extent.y=max(extent.y,1.5);
    vec2 xy=uv*extent*depth+edge*flow*(1.1+position.z*1.8);
    gl_Position=projectionMatrix*vec4(xy,-depth,1.);
    alpha=rainfall*(.08+.20*(1.-position.z))*(1.-.68*edge);
   }`,
  fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.83,.91,1.,alpha);}`
 })
 let lines=new T.LineSegments(geo,material)
 lines.frustumCulled=false;lines.renderOrder=9
 return lines
}
const rainField=makeRain()
const dropVelocity=new V(),rainRotation=new T.Matrix3()
if(R)S.add(rainField)
else $('forecast').hidden=true


geo.computeVertexNormals()
// Bake a soft canopy mask in world space so shade follows the slopes.
const shadeSize=4096
const shade=R?new Uint8Array(shadeSize*shadeSize):null
const canopy=R?new T.DataTexture(shade,shadeSize,shadeSize,T.RedFormat):null
if(R){
 canopy.magFilter=T.LinearFilter;canopy.minFilter=T.LinearMipmapLinearFilter
 canopy.generateMipmaps=canopy.needsUpdate=true
}
function shadeGround(a,c,h){
 let u=(a+h*.13)/16+2048,v=(c-h*.08)/16+2048,r=h*.023+.5
 for(let j=Math.floor(v-r);j<v+r;j++)for(let i=Math.floor(u-r);i<u+r;i++){
  let dark=1-((i+.5-u)**2+(j+.5-v)**2)/(r*r)
  if(dark>0){
   let k=j*shadeSize+i
   shade[k]=max(shade[k],dark*195)
  }
 }
}
// Both rock batches use world-space mineral bands. Fade detail narrower
// than a pixel and reuse the channels already sampled for mottling.
const graniteGLSL=`
 // Project the fine grain onto the dominant face to avoid smearing
 // vertical cliffs along the horizontal terrain UVs.
 vec2 stoneUV(vec3 p){
  vec3 axis=abs(cross(dFdx(p),dFdy(p)));
  vec2 q=axis.y>max(axis.x,axis.z)?p.xz:(axis.x>axis.z?p.zy:p.xy);
  return mat2(.94,.34,-.34,.94)*q/256.;
 }
 vec3 tideline(vec3 stone,vec3 p,vec3 chips,float patchiness){
  float height=p.y+1.9*(patchiness-.5)+.6*(chips.b-.5);
  float algae=(1.-smoothstep(1.4,4.4,height))*smoothstep(.23,.63,patchiness+.31*chips.r);
  vec3 weeds=mix(vec3(.033,.06,.024),vec3(.21,.25,.052),chips.g);
  stone=mix(stone,weeds,algae*.84);
  float barnacles=smoothstep(.58,.8,chips.r)*smoothstep(.37,.56,patchiness);
  return mix(stone,vec3(.56,.53,.42),barnacles*(1.-smoothstep(2.7,5.7,height))*.75);
 }
 vec3 granite(vec3 base,vec3 p,vec3 chips,float warp){
  float joint=dot(p,vec3(.137,.34,-.08))+warp*3.3;
  float width=fwidth(joint);
  float vein=(1.-smoothstep(.035,.12+width*.36,abs(sin(joint))))*(1.-smoothstep(.1,.95,width));
  float detail=1.-smoothstep(.55,2.7,fwidth(p.x)+fwidth(p.y)+fwidth(p.z));
  float mica=smoothstep(.62,.88,chips.g);
  float quartz=smoothstep(.66,.88,chips.r);
  vec3 mineral=mix(vec3(.78,.87,.97),vec3(1.13,1.02,.93),smoothstep(.32,.72,warp));
  return base*mineral*(1.-.4*mica*detail)+vec3(.16,.155,.146)*(vein+quartz*detail);
 }
`
const ground=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
ground.onBeforeCompile=shader=>{
 shader.uniforms.grain={value:grain}
 shader.uniforms.canopy={value:canopy}
 shader.vertexShader='attribute float shoreType,village; varying float category,localGrass; varying vec3 site;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n site=position;category=shoreType;localGrass=village;')
 shader.fragmentShader=graniteGLSL+'uniform sampler2D grain,canopy; varying float category,localGrass; varying vec3 site;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec2 uvRock=stoneUV(site);
 float rock=texture2D(grain,uvRock*.1).r*.5+texture2D(grain,uvRock*.38).g*.3+texture2D(grain,uvRock).b*.2;
 float patchiness=texture2D(grain,site.xz/16500.).r-.5;
 float kind=category+.21*patchiness+.12*(rock-.5);
 float sand=smoothstep(.57,.84,kind);
 float gravel=smoothstep(.21,.54,kind);
 float strata=site.y*.61+dot(site.xz,vec2(.038,.016))+4.1*rock+patchiness*9.;
 float seam=smoothstep(.53,.99,sin(strata))*(1.-smoothstep(.42,2.6,fwidth(strata)));
 vec3 chips=texture2D(grain,uvRock*3.6).rgb;
 float fleck=chips.r;
 vec3 stone=mix(vec3(.052,.061,.062),vec3(.36,.31,.24),smoothstep(.24,.8,rock));
 stone=granite(stone,site,chips,rock)*(1.-.19*seam+.28*(fleck-.5));
 stone=mix(stone,vec3(.13,.15,.074),smoothstep(.57,.76,rock-.24*patchiness)*.42);
 stone=tideline(stone,site,chips,rock);
 vec3 shingle=mix(vec3(.105,.102,.09),vec3(.49,.45,.36),rock*.54+.46*fleck);
 vec3 beach=mix(vec3(.52,.38,.21),vec3(.94,.81,.55),.54*rock+.43*patchiness+.21+.06*sin(site.y*1.5+rock*4.));
 vec3 coastColor=mix(mix(stone,shingle,gravel),beach,sand);
 float wet=1.-smoothstep(1.,5.5,site.y+2.6*(rock-.5));
 coastColor*=1.-wet*.46;
 float top=mix(34.,17.,gravel)+sand*5.+10.*patchiness;
 float slope=abs(normalize(cross(dFdx(site),dFdy(site))).y);
 float moss=smoothstep(top-10.,top+12.,site.y+11.*(rock-.5))*smoothstep(.08,.62,slope);
 float bedPhase=site.y*.22+site.x*.021-site.z*.01+rock*3.;
 float beds=sin(bedPhase)*(1.-smoothstep(.6,2.8,fwidth(bedPhase)));
 coastColor*=1.+(1.-slope)*(.13*beds-.23*smoothstep(.8,1.,beds));
 vec3 grass=diffuseColor.rgb*(.47+.61*rock+.16*patchiness)*(1.-texture2D(canopy,site.xz/65536.+.5).r);
 float litter=texture2D(grain,site.xz*.002).b+.33*(rock-.5);
 grass=mix(grass,grass*vec3(1.52,1.14,.73),smoothstep(.38,.67,litter));
 vec2 relative=site.xz-vec2(-4490.,11950.);
 vec2 lot=vec2(dot(relative,vec2(.928,.373)),dot(relative,vec2(-.373,.928)));
 float verge=(1.-smoothstep(230.,450.,max(abs(lot.x+40.)-510.,abs(lot.y-680.)-495.)))*smoothstep(7.,10.,site.y);
 vec3 turf=vec3(.085,.165,.045)*(.4+rock)*(1.-texture2D(canopy,site.xz/65536.+.5).r);
 diffuseColor.rgb=mix(mix(coastColor,grass,moss),turf,verge);
 diffuseColor.rgb=mix(diffuseColor.rgb,turf*vec3(1.24,.99,.78),.86*localGrass*smoothstep(.55,.9,slope));
 `)
}
// Share vertex buffers with the land. Each cliff draw has its own
// conservative bounds, allowing both passes to cull unseen coast.
geo.setDrawRange(0,wallStart)
S.add(new T.Mesh(geo,ground))
const sceneryTiles=[]
for(const indices of cliffTiles.values()){
 const tile=new T.BufferGeometry(),box=new T.Box3(),point=new V()
 for(const [name,attr] of Object.entries(geo.attributes))tile.setAttribute(name,attr)
 tile.setIndex(indices)
 for(const i of indices)box.expandByPoint(point.fromBufferAttribute(geo.attributes.position,i))
 tile.boundingSphere=box.getBoundingSphere(new T.Sphere())
 const cliff=new T.Mesh(tile,ground)
 cliff.boundingSphere=tile.boundingSphere
 sceneryTiles.push(cliff);S.add(cliff)
}
cliffTiles.clear()
// Build an atlas of conifers and broadleaf trees once. Layered boughs
// retain their silhouettes at shore distance without per-needle geometry.
function treeAtlas(){
 const canvas=document.createElement('canvas')
 // Supersample only the shared tree art. The forest still draws a
 // single quad per tree, including in the reflection and photo passes.
 const scale=R.capabilities.maxTextureSize>=4096?2:1
 canvas.width=2048*scale;canvas.height=384*scale
 const g=canvas.getContext('2d')
 g.scale(scale,scale)
 g.lineCap='round'
 function stroke(x,y,u,v,width,color){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 for(let type=0;type<4;type++){
  let cx=type*256+128,lean=rand()*26-13
  stroke(cx,384,cx+lean,12,5,'#493e2b')
  stroke(cx-1,384,cx+lean*.61-1,155,2,'#846348')
  let layers=[27,39,16,31][type],bottom=[322,355,243,344][type]
  for(let j=layers;j>=0;j--){
   let f=j/layers,y=10+f*bottom,root=cx+lean*(1-f)
   for(let branch=0;branch<7;branch++){
    let phase=branch*2.4+j*3.7
    let len=(5+99*Math.pow(f,[.71,.54,.55,.86][type]))*(.43+rand()*.66)
    if(type===2)len*=.86+.19*cos(j*2.3)
    if(type===3)len*=1-.28*f*f
    let dx=cos(phase)*len,dy=(rand()-.46)*22+sin(phase)*len*.16+len*(type===1?.26:.08)
    let light=.5+rand()*.3-.17*cos(phase)-.24*f
    stroke(root,y,root+dx,y+dy,4,'#192f27')
    for(let k=0;k<42;k++){
     let u=rand(),x=root+dx*u,v=y+dy*u
     let l=(.23+rand())*(4+11*(1-u)+len*.083)
     let tone=light*(.55+rand()*.73)
     g.fillStyle='rgb('+[46*tone,96*tone+15,69*tone+11].map(Math.round).join(',')+')'
     const tip=x+rand()*14-7+dx*.11
     const droop=type===1?.65: type===2?.32:-.75
     g.beginPath();g.moveTo(x-3.4,v+2);g.lineTo(x+3.4,v+3)
     g.lineTo(tip,v+l*droop);g.fill()
     stroke(x,v,tip+dx*.065,v+l*droop*.79,1.25,g.fillStyle)
    }
   }
  }
 }
 // Branches carry separate sprays of leaves. Work in a local tile
 // so no fine twigs or highlights bleed into neighbouring species.
 for(let type=4;type<8;type++){
  const arbutus=type<6,cx=type*256+128
  g.save();g.translate(cx,0);g.beginPath();g.rect(-125,2,250,382);g.clip()
  const sway=(type%2?1:-1)*(18+rand()*16),crowns=[]
  function limb(x,y,u,v,w){
   const bend=(rand()-.5)*2
   const dx=u-x,dy=v-y
   const curl=arbutus?min(25,Math.hypot(dx,dy)*.26):5
   const a=x+dx*.14+curl*bend,b=y+dy*.47
   const c=u-dx*.06-curl*(bend+.45),d=v-dy*.26
   function curve(offset,width,color){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath()
    g.moveTo(x+offset,y)
    g.bezierCurveTo(a+offset,b,c+offset*.7,d,u+offset*.55,v)
    g.stroke()
   }
   curve(0,w,arbutus?'#542923':'#554535')
   curve(-w*.09,w*.73,arbutus?'#a84e2c':'#79654b')
   curve(-w*.24,w*.31,arbutus?'#d98750':'#b4a183')
   if(arbutus){
    // Thin patches of exposed bark follow the same curved trunk.
    g.setLineDash([w*.57,w*1.43,w*1.37,w*.72])
    curve(-w*.21,w*.16,'#f0bd80')
    curve(w*.14,w*.23,'#76311f')
    g.setLineDash([])
   }
  }
  const forkY=arbutus?290:268
  limb(0,390,sway,forkY,arbutus?12:9)
  const heights=type===4?[191,128,91,154,124,198]:[169,201,136,86,113,184]
  for(let j=0;j<6;j++){
   const x=(j-2.5)*30
   const y=arbutus?heights[j]+rand()*24:84+abs(j-2.5)*34+rand()*53
   const fork=sway+(x-sway)*.61
   limb(sway,forkY,fork,y+47,arbutus?7.8-abs(j-2.5)*1.24:6)
   for(let k=-1;k<=1;k++){
    const u=x+15*k,v=y-38*rand()
    limb(fork,y+47,u,v,arbutus?2.75:3.6)
    crowns.push([u,v,(arbutus?19:24)+rand()*12])
   }
  }
  function leaf(x,y,angle,len,width,color){
   const dx=cos(angle)*len,dy=sin(angle)*len
   const a=-sin(angle)*width,b=cos(angle)*width
   g.fillStyle=color;g.beginPath();g.moveTo(x,y)
   g.quadraticCurveTo(x+dx*.44+a,y+dy*.44+b,x+dx,y+dy)
   g.quadraticCurveTo(x+dx*.6-a,y+dy*.6-b,x,y);g.fill()
  }
  for(const [u,v,r] of crowns.sort((a,b)=>b[1]-a[1])){
   const stretch=arbutus?1.17:1.73
   for(let n=0;n<155;n++){
    const angle=rand()*PI*2,d=Math.sqrt(rand())*r
    const spray=1+.14*sin(5*angle+u)+.12*cos(3*angle+v)
    const dx=d*cos(angle)*spray,dy=d*sin(angle)*stretch*spray
    const light=(.64+rand()*.54-.28*dy/r-.12*dx/r)*(1.21-v/494)
    const size=4+rand()*5
    const x=u+dx,y=v+dy
    const tone=arbutus?[65,119,77]:[91,133,68]
    const color=k=>'rgb('+tone.map(q=>Math.round(q*light*k)).join(',')+')'
    if(n<22)stroke(u,v,x,y,.82,arbutus?'#353d24':'#414026')
    const tilt=.73*sin(angle*4+u)+angle
    leaf(x,y,tilt,size*1.42,size*.83,color(.61))
    leaf(x,y,tilt-1.17,size*1.34,size*.51,color(.9))
    leaf(x,y,tilt+.97,size*1.13,size*.43,color(1.18))
    if(n%3===0)leaf(x,y,tilt-1.36,size*.92,size*.14,color(1.52))
   }
  }
  g.restore()
 }
 const atlas=new T.CanvasTexture(canvas)
 atlas.colorSpace=T.SRGBColorSpace
 return atlas
}
// Leave clearance for the widest deck at the edge of steep bluffs.
function nearShore([x,,z],radius){
 return shores.some(([a,b])=>{
  if(x<min(a[0],b[0])-radius||x>max(a[0],b[0])+radius||z<min(a[2],b[2])-radius||z>max(a[2],b[2])+radius)return false
  let dx=b[0]-a[0],dz=b[2]-a[2]
  let f=min(1,max(0,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(x-a[0]-dx*f,z-a[2]-dz*f)<radius
 })
}
lots=lots.filter(p=>!nearShore(p,34))
// Beyond 2.85 optical depths foliage contributes under 0.2%.
// Both cameras share X/Z, so this conservative test covers both.
// Shoreline landmarks use local +Z towards the water. Keep the real
// terrain edges and clear just the trees and cottages under each site.
// Fictional light stations on existing shore segments. No navigation
// geometry is added or displaced.
const lightSites=[[-4251,10622],[-5714,6957],[-2601,5054],[1606,-781],[2644,-7545]]
const villaSites=[[-3688,11012],[-6766,5361],[2644,798],[1092,-5597],[1669,-6247],[3238,-7429]]
const campSites=[[-6246,4852],[-2723,5149],[1809,-2240],[1244,-7036],[3620,-7776]]
function siteClear(x,z){
 if(landingDistance(x,z)<166)return true
 return waterfronts.some(([a,b])=>(a-x)**2+(b-z)**2<78**2)||lightSites.some(([a,b])=>(a-x)**2+(b-z)**2<76**2)||villaSites.some(([a,b])=>(a-x)**2+(b-z)**2<100**2)||campSites.some(([a,b])=>(a-x)**2+(b-z)**2<48**2)
}
// Fill occasional gaps on low banks. Preserve the original lots, their
// styles and the random stream used to generate the rest of the islands.
for(const p of shoreLots){
 const [x,,z]=p
 if(siteClear(x,z)||apronDistance(x,z)<110||!nearShore(p,135)||nearShore(p,44))continue
 if(headlands.some(([u,v])=>(x-u)**2+(z-v)**2<160**2))continue
 if(lots.some(([u,,v])=>(x-u)**2+(z-v)**2<170**2))continue
 lots.push([...p,true])
}
shoreLots.length=0
function shoreAnchor([u,v]){
 let [a,b]=shores.find(([p,q])=>Math.round((p[0]+q[0])/2)===u&&Math.round((p[2]+q[2])/2)===v)
 let angle=Math.atan2(b[2]-a[2],a[0]-b[0])
 return {u,v,y:(a[1]+b[1])/2,angle}
}
function trimScenery(){
 const tideOffset=-1.6+1.6*cos(t*.012+tidePhase*1.5)
 const limit=2.85/(weather.density.value*cos(Math.atan(Math.tan(C.fov*PI/360)*Math.hypot(1,C.aspect))))
 for(let tile of sceneryTiles){
  if(tile.userData.tidal)tile.position.y=tideOffset
  const {center,radius}=tile.boundingSphere
  tile.visible=(C.position.x-center.x)**2+(C.position.z-center.z)**2<(min(limit,tile.userData.range??Infinity)+radius)**2
 }
}
const groves=new Map()
if(R){
 const atlas=treeAtlas()
 const needles=new T.ShaderMaterial({
  uniforms:{...weather,atlas:{value:atlas}},side:T.DoubleSide,
  transparent:true,forceSinglePass:true,depthWrite:true,
  vertexShader:`uniform float density,breeze,weatherTime,rainfall,dusk; uniform vec3 lightDir; uniform vec2 gustDir; varying vec2 tex;varying vec3 tint;varying float mist;
  void main(){
   vec4 base=instanceMatrix[3];
   vec3 right=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
   vec3 up=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
   float pitch=abs(viewMatrix[1].z);
   vec3 axis=mix(vec3(0.,1.,0.),up,smoothstep(.6,1.,pitch)*.54);
   vec3 world=base.xyz+right*position.x*instanceMatrix[0].x+axis*(uv.y-.04)*instanceMatrix[1].y;
   world.xz+=gustDir*uv.y*uv.y*breeze*1.9*sin(weatherTime*2.6+base.x*.033+base.z*.047);
   float side=fract(sin(base.x*.67+base.z)*782.4);
   tex=vec2((mix(uv.x,1.-uv.x,step(.5,side))+instanceColor.x)*.125,uv.y);
   world.x+=uv.y*instanceMatrix[1].y*.093*(side-.5);
   float sunward=dot(right,lightDir)*position.x;
   float rim=(.42+sunward)*(.28+.72*uv.y)*(1.-rainfall);
   tint=vec3(instanceColor.y,1.,instanceColor.z)*(.49+.85*uv.y)
        +rim*mix(vec3(.46,.31,.09),vec3(1.09,.53,.16),dusk);
   tint*=.82+.36*side;
   float d=abs((viewMatrix*vec4(world,1.)).z);
   mist=1.-exp(-d*d*density*density);
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`,
  fragmentShader:`uniform vec3 haze;uniform float dusk,rainfall,night;uniform sampler2D atlas; varying vec2 tex;varying vec3 tint;varying float mist;
  void main(){
   vec4 leaf=texture2D(atlas,tex);
   // Retain subpixel coverage at the edge of a leaf. Keep the
   // interior opaque so distant slopes do not show through the canopy.
   // Instances in a grove share one depth buffer. Avoid writing depth
   // for nearly clear pixels over another tree or the bright horizon.
   if(leaf.a<.28)discard;
   float coverage=.64+.36*smoothstep(.28,.66,leaf.a);
   vec3 foliage=leaf.rgb*tint/max(leaf.a,.65)*mix(vec3(1.),vec3(.87,.48,.38),dusk)*(1.-rainfall*.32)*mix(vec3(1.),vec3(.1,.17,.31),night);
   gl_FragColor=mix(linearToOutputTexel(vec4(foliage,1.)),linearToOutputTexel(vec4(haze,1.)),mist);
   gl_FragColor.a=coverage;
  }`
 })
 const clears=new Map()
 function cell(a,c,w){return Math.floor(a/w)+','+Math.floor(c/w)}
 for(let lot of lots){
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
   let id=cell(lot[0]+u*50,lot[2]+v*50,50)
   if(!clears.has(id))clears.set(id,[])
   clears.get(id).push(lot)
  }
 }
 const roots=new Set()
 for(let tree of trees){
  let [a,,c]=tree,id=cell(a,c,2000)
  if(siteClear(a,c))continue
  let clearing=sin(a*.017+c*.011)+cos(c*.015-a*.007)+.53*sin(a*.041-c*.024)
  const understory=tree[4],ridge=.65*sin(.036*a+.025*c)+.52*cos(.051*c-.042*a)
  const gap=smooth(.57,1.75,clearing+.5*ridge)
  if(forestRand()<gap*(understory?.99:.94))continue
  const root=cell(a,c,12)
  if(roots.has(root))continue
  roots.add(root)
  if(clears.get(cell(a,c,50))?.some(([u,,v])=>(a-u)**2+(c-v)**2<2500))continue
  if(!groves.has(id))groves.set(id,[])
  groves.get(id).push(tree)
 }
 // Sample the graded top triangles so village evergreens only grow on land.
 for(const {a,b,angle,centre} of landings.slice(0,4)){
  const canopy=[]
  for(let i=0;i<wallStart*3;i+=9){
   if(abs(pos[i]-a)>1600||abs(pos[i+2]-b)>1600)continue
   canopy.push(pos.slice(i,i+9))
  }
  const green=[]
  for(let side of [-1,1])for(let j=0;j<26;j++){
   const v=365+20*j+6*sin(j*4),u=centre(v)+side*(j>18?95:158+14*sin(j*7))
   const x=a+u*cos(angle)-v*sin(angle),z=b+u*sin(angle)+v*cos(angle)
   for(const [l,y,m,r,h,n,o,k,q] of canopy){
    const det=(r-l)*(q-m)-(n-m)*(o-l)
    if(!det)continue
    const f=((x-l)*(q-m)-(z-m)*(o-l))/det,g=((z-m)*(r-l)-(x-l)*(n-m))/det
    if(f<0||g<0||f+g>1)continue
    green.push([x,y+f*(h-y)+g*(k-y),z,36+20*sin(j*14+side),false])
    break
   }
  }
  if(green.length)groves.set('landing'+a,green)
 }
 const plane=new T.PlaneGeometry(1,1)
 for(let group of groves.values()){
  let mesh=new T.InstancedMesh(plane,needles,group.length)
  group.forEach(([a,b,c,h,young],i)=>{
   let grove=.5+.25*sin(a*.009+c*.014)+.25*cos(c*.021-a*.011)
   let stand=sin(a*.012+c*.007)+cos(c*.019-a*.004)+.46*sin(c*.034+a*.026)
   let coastal=b<110&&stand>-.65
   let type=forestRand()<(coastal&&!young?.052:.003)?4+Math.floor(forestRand()*2):
    forestRand()<(stand>1?.25:.032)?6+Math.floor(forestRand()*2):
    forestRand()<.62?Math.floor(forestRand()*4):(stand<0&&!young?2:1)
   let width=[.62,.52,.41,.72,1.16,1.23,.92,.79][type]
   h*=[1.14,1.04,1.52,.89,.73,.66,.91,.86][type]*(.74+.56*grove)
   if(young)width*=1.48
   shadeGround(a,c,h)
   mesh.setMatrixAt(i,new T.Matrix4().makeScale(h*width*(.81+forestRand()*.5),h,1).setPosition(a,b,c))
   mesh.setColorAt(i,new T.Color(type,.7+forestRand()*.58+grove*.26,.71+forestRand()*.49))
  })
  mesh.computeBoundingSphere();mesh.boundingSphere.radius+=220;sceneryTiles.push(mesh);S.add(mesh)
  // Keep only a small sample of anchors for the bird routes.
  group.length=min(group.length,800)
 }
}
if(R)trees.length=0
const reflection=new T.WebGLRenderTarget(1,1),mirror=C.clone()
// Sample the nearest coastline segment on a world-locked grid. A single
// distance per texel avoids overlapping surf ribbons at bends and coves.
const gridSize=1536,cell=4,span=gridSize*cell
const shoalOrigin=new T.Vector2(Infinity,Infinity)
const shoals=new T.DataTexture(new Uint8Array(gridSize*gridSize*2),gridSize,gridSize,T.RGFormat)
shoals.magFilter=shoals.minFilter=T.LinearFilter
function updateShoals(){
 if(abs(x-shoalOrigin.x)<512&&abs(z-shoalOrigin.y)<512)return
 shoalOrigin.set(Math.round(x/512)*512,Math.round(z/512)*512)
 const left=shoalOrigin.x-span/2+cell/2,top=shoalOrigin.y-span/2+cell/2
 const data=shoals.image.data
 data.fill(255)
 for(let [a,b] of shores){
  let x0=max(0,Math.ceil((min(a[0],b[0])-96-left)/cell))
  let x1=min(gridSize-1,Math.floor((max(a[0],b[0])+96-left)/cell))
  let z0=max(0,Math.ceil((min(a[2],b[2])-96-top)/cell))
  let z1=min(gridSize-1,Math.floor((max(a[2],b[2])+96-top)/cell))
  if(x0>x1||z0>z1)continue
  let dx=b[0]-a[0],dz=b[2]-a[2],len2=dx*dx+dz*dz||1
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   let u=left+i*cell-a[0],v=top+j*cell-a[2]
   let f=max(0,min(1,(u*dx+v*dz)/len2))
   u-=dx*f;v-=dz*f
   let distance=Math.round(Math.sqrt(u*u+v*v)*255/96),index=(j*gridSize+i)*2
   if(distance>=data[index])continue
   data[index]=distance
   data[index+1]=Math.round(255*(a[3]+f*(b[3]-a[3])))
  }
 }
 shoals.needsUpdate=true
}
// A repeatable bed of bull kelp. The shoal mask keeps it on submerged
// rocky shelves. Drawing it in the sea shader avoids a second water plane.
function kelpCanopy(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const g=canvas.getContext('2d')
 let seed=174,random=()=>(seed=seed*16807%2147483647)/2147483647
 for(let bed=0;bed<13;bed++){
  let u=random()*512,v=random()*512
  for(let i=0;i<24;i++){
   let x=u+(random()-.5)*105,z=v+(random()-.5)*69
   let angle=.36+.7*sin(x*.017+z*.024)+.4*random()
   let tone=['#586131','#726e32','#9c8436','#565528','#676326'][i%5]
   let length=26+random()*57,bend=(random()-.5)*36
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
    let px=x+a*512,py=z+b*512
    if(px< -90||py< -90||px>602||py>602)continue
    g.save();g.translate(px,py);g.rotate(angle)
    for(let j=-2;j<=2;j++){
     let l=length*(1-.19*abs(j)),d=bend+j*9
     g.fillStyle=tone;g.globalAlpha=.72
     g.beginPath();g.moveTo(0,0)
     g.bezierCurveTo(l*.38,-3+j*3,l*.5,d-5,l,d+3)
     g.bezierCurveTo(l*.5,d+2,l*.4,4+j*3,0,0);g.fill()
    }
    g.fillStyle='#be9d48';g.beginPath();g.arc(0,0,2.45,0,PI*2);g.fill()
    g.restore()
   }
  }
 }
 let map=new T.CanvasTexture(canvas)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.premultiplyAlpha=true
 return map
}
const checkpoint=new T.Vector3()
const water=new T.Mesh(new T.PlaneGeometry(90000,90000),new T.ShaderMaterial({
 uniforms:{...weather,
  photoTarget:{value:false},divers:{value:Array.from({length:5},()=>new T.Vector4())},
  dives:{value:Array.from({length:5},()=>new V())},diverCount:{value:0},
  rip:{value:new T.Vector4()},ripDir:{value:new T.Vector2()},
  kelp:{value:R?kelpCanopy():null},hullPose:{value:new T.Vector4()},t:{value:0},grain:{value:grain},reflected:{value:reflection.texture},shoals:{value:shoals},shoalOrigin:{value:shoalOrigin},shoalSpan:{value:span},checkpoint:{value:checkpoint}},
 vertexShader:`varying vec3 p; varying vec4 clipPos;
 void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  clipPos=projectionMatrix*viewMatrix*vec4(p,1.);
  gl_Position=clipPos;
 }`,
 fragmentShader:`varying vec3 p; varying vec4 clipPos;
 uniform bool photoTarget;uniform sampler2D grain,reflected,shoals,kelp;uniform vec2 shoalOrigin;uniform float shoalSpan;uniform vec3 checkpoint; uniform float t,density,dusk,rainfall,breeze,mistLevel,night;uniform vec3 lightDir,haze;uniform vec2 gustDir;
 uniform vec4 hullPose,rip,divers[5];uniform vec3 dives[5];uniform int diverCount;uniform vec2 ripDir;
 // Intersect a ray towards the sun with a deck's horizontal footprint.
 float shadeDeck(vec2 q,vec2 slope,vec2 size,float height){
  vec2 inv=1./(slope+vec2(1.e-5));
  vec2 a=(-size-q)*inv,b=(size-q)*inv;
  vec2 enter=min(a,b),leave=max(a,b);
  float low=max(0.,max(enter.x,enter.y));
  float high=min(height,min(leave.x,leave.y));
  vec2 edge=abs(q+slope*(low+high)*.5)-size;
  float gap=max(max(edge.x,edge.y),(low-high)*.5);
  float blur=3.+clamp(low,0.,height)*.29;
  return 1.-smoothstep(-blur,blur,gap);
 }
 void main(){
  vec3 eye=cameraPosition-p;
  float d=length(eye);
  vec3 v=normalize(eye);
  // Long wind waves, crossing ripples and capillary detail travel at
  // different speeds. Fade the fine normals before they alias at distance.
  vec2 a=p.xz/256.;
  // Keep the prevailing fetch fixed in world space so gusts don't rotate
  // the wave field. Cross swells travel at independent phase velocities.
  vec2 wind=vec2(dot(p.xz,vec2(.90,-.436)),dot(p.xz,vec2(.436,.90)));
  vec2 swell=texture2D(grain,a*.010+vec2(-.00029,.00016)*t).rg-.5;
  vec2 warp=texture2D(grain,a*.0037+vec2(-.00013,.00008)*t).gb-.5;
  float waveFade=1.-smoothstep(950.,4800.,d);
  float offshore=smoothstep(9400.,14600.,-p.z);
  float heavy=smoothstep(.18,1.,breeze);
  float shear=0.;
  if(rip.w>0.){
   vec2 q=p.xz-rip.xy;
   float line=dot(q,vec2(-ripDir.y,ripDir.x))+swell.r*61.+warp.g*140.;
   float across=sin(line*.029+1.3*sin(dot(q,ripDir)*.022-t*.7));
   shear=(1.-smoothstep(.4,1.,length(q)/rip.z))*rip.w*smoothstep(.12,.94,across);
  }
  vec2 phase=wind+22.*swell+41.*warp;
  float primary=phase.x*.064+phase.y*.014-t*.86;
  float secondary=phase.x*.058-phase.y*.071-t*1.09;
  float shortSea=phase.x*.139+phase.y*.042-t*1.48+1.6*swell.y;
  float longWave=sin(primary),crossWave=sin(secondary);
  float ridge=sin(shortSea);
  float waveSet=.86+.28*warp.r+.15*crossWave;
  vec2 slope=vec2(.98,.21)*cos(primary)*(.038+.067*heavy)*waveSet*(1.+.35*longWave)
            +vec2(.63,-.77)*cos(secondary)*(.021+.039*heavy)
            +vec2(.96,.29)*cos(shortSea)*(.016+.063*heavy)*(1.+.48*ridge);
  vec2 drift=wind/256.;
  vec2 ripple=texture2D(grain,drift*vec2(.22,.059)-vec2(.006,.001)*t+swell*.015).rg-.5;
  vec2 chop=texture2D(grain,a*vec2(.14,.49)+vec2(-.002,.006)*t+ripple*.004).ba-.5;
  vec2 detail=texture2D(grain,drift*vec2(1.23,.57)-.018*t+chop*.004).gr-.5;
  vec2 n=mat2(.90,-.436,.436,.90)*slope*waveFade;
  n+=(.102*ripple+.081*chop+.054*detail)*(.68+1.08*breeze)*(1.-.54*smoothstep(600.,4100.,d));
  n+=shear*(chop*.21+ripple*.16);
  n+=vec2(.045,-.027)*offshore*waveFade*cos(wind.x*.035+wind.y*.008-t*.66+warp.x*1.4);
  vec2 drops=texture2D(grain,a*2.21+vec2(.2,-.18)*t).rg-.5;
  n+=drops*.16*rainfall;
  vec3 normal=normalize(vec3(n.x,1.,n.y));
  vec3 ray=reflect(-v,normal);
  vec2 uv=.5+clipPos.xy/clipPos.w*vec2(.5,-.5);
  vec3 image=texture2D(reflected,clamp(uv+n*vec2(.069,.185),.001,.999)).rgb;
  float fresnel=.066+.86*pow(1.-clamp(dot(v,normal),0.,1.),3.65);
  float light=.48+swell.x*.37+dot(n,vec2(.46,.87))*.81+longWave*(.036+.045*heavy)*waveFade+warp.y*.1;
  vec3 base=mix(vec3(.011,.145,.216),vec3(.035,.397,.414),light);
  base=mix(base,vec3(.075,.11,.15)+light*vec3(.05,.10,.126),rainfall);
  base=mix(base,vec3(.084,.098,.18)+light*vec3(.21,.13,.085),dusk);
  base+=vec3(.008,.045,.042)*(swell.r+warp.g+.46*detail.x);
  base=mix(base,vec3(.016,.055,.115)+light*vec3(.025,.065,.11),night);
  vec3 c=mix(base,sqrt(image),fresnel);
  vec2 rel=p.xz-hullPose.xy;
  float shade=0.,contact=0.;
  if(dot(rel,rel)<640000.){
   mat2 axes=mat2(hullPose.z,-hullPose.w,hullPose.w,hullPose.z);
   vec2 q=axes*rel;
   // Bow searchlight. Use hull coordinates so changing the view cannot
   // turn the light. Modulate the pool with the same waves as the sea.
   if(night>0.&&q.y< -110.){
    float reach=-q.y-82.;
    float width=reach*.22;
    float pool=smoothstep(128.,240.,reach)*(1.-smoothstep(290.,663.,reach));
    float across=(q.x+5.*n.x)/width;
    pool*=exp(-2.1*across*across)*night;
    c+=vec3(.86,.9,.79)*pool*clamp(.24+.44*light+1.4*n.y,.13,.84);
   }
   vec2 slope=axes*lightDir.xz/max(.095,lightDir.y);
   float end=max(0.,abs(q.y)-88.);
   float hullEdge=max(abs(q.x)+end*.5-28.5,abs(q.y)-112.);
   contact=1.-smoothstep(-2.,19.,hullEdge);
   shade=max(shadeDeck(q,slope,vec2(28.,106.),15.),
             shadeDeck(q+vec2(0.,12.),slope,vec2(26.,77.),41.));
   shade=max(shade,max(shadeDeck(q+vec2(0.,65.),slope,vec2(23.,15.),58.),
                       shadeDeck(q-vec2(0.,40.),slope,vec2(23.,15.),58.)));
   shade*=1.-.79*rainfall-.73*mistLevel;
   c*=1.-.38*contact-.32*shade;
  }
  float spec=max(dot(ray,lightDir),0.)*(1.-shade);
  vec3 sunTint=mix(vec3(1.,.94,.77),vec3(1.,.51,.18),dusk);
  sunTint=mix(sunTint,vec3(.48,.68,.99),night);
  c+=sunTint*(.15*pow(spec,36.)+.47*pow(spec,300.)+1.18*pow(spec,1050.))*(1.-rainfall)*(1.-mistLevel);
  // Mip-filtered glints follow the reflected sun and break up at grazing angles.
  float sparkle=smoothstep(.11,.38,detail.x+.56*ripple.y+.38*chop.x);
  c+=sunTint*sparkle*pow(spec,182.)*.94*(1.-night)*(1.-rainfall)*(1.-mistLevel);
  c=mix(c,mix(vec3(.75,.89,.86),vec3(.23,.42,.49),night),.51*shear*smoothstep(-.18,.37,chop.x+ripple.y)*waveFade);
  // Body, tapered tail and flukes beneath the refracting surface.
  for(int i=0;i<5;i++){
   if(i>=diverCount)break;
   vec2 delta=p.xz-divers[i].xy;
   float size=dives[i].x,depth=dives[i].y;
   if(dot(delta,delta)>size*size*2.6)continue;
   delta+=n*(depth+5.);
   vec2 forward=divers[i].zw;
   float u=dot(delta,forward)/size;
   float side=abs(dot(delta,vec2(-forward.y,forward.x)))/size;
   float body=length(vec2((u-.15)*1.28,side*5.3));
   float tail=length(vec2((u+.47)*2.1,side*9.));
   float fin=length(vec2((u+.82+side*.43)*11.,side*2.7));
   float mask=1.-smoothstep(.74,1.08+depth*.021,min(body,min(tail,fin)));
   c=mix(c,vec3(.013,.073,.088),mask*(1.-smoothstep(10.,32.,depth))*.59*(1.-fresnel));
   c+=vec3(.024,.49,.64)*night*dives[i].z*mask*smoothstep(.06,.39,ripple.r+detail.y)*(1.-smoothstep(4.,22.,depth));
  }
  float crest=.46*longWave+.21*crossWave+.42*ridge+.31*swell.y;
  float caps=smoothstep(.52,.96,crest+.26*chop.x)*smoothstep(.12,.62,ripple.x+.44*detail.y+.4);
  c=mix(c,vec3(.81,.92,.94),caps*smoothstep(.39,1.,breeze)*.77*waveFade);
  vec2 local=(p.xz-shoalOrigin)/shoalSpan;
  vec2 coast=texture2D(shoals,local+.5).rg;
  float shoreFade=(1.-smoothstep(.39,.49,max(abs(local.x),abs(local.y))))*(1.-smoothstep(3150.,5200.,d));
  float metres=coast.r*96.;
  float beach=coast.g;
  float fringe=clamp(.47+swell.x+.35*warp.x,.0,1.);
  float shallow=1.-smoothstep(0.,32.+38.*beach+19.*fringe,metres);
  vec3 tint=mix(vec3(.09,.36,.33),vec3(.24,.63,.55),beach);
  c=mix(c,tint*(.83+.34*light),shallow*shoreFade*(.38+.20*beach)*(1.-.6*rainfall-.48*dusk-.76*night));
  if(metres<90.&&beach<.6&&d<1800.){
   float shelf=smoothstep(12.,26.,metres)*(1.-smoothstep(48.,90.,metres));
   float beds=smoothstep(.22,.54,warp.x+.52+.28*swell.y)*shelf*shoreFade;
   beds*=(1.-smoothstep(.28,.6,beach))*(1.-smoothstep(950.,1800.,d));
   vec2 kelpUV=(p.xz+warp*35.+swell*4.+n*4.+vec2(longWave,crossWave)*.65)/187.;
   vec4 blades=texture2D(kelp,kelpUV);
   float cover=beds*.94*(1.-.20*fresnel);
   c=c*(1.-cover*blades.a)+cover*blades.rgb*(.83+.14*light-.21*rainfall-.15*dusk-.69*night);
  }
  float wash=longWave*.62+crossWave*.38;
  float froth=(1.-smoothstep(1.,9.+6.*beach+3.*wash+4.*breeze,metres))
              *smoothstep(.19,.74,.48+chop.x+.45*ripple.y+.19*wash);
  c=mix(c,sunTint*.85,froth*shoreFade*(.49+.23*breeze));
  // Blend directly into the sea so the ring cannot flicker against it.
  if(checkpoint.z>0.){
   float edge=length(p.xz-checkpoint.xy)-checkpoint.z;
   float aa=max(fwidth(edge),1.);
   float ring=1.-smoothstep(0.,2.6+aa,abs(edge));
   c=mix(c,vec3(.83,1.,.94),ring*.38*min(1.,6./aa));
  }
  vec3 seaColor=mix(c,sqrt(haze),1.-exp(-d*d*density*density));
  // The water shader already produces display colours. The photo pass
  // works in linear light, including reflections and the shoreline.
  if(photoTarget)seaColor=mix(seaColor/12.92,pow(max(vec3(0.),(seaColor+.055)/1.055),vec3(2.4)),step(vec3(.04045),seaColor));
  gl_FragColor=vec4(seaColor,1.);
 }`}))
water.rotation.x=-PI/2;S.add(water)
// Angular sandstone shelves and smaller cobbles. Place the long axis
// parallel to the bank and keep their centres on the landward side.
function buildShore(){
 let state=971,random=()=> (state=state*16807%2147483647)/2147483647
 const groups=new Map()
 // Identify sharp corners for rock placement.
 const normals=new Map()
 for(let [a,b] of shores){
  let dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1
  for(let p of [a,b]){
   if(!normals.has(p))normals.set(p,[0,0])
   let n=normals.get(p)
   n[0]+=dz/length;n[1]-=dx/length
  }
 }
 for(let [a,b] of shores){
  let dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)
  if(!length)continue
  let nx=dz/length,nz=-dx/length
  for(let distance=1;distance<length;distance+=5+random()*13){
   let u=distance/length,k=a[3]+u*(b[3]-a[3])
   let corner=distance===1&&Math.hypot(...normals.get(a))<1.68
   if(!corner&&(k>.78||random()<k*.7))continue
   let x=a[0]+dx*u,z=a[2]+dz*u
   let id=Math.floor(x/3000)+','+Math.floor(z/3000)
   if(!groups.has(id))groups.set(id,[])
   if(apronDistance(x,z)<15||landingDistance(x,z)<54)continue
   let size=corner?12+random()*12:(6+random()*16)*(1-k*.84)
   let h=size*(.36+random()*.58)
   let depth=size*(.56+random()*.37)
   let angle=-Math.atan2(dz,dx)+random()*.34-.17
   let pose=new T.Matrix4().makeRotationFromEuler(new T.Euler(random()*.28,angle,random()*.35-.17,'YXZ'))
   let base=a[1]+u*(b[1]-a[1])
   let ledge=random()<.43
   let inset=ledge?depth*.84:depth*.48
   pose.scale(new V(size*1.42,h,depth)).setPosition(x-nx*inset,ledge?base:h*.27,z-nz*inset)
   let color=new T.Color(0x393937).lerp(new T.Color(0xa49782),random()*.78)
   groups.get(id).push([pose,color])
  }
 }
 const rock=new T.DodecahedronGeometry(1),material=new T.MeshLambertMaterial({flatShading:true})
 material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 rockSite;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rockSite=(instanceMatrix*vec4(position,1.)).xyz;')
  shader.fragmentShader=graniteGLSL+'varying vec3 rockSite; uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 uvStone=stoneUV(rockSite);
   vec3 chips=texture2D(grain,uvStone*3.6).rgb;
   float mottling=texture2D(grain,uvStone*.26).g+chips.b*.56;
   diffuseColor.rgb=granite(diffuseColor.rgb,rockSite,chips,mottling*.64);
   diffuseColor.rgb=tideline(diffuseColor.rgb,rockSite,chips,mottling*.64);
   float phase=rockSite.y*.61+rockSite.x*.038+rockSite.z*.016+mottling*2.7;
   float line=sin(phase)*(1.-smoothstep(.42,2.6,fwidth(phase)));
   diffuseColor.rgb*=(.32+.79*mottling)*(.52+.48*smoothstep(.2,5.,rockSite.y))*(1.-.28*smoothstep(.68,1.,line));
  `)
 }
 for(let group of groups.values()){
  let rocks=new T.InstancedMesh(rock,material,group.length)
  group.forEach(([pose,color],i)=>{rocks.setMatrixAt(i,pose);rocks.setColorAt(i,color)})
  rocks.computeBoundingSphere();rocks.userData.range=4200;sceneryTiles.push(rocks);S.add(rocks)
 }
}
// Intertidal outcrops are local scenery, never added to collision geometry.
// Keep the sea at zero for the hull and vary exposed shelf height instead.
function buildTideShelf(){
 const shelfTiles=new Map()
 let state=73
 const random=()=> (state=state*16807%2147483647)/2147483647
 const slab=new T.BufferGeometry(),vertices=[]
 // The outer face has a fixed batter, so sea stars sit flush on the slope.
 const contour=[[-1,-3],[-.88,2.68],[-.58,4.4],[.08,4.34],[.67,3.92],[.94,1.67],[1,-3]]
 const front=contour.map(([x,y])=>[x,y,1.8-.2*y])
 for(let j=1;j<front.length-1;j++)vertices.push(...front[0],...front[j],...front[j+1])
 for(let i=0;i<front.length-1;i++){
  const a=front[i],b=front[i+1]
  const c=[a[0]*1.22,a[1]+.4+sin(i*3.5),-1.6],d=[b[0]*1.22,b[1]+.4+sin((i+1)*3.5),-1.6]
  vertices.push(...a,...b,...c,...b,...d,...c)
 }
 slab.setAttribute('position',new T.Float32BufferAttribute(vertices,3));slab.computeVertexNormals()
 const material=new T.MeshLambertMaterial({side:T.DoubleSide,flatShading:true})
 material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 bed;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bed=(instanceMatrix*vec4(position,1.)).xyz;')
  shader.fragmentShader=graniteGLSL+'varying vec3 bed;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 uvBed=stoneUV(bed);
   vec3 chips=texture2D(grain,uvBed*6.).rgb;
   float patchiness=texture2D(grain,uvBed*.65).g;
   float seam=abs(sin(.82*(bed.x-bed.z)+.3*bed.y+patchiness));
   float crack=1.-smoothstep(.012,.055+fwidth(seam),seam);
   vec3 base=granite(diffuseColor.rgb,bed,chips,patchiness);
   vec3 bedrock=tideline(base,bed,chips,patchiness)*(.60+.58*patchiness);
   diffuseColor.rgb=bedrock*(1.-.57*crack*(1.-smoothstep(.1,.5,fwidth(seam))));
  `)
 }
 const star=new T.BufferGeometry(),arms=[]
 function arm(i){
  const a=i*PI/10,r=i%4===0?.96+.04*sin(i*4):i%2?.54:.37
  return [cos(a)*r,sin(a)*r,0]
 }
 for(let i=0;i<20;i++)arms.push(0,0,.31,...arm(i),...arm(i+1))
 star.setAttribute('position',new T.Float32BufferAttribute(arms,3));star.computeVertexNormals()
 const flesh=new T.MeshLambertMaterial({side:T.DoubleSide,emissive:0x38120b})
 for(const [a,b] of shores){
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
  if(len<22||a[3]+b[3]>.99)continue
  const angle=Math.atan2(dz,-dx)
  for(let s=9;s<len-6;s+=15+random()*17){
   const f=s/len,x=a[0]+dx*f,z=a[2]+dz*f
   if(apronDistance(x,z)<75||a[1]+(b[1]-a[1])*f<5)continue
   const key=Math.floor(x/900)+','+Math.floor(z/900)
   if(!shelfTiles.has(key))shelfTiles.set(key,{ledges:[],stars:[]})
   const tile=shelfTiles.get(key),w=6+random()*8,d=1.3+random()*2.6,h=random()*1.15
   const frame=new T.Matrix4().makeRotationY(angle+random()*.22-.11).setPosition(x,h,z)
   tile.ledges.push([frame.clone().scale(new V(w,1,d)),new T.Color(0x484946).lerp(new T.Color(0x888073),random())])
   if(random()>.39)continue
   const at=random()*.83-.56
   for(let j=0;j<3;j++){
    const y=.8+random()*2.05,r=.35+random()*.38
    const m=new T.Matrix4().makeRotationX(Math.atan(.2*d)).multiply(new T.Matrix4().makeRotationZ(random()*6.28))
    m.setPosition((at+j*.13)*w,y,(1.8-.2*y)*d+.035)
    tile.stars.push([m.premultiply(frame).scale(new V(r,r,r)),new T.Color(random()<.56?0xd75b23:0x873863)])
   }
  }
 }
 for(const tile of shelfTiles.values()){
  for(const [batch,geometry,paint,range] of [[tile.ledges,slab,material,1250],[tile.stars,star,flesh,440]]){
   if(!batch.length)continue
   const mesh=new T.InstancedMesh(geometry,paint,batch.length)
   batch.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
   mesh.computeBoundingSphere()
   mesh.userData.range=range;mesh.userData.tidal=true
   sceneryTiles.push(mesh);S.add(mesh)
  }
 }
}
if(R){buildShore();buildTideShelf()}
let boat=new T.Group();S.add(boat)
const white=0xfff8df,navy=0x123651,green=0x008578,red=0xe84930
function box(x,y,z,w,h,d,c,parent=boat){
 let m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}))
 m.position.set(x,y,z);parent.add(m);return m}
// Tapered ends, open vehicle deck and paired wheelhouses.
function deck(y,h,w,d,cut,color,offset=0){
 let a=w/2,b=d/2,shape=new T.Shape()
 shape.moveTo(-a+cut,-b)
 for(let [u,v] of [[a-cut,-b],[a,-b+cut*2],[a,b-cut*2],[a-cut,b],[-a+cut,b],[-a,b-cut*2],[-a,-b+cut*2]])shape.lineTo(u,v)
 shape.closePath()
 let m=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}),new T.MeshLambertMaterial({color}))
 m.rotation.x=-PI/2;m.position.set(0,y,offset);boat.add(m)
}
const glass=0x113145,blue=0x075892,steel=0x74949d
// Shorter aft overhang leaves the loading lanes visible from chase view.
const pearl=0xf3f7fa,rail=0xdce8ec,yellow=0xf4bc39,rubber=0x19252e
deck(-3,10,57,224,12,0x102535)
deck(7,1.8,60,226,12,blue)
deck(8.8,5.4,60,224,12,pearl)
deck(14.2,.8,58,222,12,0x526064)
deck(26,3.7,58,172,8,pearl,-12)
deck(29.7,9.3,50,148,6,pearl,-12)
deck(39,2,54,158,6,pearl,-12)
deck(41,6,34,78,4,pearl,-10)
function roundPart(x,y,z,r,h,color,axis='y'){
 let m=new T.Mesh(new T.CylinderGeometry(r,r,h,12),new T.MeshLambertMaterial({color}))
 if(axis==='x')m.rotation.z=PI/2
 if(axis==='z')m.rotation.x=PI/2
 m.position.set(x,y,z);boat.add(m)
}
for(let s of [-1,1]){
 box(s*29.4,11,0,1.5,1.5,171,blue)
 box(s*28.5,17.4,0,1.4,5,168,pearl)
 box(s*28.5,20,0,1.6,.45,168,navy)
 box(s*26,28.1,-12,6.2,.85,140,blue)
 for(let j=-7;j<=5;j++){
  box(s*25,34.5,j*10,1,4.7,8.4,glass)
  box(s*25.52,36.4,j*10,.13,.6,8.2,0x3e7288)
  box(s*26,22.7,j*10,3,7,2.6,pearl)
  box(s*26,42.6,j*10,.5,3.2,.5,rail)
 }
 for(let h of [42.4,44.1])box(s*26,h,-10,.53,.43,124,rail)
 for(let z of [-34,19]){
  box(s*21,42.6,z,7,3,21,pearl)
  roundPart(s*21,45,z,3,18,0xf56621,'z')
  box(s*21,47.6,z,4,1.5,11,pearl)
  for(let r of [-6,6])box(s*21,45,z+r,6.2,6.1,.7,rail)
 }
 box(s*12,54,0,10,16,16,blue)
 box(s*12,59,0,10.4,2,16.4,0x32b8c1)
 box(s*12,63,0,10.5,4,16.5,navy)
 for(let j of [-4,4]){
  roundPart(s*12,66,j,2.7,4,rubber)
  roundPart(s*12,67.6,j,2.88,.25,steel)
 }
 // Intake louvres, access hatches and the raised cap on each funnel.
 for(let j=0;j<6;j++){
  box(s*17.11,49+j*1.36,0,.28,.69,12,navy)
  box(s*12,49+j*1.36,8.11,7,.73,.32,navy)
 }
 if(s===1)for(let u of [-6,6]){
  box(u,47.6,-21,9,1.28,16,steel)
  box(u,48.4,-21,8.4,.46,15.4,rail)
  for(let v=-26;v<=-16;v+=2)box(u,48.68,v,7.45,.16,.76,steel)
 }
 for(let j of [-68,-42,-16,10,36,62]){
  box(s*29.94,9.21,j,1.08,7.8,3.11,rubber)
  box(s*30.48,9.21,j,.19,7.4,1.13,0x394853)
 }
 // Each wheelhouse faces its loading end. Keep the forward helm clear.
 let end=s<0?-65:40
 box(0,45,end,39,9,26,pearl)
 box(0,49,end,47,1,31,blue)
 box(0,56.9,end,48,2.8,32,pearl)
 box(0,52,end-s*8,44,7,13,glass)
 for(let side of [-1,1]){
  box(side*22,52,end+s*6,1,7,16,glass)
  box(side*22,55,end+s*14,2,2,2,side<0?red:green)
  box(side*18,18,s*101,1.8,6,12,pearl)
  box(side*16,12,s*110,3,8,3,rubber)
  box(side*17,20,s*106,1.3,2.7,1.4,yellow)
  for(let j of [-5,1,7,13])box(side*22.55,52.5,end+s*j,.36,6,.5,pearl)
 }
 if(s===1){
  box(0,52.5,53.5,44,6,1,glass)
  box(0,54.55,54.08,44,.96,.1,0x446e80)
  box(0,49.8,54.1,44,.6,.26,navy)
  for(let j=-4;j<=4;j++)box(j*5.3,52.6,54.25,.51,5.8,.35,pearl)
 }else for(let i=-2.5;i<=2.5;i++)box(i*7,52,-79,.32,7,1,navy)
 // Radar scanner, antenna pedestal and low roof hatch.
 box(0,58.62,end+s*6,12,.78,6,steel)
 box(0,59.18,end+s*6,11.44,.47,5.43,rail)
 roundPart(0,60.84,end,1.65,5,navy)
 box(0,63.49,end,14.5,.92,1.72,rail)
 box(0,63.94,end,12,.13,1.17,steel)
 for(let u of [-19,19]){
  box(u,58.65,end,2.46,.74,22,steel)
  for(let j of [-7,0,7])box(u,59.34,end+j,1.93,.69,4,rail)
 }
 let mast=end-9*s
 roundPart(0,66,mast,.78,17,rail)
 for(let h of [64,71])box(0,h,mast,16,.65,1,rail)
 for(let u of [-7,7]){
  roundPart(u,67,mast,.25,7,rail)
  roundPart(u*1.95,60,end,2,3.4,rail)
  roundPart(u*1.95,65,end,.19,8,navy)
 }
 box(0,76,mast,.55,8,.55,navy)
 if(s===1)roundPart(0,85,mast,.34,16,rail)
 roundPart(0,s===1?93:79,mast,.73,1.4,red)
 // Stand proud of the end wall. Flush faces flickered as the vessel rolled.
 let wall=s===1?62:-86
 for(let j=-3;j<=3;j++){
  box(j*5.35,34.6,wall+s*.38,4.45,4.7,.62,glass)
  box(j*5.35,36.4,wall+s*.74,4.3,.63,.14,0x416d81)
 }
 for(let j=-4;j<=4;j++)box(j*5,42.6,wall+s*4,.46,3.3,.46,rail)
 for(let h of [42.5,44.2])box(0,h,wall+s*4,41,.46,.46,rail)
}
// Paired life rings flank the aft promenade.
for(let side of [-1,1]){
 let ring=new T.Mesh(new T.TorusGeometry(1.14,.38,6,18),new T.MeshLambertMaterial({color:0xff571d}))
 ring.position.set(side*17,42.65,66.6);boat.add(ring)
 for(let j of [-1,1])box(side*17,42.65+j*1.14,66.65,.5,.84,.86,rail)
 box(side*20,22,72,2,9,2,pearl)
 box(side*20,21.5,73.1,2,1.5,.34,yellow)
 box(side*22,16,83,3,1.7,4,navy)
 roundPart(side*22,17.7,83,1,2,rubber)
}
// Ramp threshold, safety chain, lane paint and rubber rubbing strips.
for(let lane of [-2,-1,0,1,2])box(lane*8,15.09,0,.26,.16,216,abs(lane)===2?yellow:rail)
for(let s of [-1,1]){
 box(0,15.2,s*110,31,.4,1.2,yellow)
 box(0,17.1,s*108.8,32,.28,.32,0xeb8a28)
 box(0,10.4,s*112.25,29,1.3,.7,navy)
 for(let j of [-14,14])box(j,12,s*112.6,2.3,6,1.6,rubber)
}
// Four lanes of passenger vehicles, scaled to the ferry's deck clearance.
function car(x,z,paint,tall){
 let y=15.15,h=tall?3.7:3,roof=tall?8.2:6.5
 box(x,y+.03,z,6.9,.08,13.9,0x27353b)
 for(let j of [-4.15,4.15])roundPart(x,y+1,j+z,1.02,6.25,rubber,'x')
 box(x,y+1.85,z,6.14,2.13,13.1,paint)
 box(x,y+h-.32,z,6.08,.81,12.7,paint)
 // Taper the cabin and rake both windscreens.
 let cabin=new T.BoxGeometry(5.65,2.04,roof+1.65)
 let coords=cabin.attributes.position
 for(let i=0;i<coords.count;i++){
  if(coords.getY(i)<0)continue
  let rear=coords.getZ(i)>0
  coords.setX(i,coords.getX(i)*.89)
  coords.setZ(i,coords.getZ(i)+(rear?(tall?-.56:-1.62):1.91))
 }
 cabin.computeVertexNormals()
 let windows=new T.Mesh(cabin,new T.MeshLambertMaterial({color:0x203b50}))
 windows.position.set(x,y+h+.91,z+.6);boat.add(windows)
 box(x,y+h+2,z+(tall?1.26:.76),5.21,.37,roof-(tall?.68:1.73),paint)
 for(let s of [-1,1]){
  box(x+s*2.69,y+h+.9,z+.9,.36,2.05,.44,rubber)
  box(x+s*2.32,y+2.1,z+6.61,1.27,.9,.27,0xe42115)
  box(x+s*2.32,y+2.1,z-6.61,1.27,.74,.27,0xfff4c6)
  box(x+s*3.08,y+h+.22,z-2,.8,.54,.82,paint)
 }
 if(tall){
  for(let u of [-2.12,2.12])box(x+u,y+h+2.39,z+1.28,.23,.32,6.58,rubber)
  for(let v of [-.82,3.36])box(x,y+h+2.52,z+v,4.43,.22,.24,steel)
 }else if(paint===0x2364a1||paint===0x414e59){
  box(x,y+h+2.21,z+.7,3.84,.085,3.05,0x213643)
 }
 box(x,y+1.45,z+6.61,1.74,.65,.22,white)
 box(x,y+.94,z+6.61,5.8,.48,.24,rubber)
}
const cars=[0xb72228,0xdde5ea,0x2364a1,0x414e59,0x83969c,0xcc822a,0x1e4241,0xf6f7f5]
// A long load replaces two car spaces. Keep roof equipment below y=26.
function longLoad(x,z,kind){
 const rv=kind==='rv',trailer=kind==='boat',paint=rv?0xf4e8cc:0xc3452c
 function part(y,d,w,h,l,c,u=0){box(x+u,15.15+y,z+d,w,h,l,c)}
 for(let d of trailer?[4,7]:rv?[-8,7]:[-9,5,8])roundPart(x,16.25,z+d,1.1,6.94,rubber,'x')
 part(1.4,1,5.9,.7,22,steel)
 if(trailer){
  // The tow vehicle occupies the next car space forward.
  part(1.35,-12.6,.45,.42,5.4,steel)
  const hull=new T.BoxGeometry(6,2.5,19),v=hull.attributes.position
  for(let i=0;i<v.count;i++){
   const bow=v.getZ(i)<0,keel=v.getY(i)<0
   v.setX(i,v.getX(i)*(bow?.18:1)*(keel?.62:1))
   if(bow&&keel)v.setZ(i,-6)
  }
  hull.computeVertexNormals()
  const skiff=new T.Mesh(hull,new T.MeshLambertMaterial({color:pearl}))
  skiff.position.set(x,18.25,z+1.9);boat.add(skiff)
  part(4.4,4.2,5.05,.18,13.6,0x7896a0)
  part(5.15,1,3.6,1.6,2.3,navy)
  part(6.6,.3,3.8,1.35,.35,0x83bbcd)
  part(4,12.3,1.7,4,1.9,rubber)
  for(let side of [-1,1]){
   part(4.72,6,.28,.78,11,white,side*2.53)
   part(5,6.6,1.6,1.35,1.4,0xc87140,side*1.1)
  }
 }else{
  part(3.1,-9,6.5,3.9,6.5,paint)
  part(6,-9,6.3,2.35,6.1,glass)
  part(7.4,-9,6.6,.62,6.6,paint)
  part(5.43,3,6.62,7.6,17.9,rv?paint:0x809399)
  part(9.36,3,6.8,.34,18.2,pearl)
  if(rv){
   part(9.94,1,3.4,.82,4,white)
   part(6.48,12,4.7,2.45,.24,glass)
   roundPart(x,18.48,z+12.33,1.46,.88,rubber,'z')
   for(let side of [-1,1]){
    for(let d of [-2,5,9])part(6.7,d,.22,2.33,3.35,glass,side*3.32)
    part(4.4,3,.19,.7,17.8,0x298787,side*3.32)
   }
  }else{
   for(let d=-5;d<=11;d+=2)part(5.5,d,6.82,7.3,.23,0xaebabc)
   for(let side of [-1,1])part(5.6,12.04,.2,6.9,.24,steel,side*1.47)
  }
 }
 for(let side of [-1,1])part(2,12.09,1,.58,.36,red,side*2.49)
}
const manifest=[{0:'rv',8:'truck'},{0:'boat'},{4:'rv'},{0:'truck',10:'rv'}]
for(let lane=0;lane<4;lane++)for(let row=0;row<13;row++){
 const i=row*4+lane,load=manifest[lane][row],u=lane*8-12
 if(load){longLoad(u,92-row*15.6,load);row++;continue}
 car(u,99-row*15.6+(i%3)*.57,cars[(i*5+row*2+Math.floor(i*i/17))%cars.length],i%3===1)
}
// Recessed helm and instrument panels below the forward windows.
box(0,49.5,-77,42,1.5,4,navy)
for(let j=-2;j<=2;j++){
 box(j*4,50.55,-76,3.6,1.1,1,glass)
 box(j*4,50.6,-75.48,3,.7,.06,0x178899)
 for(let i=-1;i<=1;i++)box(j*4+i,50.14,-75.4,.25,.12,.1,i?green:red)
}
for(let j=-2;j<=2;j++)for(let i=-3;i<=3;i++){
 box(j*4+i*.34,50.68,-75.44,.18,.07+rand()*.32,.03,0x97f8cf)
}
// Small groups on the open promenade. Keep the rails clear and bake
// each pose into the existing ferry batch, including the sister ships.
const deckGuests=[]
function passenger(x,z,heading,h,coat,skin,hair,pose){
 deckGuests.push(new V(x,41+h*.64,z))
 const scale=h/6,first=boat.children.length
 for(let s of [-1,1]){
  box(s*.34,1.32,s*.14,.54,2.57,.68,0x253549)
  box(s*.34,.16,s*.14+.13,.59,.32,.99,0x151e24)
  let lift=.08
  box(s*.94,3.52,.39*lift,.48,1.93,.56,coat)
  boat.children.at(-1).rotation.x=-lift
  boat.children.at(-1).userData.arm=s
  box(s*.94,3.52-cos(lift),.39*lift+sin(lift),.38,.46,.42,skin).userData.arm=s
 }
 box(0,5.12,1.17,1.3,.88,.54,0x112133).userData.arm=2
 box(0,3.41,0,1.56,2.27,1.06,coat)
 roundPart(0,5.17,.07,.61,1.22,skin)
 roundPart(0,5.74,0,.67,.55,hair)
 if(pose===2)box(0,4.85,-.46,1.1,1.56,.43,hair)
 if(pose===1)box(0,5.58,.63,1.19,.15,.66,hair)
 for(let part of boat.children.slice(first)){
  part.userData.person=[x,z,heading,scale]
  part.scale.setScalar(scale)
  part.position.multiplyScalar(scale).applyAxisAngle(new V(0,1,0),heading).add(new V(x,41,z))
  part.rotateOnWorldAxis(new V(0,1,0),heading)
 }
}
passenger(-13,64,.64,6.4,0xe5552e,0xb57951,0x271e21,1)
passenger(-10,63,-.96,6,0x14727c,0xffcd98,0x783c22,2)
passenger(-2,60,1.43,6.3,0x334359,0x995b40,0x221f22,0)
passenger(1,61,-1.4,5.9,0xe1bc8e,0xc58e60,0x432723,2)
passenger(10,64,.08,6.5,0xf7ae34,0xf3bf92,0x972d28,0)
passenger(13,64,.32,4.6,0x469cca,0xffd3a2,0x573325,1)
passenger(24,3,1.57,6.1,0xcc4440,0xbb794f,0x201f23,2)
passenger(24,-1,1.31,6.45,0xe1d4bc,0xdbae86,0x32343a,0)
passenger(-24,-15,-1.57,6.2,0x377995,0xeab58a,0x693c27,1)
// Batch the rigid ferry parts into a single draw call.
let hull=[],normals=[],paint=[],people=[],stance=[]
for(let part of boat.children){
 part.updateMatrix()
 let g=part.geometry.index?part.geometry.toNonIndexed():part.geometry
 g.applyMatrix4(part.matrix)
 hull.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array)
 let person=part.userData.person||[0,0,0,0]
 for(let i=0;i<g.attributes.position.count;i++){
  paint.push(...part.material.color.toArray())
  people.push(...person);stance.push(part.userData.arm||0)
 }
}
boat.clear()
let vessel=new T.BufferGeometry()
for(let [key,data] of [['position',hull],['normal',normals],['color',paint]])vessel.setAttribute(key,new T.Float32BufferAttribute(data,3))
// Classify saloon and wheelhouse glass separately. The rigid batch and all sister vessels
// share a material so changes in visibility affect the whole fleet.
const saloon=new Float32Array(hull.length/3),glassColor=new T.Color(glass)
for(let i=0;i<saloon.length;i++){
 let j=3*i
 if(paint[j]!==glassColor.r||paint[j+1]!==glassColor.g||paint[j+2]!==glassColor.b)continue
 const h=hull[j+1]
 if(h>31&&h<38)saloon[i]=1
 else if(h>48&&h<56)saloon[i]=2
}
vessel.setAttribute('saloon',new T.BufferAttribute(saloon,1))
vessel.setAttribute('person',new T.Float32BufferAttribute(people,4))
vessel.setAttribute('stance',new T.Float32BufferAttribute(stance,1))
const reaction={value:new V()},gesture={value:new T.Vector4()}
let waveUntil=-1,braceUntil=-1
function reactOnDeck(dt){
 let wave=false,photo=0
 for(let s of traffic)if(s.kind==='Ferry'&&s.body.visible&&s.body.position.distanceTo(boat.position)<1150)wave=true
 for(let animal of pod){
  let p=animal.body.position
  if(animal.body.visible&&p.y> -7&&p.distanceTo(boat.position)<1200&&inSight(animal)){
   photo=(p.x-x)*cos(yaw)+(p.z-z)*sin(yaw)>0?1:-1
   break
  }
 }
 if(!photo){
  let target=glimpse?.ship||coastScenes.find(s=>s.nearby&&s.distance<800&&inSight(s)&&/otter|lion|seal|porpoise|kingfisher/i.test(s.kind))
  if(target){
   let p=target.body.position
   photo=(p.x-x)*cos(yaw)+(p.z-z)*sin(yaw)>0?1:-1
  }
 }
 let r=reaction.value,k=1-Math.exp(-dt*4),g=gesture.value
 if(highlight&&highlight.d<150&&(highlight.danger||abs(speed)>6))braceUntil=t+1.2
 g.x+=((t<braceUntil?1:0)-g.x)*k
 g.y+=((t<waveUntil?1:0)-g.y)*k
 g.z=x;g.w=z
 r.x+=((wave&&!photo?1:0)-r.x)*k
 r.y+=(photo-r.y)*k
 r.z+=(weather.rainfall.value-r.z)*(1-Math.exp(-dt*2))
}
// Rotate sleeves and hands about the shoulder. A separate local transform
// turns the whole passenger towards wildlife or moves them under cover.
const passengerVertex=`
 attribute vec4 person;
 attribute float stance;
 uniform vec3 reaction;
 uniform vec4 gesture;
 uniform float weatherTime;
 mat2 rotateDeck(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 vec3 animateDeck(vec3 p){
  if(person.w==0.)return p;
  vec3 local=p-vec3(person.x,41.,person.y);
  local.xz=rotateDeck(person.z)*local.xz;
  float own=1.-step(10.,distance(modelMatrix[3].xz,gesture.zw));
  float brace=gesture.x*own,greet=gesture.y*own;
  float arm=stance,photo=abs(reaction.y)*(1.-greet)*(1.-brace)*own;
  float point=step(.5,fract(abs(person.x)*.37));
  float wave=max(greet,reaction.x)*(1.-brace);
  float phase=weatherTime*6.+person.x;
  float h=person.w;
  if(abs(arm)==1.){
   float lift=photo*mix(2.14,arm>0.?1.72:.12,point)+brace*1.24;
   if(arm>0.)lift+=wave*(2.6+.3*sin(phase));
   local.yz=rotateDeck(-lift)*(local.yz-vec2(4.42,.0)*h)+vec2(4.42,.0)*h;
   local.x-=arm*photo*.37*h*(1.-point);
   if(arm>0.)local.x+=wave*.72*h*sin(phase);
  }
  if(arm==2.)local=mix(vec3(0.,3.5,0.)*h,local,photo*(1.-point));
  local.y*=1.-.14*brace;
  local.z+=max(0.,local.y-2.*h)*brace*.28;
  float heading=mix(mix(person.z,0.,greet),sign(reaction.y)*1.57,photo);
  local.xz=rotateDeck(-heading)*local.xz;
  float shelter=smoothstep(.1+.013*abs(person.x),.96,reaction.z);
  vec2 indoors=person.y>54.?vec2(person.x,49.):vec2(sign(person.x)*13.,person.y);
  local.y+=sin(phase*1.8)*.22*sin(shelter*3.14);
  return local+vec3(mix(person.x,indoors.x,shelter),41.,mix(person.y,indoors.y,shelter));
 }
`
const shipPaint=new T.MeshLambertMaterial({vertexColors:true})
shipPaint.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,weather,{grain:{value:grain},reaction,gesture})
 shader.vertexShader=passengerVertex+'attribute float saloon; varying vec3 shipSite; varying float lamp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed=animateDeck(position);shipSite=position;lamp=saloon;')
 shader.fragmentShader='uniform sampler2D grain; varying vec3 shipSite; uniform float dusk,rainfall,mistLevel,night; varying float lamp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 // A little nonslip grain on painted decks and shade under deck lips.
 float deckNoise=texture2D(grain,(shipSite.xz+shipSite.y*.42)/210.).r;
 float lip=min(abs(shipSite.y-26.),abs(shipSite.y-39.));
 outgoingLight*=.97+.15*(deckNoise-.5)-.24*(1.-smoothstep(0.,2.4,lip));
 if(abs(shipSite.y-41.)<.05){
  float seam=abs(fract(shipSite.x/4.)-.5);
  outgoingLight*=mix(.80+.15*smoothstep(.01,.09,seam),.935,smoothstep(.7,3.,fwidth(shipSite.x)));
 }
 if(lamp>1.5){
  float panel=1.-smoothstep(49.7,53.6,shipSite.y);
  float ceiling=smoothstep(52.,55.5,shipSite.y);
  vec3 cabin=vec3(.19,.115,.054)+panel*vec3(.015,.185,.19)+ceiling*vec3(.25,.145,.056);
  outgoingLight+=cabin*max(.38*dusk+.86*night,.18*rainfall+.08*mistLevel);
 }else if(lamp>.5){
  float cabin=fract((abs(shipSite.x)>23.?shipSite.z*.1:shipSite.x/5.35)+.5);
  float warm=.48+.36*smoothstep(32.,36.,shipSite.y);
  warm*=.62+.38*smoothstep(.03,.18,min(cabin,1.-cabin));
  outgoingLight+=lamp*vec3(1.,.56,.21)*warm*max(.72*dusk+.94*night,.37*rainfall+.25*mistLevel);
 }
 if(lamp>.5){
  float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
  outgoingLight+=vec3(.08,.145,.18)*(.22+rim)*(1.-night);
 }
 #include <opaque_fragment>
 `)
}
boat.add(new T.Mesh(vessel,shipPaint))
// A cloth panel fixed to the aft mast. The shared material follows the
// apparent wind on the player ferry and the prevailing wind on docked ships.
// Integrate gusts rather than multiplying changing wind speed by time.
// Each ferry has its own apparent wind and gets a separate phase.
function flyEnsign(hull,speed,dt){
 const flag=hull.getObjectByName('Canadian flag')
 if(!flag)return
 if(!flag.userData.rigged){
  const shared=flag.material
  flag.material=new T.ShaderMaterial({
   side:T.DoubleSide,vertexShader:shared.vertexShader,fragmentShader:shared.fragmentShader,
   uniforms:{...shared.uniforms,flow:{value:weather.gustDir.value.clone().multiplyScalar(windKnots)},phase:{value:0}}
  })
  flag.userData.rigged=true
  flag.material.uniforms.phase.value=(hull.id*.937)%(2*PI)
 }
 const rig=flag.material.uniforms
 hull.updateWorldMatrix(true,false)
 const m=hull.matrixWorld.elements
 const wx=weather.gustDir.value.x*windKnots+speed*m[8]
 const wz=weather.gustDir.value.y*windKnots+speed*m[10]
 const k=1-Math.exp(-dt*4.6)
 const flow=rig.flow.value
 flow.x+=(wx-flow.x)*k;flow.y+=(wz-flow.y)*k
 rig.phase.value+=dt*(3.95+.23*min(38,flow.length()))
}
if(R){
 const cloth=document.createElement('canvas')
 cloth.width=512;cloth.height=256
 const pen=cloth.getContext('2d')
 pen.fillStyle='#fffdf6';pen.fillRect(0,0,512,256)
 pen.fillStyle='#e00021';pen.fillRect(0,0,128,256);pen.fillRect(384,0,128,256)
 pen.translate(256,128)
 const leaf=[[0,-103],[19,-67],[39,-77],[29,-22],[52,-46],[58,-33],[97,-40],[85,-5],[99,1],[49,43],[54,61],[5,54],[7,103]]
 pen.beginPath()
 for(const [x,y] of leaf)pen.lineTo(x,y)
 for(const [x,y] of leaf.reverse())pen.lineTo(-x,y)
 pen.fill()
 const ensign=new T.CanvasTexture(cloth)
 ensign.colorSpace=T.SRGBColorSpace
 ensign.anisotropy=min(4,R.capabilities.getMaxAnisotropy())
 const flag=new T.Mesh(new T.PlaneGeometry(20,10,26,8),new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{ensign:{value:ensign},night:weather.night,dusk:weather.dusk,density:weather.density,haze:weather.haze},
  vertexShader:`uniform float phase;uniform vec2 flow;
   varying vec2 clothUV;varying vec3 clothPos;
   void main(){
    clothUV=uv;
    float u=uv.x,h=uv.y-.5;
    float force=smoothstep(0.,27.,length(flow));
    vec2 along=normalize(flow+vec2(.001,0.));
    vec2 side=vec2(-along.y,along.x);
    float curl=u*8.8-phase+h*(1.3+sin(phase*.67))+.52*sin(phase*.49+u*3.);
    float folds=sin(curl)+.32*sin(curl*1.78-1.7*h)+.19*u*sin(23.*u-2.4*phase+5.*h);
    float bow=sin(3.14*u)*(1.7+.88*sin(.71*phase));
    float billow=bow+u*(1.9+.53*force)*folds;
    float sag=(1.-exp(-3.*u))*(5.6-4.85*force);
    float lift=u*(.84*sin(curl+1.3)+.6*sin(.76*phase)+.42*folds*h);
    vec3 world=modelMatrix[1].xyz*(position.y-sag+lift);
    world.xz+=along*(u*(15.9+2.7*force)-u*.78*folds*folds)+side*billow;
    world=modelMatrix[3].xyz+.84*world;
    clothPos=world;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`uniform sampler2D ensign;uniform float night,density,dusk;uniform vec3 haze;
   varying vec2 clothUV;varying vec3 clothPos;
   void main(){
    vec3 normal=normalize(cross(dFdx(clothPos),dFdy(clothPos)));
    float lighting=.62+.49*abs(dot(normal,vec3(.55,.63,.55)))+.12*normal.y;
    float range=distance(cameraPosition,clothPos);
    vec3 ink=texture2D(ensign,clothUV).rgb*lighting*(1.-.74*night-.13*dusk);
    gl_FragColor=vec4(mix(haze,ink,exp(-range*range*density*density)),1.);
    #include <colorspace_fragment>
   }`
 }))
 flag.name='Canadian flag';flag.position.set(0,87.8,31)
 flag.geometry.boundingSphere=new T.Sphere(new V(),26)
 boat.add(flag)
}
// A local canvas texture keeps the fictional vessel's name legible up close.
if(R){
 let sign=document.createElement('canvas')
 sign.width=1024;sign.height=128
 let ctx=sign.getContext('2d')
 ctx.fillStyle='#153b59';ctx.textAlign='center';ctx.font='bold 91px Arial'
 ctx.fillText('ISLAND PASSAGE',512,97)
 let ink=new T.CanvasTexture(sign)
 ink.colorSpace=T.SRGBColorSpace;ink.anisotropy=min(4,R.capabilities.getMaxAnisotropy())
 let plate=new T.Mesh(new T.PlaneGeometry(27,3.45),new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false}))
 plate.position.set(0,45.8,53.12);boat.add(plate)
}
// A moving ribbon follows the hull and recent track. Its cross-section
// separates bow waves from prop wash, then widens and dissipates.
const wakeSegments=144,wakeGeometry=new T.BufferGeometry()
const vertices=new T.BufferAttribute(new Float32Array((wakeSegments+1)*6),3)
const profile=new T.BufferAttribute(new Float32Array((wakeSegments+1)*8),4)
wakeGeometry.setAttribute('position',vertices)
wakeGeometry.setAttribute('profile',profile)
let indices=[]
for(let i=0;i<wakeSegments;i++){
 let n=i*2
 indices.push(n,n+1,n+2,n+1,n+3,n+2)
}
wakeGeometry.setIndex(indices)
const foam=new T.Mesh(wakeGeometry,new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,
 uniforms:{...weather,grain:{value:grain},clock:{value:0}},
 vertexShader:`attribute vec4 profile;
 varying vec4 flow;varying vec2 world;
 void main(){
  world=position.xz;flow=profile;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`uniform sampler2D grain;uniform float clock,dusk,rainfall,mistLevel,night;
 varying vec4 flow;varying vec2 world;
 void main(){
  float aft=flow.y;
  float dist=max(aft,0.);
  float age=flow.z;
  vec2 p=world/256.;
  vec2 eddy=texture2D(grain,p*.055+clock*.003).rg-.5;
  vec2 q=p+eddy*.023;
  vec3 fine=texture2D(grain,q*.47-clock*.011).rgb;
  vec3 mid=texture2D(grain,q*.135+clock*.005).rgb;
  float churn=.44*mid.g+.31*fine.r+.25*texture2D(grain,q*1.15).b;
  float lateral=abs(flow.x+eddy.x*(6.+dist*.047)+3.*(mid.r-.5));
  float edge=19.+14.*smoothstep(-204.,-141.,aft)+.195*(aft+202.);
  float width=5.+(aft+208.)*.024;
  float crest=exp(-pow(abs(lateral-edge)/width,2.));
  float secondary=exp(-pow(abs(lateral-edge*.78)/(width*.49),2.));
  float wash=exp(-pow(abs(lateral-14.)/(18.+dist*.094),2.))*smoothstep(-28.,26.,aft);
  float turbulence=1.-smoothstep(.0,edge+width,lateral);
  float bubbles=smoothstep(.32,.76,churn+.21*eddy.y+.17*(mid.b-.5));
  float lace=smoothstep(.36,.77,churn+.22*(fine.g-.5));
  float strength=(crest*(.39+bubbles)+secondary*.49*lace+wash*(.21+bubbles)+turbulence*.24*lace);
  float fade=(1.-smoothstep(.25,5.6,age))*smoothstep(-210.,-162.,aft)*flow.w;
  vec3 waterTint=mix(vec3(.22,.46,.49),vec3(.39,.34,.38),dusk);
  vec3 foamTint=mix(vec3(.77,.85,.85),vec3(.86,.69,.58),dusk);
  waterTint*=1.-.67*night;
  foamTint*=1.-.52*night-.24*rainfall-.11*mistLevel;
  vec3 color=mix(waterTint,foamTint,clamp(.28+lace*.58+crest*.13+wash*.13,0.,1.));
  float glimmers=smoothstep(.61,.82,.58*fine.b+.42*mid.g);
  color+=vec3(.01,.75,.95)*night*(.18+glimmers)*min(1.,strength);
  gl_FragColor=vec4(color,min(.69,strength*.66*fade));
 }`
}))
foam.frustumCulled=false;S.add(foam)
let trail=[],track=[]
function updateWake(dx,dz){
 let sign=speed===0&&track.length?track[0].sign:speed<0?-1:1
 let intensity=min(1,abs(speed)/13)
 let stern={x:x-dx*sign*98,z:z-dz*sign*98,dx:dx*sign,dz:dz*sign,t,intensity,sign}
 let last=track[0]
 if(last&&last.sign!==sign)track=[]
 if(intensity>.02&&(!track.length||t-track[0].t>.043))track.unshift(stern)
 track=track.filter(p=>t-p.t<5.6)
 let i=0,dist=0,previous=stern
 function row(p,d){
  let width=65+(d+210)*.26
  for(let s of [-1,1]){
   let offset=s*width
   vertices.setXYZ(i,p.x-p.dz*offset,.42,p.z+p.dx*offset)
   profile.setXYZW(i,offset,d,t-p.t,p.intensity)
   i++
  }
 }
 for(let j=0;j<=10;j++){
  let d=210-j*21
  row({...stern,x:stern.x+d*stern.dx,z:stern.z+d*stern.dz},-d)
 }
 let samplesLeft=track.length
 for(let p of track){
  dist+=Math.hypot(p.x-previous.x,p.z-previous.z)
  row({...p,intensity:p.intensity*min(1,--samplesLeft/9)},dist);previous=p
 }
 wakeGeometry.setDrawRange(0,(i/2-1)*6)
 vertices.needsUpdate=profile.needsUpdate=true
 foam.material.uniforms.clock.value=t
}
let x,z,yaw,speed,power,turn,mode=0,t=0,pause=false,keys={},notice=0,brake=false
let sailing=sailings[0],route=sailing.points,goal=route.length-1,arrival=course(route[goal-1],route[goal])
const routeScreen=$('departures'),weatherScreen=$('weatherMenu'),settingsScreen=$('settingsMenu')
const harbour=document.querySelector("main")
// Restore Starry Night for phones with cached three-scene markup.
function restoreWeatherOptions(){
 for(let grid of document.querySelectorAll('.scenes')){
  let night=grid.querySelector('[data-scene=night]')
  if(!night){
   night=document.createElement('button')
   night.dataset.scene='night';night.setAttribute('aria-pressed','false')
   grid.append(night)
   if(routeScreen.contains(grid))grid.style.gridTemplateColumns='repeat(4,1fr)'
  }
  if(night.textContent!=='Starry Night')night.textContent='Starry Night'
 }
}
restoreWeatherOptions()
let opening=true
function menuOpen(){return opening||$('postcard').open||settingsScreen.open||$('print').open||routeScreen.open||weatherScreen.open||$('journal').open}
function chooseTrip(trip){
 const chosen=routeScreen.querySelector('[data-scene][aria-pressed=true]').dataset.scene
 if(chosen!==sceneKey)applyScene(chosen)
 opening=false;harbour.classList.remove("harbour")
 applyDifficulty()
 sailing=trip;mission=trip!==roam
 inbound=mission&&pendingInbound
 route=inbound?trip.points.slice().reverse():trip.points
 goal=mission?route.length-1:Infinity
 $('bearing').style.display=mission?'':'none'
 $('finishRoam').hidden=mission
 if(mission)arrival=course(route[goal-1],route[goal])
 $('destination').textContent=destinationName().toUpperCase()
 $('success').querySelector('h2').textContent='Welcome to '+destinationName()+'!'
 if(mission){
  berth.position.set(route[goal][0],1.1,route[goal][1]);berth.rotation.y=-arrival
 }
 if(mission)markers.forEach(({buoy},i)=>{
  if(i+1<goal)buoy.position.set(route[i+1][0],0,route[i+1][1])
 })
 routeScreen.close()
 restart()
}
function showMenu(menu){
 if(menu===routeScreen){
  pendingInbound=inbound;selectDestination(sailing)
  if(!opening){
   selectSceneTile(routeScreen,sceneKey)
   document.querySelector('input[name=difficulty][value='+activeLevel+']').checked=true
   showTimetable()
  }
 }
 releaseControls();menu.showModal();syncSound()
}
for(let menu of [routeScreen,weatherScreen,settingsScreen,$('journal')])menu.onclose=()=>{releaseControls();syncSound()}
$('settings').onclick=()=>{
 if(shutterBusy||failed||secured||!$('panel').hidden)return
 showMenu(settingsScreen)
}
$('closeSettings').onclick=()=>settingsScreen.close()
$('restartVoyage').onclick=()=>{settingsScreen.close();showMenu(routeScreen)}
$('forecast').onclick=()=>showMenu(weatherScreen)
$('backTrip').onclick=()=>routeScreen.close()
$('backWeather').onclick=()=>weatherScreen.close()
const roam={name:'Roam Around',points:[swartz],fast:true}
const choices=[...sailings,roam]
let selectedTrip=sailing,inbound=false,pendingInbound=false
const originName=()=>inbound?sailing.name:'Swartz Bay'
const destinationName=()=>inbound?'Swartz Bay':sailing.name
function updatePorts(){
 const free=selectedTrip===roam
 $('direction').classList.toggle('roaming',free)
 $('fromPort').textContent=pendingInbound?selectedTrip.name:'Swartz Bay'
 $('toPort').textContent=free?'':pendingInbound?'Swartz Bay':selectedTrip.name
}
$('swapPorts').onclick=()=>{
 if(selectedTrip===roam)return
 pendingInbound=!pendingInbound
 updatePorts()
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const timing={duration:240,easing:'ease-out'}
 $('swapPorts').firstElementChild.animate([{transform:'rotate(0)'},{transform:'rotate(180deg)'}],timing)
 for(const [id,x] of [['fromPort',10],['toPort',-10]]){
  $(id).animate([{opacity:.2,transform:'translateX('+x+'px)'},{opacity:1,transform:'translateX(0)'}],timing)
 }
}
function selectDestination(trip){
 selectedTrip=trip
 if(trip===roam)pendingInbound=false
 updatePorts()
 for(let [i,button] of [...$('options').children].entries()){
  let active=choices[i]===trip
  button.setAttribute('aria-pressed',String(active))
 }
}
$('startJourney').onclick=()=>chooseTrip(selectedTrip)
for(let trip of choices){
 let row=document.createElement('button')
 if(trip===roam){
  row.innerHTML='<span>'+trip.name+'</span>'
 }else{
  let km=trip.points.reduce((sum,[a,b],i,p)=>i?sum+Math.hypot(a-p[i-1][0],b-p[i-1][1]):0,0)/1000
  row.innerHTML='<span>'+trip.name+'<small>'+trip.island+'</small></span><em>'+km.toFixed(1)+' km<small></small></em>'
 }
 row.dataset.port=trip===roam?'∞':sailings.indexOf(trip)+1
 row.onclick=()=>selectDestination(trip)
 $('options').append(row)
}
selectDestination(sailing)
function selectedLevel(){
 return document.querySelector('input[name=difficulty]:checked').value
}
function showTimetable(){
 let level=selectedLevel()
 $('options').querySelectorAll('button').forEach((button,i)=>{
  const stamp=button.querySelector('em small')
  if(!stamp)return
  stamp.hidden=level==='relaxed'
  stamp.textContent=stamp.hidden?'':'Target '+shortClock(choices[i].schedule[level])
 })
}
$('difficulty').onchange=showTimetable
showTimetable()
function selectSceneTile(container,key){
 for(const item of container.querySelectorAll('[data-scene]'))item.setAttribute('aria-pressed',String(item.dataset.scene===key))
}
function applyScene(key){
 if(sceneKey!==key&&key==='night')resetSky()
 sceneKey=key
 if(sceneKey==='night'&&incident&&!incident.ship)incident.end=min(incident.end,t+6)
 selectSceneTile(document,key)
 if(weatherScreen.open)weatherScreen.close()
 beginTransition()
 if(routeScreen.open)transitionAge=transitionSeconds
 changeWeather(0)
 renderScene()
}
for(const btn of document.querySelectorAll('[data-scene]')){
 btn.onclick=()=>{
  // Restart is a proposal until Start the Journey. Cancelling keeps the current scene.
  if(routeScreen.open&&!opening)selectSceneTile(routeScreen,btn.dataset.scene)
  else applyScene(btn.dataset.scene)
 }
}
const distanceText=d=>d>=1000?(d/1000).toFixed(1)+' km':Math.round(d)+' m'
let intro=0,rudder=0,throttle=0,helmHintTime=0,orbitHintTime=0
let collision=null
let arrivalView=null
let brakeHeld=false,mission=true,leg=1,secured=false,holdTime=0,failed=false
function reset(approach=false){
 $('trim').hidden=true
 leeway=0;intro=approach?0:1;rudder=0
 if(R)mode=0
 helmHintTime=approach?0:6
 orbitHintTime=approach?0:7
 $('orbitHint').hidden=true
 $('helmHint').hidden=true
 $('helm').removeAttribute('aria-describedby')
 $('startHint').hidden=approach
 if(!approach)$('lever').setAttribute('aria-describedby','startHint')
 else $('lever').removeAttribute('aria-describedby')
 arrivalView=null;secured=false;holdTime=0;failed=false;leg=approach?goal:1
 ;[x,z]=route[approach?goal-1:0]
 yaw=approach?arrival:mission?course(route[0],route[1]):departure
 speed=power=turn=0;trail=[];track=[];brake=brakeHeld=false;keys={}
 $('loss').hidden=true;$('dockTip').hidden=true;$('lever').classList.remove('ready');$('success').hidden=true
}
reset()
// The crossing clock advances only while the player has control.
const species=['Gull','Bald eagle','Sea lions','Black bears','Dolphins','Pod of orcas','Whale','Bigfoot','Harbour porpoises','Sea otter','Belted kingfisher']
function newTrip(previous=null){
 let budget=sailing.schedule?.[activeLevel]
 // A docking retry starts a fresh scoring attempt within the same journey.
 const path=previous?previous.path.slice():[route[0]]
 if(previous)path.push([...route[goal-1],true])
 return {metres:previous?.metres??0,path,practice:!!previous,budget,delay:0,credit:0,started:false,usedThrottle:false,closeCalls:0,close:false,
  photos:previous?.photos??[],sightings:previous?.sightings??new Map(),elapsed:previous?.elapsed??0,
  nextScan:0,events:0,helped:0,requests:0,entry:null}
}
let activeLevel=selectedLevel(),logbook=newTrip()
function voyageEvent(name,details={}){
 if(opening)return
 trackPassage(name,{
  route:sailing.name,direction:mission?(inbound?'inbound':'outbound'):'roam',
  scene:sceneKey,difficulty:activeLevel,practice:logbook.practice,...details
 })
}
showSchedule()
function trackTrip(dt){
 if(secured||failed)return
 let l=logbook
 if(throttle||abs(speed)>.1)l.started=true
 if(!l.started||!dt)return
 l.elapsed+=dt
 let near=highlight?.danger&&highlight.d<210
 if(near&&!l.close)l.closeCalls++
 l.close=near
 if(highlight?.danger)l.yieldUntil=t+12
 const [u,v]=l.path.at(-1)
 if(Math.hypot(x-u,z-v)>90)l.path.push([x,z])
 if(!mission)return
 // Only slowdowns count. A warning at full steam earns no time.
 if((highlight?.danger||incident||t<l.yieldUntil)&&(!throttle||abs(speed)<5)){
  l.delay+=dt
  l.credit=max(0,l.delay-sailing.schedule.traffic)
 }
 if(!l.practice)showSchedule()
 if(leg===goal){
  let {gap}=berthFrame(x,z)
  if(gap>38)l.entry=null
  else if(l.entry===null)l.entry=abs(speed)
 }
}
function shortClock(s){
 return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
}
function scoredSeconds(l){return Math.floor(l.elapsed)-Math.floor(l.credit)}
function showSchedule(){
 let l=logbook,el=$('schedule')
 el.hidden=l.practice||secured||!l.budget
 if(el.hidden){el.textContent='';return}
 let label=shortClock(scoredSeconds(l))+' / '+shortClock(l.budget)
 if(el.textContent!==label)el.textContent=label
}
function clockText(s){return Math.floor(s/60)+'m '+String(Math.floor(s%60)).padStart(2,'0')+'s'}
function row(list,name,note,value,style=''){
 let dt=document.createElement('dt'),dd=document.createElement('dd')
 dt.textContent=name;dd.textContent=value;dd.className=style
 if(note){let small=document.createElement('small');small.textContent=note;dt.append(small)}
 list.append(dt,dd)
}
function captainReport(offset,error){
 let l=logbook,scores=$('scores'),late=l.budget?max(0,scoredSeconds(l)-l.budget):0
 let safety=max(0,100-contacts*35-l.closeCalls*8)
 let precision=max(0,100-abs(offset)*1.45-abs(error)*2-max(0,(l.entry||0)-1)*7)
 let onTime=l.budget?max(0,100-150*late/l.budget):0
 let sailingScore=safety*.5+precision*.35
 let grade=Math.round(l.practice?precision:l.budget?sailingScore+onTime*.15:sailingScore/.85)
 $('stamp').textContent=grade+' / 100'
 $('success').querySelector('h2').textContent=destinationName()
 $('success').querySelector('p').textContent=l.practice?'Docking practice · Lines secured':'From '+originName()+' · '+clockText(l.elapsed)
 scores.replaceChildren()
 if(!l.practice){
  row(scores,'Safety',contacts+' wildlife contacts · '+l.closeCalls+' close calls',safety)
  if(l.budget)row(scores,'Punctuality','Target '+clockText(l.budget)+(late?' · '+late+'s late':' · On time')+(l.credit>=1?' · '+Math.floor(l.credit)+'s excused':''),Math.round(onTime))
 }
 l.docking=Math.round(precision)
 row(scores,'Docking',abs(offset).toFixed(1)+' m off centre · '+abs(error).toFixed(1)+'° · '+(l.entry||0).toFixed(1)+' kn entry',Math.round(precision))
 $('notes').textContent=l.practice?'Practice scores count docking only.':l.sightings.size+(l.sightings.size===1?' sighting · ':' sightings · ')+l.photos.length+(l.photos.length===1?' photo':' photos')+(l.requests?' · '+l.helped+' of '+l.requests+' calls answered':'')
}
function record(name){
 let l=logbook
 if(l.sightings.has(name))return
 l.sightings.set(name,l.elapsed)
 voyageEvent('wildlife-sighted',{species:name})
}
// Index the actual island tops and vertical cliff faces once. A line of
// sight only visits local cells, including terrain below the camera.
function terrainVisibility(positions){
 const cells=new Map(),step=256,key=(u,v)=>u+v*65536,cell=n=>Math.floor(n/step)
 for(let i=0;i<positions.length;i+=9){
  const x0=cell(min(positions[i],positions[i+3],positions[i+6]))
  const x1=cell(max(positions[i],positions[i+3],positions[i+6]))
  const z0=cell(min(positions[i+2],positions[i+5],positions[i+8]))
  const z1=cell(max(positions[i+2],positions[i+5],positions[i+8]))
  for(let u=x0;u<=x1;u++)for(let v=z0;v<=z1;v++){
   const id=key(u,v)
   if(!cells.has(id))cells.set(id,[])
   cells.get(id).push(i)
  }
 }
 const ray=new T.Ray(),a=new V(),b=new V(),c=new V(),hit=new V()
 return (eye,aim)=>{
  ray.origin.copy(eye);ray.direction.subVectors(aim,eye)
  const distance=ray.direction.length()
  if(distance<.1)return true
  ray.direction.divideScalar(distance)
  const dx=aim.x-eye.x,dz=aim.z-eye.z,low=min(eye.y,aim.y)
  // Step along the segment, covering both cells at grid crossings.
  const steps=max(1,Math.ceil(max(abs(dx),abs(dz))/step))
  let x0=cell(eye.x),z0=cell(eye.z)
  for(let j=1;j<=steps;j++){
   const x1=cell(eye.x+dx*j/steps),z1=cell(eye.z+dz*j/steps)
   for(let u=min(x0,x1);u<=max(x0,x1);u++)for(let v=min(z0,z1);v<=max(z0,z1);v++){
    if(j>1&&u===x0&&v===z0)continue
    const faces=cells.get(key(u,v))
    if(!faces)continue
    for(const i of faces){
     if(positions[i+1]<low&&positions[i+4]<low&&positions[i+7]<low)continue
     a.fromArray(positions,i);b.fromArray(positions,i+3);c.fromArray(positions,i+6)
     if(ray.intersectTriangle(a,b,c,false,hit)&&eye.distanceToSquared(hit)<(distance-.05)**2)return false
    }
   }
   x0=x1;z0=z1
  }
  return true
 }
}
const clearTerrain=R?terrainVisibility(geo.attributes.position.array):()=>true
const sightPoint=new V(),railPoint=new V(),subjectPoint=new V()
function railEye(aim,out){
 const a=Math.atan2(aim.x-x,z-aim.z),offset=a-yaw
 const reach=min(26/max(.01,abs(sin(offset))),82/max(.01,abs(cos(offset))))
 return out.set(x+sin(a)*reach,47+boat.position.y,z-cos(a)*reach)
}
function visibleFromFerry(aim){
 return clearTerrain(railEye(aim,railPoint),aim)&&clearTerrain(C.position,aim)
}
const subjectHeights={Ferry:32,Sailboat:28,Kayak:5,Motorboat:9,Superyacht:18,'Fishing boat':15,'Vintage schooner':39,'Tug and log boom':16,Swimmers:2}
function subjectHeight(actor,p){
 if(actor.eye!==undefined)return p.y+actor.eye
 if(actor.big!==undefined)return p.y+(actor.big?19:11)
 if(actor===flight)return p.y
 if(actor===timber)return 3
 if(actor===frenzy)return 18
 return subjectHeights[actor.kind]??max(4,p.y+4)
}
function inSight(actor){
 const p=actor.body.position
 return actor.body.visible&&inPhotoRange(p,actor===flight)&&visibleFromFerry(subjectPoint.set(p.x,subjectHeight(actor,p),p.z))
}
// Limit the field camera from the hull, independent of chase distance,
// orbit, zoom or the chart camera. Fog banks use the same visibility rule.
function inPhotoRange(p,airborne=false){
 const mist=weather.mistLevel.value
 if(mist<=.01)return true
 const limit=airborne&&p.y>=100?1500:600
 return hullToPoint(p.x-x,p.z-z,yaw)*mist<=limit*.77
}
function scanWildlife(){
 if(intro||secured||failed||t<logbook.nextScan)return
 logbook.nextScan=t+.25
 function spot(name,p,height,range){
  if(logbook.sightings.has(name)||!inPhotoRange(p)||Math.hypot(p.x-x,p.z-z)>range)return
  sightPoint.set(p.x,height,p.z)
  if(!visibleFromFerry(sightPoint))return
  sightPoint.project(C)
  if(abs(sightPoint.x)<1&&abs(sightPoint.y)<1&&abs(sightPoint.z)<1)record(name)
 }
 for(let b of birds)if(b.body.visible&&t-b.born>1)spot(b.eagle?'Bald eagle':'Gull',b.body.position,b.body.position.y,820)
 for(let p of pod)if(p.body.visible&&!p.dove&&p.body.position.y> -6)
  spot(p.kind==='whale'?'Whale':p.kind==='orca'?'Pod of orcas':'Dolphins',p.body.position,subjectHeight(p,p.body.position),1250)
 for(let s of coastScenes)if(s.nearby&&species.includes(s.kind))spot(s.kind,s.body.position,s.body.position.y+s.eye,s.range)
 for(let p of haulouts)spot('Sea lions',p,12,600)
 for(let p of [...legends,...bears])if(p.body.visible&&p.seen)spot(p.big?'Bigfoot':'Black bears',p.body.position,subjectHeight(p,p.body.position),1100)
}
// Single-colour field guide cuts, keyed to journal entries.
const cuts=[
 'M2 10Q13 5 24 13Q34 4 47 9Q32 9 25 18L18 20L21 16Q13 10 2 10Z',
 'M1 4L15 9L23 14L27 11L31 12L43 3L40 8L47 6L39 14L30 17L28 22L21 21L23 17L9 14L2 8L9 10Z',
 'M3 21Q6 15 20 14Q29 11 30 5Q31 0 37 4L43 6L41 9L36 9Q33 15 39 21L28 18L26 22L20 21L22 17Z',
 'M3 10Q5 4 19 6Q28 1 34 6Q37 1 39 7L45 12L39 15L33 13L34 22H28L25 16L14 15L10 22H5L6 15Z',
 'M1 19Q9 8 21 7L19 2Q25 1 29 7Q36 7 41 13L47 14L42 16Q32 12 27 14L20 21L21 14Q13 13 7 19L11 22L3 21Z',
 'M1 16Q14 15 20 9L18 0Q24 2 26 8Q40 8 46 17Q34 23 20 17L15 22L14 16L4 20Z M31 13Q35 10 38 13Q34 15 31 13Z',
 'M1 6L8 10L13 7L10 13Q16 15 22 11L25 8L28 11Q42 9 47 15Q41 21 30 20L25 23L21 19Q6 19 6 12Z M36 8Q35 2 29 2Q35 0 36 5Q38 0 43 2Q37 3 36 8Z',
 'M21 4Q23 0 27 4L28 7L34 11L38 18L34 17L29 12L28 16L34 23L27 22L23 17L18 23L12 23L18 17L19 11L11 16L10 13L17 7Z',
 'M1 19Q7 11 19 10L23 3L28 10Q42 10 47 18Q32 14 1 19Z',
 'M2 19Q4 10 26 12Q28 5 31 7Q37 2 40 6L44 5L44 9Q49 19 34 19Z',
 'M1 22L12 14Q10 10 22 7L17 2L29 4Q35 3 35 8L48 10L34 11Q29 21 18 18Z'
]
function showJournal(){
 photoRoll()
 const list=$('records')
 list.replaceChildren()
 let n=logbook.sightings.size
 $('logSummary').textContent=(inbound?sailing.name+' → Swartz Bay':sailing.name)+' · '+(n===1?'1 sighting':n+' sightings')
 for(let [k,time] of logbook.sightings){
  row(list,k,'',shortClock(time),'new')
  let cut=cuts[species.indexOf(k)]
  list.lastChild.previousSibling.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 48 24" aria-hidden="true"><path fill-rule="evenodd" d="'+cut+'"/></svg>')
 }
 $('logHint').textContent='Sightings and photos are kept for this journey only. Download photos before starting another sailing.'
 showMenu($('journal'))
}
$('viewLog').onclick=showJournal
$('closeLog').onclick=()=>$('journal').close()
function berthFrame(X,Z){
 let a=X-route[goal][0],b=Z-route[goal][1]
 return {gap:b*cos(arrival)-a*sin(arrival),offset:a*cos(arrival)+b*sin(arrival),distance:Math.hypot(a,b)}
}
// Each pier's local +Z runs inland. The ferry's end sits just off the ramp.
// The five Swartz Bay slips fan out from the vehicle apron.
const terminals=[
 {point:route[0],axis:departure,name:'SWARTZ BAY',number:4},
 ...sailings.map(({name,points})=>({point:points.at(-1),axis:course(points.at(-2),points.at(-1))+PI,name:name.toUpperCase()}))
]
for(let [number,u,v,angle,occupied] of [
 [1,-584,58,-33,false],[2,-372,12,-14,true],[3,-176,-45,-5,false],[5,313,68,22,true]
]){
 terminals.push({point:bayPoint(u,v),axis:departure+angle*rad,name:'BERTH '+number,number,occupied})
}
// Tsawwassen uses a separate five-slip apron on the causeway.
const mainland=landings.at(-1)
function quayPoint(u,v){
 const {a,b,angle}=mainland
 return [a+u*cos(angle)-v*sin(angle),b+u*sin(angle)+v*cos(angle)]
}
terminals[sailings.length].number=3
for(const [number,u,v,turn,occupied] of [[1,-397,36,-8,true],[2,-172,0,0,false],[4,172,0,0,true],[5,397,36,8,false]]){
 terminals.push({number,point:quayPoint(u,v),axis:mainland.angle+turn*rad,occupied,name:'TSAWWASSEN'})
}
const obstacles=[]
function obstacle(point,axis,width,depth){
 obstacles.push({point,axis,w:width/2,h:depth/2})
}
for(let {point:[x,z],axis,occupied,number} of terminals){
 let length=number?336:196
 let centre=124+length/2
 obstacle([x-sin(axis)*centre,z+cos(axis)*centre],axis,94,length)
 if(occupied)obstacle([x,z],axis,64,228)
 if(number)for(let side of [-53,53])for(let j of [88,22,-48])obstacle([x+side*cos(axis)-j*sin(axis),z+side*sin(axis)+j*cos(axis)],axis,8,8)
}
obstacle(quayPoint(0,705),mainland.angle,950,600)
obstacle(bayPoint(-40,705),departure,1000,600)
// Half extents of the player's collision footprint, in world metres.
const halfBeam=31,halfLength=113
function pointGap2(u,v,w,h){
 let a=max(0,abs(u)-w),b=max(0,abs(v)-h)
 return a*a+b*b
}
function hullToPoint(dx,dz,A){
 let c=cos(A),s=sin(A)
 return Math.sqrt(pointGap2(dx*c+dz*s,dz*c-dx*s,halfBeam,halfLength))
}
// Separating axes give exact overlap and a conservative lower bound for
// forecasts. For the displayed range also resolve diagonal corner gaps.
function hullGap(dx,dz,A,heading,w,h,exact=false){
 let ca=cos(A),sa=sin(A),cb=cos(heading),sb=sin(heading)
 let u=dx*ca+dz*sa,v=dz*ca-dx*sa
 let p=dx*cb+dz*sb,q=dz*cb-dx*sb
 let c=ca*cb+sa*sb,s=sa*cb-ca*sb
 let gap=max(abs(u)-halfBeam-w*abs(c)-h*abs(s),
             abs(v)-halfLength-h*abs(c)-w*abs(s),
             abs(p)-w-halfBeam*abs(c)-halfLength*abs(s),
             abs(q)-h-halfLength*abs(c)-halfBeam*abs(s))
 if(!exact||gap<=0)return gap
 // The closest pair on disjoint rectangles includes at least one vertex.
 let best=Infinity
 for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
  best=min(best,pointGap2(u+i*w*c+j*h*s,v-i*w*s+j*h*c,halfBeam,halfLength),
   pointGap2(p+i*halfBeam*c-j*halfLength*s,q+i*halfBeam*s+j*halfLength*c,w,h))
 }
 return Math.sqrt(best)
}
function hitsPier(X,Z,A){
 for(let {point:[a,b],axis,w,h} of obstacles){
  let dx=a-X,dz=b-Z
  if(abs(dx)>w+h+128||abs(dz)>w+h+128)continue
  if(hullGap(dx,dz,A,axis,w,h)<0)return true
 }
 return false
}
const mooredFerries=[],pierLights=[]
function terminal({point:[a,b],axis,name,number,occupied},index){
 let dock=new T.Group();dock.position.set(a,0,b);dock.rotation.y=-axis;S.add(dock);pierLights.push({dock,number})
 if(!number)landingVillage(dock,index-1)
 // Fixed ramp hardware shares one vertex-colour mesh per berth.
 const truss=shipyard()
 const add=(x,y,z,w,h,d,color)=>truss.tier(y-h/2,h,w/2,z-d/2,z+d/2,color,0,x)
 if(number){
  add(0,7.4,388,94,14.6,140,0x686f71)
  for(let u of [-29,0,29])add(u,14.85,362,1,.22,86,u?0xf4c454:0xffffff)
  // Gate lighting and fender piles line each narrow approach.
  for(let side of [-1,1]){
   for(let j of [300,368]){
    add(side*36,28,j,1.2,27,1.2,0x355267)
    add(side*36,42,j,7,1.7,4,white)
   }
   for(let j of [88,22,-48]){
    add(side*53,9,j,8,29,8,0x374554)
    add(side*53,24,j,9,3,9,0xffca59)
    add(side*53,27,j,7,3,7,white)
   }
  }
  if(occupied){
   let moored=boat.clone();mooredFerries.push(moored)
   moored.position.set(0,0,0);moored.rotation.set(0,0,0);dock.add(moored)
  }
 }
 // Keep the full vehicle lane open from the ferry to the apron.
 add(0,8,222,94,12,196,0x596269)
 add(0,14.3,222,64,.6,196,0x62696c)
 add(0,14.7,134,58,.6,20,0xe2b34d)
 for(let j=150;j<317;j+=18)add(0,14.72,j,.84,.16,9,white)
 for(let side of [-1,1]){
  add(side*29,14.75,231,1,.24,175,yellow)
  add(side*40,15.1,222,14,2.1,194,0xb1b2a7)
  for(let k of [130,182,234]){
   add(side*41,11,k,12,28,12,0x273945)
   add(side*41,24,k,12.6,3,12.6,yellow)
   add(side*41,26.5,k,8,2,8,rail)
   for(let h of [6,18])add(side*41,h,k,12.6,1.3,12.6,steel)
   for(let v of [-3,3])add(side*34.7,10,k+v,2.08,19,2,rubber)
  }
  for(let h of [18.4,20.7])truss.tube([side*36,h,130],[side*36,h,315],.28,rail)
  for(let k=130;k<317;k+=13)truss.tube([side*36,16,k],[side*36,20.7,k],.31,rail)
  for(let k of [151,206,268,299]){
   add(side*42,16.6,k,5,.95,6,navy)
   truss.tube([side*42,17,k],[side*42,19.5,k],1.2,rubber)
   add(side*42,19.6,k,3.8,.64,2.9,yellow)
  }
  if(number)for(const k of [88,22,-48]){
   const x=side*53
   for(const dy of [5,17])add(x,dy,k,8.44,1.37,8.44,steel)
   add(x-side*4,11,k,1.67,21,5.22,rubber)
   add(x,29.17,k,3.8,1.6,3.8,navy)
  }
 }
 for(let u=-21;u<23;u+=6)truss.tier(15.04,.12,1.48,125,142,rubber,0,u)
 // Berth numbers sit beside the roadway, on the outer edge of the slip.
 const w=number?13:37,u=number?40:32,h=number?14:9
 add(u,35,189,w,h,1.5,navy)
 add(u,35+h/2,189,w,.6,1.8,yellow)
 add(u,25,189,1.25,19,1.25,steel)
 dock.add(truss.mesh())
 const board=document.createElement('canvas')
 board.width=number?192:640;board.height=160
 const g=board.getContext('2d')
 g.fillStyle='#ffefd4';g.font=number?'bold 128px Arial':'bold 70px Arial'
 g.textAlign='center';g.textBaseline='middle';g.fillText(number||name,board.width/2,83,board.width-26)
 const texture=new T.CanvasTexture(board);texture.colorSpace=T.SRGBColorSpace
 const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true}))
 sign.rotation.y=PI;sign.position.set(u,35,188);dock.add(sign)
}
if(R)terminals.forEach(terminal)
// Group the repeated markings and vehicles by geometry. The whole site
// uses only a few instanced draws even with a full sailing's worth of cars.
function ferryPort(main=false){
 const site=new T.Group();S.add(site)
 if(main){site.position.set(mainland.a,0,mainland.b);site.rotation.y=-mainland.angle}
 else{site.position.set(swartz[0],0,swartz[1]);site.rotation.y=-departure}
 const parts=[],concrete=0xc6c4b9,paint=0xf2eee0,asphalt=0x505659,
 dark=0x233846,windows=0x244f62,trim=0x196596,amber=0xf4b933
 const block=(u,y,v,w,h,d,color,angle=0)=>parts.push([u,y,v,w,h,d,color,angle])
 let state=main?752:242
 const random=()=> (state=state*16807%2147483647)/2147483647
 function label(text,u,y,v,w,h,rotation=PI){
  let canvas=document.createElement('canvas');canvas.width=1024;canvas.height=160
  let g=canvas.getContext('2d')
  g.fillStyle='#113f5b';g.fillRect(0,0,1024,160)
  g.fillStyle='white';g.textAlign='center';g.font='bold 116px Arial';g.fillText(text,512,120,978)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  m.position.set(u,y,v);m.rotation.y=rotation;site.add(m)
 }
 // Ticketed traffic, a trailer staging area and short-stay parking.
 const palette=[0xe7e9e4,0xbd4240,0x334556,0x95a1a6,0xfdfcf4,0x252f39,0x457697,0xc8c7c0,0x61716b]
 function parked(u,v,truck=false){
  let color=palette[Math.floor(random()*palette.length)]
  let h=3+random()*1.6
  block(u+.54,15.18,v+.6,7.7,.24,truck?34:14.6,0x282f33)
  if(truck){
   block(u,20.7,v+4,7.9,9,25,paint)
   block(u,20,v-12,8,8,7,color)
   block(u,21,v-15.6,7,3,.4,windows)
   block(u,25.4,v+4,8,.45,25,0xd2d6d5)
  }else{
   block(u,15.8+h/2,v,6.4,h,13,color)
   block(u,16.4+h,v+.5,5.7,2.5,8.2,0x1a323e)
   block(u,17.8+h,v+.6,5.4,.6,6.8,color)
  }
 }
 function lanes(start,count,front,rows,truck=false,parking=false){
  let step=truck?40:17,w=truck?14:10
  for(let i=0;i<=count;i++){
   let u=start+i*w
   block(u,15.12,front+rows*step/2,.58,.18,rows*step,i===0||i===count?amber:paint)
   if(i===count)break
   let queued=Math.floor(rows*(.21+.79*random()))
   for(let j=0;j<rows;j++){
    if(parking)block(u+w/2,15.12,front+j*step,w,.16,.55,paint)
    if(parking?random()>.78:j>=queued)continue
    parked(u+w*.5+random()-.5,front+step*(j+.5),truck)
   }
  }
  block(start+count*w/2,15.18,front,count*w,.2,1.5,paint)
 }
 function hall(u,v,w,d,h){
  block(u,15+h/2,v,w,h,d,concrete)
  block(u,12+h,v,w+1,8,d+1,windows)
  block(u,16+h,v,w+6,2,d+6,trim)
  block(u,18+h,v,w-2,2,d-2,paint)
  for(let i=-1;i<2;i++)block(u+i*w*.22,21+h,v,13,5,10,0x939c9e)
 }
 if(main){
  tsawwassen({block,lanes,label,hall,parked})
 }else{
  // Apron and divided access road, with a bank of ticket booths.
  block(-40,9,705,1000,12,600,asphalt)
  block(-45,8,1080,143,13,175,asphalt)
  for(let u of [-109,-45,19])block(u,14.85,1084,1,.4,160,amber)
  for(let i=-3;i<=3;i++){
   let u=-45+i*18
   block(u,16,965,6,2,45,concrete)
   block(u,22,965,6,12,12,paint)
   block(u,24,965,6.3,5,12.3,windows)
   block(u,32,965,1.6,17,2,dark)
   block(u,38,944,7,4,1,i===3?red:0x2cd785)
  }
  block(-45,40,965,139,3,41,trim)
  label('SWARTZ BAY',-45,44,944,93,11)
  // Directional lane dividers and merge areas.
  for(let j=0;j<15;j++)for(let u of [-68,-21])block(u,15.2,444+33*j,1.2,.15,17,paint)
  for(let j=0;j<26;j++)block(-484+32*j,15.2,536,16,.17,1.35,amber)
  for(let j=0;j<12;j++)block(70+j*4,15.2,464,1.9,.15,35,paint)
  lanes(-516,14,580,8,false,true);lanes(-516,14,758,11,false,true)
  lanes(-333,11,580,20);lanes(-204,10,580,20)
  lanes(36,12,567,21);lanes(181,11,567,21);lanes(327,8,536,10,true)
  for(let u of [-356,-86,8,165,309,449]){
   block(u,15.5,748,6,1,360,concrete)
   for(let v of [585,735,885]){
    block(u,35,v,1.1,39,1.1,0x7e898f)
    block(u,55,v,14,1,1.2,dark)
    for(let s of [-1,1])block(u+6*s,55,v,4,1.6,4,paint)
   }
  }
  // Passenger halls, drop-off and buses flank the open loading lanes.
  hall(-366,479,194,91,32)
  hall(301,466,151,64,23)
  label('ARRIVALS   /   DEPARTURES',-366,34,432,155,14)
  for(let i=0;i<4;i++){
   let u=-518+14*i
   block(u,21,477,10,12,43,paint)
   block(u,23,477,10.3,5,43.3,windows)
   block(u,18,477,10.4,2,43.4,trim)
  }
  // Short staging lanes stop before the open cross aisle.
  for(const start of [-170,0,125]){
   block(start,15.26,445,48,.18,1.5,paint)
   for(let lane=-2;lane<=2;lane++){
    if(start===-170&&lane>0)continue
    const u=start+lane*11
    block(u-5.5,15.26,486,.55,.18,80,paint)
    for(let j=0;j<2+(lane+2)%3;j++)parked(u,456+18*j)
   }
  }
  // Cantilevered operations tower with glazing, balcony and roof aerials.
  let tx=-100,tz=478
  block(tx,66,tz,39,102,43,paint)
  block(tx,56,tz,40,4,44,trim)
  for(let i=0;i<6;i++)block(tx-20,31+i*13,tz,1,6,15,windows)
  block(tx+27,88,tz,57,37,43,concrete)
  block(tx+16,108,tz,91,5,57,paint)
  block(tx+16,119,tz,83,18,49,windows)
  for(let j=-3;j<=3;j++)block(tx+16+j*12,119,tz,1.2,19,51,paint)
  block(tx+16,130,tz,95,5,61,paint)
  for(let side of [-1,1]){
   block(tx+16,111,tz+side*28,91,1,1,trim)
   block(tx+16,114,tz+side*28,91,.64,.64,paint)
   for(let i=-5;i<=5;i++)block(tx+16+i*9,112,tz+side*28,.6,4,.6,paint)
  }
  block(tx-5,136,tz,29,9,24,concrete)
  for(let i=0;i<4;i++)block(tx-14+i*11,143,tz,1,21+random()*22,1,dark)
  label('SWARTZ BAY',tx+25,90,tz-22,56,10)
  label('SWARTZ BAY',tx+25,90,tz+22,56,10,0)
 }
 // Bundle the thousands of static boxes without creating per-car meshes.
 const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),parts.length)
 parts.forEach(([u,y,v,w,h,d,color,angle],i)=>{
  batch.setMatrixAt(i,new T.Matrix4().makeRotationY(angle).scale(new V(w,h,d)).setPosition(u,y,v))
  batch.setColorAt(i,new T.Color(color))
 })
 batch.computeBoundingSphere();site.add(batch)
}
if(R){ferryPort();ferryPort(true)}

const berth=new T.Group()
S.add(berth)
berth.position.set(route[goal][0],1.1,route[goal][1]);berth.rotation.y=-arrival
const mint=new T.MeshBasicMaterial({color:0x68ffe1})
function stripe(parent,u,v,w,d,angle,material){
 let m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),material)
 m.position.set(u,0,v);m.rotation.y=angle;parent.add(m);return m
}
for(let s of [-1,1]){
 for(let j=-95;j<380;j+=34)stripe(berth,s*59,j,5,23,0,mint)
 stripe(berth,0,s*113,118,5,0,mint)
}
function makeBuoy(){
 const buoy=new T.Group(),color=0x579db3
 const enamel=new T.MeshLambertMaterial({color,emissive:color,emissiveIntensity:.23,fog:false})
 const band=new T.MeshLambertMaterial({color:0xfff8dc,fog:false})
 const light=new T.MeshBasicMaterial({color:0xfff9e5,fog:false})
 function tier(y,r1,r2,h,material){
  let part=new T.Mesh(new T.CylinderGeometry(r1,r2,h,12),material)
  part.position.y=y;buoy.add(part)
 }
 tier(1,11,12,7,enamel);tier(6,7,11,4,band)
 tier(12,5,7,8,enamel);tier(18,4,5,4,band)
 tier(23,3,4,6,enamel);tier(27,5,5,2,enamel)
 tier(31,2.6,2.6,6,light);tier(35,3,3,3,enamel)
 const cage=shipyard()
 for(let i=0;i<8;i++){
  let a=i*PI/4,b=a+PI/4
  cage.tube([4.5*cos(a),28,4.5*sin(a)],[4.5*cos(a),32,4.5*sin(a)],.19,navy)
  cage.tube([4.5*cos(a),32,4.5*sin(a)],[4.5*cos(b),32,4.5*sin(b)],.21,navy)
  cage.tube([10.9*cos(a),4.33,10.9*sin(a)],[7*cos(a),7.93,7*sin(a)],.24,steel)
 }
 for(let s of [-1,1])cage.tube([s*1.5,7,7.4],[s*1.5,26,3.6],.26,rail)
 for(let j=0;j<8;j++)cage.tube([-1.5,8+2.45*j,7.2-.49*j],[1.5,8+2.45*j,7.2-.49*j],.22,rail)
 const frame=cage.mesh();frame.material.fog=false;buoy.add(frame)
 let halo=new T.Sprite(new T.SpriteMaterial({map:beaconGlow,color:light.color,transparent:true,depthWrite:false,fog:false}))
 halo.position.y=32;buoy.add(halo)
 return {buoy,halo}
}
const beaconGlow=R?(()=>{
 let canvas=document.createElement('canvas');canvas.width=canvas.height=64
 let ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'white');gradient.addColorStop(.18,'#ffffffcc');gradient.addColorStop(1,'#ffffff00')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64)
 return new T.CanvasTexture(canvas)
})():null
const markers=R?Array.from({length:max(...sailings.map(s=>s.points.length))-2},(_,i)=>{
 const [a,b]=route[i+1]||swartz
 const marker=makeBuoy()
 marker.buoy.position.set(a,0,b)
 S.add(marker.buoy)
 return marker
}):[]
function updateBuoys(){
 checkpoint.z=0
 markers.forEach((marker,index)=>{
  let {buoy,halo}=marker
  let i=index+1,active=i===leg,phase=t*1.7+i
  buoy.visible=mission&&i<goal&&i<=leg
  if(!buoy.visible)return
  if(active)checkpoint.set(buoy.position.x,buoy.position.z,difficulty.radius)
  // Stay below a slow or stopped hull until the stern has cleared.
  let offset=0
  if(marker.dipAt!==undefined){
   let age=t-marker.dipAt
   if(age>.62&&marker.riseAt===undefined&&hullToPoint(buoy.position.x-x,buoy.position.z-z,yaw)>32)marker.riseAt=t
   let rise=marker.riseAt===undefined?0:t-marker.riseAt
   offset=-45*smooth(0,.48,age)*(1-smooth(0,.82,rise))
   if(rise>.65)offset+=5*sin((rise-.65)*7)*Math.exp(-2.4*(rise-.65))
   if(rise>3)marker.dipAt=marker.riseAt=undefined
  }
  buoy.position.y=offset+sin(phase)*(1+weather.breeze.value)
  halo.visible=buoy.position.y> -30
  buoy.rotation.z=.09*sin(phase*.85);buoy.rotation.x=.05*cos(phase)
  halo.scale.setScalar(active?max(22,buoy.position.distanceTo(C.position)*.024):15)
  halo.scale.multiplyScalar(1+.45*weather.night.value)
  halo.material.opacity=active?.68+.19*weather.night.value+.12*cos(t*2):.16
 })
}
// Project the active light through the same camera used for the sea.
const pointer=$('targetPointer'),targetPoint=new V()
let lastSide=1
function showPointer(){
 pointer.hidden=!mission||leg>=goal||failed||secured||intro>.12
 if(pointer.hidden)return
 const {halo}=markers[leg-1]
 // Project in camera space first so a buoy behind the camera never flips sides.
 halo.getWorldPosition(targetPoint).applyMatrix4(C.matrixWorldInverse)
 const behind=targetPoint.z>=0
 if(abs(targetPoint.x)>abs(targetPoint.z)*.05)lastSide=Math.sign(targetPoint.x)
 const w=innerWidth,h=innerHeight,short=h<=540,pad=43
 const bottom=h-(short?104:180)
 let px,py,edge=''
 if(behind){
  edge=lastSide<0?'left':'right'
  py=h*.48
 }else{
  targetPoint.applyMatrix4(C.projectionMatrix)
  px=(1+targetPoint.x)*w/2
  py=(1-targetPoint.y)*h/2-35
  if(px<24||px>w-24)edge=px<w/2?'left':'right'
 }
 if(edge){
  px=edge==='left'?pad:w-pad
  py=max(short?169:min(246,h*.45),min(h*.61,py))
 }else{
  let floor=pad
  if(py<295)for(let id of ['voyage','forecast','settings','chart']){
   let box=$(id).getBoundingClientRect()
   if(px>box.left-22&&px<box.right+22)floor=max(floor,box.bottom+pad)
  }
  if(py<floor){
   // Leave the light clear when its marker has to sit below an instrument.
   py=max(floor,py+70);edge='up'
  }else if(py>bottom)edge='down'
 }
 py=max(pad,min(bottom,py))
 if(px>w-200){
  const panel=$('speedReadout').getBoundingClientRect()
  if(px>=panel.left-26&&py>panel.top-32)py=panel.top-32
 }
 if(pointer.dataset.edge!==edge)pointer.dataset.edge=edge
 if($('buoyNumber').textContent!==String(leg))$('buoyNumber').textContent=leg
 pointer.style.transform='translate3d('+px+'px,'+py+'px,0) translate(-50%,-50%)'
}
function guidance(dt){
 berth.visible=mission&&!secured
 if(!mission){
  if(tick%12===0){
   $('phase').textContent=(logbook.metres/1000).toFixed(1)+' km sailed'
   $('orders').textContent=logbook.sightings.size+' spotted · '+logbook.photos.length+' photos'
  }
  return
 }
 let {gap,offset,distance}=berthFrame(x,z)
 let [u,v]=route[leg],remaining=Math.hypot(u-x,v-z)
 if(leg<goal&&remaining<=difficulty.radius){
  if(R)markers[leg-1].dipAt=t
  tell('✓ Checkpoint '+leg+' cleared',1.8)
  $('msg').classList.add('cleared')
  leg++;return guidance(dt)
 }
 let target=route[leg]
 let error=angleDiff(arrival-yaw)/rad
 let delta=angleDiff(course([x,z],target)-yaw)/rad
 let steering=abs(delta)<3?'Steady':(delta<0?'Left ':'Right ')+Math.round(abs(delta))+'°'
 let instruction=leg===goal?'Final approach':'Checkpoint '+leg+' / '+(goal-1)
 // Buoy range is to the float's near edge. Checkpoint qualification
 // still uses the centre of the ferry so turns start at the same place.
 let buoyClearance=max(0,hullToPoint(u-x,v-z,yaw)-12)
 // The berth target is already a position for the ferry's centre.
 let stopDistance=Math.sqrt(pointGap2(offset,gap-13,24,25))
 let info=steering+' · '+distanceText(leg<goal?buoyClearance:stopDistance)
 let prompt=''
 if(sailing.fast&&z< -10500&&distance>2400)instruction='Open strait · '+leg+'/'+(goal-1)
 if(distance<700){
  instruction='Line up with berth'
  info=steering+' · '+distanceText(stopDistance)
  prompt='Enter between the mint lines · Power limited'
 }
 if(distance<420){
  let lined=abs(offset)<=24&&abs(error)<=12
  let inside=gap<=38&&gap>=-12&&lined
  let stopped=abs(speed)<=1&&throttle===0
  if(!inside||!stopped)holdTime=0
  if(lined&&gap<135)delta=error
  info=max(0,Math.ceil(gap-38))+' m to stop zone'
  if(gap<70&&!lined||gap< -12){
   instruction='Back out to align';info='Set REV until clear';delta=180
   prompt='Reverse, then line up with the berth'
  }else if(inside){
   delta=0;instruction='Set neutral · N';info='Zero power · ≤ 1 kn'
   prompt='Tap N on the throttle to stop'
   if(!throttle&&abs(speed)>1&&brake){
    instruction='Slowing down';info=abs(speed).toFixed(1)+' kn · Target ≤ 1'
    prompt='Leave power at zero'
   }
   if(stopped){
    holdTime+=dt;instruction='Securing lines'
    info=max(0,1.5-holdTime).toFixed(1)+' s remaining'
    prompt='Keep power at zero'
    if(holdTime>=1.5&&!secured){
     secured=true;speed=power=turn=0;releaseControls();setThrottle(0)
     voyageEvent('docked',{seconds:Math.round(logbook.elapsed)})
     captainReport(offset,error)
     $('success').hidden=false;$('msg').hidden=true
    }
   }
  }else if(speed<0||abs(speed)<.25&&abs(power)<.001){
   instruction='Ease ahead'
   prompt='Slide toward FWD · Steer as you move'
  }else{
   if(abs(error)>12&&gap<125&&abs(offset)<=24)delta=error
   instruction=abs(delta)<3?'Hold course':(delta<0?'Steer left ':'Steer right ')+Math.round(abs(delta))+'°'
   prompt=lined?'Tap N when it lights up':'Center the bow in the mint lane'
  }
 }else holdTime=0
 $('dockTip').textContent=prompt
 $('dockTip').hidden=!prompt||secured
 $('lever').classList.toggle('ready',instruction==='Set neutral · N'&&!secured)
 if(leg===goal&&distance<420&&!secured){
  let side=abs(offset)<1?'Centred':Math.round(abs(offset))+' m '+(offset>0?'right':'left')
  let heading=abs(error)<1?'Aligned':Math.round(abs(error))+'° '+(error<0?'left':'right')
  let trim=side+' · '+heading
  if($('trim').textContent!==trim)$('trim').textContent=trim
 }
 $('trim').hidden=leg!==goal||distance>=420||secured
 if(secured){$('schedule').hidden=true;$('incident').hidden=true;speed=power=turn=0;instruction='Moored';info=destinationName();delta=0}
 $('phase').textContent=instruction;$('orders').textContent=info
 $('bearing').style.transform='rotate('+delta+'deg)'
}
let bounds=coast.map(p=>{let X=p.map(a=>a[0]),Z=p.map(a=>a[1]);return [min(...X),min(...Z),max(...X),max(...Z)]})
function dry(X,Z){
 if(X<-21500||X>26700||Z<-26700||Z>25600)return true
 return coast.some((p,k)=>{
 let [l,u,r,b]=bounds[k];if(X<l||X>r||Z<u||Z>b)return false
 let inside=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
 let [a,h]=p[i],[c,d]=p[j];if((h>Z)!=(d>Z)&&X<a+(Z-h)*(c-a)/(d-h))inside=!inside
 }return inside})
}
function blocked(X,Z,A){
 if(hitsPier(X,Z,A))return true
 for(let u of [-115,-60,0,60,115])for(let v of [-33,0,33])if(dry(X+sin(A)*u+cos(A)*v,Z-cos(A)*u+sin(A)*v))return true
 return false
}
// Batch each architectural variant, including trim and decks, as a single mesh.
// Mark the glass once, including the split-level houses and large estates.
// Vary the glow by building and room, without changing daytime paint.
const homeLights=[]
function lightWindows(g,material){
 const glass=new Set([0x203e4a,0x6093a1,0x304a57,0x53818a,0xeab46e,0x1d4455,0xdba95e])
 const colors=g.attributes.color,lit=new Float32Array(colors.count),c=new T.Color()
 for(let i=0;i<lit.length;i++){
  if(glass.has(c.fromBufferAttribute(colors,i).getHex()))lit[i]=1
 }
 g.setAttribute('windowPane',new T.BufferAttribute(lit,1))
 material.onBeforeCompile=shader=>{
  shader.uniforms.night=weather.night
  shader.vertexShader='attribute float windowPane;varying vec3 room;varying float pane;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   pane=windowPane;
   room=position;
   #ifdef USE_INSTANCING
    room+=instanceMatrix[3].xyz;
   #endif`)
  shader.fragmentShader='uniform float night;varying vec3 room;varying float pane;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(pane>.5&&night>0.){
    float roomLight=.5+.5*sin(dot(floor(room*vec3(.071,.065,.058)),vec3(31.17,7.73,11.39)));
    vec3 warm=mix(vec3(1.,.35,.066),vec3(1.,.74,.38),roomLight);
    outgoingLight+=night*warm*(.45+roomLight*.98);
   }
   #include <opaque_fragment>`)
 }
}
function cottages(){
 const siding=[0xffce70,0xab422b,0x508da6,0xfff2db,0x8fa5a2,0x69987b]
 const roofing=[0x374647,0x343637,0x6a4839,0x8c402e,0x38434b,0x414342]
 for(let style=0;style<siding.length;style++){
  let points=[],colors=[],wall=siding[style],roof=roofing[style],trim=0xf3e7cd,window=0x203e4a
  function part(x,y,z,w,h,d,color,tilt=0){
   let g=new T.BoxGeometry(w,h,d).toNonIndexed().rotateX(tilt).translate(x,y,z)
   points.push(...g.attributes.position.array)
   let c=new T.Color(color)
   for(let i=0;i<36;i++)colors.push(c.r,c.g,c.b)
  }
  function wing(x,z,w,d,h){
   let rise=d*[.29,.72,.34,.39,.2,.46][style]
   part(x,-5,z,w-1,17,d-1,0x706861)
   part(x,h/2+1,z,w,h-2,d,wall)
   // Close the two gables with triangles flush with the walls.
   let paint=new T.Color(wall)
   for(let sign of [-1,1]){
    let end=x+sign*w/2
    points.push(end,h,z-sign*d/2,end,h+rise,z,end,h,z+sign*d/2)
    for(let i=0;i<3;i++)colors.push(paint.r,paint.g,paint.b)
   }
   for(let side of [-1,1]){
    let slope=Math.atan2(2*rise,d)
    part(x,h+rise/2,z+side*d/4,w+4,1.6,(d/2+3)/cos(slope),roof,slope*side)
    part(x,h-1,z+side*(d/2+1),w+3,.85,1,trim)
    for(let j of [-1,1]){
     let u=x+j*w*.28,v=z+side*(d/2+.25)
     part(u,h-6,v,6.7,7,.6,trim)
     part(u,h-6,v+side*.4,5.6,5.9,.45,window)
     part(u,h-6,v+side*.7,.4,6,.3,trim)
    }
    part(x+side*(w/2+.2),h-5,z,.6,7,8,trim)
    part(x+side*(w/2+.6),h-5,z,.4,6,7,window)
    part(x,h-7,z+side*(d/2+.4),4,10,1,0x563729)
   }
  }
  let h=[17,14,23,16,14,20][style]
  if(style===4){
   // Cedar and glass split-level with a low shed roof.
   part(0,-9,0,40,28,22,0x605750)
   part(0,12,0,41,16,22,0x975c38)
   part(0,21,0,46,2,29,roof,.09)
   part(-10,25,-2,18,9,15,wall)
   part(-10,30,-2,21,1.5,18,roof,-.08)
   for(let s of [-1,1]){
    part(20.7*s,12,0,.65,10,13,0x302626)
    for(let j of [-1,1])part(21.1*s,12,j*3,.5,8,5.5,0x6093a1)
    part(-10,25,-2+s*7.6,15,5,.7,0x304a57)
   }
   for(let s of [-1,1])for(let j=-2;j<=2;j++){
    part(j*7.8,12,s*11.3,7.6,12,.8,0x291f1c)
    part(j*7.8,12,s*11.8,6.7,11,.6,0x53818a)
   }
  }else{
   wing(0,0,style===1?26:32,21,h)
   if(style===2||style===5)wing(19,4,14,16,12)
   if(style===3)wing(-17,-3,16,14,12)
   if(style===2||style===5)for(let s of [-1,1]){
    part(0,13,13*s,33,1,6,trim)
    for(let u of [-12,12]){
     part(u,7,10.9*s,5,7,.7,trim)
     part(u,7,11.4*s,4,6,.5,0xeab46e)
    }
   }
  }
  if(style===0||style===3)for(let s of [-1,1]){
   part(0,13,s*14,22,1.4,9,roof,s*.16)
   for(let j of [-9,9])part(j,7,s*17,1,10,1,trim)
  }
  part(-8,h+5,-4,3,12,4,0x674c40)
  part(-8,h+11,-4,4,1,5,0x352f2b)
  for(let s of [-1,1]){
   part(0,3,14*s,34,1.4,8,0x956d48)
   part(0,7,18*s,34,.6,.65,trim)
   for(let u of [-16,-8,8,16])part(u,-10,18*s,1.1,34,1.1,trim)
  }
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  let sites=lots.filter(([a,,c],i)=>i%siding.length===style&&!siteClear(a,c))
  let walls=new T.MeshLambertMaterial({vertexColors:true})
  lightWindows(g,walls)
  // Give the camera a local bounding sphere instead of submitting every
  // island's windows and walls to both the main and reflection passes.
  const blocks=new Map()
  sites.forEach(([a,b,c,added])=>{
   let scale=added?.8+forestRand()*.21:.75+rand()*.46
   let pose=new T.Matrix4().makeRotationY((added?forestRand():rand())*PI).scale(new V(scale,scale,scale)).setPosition(a,b,c)
   let key=Math.floor(a/3500)+','+Math.floor(c/3500)
   if(!blocks.has(key))blocks.set(key,[])
   blocks.get(key).push(pose)
   for(let side of [-1,1]){
    let w=style===1?26:32
    for(let j of [-1,1]){
     let pane=style===4?new V(j*7.8,12,12.5*side):new V(j*w*.28,h-6,side*12)
     homeLights.push(pane.applyMatrix4(pose))
    }
    homeLights.push(new V(side*(style===4?22:w/2+1.4),style===4?12:h-5,0).applyMatrix4(pose))
   }
  })
  for(let group of blocks.values()){
   let block=new T.InstancedMesh(g,walls,group.length)
   group.forEach((pose,i)=>block.setMatrixAt(i,pose))
   block.computeBoundingSphere()
   block.userData.range=5500
   sceneryTiles.push(block);S.add(block)
  }
 }
}
if(R)cottages()
const sphere=new T.SphereGeometry(1,12,8)
// Small haul-outs on low shoreline shelves. Cull each haul-out independently.
const haulouts=[]
function seaLions(){
 const poses=[],colors=[],rot=new T.Quaternion(),up=new V(0,1,0)
 function colony(a,b,spacing){
  let dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
  let nx=dz/len,nz=-dx/len
  let x=(a[0]+b[0])/2+nx*9,z=(a[2]+b[2])/2+nz*9
  if(dry(x,z)||apronDistance(x,z)<500)return
  if(haulouts.some(p=>Math.hypot(x-p.x,z-p.z)<spacing))return
  let colonySite={x,z,heads:[],start:poses.length,axis:-Math.atan2(dz,dx)}
  haulouts.push(colonySite)
  const axis=new T.Quaternion().setFromAxisAngle(up,-Math.atan2(dz,dx))
  let centre=0,shift=0,turn=new T.Quaternion()
  function part(u,y,v,w,h,d,pitch,color){
   let pos=new V(u-centre,y,v).applyQuaternion(turn)
   pos.x+=centre;pos.z+=shift
   pos.applyQuaternion(axis).add(new V(x,0,z))
   rot.setFromAxisAngle(new V(1,0,0),pitch).premultiply(turn).premultiply(axis)
   poses.push(new T.Matrix4().compose(pos,rot,new V(w,h,d)))
   colors.push(new T.Color(color))
  }
  part(0,0,3,42,6,21,0,0x625d53)
  part(-15,0,0,20,5,18,.05,0x777264)
  for(let i=-2;i<=2;i++){
   let phase=x*.07+z*.13+i*13.7
   if(abs(i)===2&&cos(phase)<-.25)continue
   let u=i*12+1.7*sin(phase),k=i===0?1.18:.81+.21*sin(i*3+x),y=5.8-.003*u*u
   centre=u;shift=3.6*sin(phase*3)
   turn.setFromAxisAngle(up,.63*cos(phase))
   let skin=[0x69452e,0x98714c,0x492f23,0xb18656,0x644535][i+2]
   let tall=i===0||sin(phase*2)>.16
   part(u,y+3*k,2,3.9*k,3.8*k,9*k,.16,skin)
   part(u,y+(tall?8:5)*k,-4*k,3*k,5.7*k,3*k,tall?-.39:-1.04,skin)
   let head=y+(tall?13:7)*k,v=(tall?-6:-9)*k
   const first=poses.length-colonySite.start
   part(u,head,v,2.7*k,2.6*k,3*k,.1,skin)
   part(u,head-.22*k,v-2.35*k,1.94*k,1.16*k,1.45*k,0,0xc5a27c)
   part(u,head+.26*k,v-3.6*k,.9*k,.55*k,.5*k,0,0x20191a)
   part(u,head-1.02*k,v-3.22*k,1.25*k,.15*k,.34*k,0,0x30211a)
   part(u,head-1.32*k,v-2.8*k,1.36*k,.52*k,.91*k,0,0xbca488)
   for(let side of [-1,1]){
    part(u+side*1.82*k,head+.6*k,v-2*k,.49*k,.52*k,.49*k,0,0x130f0b)
    part(u+side*1.97*k,head+.8*k,v-2.39*k,.13*k,.13*k,.14*k,0,0xffeedc)
    part(u+side*2.44*k,head+.37*k,v+.55*k,.49*k,.84*k,.42*k,.45,skin)
    part(u+side*1.14*k,head-.41*k,v-2.96*k,.94*k,.74*k,.83*k,0,0x9d8062)
   }
   colonySite.heads.push({first,end:poses.length-colonySite.start})
   for(let side of [-1,1]){
    part(u+side*3.4*k,y+.55,-1,1.45*k,1.04*k,4*k,-.12,0x493328)
    part(u+side*1.4*k,y+.6,10*k,1.55*k,.8*k,3.6*k,0,0x402f25)
   }
  }
  colonySite.count=poses.length-colonySite.start
 }
 for(let [a,b] of shores){
  if(a[1]+b[1]>53||a[3]+b[3]>.85||Math.hypot(a[0]-b[0],a[2]-b[2])<78)continue
  const nearRoute=sailings.some(trip=>trip.points.some(([x,z])=>Math.hypot(a[0]-x,a[2]-z)<1550))
  colony(a,b,nearRoute?1600:4500)
 }
 const material=new T.MeshLambertMaterial()
 for(let site of haulouts){
  let mesh=site.mesh=new T.InstancedMesh(sphere,material,site.count)
  for(let i=0;i<site.count;i++){
   mesh.setMatrixAt(i,poses[site.start+i]);mesh.setColorAt(i,colors[site.start+i])
  }
  mesh.computeBoundingSphere();mesh.userData.range=2200
  sceneryTiles.push(mesh);S.add(mesh)
 }
}
if(R)seaLions()
// Stranded cedar and bull kelp along the existing shoreline. These are
// scenery at the bank, separate from the drifting log incident.
function tideLine(){
 let seed=534,random=()=> (seed=seed*16807%2147483647)/2147483647
 const tiles=new Map(),up=new V(0,1,0)
 for(let [a,b] of shores){
  let dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
  let u=(a[0]+b[0])/2,v=(a[2]+b[2])/2,h=(a[1]+b[1])/2
  if(len<45||apronDistance(u,v)<160)continue
  let channel=Math.hypot(u+3980,v-10680)<610
  if(!channel&&random()>.14)continue
  dx/=len;dz/=len
  if(dry(u+dz*12,v-dx*12))continue
  let key=Math.floor(u/1200)+','+Math.floor(v/1200)
  if(!tiles.has(key))tiles.set(key,[[],[]])
  let [wood,plants]=tiles.get(key)
  function point(s,y,n){return new V(u+dx*s+dz*n,y,v+dz*s-dx*n)}
  function stem(start,end,r,color){
   let line=end.clone().sub(start),mid=start.clone().lerp(end,.5)
   let scale=new V(r,line.length(),r)
   wood.push([new T.Matrix4().compose(mid,new T.Quaternion().setFromUnitVectors(up,line.normalize()),scale),color])
  }
  if(h<26&&(channel||random()<.65)){
   for(let j=0;j<2+random()*2;j++){
    let offset=(random()-.5)*len*.51,width=min(len*.45,17+random()*21)
    let n=5+j*4,r=1.7+random()*1.7
    let start=point(offset-width,r*.48,n-4),end=point(offset+width,r*.65,n+random()*7)
    stem(start,end,r,[0xb29a78,0x806046,0xb9ad95,0x907859][j])
    stem(end,end.clone().lerp(start,-.021),r*.79,0xe2c18e)
    for(let k=0;k<3;k++){
     let root=start.clone().lerp(end,.04+random()*.45)
     stem(root,root.clone().add(new V(random()*14-7,3+random()*7,random()*14-7)),r*.36,0x7c6146)
    }
   }
  }
  if(a[3]+b[3]>1.2)continue
  let depth=39+random()*32
  for(let j=0;j<(channel?26:15);j++){
   let s=(random()-.5)*min(len,110),n=depth+random()*31-14
   let p=point(s,.38,n)
   if(dry(p.x,p.z))continue
   let angle=.6+sin(p.x*.04+p.z*.026)*.52
   function blade(x,z,w,height,length,yaw,color){
    let m=new T.Matrix4().makeRotationY(yaw)
    plants.push([m.scale(new V(w,height,length)).setPosition(x,.28,z),color])
   }
   blade(p.x,p.z,1.48,1.36,2.1,angle,0xc49943)
   for(let k=-1;k<=1;k++){
    let yaw=angle+.22*k,l=5+random()*9
    blade(p.x+sin(yaw)*l,p.z+cos(yaw)*l,1.35,.55,l,yaw,[0x65732a,0x847429,0x515921][k+1])
   }
  }
 }
 // Local coordinates keep the grain aligned with each trunk and branch.
 const shapes=[new T.CylinderGeometry(.79,1,1,12,3),new T.SphereGeometry(1,8,6)]
 const materials=shapes.map((_,plant)=>{
  const mat=new T.MeshLambertMaterial()
  mat.customProgramCacheKey=()=>plant?'kelpBlade':'tidalCedar'
  mat.onBeforeCompile=shader=>{
   shader.uniforms.grain={value:grain}
   shader.vertexShader='varying vec3 localPoint;varying float waterline;varying float edgeFace;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    localPoint=position;
    edgeFace=abs(normal.y);
    ${plant?`
     if(length(instanceMatrix[2].xyz)>3.){
      transformed.y+=.42*sin(position.z*6.+instanceMatrix[3].x);
      transformed.x+=.5*sin(position.z*3.+instanceMatrix[3].z);
     }`:`
     float theta=atan(position.z,position.x+.0001);
     transformed.xz*=.98+.046*sin(theta*5.+position.y*3.)+.034*sin(theta*9.);
     transformed.x+=.094*sin(position.y*5.);
     transformed.y+=.012*cos(7.*theta)*length(position.xz);
    `}
    waterline=(instanceMatrix*vec4(transformed,1.)).y;
   `)
   shader.fragmentShader='varying vec3 localPoint;varying float waterline,edgeFace;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=localPoint;
    ${plant?`
     float vein=exp(-25.*abs(p.x));
     float fibres=texture2D(grain,vec2(p.x*.16,p.z*.018)).r;
     diffuseColor.rgb*=.55+.77*fibres+.41*vein+.22*p.z;
    `:`
     float a=atan(p.z,p.x+.0001);
     float drift=.05*sin(p.y*7.+a*3.)+.017*sin(p.y*13.-a*6.);
     vec2 knot=vec2(sin(a*2.5+.7),sin(p.y*9.+.26*cos(a*3.)));
     float ring=length(knot);
     drift+=.155*knot.x*exp(-ring*ring*3.);
     vec2 st=vec2((a+drift)*.159155,p.y*.073);
     vec3 strip=texture2D(grain,st).rgb;
     float fleck=texture2D(grain,st*vec2(2.,5.)).r;
     float split=smoothstep(.69,.94,strip.r+.09*fleck);
     vec3 wood=mix(diffuseColor.rgb,vec3(.53,.46,.36),.46*strip.g);
     wood*=(.58+.52*strip.b+.42*fleck)*(1.-.83*split);
     wood*=.52+.48*smoothstep(.08,.29,ring)+.25*sin(ring*59.)*exp(-ring*ring*4.);
     if(edgeFace>.8){
      float r=length(p.xz+vec2(.08,.04))+.02*sin(a*5.);
      float rings=.84+.12*sin(73.*r)+.06*cos(153.*r);
      float crack=smoothstep(.989,1.,cos(7.*a+.16*sin(16.*r)))*smoothstep(.32,.88,r);
      wood=vec3(.57,.37,.21)*rings*(1.-.88*crack);
     }
     diffuseColor.rgb=wood*(.34+.66*smoothstep(.18,1.54,waterline+.21*strip.b));
    `}
   `)
  }
  return mat
 })
 for(let groups of tiles.values())groups.forEach((parts,i)=>{
  if(!parts.length)return
  let mesh=new T.InstancedMesh(shapes[i],materials[i],parts.length)
  parts.forEach(([pose,color],j)=>{mesh.setMatrixAt(j,pose);mesh.setColorAt(j,new T.Color(color))})
  mesh.computeBoundingSphere();mesh.name=i?'Bull kelp':'Driftwood';mesh.userData.range=1900
  sceneryTiles.push(mesh);S.add(mesh)
 })
}
if(R)tideLine()

function oval(parent,color,x,y,z,w,h,d){
 let m=new T.Mesh(sphere,new T.MeshLambertMaterial({color}))
 m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}
// A low pass across open water, with the course fixed at the start of each flight.
function floatplane(){
 const body=new T.Group(),orange=0xef5620
 const part=(x,y,z,w,h,d,c)=>box(x,y,z,w,h,d,c,body)
 oval(body,white,0,0,0,1.04,1.13,4.6)
 oval(body,orange,0,-.23,1.2,.84,.62,4.75)
 oval(body,orange,0,0,-3.45,1,1,1.13)
 part(0,.58,-2,1.78,.78,.12,navy).rotation.x=-.31
 part(0,1.15,-.6,14.6,.22,2.1,white)
 part(0,.3,5,3.94,.15,1.2,orange)
 part(0,1.1,5,.16,2.45,1.18,orange).rotation.x=.31
 part(0,1.5,5.12,.19,.31,1.14,white)
 for(let s of [-1,1]){
  part(s*7,1.15,-.6,.78,.24,2.12,orange)
  for(let z of [-1.48,-.63,.22])part(.96*s,.36,z,.14,.73,.7,navy)
  part(3*s,.25,-.8,4.9,.1,.1,navy).rotation.z=.37*s
  for(let z of [-1.55,1])part(s,-1.3,z,.14,1.95,.14,navy).rotation.z=.44*s
  oval(body,white,1.43*s,-2.21,-.43,.39,.43,3.74)
  part(1.43*s,-2.28,-.42,.8,.15,5.85,navy)
 }
 const fittings=shipyard()
 for(const s of [-1,1]){
  const u=1.43*s
  for(let z of [-1.54,1]){
   fittings.tube([u,-1.89,z],[0,-.74,z],.066,steel)
   if(z===1)fittings.tube([u,-1.89,z],[u,-1.89,-1.54],.049,steel)
  }
  if(s===1)for(const z of [-1.54,1])fittings.tube([u,-1.91,z],[-u,-1.91,z],.059,steel)
  fittings.tube([u,-1.91,-1.54],[-u,-1.91,1],.033,steel)
  fittings.tube([s*.84,-.42,-1.54],[s*5.56,1.1,-1.54],.067,white)
  fittings.tube([s*.96,-.11,-2.84],[s*1.06,-.11,.33],.088,orange)
  fittings.tube([s*1.05,-.1,.33],[s*.58,.25,3.46],.077,orange)
  fittings.tube([s*.91,-.29,-1.76],[s*.91,-.29,-1.35],.045,navy)
  fittings.tube([s*7.23,1.18,-1.12],[s*7.41,1.18,-1.12],.096,s>0?green:red)
  fittings.tube([s*.92,.96,-1.61],[s*.85,.01,-2.2],.066,white)
  for(let k=0;k<4;k++)fittings.tube([s*.99,-.3,-3.8+.19*k],[s*.99,.26,-3.8+.19*k],.042,navy)
 }
 fittings.tube([0,0,-4.01],[0,0,-4.48],.86,navy,16)
 fittings.tube([0,0,-4.44],[0,0,-4.51],.79,steel,16)
 fittings.tube([0,1.25,.24],[0,2,.6],.044,navy)
 body.add(fittings.mesh())
 const prop=part(0,0,-4.61,.14,3.5,.1,navy)
 oval(body,white,0,0,-4.64,.28,.28,.34)
 body.scale.setScalar(5.6);body.visible=false;S.add(body)
 // The floatplane crosses above the densest part of the fog.
 body.children.forEach(m=>{
  m.material.transparent=true
  m.material.onBeforeCompile=shader=>{
   shader.uniforms.mistLevel=weather.mistLevel
   shader.fragmentShader='uniform float mistLevel;\n'+shader.fragmentShader.replace('#include <fog_fragment>',
    T.ShaderChunk.fog_fragment.replaceAll('vFogDepth','(vFogDepth*(1.-.69*mistLevel))'))
  }
 })
 return {body,prop,side:1,kind:'Seaplane'}
}
const plane=R?floatplane():null,guard=R?rescueFlight():null
let flight=plane
function flyBy(start=false){
 let f=flight
 if(secured)return
 if(!f.body.visible){
  if(!start||intro)return
  // Keep the crossing point in front of the ferry through acceleration.
  let range=640+Math.random()*180+max(12,speed)*9.26*5.8
  let u=x+sin(yaw)*range,v=z-cos(yaw)*range
  f.altitude=115
  for(let offset=-520;offset<=520;offset+=65){
   if(dry(u+offset*cos(yaw),v+offset*sin(yaw)))f.altitude=228
  }
  f.side*=-1
  f.heading=yaw+f.side*PI/2
  f.x=u;f.z=v;f.mid=t+6;f.body.visible=true
 }
 let dt=t-f.mid,d=dt*128
 if(dt>10){f.body.visible=false;return}
 let rise=max(0,abs(d)-360)
 f.body.position.set(f.x+d*sin(f.heading),f.altitude+rise*rise*.00032,f.z-d*cos(f.heading))
 f.body.rotation.set(Math.atan(.00064*rise*Math.sign(d)),-f.heading,.07*sin(dt),'YXZ')
 let opacity=smooth(-6,-4.6,dt)*(1-smooth(8,10,dt))
 for(let m of f.body.children)m.material.opacity=opacity
 f.prop.rotation.z=t*29
 if(f.tail)f.tail.rotation.z=t*37
}
// Four gulls, one eagle over water and one inland.
const birds=R?Array.from({length:6},(_,i)=>({
 ...seabird(i===2||i===5),inland:i===5
})):[]
function roost(b,i){
 let radius=b.eagle?115:63
 for(let n=0;n<22;n++){
  let angle=yaw+(rand()-.5)*(n<10?1.3:2.7)
  let d=300+rand()*(b.inland?2300:i<5?675:1400)
  let a=x+sin(angle)*d,c=z-cos(angle)*d
  if(a<-21100||a>26300||c<-26300||c>25200)continue
  if(b.inland){
   let grove=groves.get(Math.floor(a/2000)+','+Math.floor(c/2000))||[]
   let near=grove.find(([u,h,v])=>h<95&&abs(u-a)<220&&abs(v-c)<220)
   if(!near)continue
   a=near[0];c=near[2]
  }
  if(!Array.from({length:16},(_,j)=>j*PI/8).every(q=>dry(a+sin(q)*radius,c+cos(q)*radius)===b.inland))continue
  let height=b.inland?395+rand()*110:b.eagle?124+rand()*78:50+rand()*78
  Object.assign(b,{a,c,radius,height,born:t,escape:null,retry:0})
  return
 }
 b.a=undefined;b.retry=t+1
}
// Two short exhalations on the two rising arcs of the 14-second encounter.
// A single transparent batch supplies both the live and field-camera views.
const breathStart=1.04,breathPeriod=7
function whaleBreath(){
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const flow=[],shape=[]
 const count=480
 for(let i=0;i<count;i++){
  const drop=i>=110,angle=Math.random()*PI*2,r=Math.sqrt(Math.random())
  const release=Math.random()**1.45*(drop?.38:.62)
  flow.push(release,r*cos(angle),r*sin(angle),Math.random())
  shape.push(drop?1:0,Math.random(),Math.random(),Math.random())
 }
 geo.instanceCount=count
 geo.setAttribute('flow',new T.InstancedBufferAttribute(new Float32Array(flow),4))
 geo.setAttribute('shape',new T.InstancedBufferAttribute(new Float32Array(shape),4))
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{age:{value:0},drift:{value:new T.Vector2()},grain:{value:grain},
   density:weather.density,haze:weather.haze,night:weather.night,dusk:weather.dusk},
  vertexShader:`
   attribute vec4 flow,shape;
   uniform float age;uniform vec2 drift;
   varying vec2 st,noiseUV;varying float alpha,depth,drop;
   void main(){
    drop=shape.x;
    float a=max(0.,age-flow.x);
    float life=mix(1.35+shape.y*.94,.51+shape.y*.63,drop);
    float f=clamp(a/life,0.,1.);
    float thrust=1.-.46*flow.x;
    float rise=(1.-exp(-3.25*a))*(13.+flow.w*9.)*thrust+2.6*a;
    float arc=a*((24.+flow.w*14.)*thrust-28.*a);
    float height=mix(rise+1.9*flow.y*a,arc,drop);
    float width=mix(.22+7.7*a+1.65*f*f,.24+7.4*a,drop);
    // Keep the jet upright while the whale pitches. Mist loses forward
    // momentum gradually; rain-sized drops follow a ballistic arc.
    vec3 source=(modelMatrix*vec4(0.,3.93,-6.,1.)).xyz;
    vec3 center=source+vec3(flow.y*width,height,flow.z*width);
    center.xz+=drift*a*a/(1.+a)*mix(1.,.23,drop);
    vec4 eye=viewMatrix*vec4(center,1.);
    depth=length(eye.xyz);
    float size=mix((.77+shape.z*1.82)*(1.+a*3.75),.075+shape.z*.24,drop);
    eye.xy+=position.xy*size*vec2(1.,mix(1.31,1.7,drop));
    st=uv*2.-1.;
    noiseUV=shape.zw+st*.027+vec2(.006,-.01)*a;
    alpha=smoothstep(0.,.046,a)*(1.-smoothstep(.18,1.,f))*mix(.145,.66,drop);
    alpha*=smoothstep(.0,.6,center.y);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   uniform sampler2D grain;uniform float density,night,dusk;uniform vec3 haze;
   varying vec2 st,noiseUV;varying float alpha,depth,drop;
   void main(){
    float dist=dot(st,st);
    vec2 tex=texture2D(grain,noiseUV).rg;
    float soft=max(0.,1.-dist);
    float coverage=soft*soft*mix(.24+tex.x*.78+tex.y*.59,1.,drop);
    vec3 tint=mix(vec3(.84,.94,.97),vec3(1.,.85,.73),dusk);
    tint=mix(tint,vec3(.34,.54,.68),night);
    float fog=exp(-depth*depth*density*density);
    gl_FragColor=vec4(mix(haze,tint,fog),alpha*coverage);
    #include <colorspace_fragment>
   }`
 })
 const mist=new T.Mesh(geo,material)
 mist.visible=false;mist.frustumCulled=false
 return mist
}
function updateBreath(entry,age){
 const mist=entry.body.userData.blow
 const elapsed=(age-breathStart)%breathPeriod
 mist.visible=age>=breathStart&&elapsed<2.92&&entry.body.visible&&entry.diveAt===undefined
 if(!mist.visible)return
 const u=mist.material.uniforms
 // Sample wind at release so a change of gust cannot spin an old cloud.
 const cycle=Math.floor((age-breathStart)/breathPeriod)
 if(entry.breathCycle!==cycle){
  entry.breathCycle=cycle
  u.drift.value.copy(weather.gustDir.value).multiplyScalar(windKnots*.44)
  u.drift.value.x-=entry.vx*.32;u.drift.value.y-=entry.vz*.32
 }
 u.age.value=elapsed
}
function animal(kind,smaller=false){
 if(kind==='orca')return killerWhale(smaller)
 return marineMammal(kind==='dolphin')
}
let pod=[],wildlifeShoulder=0
// Ease the portrait chase camera sideways to keep a surfacing pod in
// frame. The helm, course, manual views and docking remain independent.
function framePod(dt){
 let target=0
 if(mode===0&&!customView()&&C.aspect<.85&&leg<goal&&!highlight?.danger&&pod.length){
  let p=pod[Math.floor(pod.length/2)],dx=p.body.position.x-x,dz=p.body.position.z-z
  let forward=dx*sin(yaw)-dz*cos(yaw),across=dx*cos(yaw)+dz*sin(yaw)
  if(forward>110&&!p.dove&&t-p.start<11&&abs(across)<450)
   target=max(-98,min(67,-across*.54-15))*smooth(110,320,forward)
 }
 wildlifeShoulder+=(target-wildlifeShoulder)*(1-Math.exp(-dt*(target?1.7:.95)))
}
// Splash geometry stays horizontal while the dolphin rotates.
// Ballistic spray and a broken annulus of foam share a single draw.
function surfaceSpray(){
 const positions=[],motion=[]
 let seed=17
 const noise=()=> (seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<1550;i++){
  const a=noise()*PI*2,r=4+noise()*5+sin(a*5)+.7*cos(9*a)
  const lift=i<910?0:noise()**2*(6+9*(.5+.5*sin(a*7)))
  positions.push(sin(a)*r,.15+noise()*.53,cos(a)*r)
  motion.push(lift,.45+.55*noise(),noise())
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('motion',new T.Float32BufferAttribute(motion,3))
 const mat=new T.ShaderMaterial({
  uniforms:{...weather,age:{value:0},spraySize:{value:1}},transparent:true,depthWrite:false,
  vertexShader:`attribute vec3 motion;uniform float age,density,night,spraySize;varying float alpha;
   void main(){
    float f=min(1.,age/motion.y);
    vec3 p=position;
    p.xz*=.72+age*(.78+motion.z);
    p.y+=motion.x*4.*f*(1.-f);
    vec4 v=modelViewMatrix*vec4(p,1.);
    alpha=(.76-.36*motion.z)*(1.-smoothstep(.17,1.,age))*exp(-density*density*dot(v.xyz,v.xyz))*(1.-.72*night);
    gl_PointSize=spraySize*clamp((.37+motion.y)*720./max(1.,-v.z),1.,5.);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`varying float alpha;
   void main(){
    gl_FragColor=vec4(.81,.94,1.,alpha*(1.-smoothstep(.11,.51,length(gl_PointCoord-.5))));
   }`
 })
 const splash=new T.Points(geo,mat)
 splash.frustumCulled=false;splash.visible=false;S.add(splash)
 return splash
}
function surface(kind,crossing=false){
 let dolphins=kind==='dolphin',count=kind==='whale'?1:dolphins?3+Math.floor(Math.random()*3):2
 let firstSide=Math.random()<.5?-1:1
 for(let n=0;n<18;n++){
  // Most pods travel parallel to the ferry, outside its projected lane.
  // Only an intentional crossing should call for an evasive manoeuvre.
  let side=n%2?firstSide:-firstSide
  let a=crossing?yaw+(rand()-.5)*.1:yaw
  let forward=max(0,speed)
  let d=crossing?max(510+forward*33,forward*forward*1.04+forward*23):(n<10?610+forward*48:520+forward*30)+Math.random()*160
  // Keep the group in portrait chase view while leaving a clear lane.
  let offset=crossing?0:side*((dolphins?181:144)+rand()*32)
  let u=x+sin(a)*d+cos(a)*offset,v=z-cos(a)*d+sin(a)*offset
  let heading=crossing?a+side*PI/2:a
  if(!crossing){
   // Discard placements that would be on the inside of an upcoming bend.
   let conflict=false
   if(mission)for(let i=leg;i<=min(goal,leg+2);i++){
    let [ax,az]=i===leg?[x,z]:route[i-1],[bx,bz]=route[i]
    let dx=bx-ax,dz=bz-az
    for(let j of [-240,0,320]){
     let px=u+j*sin(a)-ax,pz=v-j*cos(a)-az
     let f=max(0,min(1,(dx*px+dz*pz)/(dx*dx+dz*dz||1)))
     if(Math.hypot(px-f*dx,pz-f*dz)<(dolphins?174:136))conflict=true
    }
   }
   if(conflict)continue
  }
  let clear=true
  for(let j=-320;j<=340&&clear;j+=24)for(let k of [-100,0,100]){
   let px=u+j*sin(heading)+k*cos(heading),pz=v-j*cos(heading)+k*sin(heading)
   if(dry(px,pz)||hitsPier(px,pz,heading))clear=false
  }
  if(!clear||traffic.some(s=>Math.hypot(s.body.position.x-u,s.body.position.z-v)<(dolphins?200:330)))continue
  const feeding=dolphins&&!crossing&&frenzy&&(frenzy.start===-Infinity||Math.random()<.38)
  if(feeding){
   frenzy.start=t;frenzy.body.position.set(u,0,v)
  }
  for(let i=0;i<count;i++){
   let body=animal(kind,i>0),index=i-(count-1)/2,offset=index*(dolphins?20:34)
   let along=dolphins?-side*index*24:0
   let length=kind==='whale'?42:kind==='orca'?24:23
   let pace=dolphins?34:40
   pod.push({body,kind,heading,start:t+i*(dolphins?.29:.5),u:u+offset*cos(heading)+along*sin(heading),v:v+offset*sin(heading)-along*cos(heading),
    vx:pace*sin(heading),vz:-pace*cos(heading),length,width:length*.36,
    feeding,breach:!crossing&&!dolphins&&i===0&&Math.random()<.7,
    splash:dolphins||(!crossing&&i===0)?surfaceSpray():null})
  }
  return true
 }
 return false
}
// Batch small silhouettes by subject. Ellipsoids share one low-poly mesh.
const detailShape=new T.SphereGeometry(1,8,5),detailPaint=new T.MeshLambertMaterial()
const frenzy=R?feedingSchool():null
function figure(build){
 const parts=[]
 build((x,y,z,w,h,d,color,roll=0,pitch=0)=>{
  let m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,0,roll))
  parts.push([m.scale(new V(w,h,d)).setPosition(x,y,z),new T.Color(color)])
 },()=>parts.length)
 let mesh=new T.InstancedMesh(detailShape,detailPaint,parts.length)
 parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
 return mesh
}
function kayak(){
 const body=new T.Group(),{tube,bridge,mesh}=shipyard()
 let last
 for(const [z,w,h] of [[-18,.04,2.66],[-12,2.1,1.36],[-6,3.17,1],[0,3.35,1],[7,3.09,1],[14,1.64,1.46],[18,.04,2.39]]){
  const ring=[[-w,h,z],[-w*.69,h-1.35,z],[0,h-2,z],[w*.69,h-1.35,z],[w,h,z],[w*.8,h+.76,z],[0,h+1.23,z],[-w*.8,h+.76,z]]
  if(last){
   bridge(last,ring,0xfa7921)
   for(const k of [0,4])tube(last[k],ring[k],.18,navy)
  }
  last=ring
 }
 for(let side of [-1,1]){
  for(let z of [-12,10])tube([side*1.54,2.31,z],[-side*1.42,2.49,z+2.15],.1,navy)
 }
 body.add(mesh())
 for(const z of [-4,4]){
  const paddle=figure(add=>{
   add(0,0,0,10,.19,.19,rubber)
   for(let s of [-1,1]){
    add(s*9.48,0,0,2.64,.29,1.02,0xffd160,0,s*.63)
    add(s*6.74,0,0,.29,.35,.35,white)
    add(s*2.72,0,0,.44,.46,.55,0xbe8357)
    add(s*2.36,-.06,1.04,.52,.51,1.28,navy)
   }
  })
  paddle.position.set(0,5.19,z-2.36);body.add(paddle)
 }
 body.add(figure(add=>{
  for(const z of [-4,4]){
   const vest=z<0?0xffb624:0xe74624,hat=z<0?navy:0xe8d39b
   add(0,2.17,z,2.62,.61,3.44,rubber)
   add(0,4.21,z,1.89,2.41,1.57,navy)
   for(const side of [-1,1]){
    add(side*.83,4.67,z-.25,1.01,1.91,1.54,vest)
    add(side*.83,5.66,z-1.52,.41,.42,.13,white)
    add(side*1.7,5.24,z-.29,.59,1.09,.65,navy)
   }
   add(0,4.01,z,1.96,.22,1.85,rubber)
   add(0,7.43,z-.23,1.32,1.55,1.36,z<0?0xbb805a:0xd49b6a)
   add(0,7.73,z-1.32,1.19,.33,.37,rubber)
   add(0,8.57,z-.23,1.48,.79,1.5,hat)
   add(0,8.22,z-1.54,1.24,.14,1.12,hat)
  }
  for(const z of [-13,12])add(0,2.51,z,1.4,.26,1.63,rubber)
 }))
 return body
}
function shoreAnimal(big){
 const joints=[]
 const model=figure((add,count)=>{
  const fur=big?0xfaf8ee:0x292427
  if(!big){
   add(0,-6,0,32,9,30,0x75675b)
   add(-8,-23,-4,25,21,23,0x655d51)
   add(13,-23,-5,18,23,23,0x625549)
  }
  if(big){
   // Off-white guard hairs over cool grey underfur, long forearms and
   // a walking stance. The shelf joins both feet to the rocky bank.
   add(0,-11,-3,22,13,15,0x615b52)
   add(-7,-21,-4,19,15,12,0x736e62)
   add(2,-2,-3,15,5,11,0x706a5e)
   let face=0x625755,skin=0x484246
   add(0,16,0,5.4,5.6,4,0xb4c3cc)
   add(0,21,0,6,7.6,4.4,fur)
   add(0,25,-.5,8,5.2,4.9,0xebece6)
   add(0,28,-1,5,4,4,fur)
   add(0,30,1.3,3.9,4.7,3.8,fur)
   add(0,29.9,4,2.85,3.36,1.7,face)
   add(0,28.7,5,2.12,1.72,1.12,0x85736a)
   add(0,28.34,6,.98,.13,.18,0x31292b)
   add(0,29.77,5.7,1.05,.65,.7,skin)
   add(0,26.9,4,2.55,1.26,1.35,0xdcdcd5)
   for(let s of [-1,1]){
    add(s*3.3,24,3.1,3.6,3.1,1.85,0xe1e6e9,-s*.17)
    add(s*2.8,30,3.35,1.07,3.25,1.18,fur,s*.17)
    add(s*1.1,30.69,5.48,.91,.55,.36,0x342e2c)
    add(s*1.1,30.66,5.8,.31,.3,.14,0xd5a358)
    add(s*1.1,30.66,5.93,.17,.21,.08,0x170f12)
    add(s*1.04,30.77,6,.068,.076,.04,white)
    add(s*1.26,31.46,5.02,1.65,.64,.93,0xe0e3e4,s*.22)
    add(s*.47,29.58,6.29,.24,.145,.12,0x241d20)
    add(s*3,13,s*1.35,3.16,5.2,3,0xcad3da,s*.13,-s*.35)
    add(s*3.8,7,s*2.5,2.47,4.6,2.34,0xe3e6e8)
    add(s*4,3.56,s*2.5+1,2.41,1.56,4,skin)
    add(s*7.65,23,-s,3.31,4.9,3.27,fur,s*.32,s*.3)
    add(s*9.5,16.65,-s*3,2.59,5.09,2.5,0xdce4e7,s*.12,s*.27)
    add(s*10,12,-s*4,1.88,2.28,1.67,skin)
    for(let j=-2;j<=2;j++){
     add(s*4+j*.76,3.18,s*2.5+4,.52,.65,.9,0x534e4b)
     add(s*10+j*.62,10.6+abs(j)*.21,-s*4+.44,.44,1.2,.59,skin)
    }
   }
  }else{
   for(let i of [0,1]){
    let k=i?.60:1,a=i?-15:7
    const torso=count()
    add(a,3+8*k,0,12*k,7*k,6*k,fur)
    add(a-6*k,3+9*k,0,6.82*k,7.14*k,6.1*k,fur)
    add(a+8*k,3+11*k,0,6*k,4.8*k,4.9*k,fur,-.22)
    add(a+6*k,3+12*k,0,6*k,5*k,6*k,fur)
    const head=count()
    add(a+12*k,3+11*k,1*k,4.6*k,4.6*k,4.65*k,fur)
    add(a+15.3*k,3+10.4*k,3*k,3.05*k,2.32*k,2.52*k,0x896347)
    add(a+16.1*k,3+9*k,3.48*k,2.08*k,.92*k,1.84*k,0x3b2921)
    add(a+16.3*k,3+9.94*k,3.6*k,2.46*k,1.4*k,2.04*k,0xb58962)
    add(a+18.35*k,3+10.5*k,4.3*k,1.15*k,.91*k,1.17*k,0x120f0f)
    for(let side of [-1,1]){
     add(a+15*k,3+12*k,(1+side*3.78)*k,.56*k,.56*k,.54*k,0x0e0b09)
     add(a+15.14*k,3+12.18*k,(1+side*4.18)*k,.15*k,.15*k,.16*k,white)
    }
    for(let s of [-1,1]){
     add(a+11*k,3+15*k,3*s*k,1.65*k,1.94*k,1.45*k,fur)
     add(a+11.96*k,3+15.25*k,(3*s+.6)*k,.85*k,1.18*k,.78*k,0x58413a)
    }
    joints.push({torso,head,end:count(),pivot:new V(a+9*k,3+11*k,0),k})
    for(let s of [-1,1]){
     for(let j of [-1,1]){
      let step=j*s*1.4
      add(a+s*7*k,3+5*k,j*3*k,2.6*k,5*k,2.4*k,fur)
      add(a+(s*7+step*.5)*k,2.5+2.5*k,j*3*k,1.86*k,3.8*k,1.79*k,fur,step*.19)
      add(a+(s*7+step+1)*k,2.65,j*3*k,2.45*k,1.45*k,1.84*k,0x1e1c1c)
     }
    }
   }
  }
 })
 if(!big)model.userData.bearJoints=joints
 return model
}
// Surveyed in the game world at the midpoint of real coastal edges.
// Face the route and sit just outside the rock lip.
function lookoutSite(big,a,b,legIndex,trip){
 let mesh=shoreAnimal(big)
 S.add(mesh)
 let edge=shores.find(([r,s])=>Math.round((r[0]+s[0])/2)===a&&Math.round((r[2]+s[2])/2)===b)
 let height=edge?(edge[0][1]+edge[1][1])/2:8
 let [u,v]=trip.points[legIndex-1], [m,n]=trip.points[legIndex]
 let f=Math.max(0,Math.min(1,((a-u)*(m-u)+(b-v)*(n-v))/((m-u)**2+(n-v)**2)))
 let angle=Math.atan2(u+(m-u)*f-a,v+(n-v)*f-b)
 // The bears' muzzles point along local +X, toward +Z. Present
 // their profiles to the approaching ferry along the inbound leg.
 mesh.rotation.y=big?angle:Math.atan2(u-a,v-b)-.26
 let lip=big?10:29
 mesh.position.set(a+sin(angle)*lip,height,b+cos(angle)*lip)
 mesh.scale.setScalar(big?1.23:1)
 mesh.visible=false
 return {body:mesh,origin:mesh.position.clone(),kind:big?'Bigfoot?!':'Black bears',big,seen:false}
}
const bears=R?[lookoutSite(false,-4262,10965,1,sailings[0]),lookoutSite(false,2626,-6918,15,sailings[4])]:[]
const legends=R?[[-6170,5894,4],[-4464,10248,2],[-268,-3396,9],[-147,-6687,11],[1489,-6801,13]]
 .map(([a,b,i],j)=>lookoutSite(true,a,b,i,sailings[j])):[]
// Use surveyed ledges on both sides of the narrower Fulford crossing.
const alternateBear=R?lookoutSite(false,-5983,6355,4,sailings[0]):null
if(R)bears.push(alternateBear)
let activeLegend,glimpse=null
function shoreWatch(){
 glimpse=null
 for(let animal of [...bears,...legends]){
  let {body,big}=animal
  if(animal.skipped||big&&animal!==activeLegend){body.visible=false;continue}
  let dx=body.position.x-x,dz=body.position.z-z,d=Math.hypot(dx,dz)
  let ahead=dx*sin(yaw)-dz*cos(yaw)
  body.visible=d<2600&&(!big||!animal.seen||t<animal.until)
  if(d>1300||intro||secured||failed||leg===goal)continue
  const visible=ahead> -100&&inSight(animal)
  if(!animal.seen&&visible&&ahead>0&&d<(big?1280:1090)&&!highlight?.danger){
   animal.seen=true;animal.until=t+(big?8:4)
   pacing.rest=max(pacing.rest,animal.until+2)
  }
  if(visible&&animal.seen&&(!big||t<animal.until)&&(!glimpse||big))glimpse={ship:animal,d:hullToPoint(dx,dz,yaw),danger:false}
  if(big&&animal.seen){
   // Retreat into the trees behind the bank at the end of the sighting.
   body.position.copy(animal.origin)
   body.translateZ(-68*smooth(animal.until-2,animal.until,t))
  }
 }
}
// Circuits around Moresby and Prevost. Sample by distance once so the
// collision forecast and wake follow the same continuous, steady course.
function ferryLane(cruise,points){
 const curve=new T.CatmullRomCurve3(points.map(([u,v])=>new V(u,0,v)),true)
 curve.arcLengthDivisions=points.length*120
 const length=curve.getLength(),count=Math.ceil(length/12)
 const path=curve.getSpacedPoints(count)
 for(let i=0;i<count;i++){
  const a=path[(i+count-1)%count],b=path[i+1]
  path[i].heading=Math.atan2(b.x-a.x,a.z-b.z)
 }
 path[count]=path[0]
 return ['Ferry',path[0].x,path[0].z,0,cruise,0,length,path]
}
function ferryCourse(ship,seconds){
 const {path,cruise,end,q}=ship
 const pace=ship.started?cruise:0
 const index=((q+pace*seconds)%end)/end*(path.length-1)
 const i=Math.floor(index),f=index-i,a=path[i],b=path[i+1]
 return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,
  heading:a.heading+angleDiff(b.heading-a.heading)*f,pace}
}
// One-way passages. Centre, bearing from east, cruise speed, start and
// finish offsets along the same line. Leave the hull clear of both banks.
const lanes=[
 ['Tug and log boom',-5200,9100,0,25,-1470,-60],
 ['Tug and log boom',7200,-13100,0,34,-2230,2490],
 ['Vintage schooner',-1150,5490,PI,31,-1800,860],
 ['Vintage schooner',11600,-17800,PI,36,-2100,2100],
 ['Kayak',-3720,10400,1.42+PI,14,-270,1340],
 ['Kayak',2070,-6660,.18,14,-510,1350],
 ferryLane(82,[[-2080,6200],[-3550,6600],[-4640,7260],[-4860,8110],[-4420,9050],
  [-3260,9810],[-1490,10060],[-70,9240],[180,7850],[-640,6620]]),
 ['Sailboat',-4350,9860,1.56+PI,30,-380,1550],
 ['Motorboat',-3900,9190,PI,52,-980,-345],
 ['Fishing boat',-5370,8520,0,47,-1020,2250],
 ['Sailboat',-6440,4920,.91,32,-920,1760],
 ['Superyacht',-5040,6220,PI,72,-1960,892],
 ['Fishing boat',-240,3820,0,40,-1200,1250],
 ['Superyacht',730,-1100,PI,84,-1120,1300],
 ferryLane(69,[[-1500,-280],[-270,-990],[255,-2270],[350,-3520],[-480,-4430],
  [-1990,-5460],[-3620,-6340],[-4520,-6000],[-4870,-4590],[-4300,-2890],[-3010,-1270]]),
 ['Motorboat',-880,-4410,0,61,-860,1820]
]
// Integrate a four-second linear deceleration into the distance sampler.
// Collision forecasts and visible traffic use the same stopping point.
function courseAt(ship,seconds=0){
 if(ship.path)return ferryCourse(ship,seconds)
 let {u,v,bearing,q,cruise,end}=ship
 let left=max(0,end+2*cruise-q-(ship.started?seconds*cruise:0))
 let d=end-(left<4*cruise?left*left/(8*cruise):left-2*cruise)
 return {x:u+d*cos(bearing),z:v+d*sin(bearing),heading:PI/2+bearing,pace:ship.started?min(cruise,left/4):0}
}
// Shared by the live boats and the telephoto camera. Keep crew on the
// open decks beyond the enclosed cabin, with hands on the rail or tiller.
function deckCrew(sail,role=''){
 return figure(add=>{
  function person(x,z,face,coat,vest,skin,cap,base=6){
   function part(u,y,v,w,h,d,c,roll=0,pitch=0){
    add(x+face*u,base+y,z+face*v,w,h,d,c,face*roll,face*pitch)
   }
   for(let s of [-1,1]){
    part(s*.67,1.87,s*.29,.53,2,.65,0x273544,s*.09)
    part(s*.79,.27,s*.29-.32,.57,.35,.93,0x242426)
    part(s*1.26,4.44,-.36,.45,1.23,.5,coat,s*.14,.45)
    part(s*1.4,3.65,-1.33,.39,.46,.99,coat)
    part(s*1.4,3.69,-2.14,.37,.4,.45,skin)
    part(s*.52,4.47,-.69,.47,1.32,.39,vest)
    part(s*.52,4.82,-1.03,.24,.37,.08,0xffefd2)
   }
   part(0,4.44,0,1.39,1.75,.99,coat)
   part(0,4.62,.37,1.36,1.49,.82,vest)
   part(0,3.84,-.18,1.41,.19,1.01,navy)
   part(0,6.43,-.12,.84,1.07,.86,skin)
   part(0,6.75,.24,.9,.94,.75,0x3a2821)
   part(0,6.45,-.92,.83,.23,.16,navy)
   part(0,7.17,-.13,1,.61,1,cap)
   part(0,7.05,-.86,.93,.11,.91,cap)
  }
  if(role==='dj'){
   person(0,0,-1,0x252336,0x282336,0xcc875b,0x201927,0)
   for(let s of [-1,1])add(.91*s,6.58,0,.31,.59,.53,0x65eced)
   return
  }
  if(role==='fishing'){
   person(-6,6,1,0xe4aa26,0xf47419,0xba7952,navy,8)
   person(5,30,-1,navy,0xe7661f,0xebac79,0xfbb935,8)
   return
  }
  if(role==='yacht'){
   person(8,62,-1,white,0x41789b,0x985635,white,11)
   person(-7,43,-1,white,0xad4739,0xf0af82,navy,21.6)
   person(5,36,-1,0x28787c,white,0xbd774e,white,30.6)
   return
  }
  person(-3,-10,1,0x29496a,0xef662b,0xb77a50,0xffe4b3)
  person(3,14,-1,0xe5e3cc,sail?0x167f85:0xe8462e,0xe4aa74,0xb93428)
  if(sail)person(4,-13,1,0x1b6773,0xffbc37,0x905738,navy)
 })
}
// Bake the hull, deckhouses and rigging into one vertex-colour mesh.
// Coordinates are local to the vessel. The bow faces negative Z.
function shipyard(){
 const points=[],colors=[]
 function triangle(a,b,c,tint){
  points.push(...a,...b,...c)
  const color=new T.Color(tint)
  for(let j=0;j<3;j++)colors.push(color.r,color.g,color.b)
 }
 function bridge(a,b,tint){
  for(let i=0;i<a.length;i++){
   let j=(i+1)%a.length
   triangle(a[i],b[i],a[j],tint);triangle(a[j],b[i],b[j],tint)
  }
 }
 function cap(a,tint){
  for(let i=2;i<a.length;i++)triangle(a[0],a[i-1],a[i],tint)
 }
 function tier(y,h,width,bow,stern,tint,inset=0,x=0){
  let ring=(y,w,a,b)=>[[x-w,y,b],[x-w,y,a],[x+w,y,a],[x+w,y,b]]
  let bottom=ring(y,width,bow,stern),top=ring(y+h,width-inset,bow+inset,stern-inset)
  bridge(bottom,top,tint);cap(bottom,tint);cap(top,tint)
 }
 function tube(a,b,r,tint,segments=6){
  let axis=new V(...b).sub(new V(...a)).normalize()
  let u=axis.clone().cross(abs(axis.y)>.95?new V(1,0,0):new V(0,1,0)).normalize()
  let v=axis.clone().cross(u)
  let ring=p=>Array.from({length:segments},(_,i)=>{
   let q=2*PI*i/segments
   return new V(...p).addScaledVector(u,r*cos(q)).addScaledVector(v,r*sin(q)).toArray()
  })
  let A=ring(a),B=ring(b);bridge(A,B,tint);cap(A,tint);cap(B,tint)
 }
 function mesh(){
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  return new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 }
 return {tier,tube,bridge,cap,triangle,mesh}
}
// Rooftop set, lit without adding real-time lights to the whole scene.
function partyDeck(body){
 const stage=new T.Group(),dj=deckCrew(false,'dj'),rig=shipyard()
 stage.position.set(0,30.6,29);stage.visible=false
 body.add(stage);stage.add(dj)
 rig.tier(0,3.7,4,1.4,4.2,0x18152c)
 const beams=[],direction=new V()
 for(let side of [-1,1]){
  rig.tier(0,5.2,1.72,1,4,0x1f1b2c,0,side*8)
  rig.tube([side*2,3.71,2.8],[side*2,3.86,2.8],1.06,0x778b94,12)
  for(let y of [1.6,3.95])rig.tube([side*8,y,3.98],[side*8,y,4.14],1.09,0x090b17,12)
  const color=side>0?0x35eaff:0xff43af,beam=lightShaft(63,10,color)
  beam.position.set(side*8,5.5,2.5);stage.add(beam)
  const halo=new T.Sprite(new T.SpriteMaterial({map:beaconGlow,color,depthWrite:false,blending:T.AdditiveBlending}))
  halo.position.copy(beam.position);stage.add(halo)
  const strip=shipyard()
  strip.tier(.2,.39,.16,-19,12,color,0,side*11.05)
  strip.tier(.2,.39,5.5,12.91,13.15,color,0,side*5.5)
  for(let j=0;j<6;j++)strip.tier(.69,1.36+1.12*cos(j*2),.21,4.2,4.26,color,0,side*(.37+j*.63))
  const led=strip.mesh()
  led.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true})
  stage.add(led)
  beams.push({side,beam,halo,led})
 }
 stage.add(rig.mesh())
 body.userData.party=time=>{
  const night=weather.night.value
  stage.visible=night>.45
  if(!stage.visible)return
  const fade=smooth(.45,1,night)
  dj.rotation.z=.095*sin(6*time);dj.rotation.x=.07*cos(6*time)
  for(const {side,beam,halo,led} of beams){
   const pulse=.5+.5*sin(time*4+side)
   direction.set(side*(.22+.72*cos(time*1.12)),1,.46+.42*sin(time*.8+side))
   beam.quaternion.setFromUnitVectors(upAxis,direction.normalize())
   beam.material.uniforms.strength.value=fade*(.43+.13*pulse)
   led.material.opacity=fade*(.78+.22*pulse)
   halo.material.opacity=fade;halo.scale.setScalar(14+5*pulse)
  }
 }
}
function coastalVessel(yacht){
 const body=new T.Group(),{tier,tube,bridge,cap,mesh}=shipyard()
 const L=yacht?81:41,W=yacht?16:12,H=yacht?11:8,steel=0xb6c6cc,teak=0xbb8856,ink=0x132939
 const hull=(y,k,l)=>[[-.86,.89],[-1,.56],[-1,-.38],[-.81,-.66],[-.4,-.9],[0,-1],[.4,-.9],[.81,-.66],[1,-.38],[1,.56],[.86,.89]].map(([x,z])=>[x*k*W,y+max(0,-z-.56)*y*.68,z*L*l])
 let last=hull(-5,.73,.89)
 for(let [y,k,l,c] of [[1,.92,.94,0x8e392c],[2,.94,.95,white],[H-1,1,1,yacht?0x193149:0x13726b],[H,1,1,yacht?white:ink]]){
  let next=hull(y,k,l);bridge(last,next,c);last=next
 }
 cap(last,teak)
 function cabin(y,w,a,b,h){
  tier(y,2,w,a,b,white)
  tier(y+2,h-3,w,a,b,yacht?0x203e4a:ink,1.5)
  tier(y+h-1,1.4,w+.85,a-.7,b+.7,white)
  for(let s of [-1,1])for(let z=a+2;z<b;z+=8)
   tube([s*(w+.09),y+2,z],[s*(w-1.41),y+h-1,z+.8],.29,yacht?ink:steel)
  if(yacht)for(let x=-w+3;x<w-1;x+=5){
   tube([x,y+2,a-.07],[x,y+h-1,a+1.43],.27,ink)
   tube([x,y+2,b+.07],[x,y+h-1,b-1.43],.27,ink)
  }
 }
 for(let s of [-1,1]){
  let X=s*(W-.6)
  for(let z=-.35*L;z<.7*L;z+=8){
   tube([X,H,z],[X,H+3,z],.14,steel)
   if(z<.6*L)tube([X,H+3,z],[X,H+3,z+8],.16,steel)
  }
  if(yacht)for(let z=-27;z<42;z+=10)tier(5,2,.4,z,z+6,0x203e4a,0,s*15.7)
 }
 if(yacht){
  tier(2,1.6,12,66,82,teak)
  for(let i=0;i<6;i++)tier(3.6+i*1.24,1.3,5,70-i,80-i*1.42,white)
  cabin(H,13,-39,45,10);cabin(21,10,-25,30,9)
  tier(20,1.6,14,-36,59,white);tier(29,1.6,11,-23,42,white)
  for(let s of [-1,1]){
   tube([s*11,11,56],[s*11,21,47],.8,white)
   tube([s*8,30,23],[s*8,37,19],.6,steel)
   oval(body,white,s*5,39,5,3,3,3)
   for(let z of [-54,49])tier(11,2.5,3,z,z+7,0xefe4cc,0,s*5)
   for(let z of [32,38,44])tube([s*12,21,z],[s*12,24,z],.13,steel)
   tube([s*12,24,30],[s*12,24,53],.14,steel)
  }
  tier(36,1,9,-11,26,white)
  tube([0,30,-6],[0,44,2],1.3,white);tube([0,42,2],[0,50,2],.25,steel)
  tube([-5,43,2],[5,43,2],.58,white)
 }else{
  cabin(H,10,-24,-3,11)
  tier(19,1,11,-25,-1,0xd64223)
  tube([0,20,-9],[0,35,-9],.69,white)
  tube([-6,30,-9],[6,30,-9],.48,white)
  tube([-3,34,-9],[3,34,-9],.6,ink)
  for(let s of [-1,1]){
   tube([s*10,8,25],[s*9,29,29],.64,0xe49526)
   tube([s*9,29,29],[0,33,-9],.14,steel)
   tube([s*9,29,29],[s*6,13,20],.15,ink)
   tube([s*6,13,20],[s*7,13,20],5.7,0x923d21,18)
   for(let z of [-13,2,14,25]){
    tube([s*11,11,z],[s*12,6,z],.18,ink)
    oval(body,0xf06c2f,s*12,6,z,1.6,2.5,1.6)
   }
  }
  tube([-9,29,29],[9,29,29],.64,0xffb72b)
  for(let i=-6;i<6;i++)tube([i,13,20],[i+1,13,20],4.6+.35*cos(i*2),i%2?0x326967:0x254744,14)
  for(let i=0;i<3;i++)tier(8+i*2.4,2.25,3,5,12,i%2?0x357eae:0xedad43,0,6)
 }
 const vessel=mesh()
 if(yacht){lightWindows(vessel.geometry,vessel.material);partyDeck(body)}
 body.add(vessel,deckCrew(false,yacht?'yacht':'fishing'))
 return body
}
function smallCraft(sail){
 const craft=new T.Group(),{tier,tube,triangle,bridge,cap,mesh}=shipyard()
 const teak=0x976444,trim=sail?0x24757a:0xe35629
 const rim=(h,k)=>[[-7,24],[-9,16],[-9.5,1],[-8,-12],[-5,-22],[0,-30],
  [5,-22],[8,-12],[9.5,1],[9,16],[7,24]].map(([x,z])=>[x*k,h+.0022*z*z,z*k])
 let last=rim(-3,.67)
 for(const [h,k,c] of [[.64,.85,navy],[1.23,.89,trim],[4.64,1,sail?white:blue],[5.21,1.015,navy],[5.74,1,white]]){
  const next=rim(h,k);bridge(last,next,c);last=next
 }
 cap(last,teak)
 for(let i=0;i<last.length;i++){
  const [x,y,z]=last[i],next=last[(i+1)%last.length]
  tube([x,y,z],[x,y+2.75,z],.15,rail)
  tube([x,y+2.75,z],[next[0],next[1]+2.75,next[2]],.16,rail)
 }
 tier(5.74,2.66,6,-6,10,white,.44)
 tier(8.4,3.62,5.56,-5.56,9.56,0x203e4a,.84)
 tier(12.02,.74,5.85,-5.82,10,white)
 tier(12.76,.29,5.21,-5,9,trim)
 for(let side of [-1,1]){
  for(let z of [-5.5,0,5,9.5])tube([side*5.6,8.4,z],[side*4.77,12,z-Math.sign(z)*.83],.24,white)
  for(let z of [-5,3,11])tube([side*9.55,3.16,z],[side*9.86,3.16,z],.72,navy,9)
  for(let z of [1,14])tube([side*9.45,2.2,z],[side*9.69,6.8,z],.69,rail)
  tier(6.12,1.3,1.55,16,21,white,0,side*5)
 }
 tube([0,8.4,-5.6],[0,12,-4.77],.22,white)
 if(sail){
  tube([0,12,0],[0,60,0],.56,rail)
  tube([-6,41,0],[6,41,0],.25,steel)
  for(const side of [-1,1]){
   tube([side*8.8,6,0],[side*6,41,0],.11,steel)
   tube([side*6,41,0],[0,58,0],.11,steel)
   tube([0,58,0],[0,7,side*23],.13,steel)
   // Two different cuts, an overlapping jib and a battened mainsail.
   const panel=(u,f)=>[f*(u*6+3.5*sin(u*PI)),(side>0?58:51)*(1-f)+f*(15+u*1.5),side*(.7+f*23*u)]
   for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const a=i/8,b=(i+1)/8,c=j/8,d=(j+1)/8
    const A=panel(a,c),B=panel(b,c),D=panel(a,d),E=panel(b,d)
    const color=j===6?trim:j===5?0xffbe57:j===7?navy:i%2?0xf9f4e2:0xfffcf1
    if(j)triangle(A,B,E,color)
    triangle(A,E,D,color)
    if(j===7)tube(D,E,.24,rail)
   }
  }
  triangle([0,60,0],[0,57,0],[0,59,8],red)
 }else{
  tube([0,13,4],[0,21,4],.46,white)
  tube([-4,20,4],[4,20,4],.4,white)
  tier(14,1.18,2.24,0,3,rail)
  for(let x of [-3,3]){
   tier(-1,7,1.94,24,29,rubber,.37,x)
   tier(6,.6,1.55,24.4,28.6,trim,0,x)
  }
 }
 const hull=mesh();lightWindows(hull.geometry,hull.material)
 craft.add(hull,deckCrew(sail))
 return craft
}
// Sheltered swimming area alongside the anchored yacht. Keep the swimmers
// at water height independently of the hull's roll and pitch.
function swimParty(){
 const group=new T.Group(),people=[]
 S.add(group)
 for(let i=0;i<3;i++){
  let body=new T.Group(),skin=[0xd69363,0xffc499,0x955636][i],cap=[0xff502b,0xffd545,0x38e1ce][i]
  group.add(body)
  oval(body,i===2?0x154067:cap,0,-.26,0,1.36,1.46,.93)
  oval(body,skin,0,.45,0,1.34,.49,.82)
  if(i===1){
   let tube=new T.Mesh(new T.TorusGeometry(2.12,.53,8,32),new T.MeshLambertMaterial({color:0xf47f24}))
   tube.rotation.x=PI/2;tube.position.y=.15;body.add(tube)
  }
  oval(body,skin,0,1.26,.15,.87,1.04,.86)
  oval(body,cap,0,1.85,.03,.94,.69,.94)
  for(let side of [-1,1])oval(body,0x14384a,side*.36,1.44,.91,.34,.23,.18)
  oval(body,skin,0,1.22,1,.15,.19,.13)
  let arms=[-1,1].map(side=>oval(body,skin,side*1.85,.35,0,1.28,.34,.4))
  let ripple=new T.Mesh(new T.RingGeometry(.92,1,32),new T.MeshBasicMaterial({
   transparent:true,depthWrite:false,opacity:.37,color:0xb9eeee,side:T.DoubleSide}))
  ripple.rotation.x=-PI/2;body.add(ripple)
  people.push({body,arms,ripple})
 }
 return {body:group,kind:'Swimmers',update(ship){
  let p=ship.body.position
  group.position.set(p.x,0,p.z+36)
  group.visible=ship.body.visible&&Math.hypot(p.x-x,p.z-z)<1800&&weather.rainfall.value<.55&&weather.night.value<.6
  if(!group.visible)return
  people.forEach(({body,arms,ripple},i)=>{
   let phase=t*(2.19+i*.18)+i*2,cycle=(phase*.21)%1
   body.position.set((i-1)*16+4*sin(.22*phase),.64+.28*sin(phase),6*cos(.29*phase+i))
   body.rotation.y=i===0?1.04:i===2?-1.16:.6*sin(.32*phase)
   let stroke=i===1?.17:.72+.52*cos(phase)
   for(let [j,arm] of arms.entries()){
    let side=j?1:-1
    arm.rotation.y=-side*stroke
    arm.position.set(side*(1+cos(stroke)),.28+.31*sin(phase),sin(stroke))
   }
   ripple.position.y=.52-body.position.y
   ripple.scale.setScalar(2.5+cycle*4);ripple.material.opacity=.52*(1-cycle)
  })
 }}
}
function createCraft([kind,u,v,bearing,cruise,start,end,path]){
 let ferry=kind==='Ferry',yacht=kind==='Superyacht',fishing=kind==='Fishing boat'
 const tug=kind==='Tug and log boom',schooner=kind==='Vintage schooner'
 let body=tug?tugAndBoom():schooner?tallShip():ferry?boat.clone():kind==='Kayak'?kayak():yacht||fishing?coastalVessel(yacht):smallCraft(kind==='Sailboat')
 if(fishing)fishingGear(body)
 let length=tug?167:schooner?85:ferry?112:yacht?82:fishing?41:kind==='Kayak'?18:30
 let width=tug?25:schooner?16:ferry?31:yacht?16:fishing?13:kind==='Kayak'?4:10
 S.add(body)
 let wake=new T.Group();S.add(wake)
 for(let side of [-1,1]){
  let streak=tug?oval(wake,0xc8faff,side*16,.65,-81,5,.37,29)
    :oval(wake,0xc8faff,side*(width+length*.16),.6,length*1.65,width*.37,.33,length*1.05)
  streak.rotation.y=side*.23;streak.material.transparent=true;streak.material.opacity=.23
 }
 return {kind,body,path,swimmers:yacht?swimParty():null,wake,u,v,bearing,cruise,start,end,started:false,pace:0,q:start,heading:0,length,width}
}
const traffic=R?lanes.map(createCraft):[]
// Roaming craft keep the same straight-course prediction as scheduled boats.
// Only recycle a hull when it is well outside photo and collision range.
const spareCraft=[]
let nextLocalBoat=0
function resetLocalBoats(){
 for(const ship of traffic.splice(lanes.length)){
  ship.body.visible=ship.wake.visible=false
  spareCraft.push(ship)
 }
 nextLocalBoat=t+4
}
function localBoats(){
 if(t<nextLocalBoat||speed<1||intro||secured)return
 nextLocalBoat=t+2
 for(let i=traffic.length-1;i>=lanes.length;i--){
  const ship=traffic[i]
  if(Math.hypot(ship.body.position.x-x,ship.body.position.z-z)<4300)continue
  ship.body.visible=ship.wake.visible=false
  spareCraft.push(traffic.splice(i,1)[0])
 }
 if(traffic.length>=lanes.length+3||incident||highlight?.danger||
    traffic.some(s=>Math.hypot(s.body.position.x-x,s.body.position.z-z)<1550))return
 for(let attempt=0;attempt<6;attempt++){
  const side=Math.random()<.5?-1:1,offset=side*(310+Math.random()*350)
  const reach=attempt<3?2300:1650
  const u=x+sin(yaw)*reach+cos(yaw)*offset,v=z-cos(yaw)*reach+sin(yaw)*offset
  const bearing=yaw+PI/2+side*(Math.random()*.26-.16)
  const end=attempt<3?2100:1120
  let clear=true
  for(let j=0;j<=end&&clear;j+=40){
   const a=u+j*cos(bearing),b=v+j*sin(bearing)
   if(hitsPier(a,b,bearing+PI/2)||dry(a,b)||dry(a+70*sin(bearing),b-70*cos(bearing))||dry(a-70*sin(bearing),b+70*cos(bearing)))clear=false
  }
  if(!clear||traffic.some(s=>Math.hypot(s.body.position.x-u,s.body.position.z-v)<850))continue
  const kind=attempt>=3||Math.random()<.18?'Kayak':smallBoats[Math.floor(Math.random()*smallBoats.length)]
  const index=spareCraft.findIndex(s=>s.kind===kind)
  const ship=index<0?createCraft([kind]):spareCraft.splice(index,1)[0]
  const cruise=ship.kind==='Kayak'?14:ship.kind==='Sailboat'?30:45
  Object.assign(ship,{u,v,bearing,cruise,start:0,q:0,end,started:true,pace:cruise,waiting:false,greeted:false,previousRange:undefined})
  traffic.push(ship)
  nextLocalBoat=t+8
  break
 }
}
// One additive sprite batch for running lights, reflected in the same sea pass.
// A single tapered mesh approximates light scattered in sea air. Fade
// the edges and the far end, including when looking across the beam.
function lightShaft(length,width,tint=0xffe8b0){
 const g=new T.CylinderGeometry(width,1.6,length,24,1,true).translate(0,length/2,0)
 const mat=new T.ShaderMaterial({
  uniforms:{strength:{value:0},beamTint:{value:new T.Color(tint).convertLinearToSRGB()}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec3 eye,n;varying float along;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    n=normalMatrix*normal;eye=-p.xyz;along=uv.y;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`uniform float strength;uniform vec3 beamTint;varying vec3 eye,n;varying float along;
   void main(){
    float edge=max(0.,dot(normalize(eye),normalize(n)));
    float glow=pow(edge,3.)*(1.-smoothstep(0.,1.,along));
    gl_FragColor=vec4(beamTint,glow*strength);
   }`
 })
 return new T.Mesh(g,mat)
}
const upAxis=new V(0,1,0)
function bowLight(){
 const spot=new T.SpotLight(0xfff5da,0,690,.22,.68,0)
 const shaft=lightShaft(445,76),aim=new V()
 S.add(spot,spot.target,shaft)
 return ()=>{
  let night=weather.night.value
  spot.intensity=night*2.65
  shaft.visible=boat.visible&&night>.005
  if(!night)return
  let a=-boat.rotation.y
  spot.position.set(0,61,-82).applyQuaternion(boat.quaternion).add(boat.position)
  aim.set(sin(a),-.205,-cos(a)).normalize()
  spot.target.position.copy(spot.position).addScaledVector(aim,304)
  shaft.position.copy(spot.position)
  shaft.quaternion.setFromUnitVectors(upAxis,aim)
  shaft.material.uniforms.strength.value=night*.23
 }
}
const lightBow=R?bowLight():null
function navigationLights(){
 const geometry=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(768*3),3)
 const tint=new T.BufferAttribute(new Float32Array(pos.array.length),3)
 geometry.setAttribute('position',pos);geometry.setAttribute('tint',tint)
 const lamps=new T.Points(geometry,new T.ShaderMaterial({
  uniforms:weather,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec3 tint;varying vec3 glow;uniform float night,density;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    float d=length(p.xyz);
    glow=tint*night*exp(-d*d*density*density);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(7600./max(d,1.),7.,34.);
   }`,
  fragmentShader:`varying vec3 glow;
   void main(){
    float r=length(gl_PointCoord-.5);
    gl_FragColor=vec4(glow,(1.-smoothstep(.025,.115,r))+.38*exp(-8.*r));
   }`
 }))
 lamps.frustumCulled=false;S.add(lamps)
 const p=new V(),warm=[1,.79,.43],white=[.84,.95,1],red=[1,.08,.025],green=[.06,1,.53]
 let n
 function lamp(body,a,h,b,color){
  p.set(a,h,b).applyMatrix4(body.matrixWorld)
  pos.setXYZ(n,p.x,p.y,p.z);tint.setXYZ(n++,...color)
 }
 function ship(body,ferry=true,w=0,h=0){
  if(!body.visible)return
  body.updateWorldMatrix(true,false)
  if(ferry){
   lamp(body,-23,56,-79,red);lamp(body,23,56,-79,green)
   lamp(body,0,57,55,white);lamp(body,0,80,-56,white)
  }else{
   lamp(body,-w,h,0,red);lamp(body,w,h,0,green)
  }
 }
 return ()=>{
  lamps.visible=weather.night.value>.005
  if(!lamps.visible)return
  n=0;ship(boat)
  if(boat.visible)lamp(boat,0,61,-82,warm)
  for(let body of mooredFerries)ship(body)
  for(let s of traffic)if(s.kind!=='Kayak'){
   if(!s.body.visible)continue
   if(s.kind==='Vintage schooner'){
    s.body.updateWorldMatrix(true,false)
    lamp(s.body,-13,10,-22,red);lamp(s.body,13,10,-22,green)
    lamp(s.body,0,14,48,warm)
   }else if(s.kind==='Superyacht'){
    s.body.updateWorldMatrix(true,false)
    lamp(s.body,0,39,-10,white)
   }else if(s.kind==='Tug and log boom'){
    s.body.updateWorldMatrix(true,false)
    lamp(s.body,-12,31,-135,red);lamp(s.body,12,31,-135,green)
    lamp(s.body,0,48,-135,white);lamp(s.body,0,3,161,warm)
   }else ship(s.body,s.kind==='Ferry',s.width,s.kind==='Fishing boat'?18:10)
  }
  for(let {dock,number} of pierLights){
   dock.updateWorldMatrix(true,false)
   for(let side of [-1,1]){
    for(let j of [130,182,234])lamp(dock,side*41,28,j,warm)
    if(number){
     for(let j of [88,22,-48])lamp(dock,side*53,29,j,warm)
     for(let j of [300,368])lamp(dock,side*36,44,j,white)
    }
   }
  }
  geometry.setDrawRange(0,n);pos.needsUpdate=tint.needsUpdate=true
 }
}
const lightShips=R?navigationLights():null
// World-space exhaust. Keep each puff's emission point and momentum so
// an old plume doesn't swivel with the ferry when the helm turns.
function makeExhaust(){
 const sources=[{body:boat},...mooredFerries.map(body=>({body})),...traffic.filter(s=>s.kind==='Ferry')]
 const stacks=[]
 for(let source of sources)for(let side of [-1,1])for(let z of [-4,4]){
  stacks.push({source,outlet:new V(side*12,68,z),tip:new V(),last:new V(),velocity:new V(),
   load:0,pulse:0,phase:stacks.length*2.39,
   trail:Array.from({length:32},()=>({point:new V(),velocity:new V(),age:2}))})
 }
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const capacity=stacks.length*33
 const puff=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 const state=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('puff',puff);geo.setAttribute('state',state)
 // One small screen sample for heat shimmer, only for nearby stacks.
 const patch=new T.FramebufferTexture(128,128)
 patch.minFilter=patch.magFilter=T.LinearFilter
 const corner=new T.Vector2(),size=new T.Vector2(),projected=new V()
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{...weather,grain:{value:grain},heatMap:{value:patch},corner:{value:corner},shimmer:{value:0},photoBoost:{value:0}},
  vertexShader:`
   attribute vec4 puff,state;
   varying vec2 coord;
   varying vec4 info;
   varying float depth;
   void main(){
    vec4 center=viewMatrix*vec4(puff.xyz,1.);
    depth=length(center.xyz);
    coord=uv*2.-1.;
    info=state;
    center.xy+=position.xy*puff.w;
    gl_Position=projectionMatrix*center;
   }`,
  fragmentShader:`
   uniform sampler2D grain,heatMap;
   uniform float dusk,mistLevel,rainfall,weatherTime,density,shimmer,photoBoost;
   uniform vec2 corner;
   varying vec2 coord;
   varying vec4 info;
   varying float depth;
   void main(){
    float radius=dot(coord,coord);
    if(radius>1.)discard;
    float falloff=1.-smoothstep(.03,1.,radius);
    if(info.x<0.){
     vec2 uv=(gl_FragCoord.xy-corner)/128.;
     if(shimmer<.01||any(greaterThan(abs(uv-.5),vec2(.47))))discard;
     vec2 heat=texture2D(grain,uv*.061-vec2(0.,weatherTime*.017)).rg-.5;
     gl_FragColor=vec4(texture2D(heatMap,uv+heat*.022).rgb,falloff*shimmer);
     return;
    }
    float age=info.x,load=info.y,pulse=info.z;
    vec2 uv=coord*(.023+.029*age)+info.w+vec2(.003,-.009)*weatherTime;
    float turbulence=texture2D(grain,uv).r*.7+texture2D(grain,uv*2.9).b*.3;
    // Keep a grey core against pale fog, fading to light vapour at the edges.
    float vapor=mix(.48,.78,mistLevel)-photoBoost*(.11+.09*mistLevel)*(1.-age);
    vec3 tint=mix(vec3(vapor),vec3(.36,.38,.4),pulse*.72+load*.13);
    tint=mix(tint,vec3(.98,.73,.49),dusk*(.6+.29*age));
    float alpha=(.031+.048*load+.065*pulse+.028*mistLevel)*(1.-.32*rainfall);
    alpha*=1.18+.68*photoBoost;
    alpha*=falloff*smoothstep(.21,.86,turbulence)*(1.-smoothstep(.14+.09*photoBoost,1.,age));
    gl_FragColor=vec4(tint,alpha*exp(-density*density*depth*depth));
   }`
 })
 const mist=new T.Mesh(geo,material)
 mist.frustumCulled=false;mist.renderOrder=4;S.add(mist)
 let nearest=null
 mist.onBeforeRender=(renderer,scene,camera)=>{
  material.uniforms.shimmer.value=0
  if(camera!==C||!nearest||renderer.getRenderTarget())return
  projected.copy(nearest.tip);projected.y+=7;projected.project(camera)
  renderer.getDrawingBufferSize(size)
  if(abs(projected.x)>1||abs(projected.y)>1||abs(projected.z)>1||min(size.x,size.y)<128)return
  corner.set((projected.x+1)*size.x/2-64,(projected.y+1)*size.y/2-64)
  corner.set(max(0,min(size.x-128,Math.round(corner.x))),max(0,min(size.y-128,Math.round(corner.y))))
  renderer.copyFramebufferToTexture(corner,patch)
  material.uniforms.shimmer.value=.18+.46*nearest.load
 }
 const step=.05,life=step*32
 let clock=0,head=0
 function reset(){
  for(let stack of stacks){
   stack.ready=false;stack.load=stack.pulse=0
   for(let p of stack.trail)p.age=life
  }
 }
 function update(dt,shooting){
  material.uniforms.photoBoost.value=shooting?1:0
  let count=0,closest=740
  nearest=null
  clock+=dt
  const births=Math.floor(clock/step)
  clock-=births*step
  head=(head+births)%32
  const wind=weather.gustDir.value,force=windKnots*1.55
  for(let stack of stacks){
   let {source,tip,last,velocity,trail,phase}=stack,body=source.body
   body.updateWorldMatrix(true,false)
   tip.copy(stack.outlet).applyMatrix4(body.matrixWorld)
   let distance=tip.distanceTo(C.position)
   let draw=body.visible&&distance<3500
   let load=body===boat?abs(power):source.cruise?source.pace/source.cruise*.76:0
   if(!stack.ready||tip.distanceToSquared(last)>900){
    last.copy(tip);velocity.set(0,0,0);stack.ready=true
    for(let p of trail)p.age=life
   }
   if(dt>0){
    velocity.subVectors(tip,last).multiplyScalar(1/dt)
    stack.pulse=min(1,stack.pulse*Math.exp(-dt*1.45)+max(0,load-stack.load)*3.4)
    stack.load=load
   }
   if(draw&&distance<closest){nearest=stack;closest=distance}
   for(let p of trail)p.age+=dt
   for(let i=0;i<births;i++){
    let p=trail[(head-i+32)%32]
    p.age=clock+i*step
    p.point.copy(tip).lerp(last,p.age/dt)
    p.velocity.copy(velocity).multiplyScalar(.64)
    p.load=load;p.pulse=stack.pulse;p.seed=phase+t-p.age
   }
   last.copy(tip)
   if(!draw)continue
   if(distance<740){
    puff.setXYZW(count,tip.x,tip.y+7,tip.z,16)
    state.setXYZW(count++,-1,0,0,0)
   }
   for(let i=0;i<32;i++){
    let p=trail[(head+1+i)%32],a=p.age
    if(a>=life)continue
    let rise=(24+11*p.load)*a,drift=a*(1-Math.exp(-a*5))
    let sway=a*(4+2*p.load)
    puff.setXYZW(count,
     p.point.x+p.velocity.x*a+wind.x*force*drift+sway*sin(phase+t*2-a*5),
     p.point.y+rise+2*a*sin(p.seed*6),
     p.point.z+p.velocity.z*a+wind.y*force*drift+sway*cos(phase+t*3-a*4),
     7+a*(20+8*p.load+6*weather.breeze.value))
    state.setXYZW(count++,a/life,p.load,p.pulse,p.seed*.037)
   }
  }
  geo.instanceCount=count;mist.visible=count>0
  puff.needsUpdate=state.needsUpdate=true
 }
 return {update,reset}
}
const exhaust=R?makeExhaust():null
// Choose once on departure. Nothing in the frame loop reassigns a lane,
// moves a shoreline site or changes the order of the next encounters.
function shuffled(items){
 const deck=items.slice()
 for(let i=deck.length-1;i>0;i--){
  let j=Math.floor(Math.random()*(i+1))
  ;[deck[i],deck[j]]=[deck[j],deck[i]]
 }
 return deck
}
const smallBoats=['Sailboat','Motorboat','Fishing boat']
let lastChannelBoat
function arrangeTraffic(){
 resetLocalBoats()
 // Only exchange hulls on lanes checked for the largest small craft.
 // Swap complete actors so the wake, collision dimensions and horn follow.
 const pools=[[],[]]
 for(let [i,ship] of traffic.entries()){
  if(smallBoats.includes(ship.kind))pools[Number(lanes[i][2]>4500)].push(ship)
 }
 let assignments=new Map()
 for(let pool of pools){
  let order=shuffled(pool)
  if(pool===pools[1]&&order.length){
   if(order[0].kind===lastChannelBoat){
    let j=order.findIndex(ship=>ship.kind!==lastChannelBoat)
    if(j>0)[order[0],order[j]]=[order[j],order[0]]
   }
   lastChannelBoat=order[0].kind
  }
  order.forEach((ship,i)=>assignments.set(ship,lanes[traffic.indexOf(pool[i])]))
 }
 for(let [i,ship] of traffic.entries()){
  let lane=assignments.get(ship)??lanes[i]
  let [,u,v,bearing,pace,start,end]=lane
  let cruise=min(ship.kind==='Sailboat'?36:Infinity,pace)*(.94+.12*Math.random())
  let q=start+Math.random()*min(320,(end-start)*.16)
  if(ship.swimmers)q=(v>0?-160:480)+Math.random()*110
  Object.assign(ship,{u,v,bearing,cruise,start:q,q,end,started:false,pace:0,waiting:false,
   greeted:false,previousRange:undefined})
 }
}
let contacts=0,incidentUntil=0,highlight=null
// Advance along the marked lane. Only hold position if the next step
// would run the vessel into the player, then resume on the same course.
function moveTraffic(dt){
 if(!mission&&dt)localBoats()
 for(let ship of traffic){
  let {body,wake,cruise}=ship
  if(!ship.swimmers&&!opening&&!intro&&(logbook.started||throttle)&&
     (ship.path||Math.hypot(ship.u-x,ship.v-z)<3500))ship.started=true
  let step=intro||!ship.started?0:dt
  let next=courseAt(ship,step)
  body.position.set(next.x,0,next.z);ship.heading=next.heading
  ship.waiting=overlapShip(x,z,yaw,ship)
  if(ship.waiting)step=0
  const advance=ship.q+step*cruise
  ship.q=ship.path?advance%ship.end:min(ship.end+2*cruise,advance)
  let {x:px,z:pz,heading,pace}=step?next:courseAt(ship)
  ship.pace=ship.waiting?0:pace
  ship.heading=heading
  body.position.set(px,.72*sin(t*1.9+ship.start),pz)
  body.rotation.set(.01*sin(t+ship.start),-heading,.018*cos(1.45*t+ship.start),'YXZ')
  wake.position.set(px,0,pz);wake.rotation.y=-heading
  body.visible=Math.hypot(px-x,pz-z)<6200
  if(body.visible)body.userData.haul?.()
  if(ship.kind==='Tug and log boom')body.rotation.set(.001*sin(t),-heading,.004*cos(t),'YXZ')
  ship.swimmers?.update(ship)
  if(ship.kind==='Kayak'&&body.visible){
   for(let i of [1,2])body.children[i].rotation.set(0,.31*cos(t*3+i*.4),.55*sin(t*3+i*.4))
   wake.scale.set(.72,.5,.75)
  }
  wake.visible=body.visible&&ship.pace>0
  for(let streak of wake.children)streak.material.opacity=.23*ship.pace/cruise
 }
}
// One optional incident at a time. Physical hazards stay in the world
// until the ferry is well clear, even after their prompt has expired.
let incident=null
function hazard(kind,body,length,width){
 body.visible=false;S.add(body)
 return {kind,body,length,width,heading:0,pace:0,q:0,waiting:true,wake:new T.Group()}
}
const trouble=R?hazard('Sailboat',smallCraft(true),31,11):null
function driftLog(){
 const {tube,mesh}=shipyard()
 const bark=0x714329,end=0xd39b61
 tube([0,1, -37],[0,1,37],4.42,bark,16)
 for(let side of [-1,1]){
  for(let j=0;j<5;j++){
   const z=side*(37.03+j*.08)
   tube([0,1,z],[0,1,z+side*.08],4.08-j*.79,j%2?0xb57a48:end,20)
  }
 }
 for(let j=0;j<26;j++){
  const a=PI*2*j/26,x=4.29*cos(a),y=1+4.29*sin(a)
  tube([x,y,-37+sin(j*4)],[x,y,36+cos(j)*2],.21+.13*sin(5*j),
    [0x4d3426,0x935e37,0x825131,0x5b3825][j%4],4)
 }
 for(const [x,y,z] of [[5.6,9,-13],[-4,6,21],[-3,7,-27]]){
  tube([0,1,z],[x,y,z+3],1.48,bark,8)
  tube([x,y,z+3],[x*1.018,y+.13,z+3.05],1.23,end,8)
 }
 const body=mesh()
 body.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 logPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlogPos=position;')
  shader.fragmentShader='varying vec3 logPos;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float bark=texture2D(grain,logPos.xy*.21+logPos.z*.012).r;
   diffuseColor.rgb*=(.63+.75*bark)*(.56+.44*smoothstep(.4,2.6,logPos.y));
  `)
 }
 return body
}
const timber=R?hazard('Log',driftLog(),38,6):null
const hazards=R?[trouble,timber]:[]
function startIncident(){
 let l=logbook
 if(l.practice||!l.started||mission&&l.events>=3||leg===goal||glimpse)return false
 if(l.sequence===undefined)l.sequence=Math.floor(Math.random()*3)
 let type=(l.sequence+l.events)%3
 if(type===2&&(sceneKey==='night'||weather.rainfall.value>.3||weather.mistLevel.value>.5))type=0
 if(difficulty===difficultyLevels.relaxed)type=0
 let ship=type===0?trouble:type===1?timber:null
 let range=max(1080,speed*60)
 if(mission&&berthFrame(x,z).distance<range+1600)return false
 if(ship){
  if(ship.body.visible)return false
  let side=Math.random()<.5?-1:1,placed=false
  for(let offset of [side*(ship===trouble?350:255),-side*(ship===trouble?350:255)]){
   let a=x+sin(yaw)*range+cos(yaw)*offset,b=z-cos(yaw)*range+sin(yaw)*offset
   if([0,80,-80].some(r=>dry(a+r,b)||dry(a,b+r))||hitsPier(a,b,yaw))continue
   if(traffic.some(o=>o.body.position.distanceTo(new V(a,0,b))<460))continue
   // A side offset on the current heading can land on the next leg.
   // Keep stationary incidents clear of the entire marked fairway.
   if(route.some(([m,n],i)=>{
    if(!i)return false
    let [u,v]=route[i-1],dx=m-u,dz=n-v
    let f=max(0,min(1,((a-u)*dx+(b-v)*dz)/(dx*dx+dz*dz)))
    return Math.hypot(a-u-dx*f,b-v-dz*f)<205
   }))continue
   ship.body.position.set(a,1,b);ship.heading=yaw+1.18
   ship.body.rotation.y=-ship.heading;ship.body.visible=placed=true
   break
  }
  if(!placed)return false
  if(ship===trouble)l.requests++
 }
 incident={ship,start:t,end:t+(ship?14:17),answered:false}
 l.events++
 return true
}
function updateIncident(dt){
 for(let ship of hazards)if(ship.body.visible){
  let body=ship.body,p=body.position
  p.y=.74*sin(t*1.7);body.rotation.z=.065*sin(t*1.42)
  if(ship===timber){p.x+=dt*2.4*sin(t*.45);body.rotation.y=-ship.heading+.05*sin(t*.75)}
  if(Math.hypot(p.x-x,p.z-z)>2800&&incident?.ship!==ship)body.visible=false
 }
 let el=$('incident')
 if(incident&&(t>=incident.end||secured||leg===goal&&incident.ship)){
  incident=null;pacing.rest=max(pacing.rest,t+5)
 }
 el.hidden=!incident||!!highlight?.danger||secured||sceneKey==='night'&&!incident.ship
 if(el.hidden)return
 let label=incident.answered?'Signal received · Thank you':incident.ship===trouble?'Disabled sailboat · Reply with horn':incident.ship===timber?'Floating log · Keep clear':'Fog bank · Check chart'
 if(el.textContent!==label)el.textContent=label
}
function closestPass(ship,dx,dz,A){
 let drift=leeway*smooth(.1,2,abs(speed))
 let ownX=speed*9.26*sin(A)+drift*cos(A),ownZ=-speed*9.26*cos(A)+drift*sin(A)
 let closest=hullGap(dx,dz,A,ship.heading,ship.width,ship.length)
 for(let i=1;i<=28&&closest>0;i++){
  let heading=ship.heading
  let seconds=i*.25,px=dx-ownX*seconds,pz=dz-ownZ*seconds
  if(ship.q===undefined){
   px+=ship.vx*seconds;pz+=ship.vz*seconds
  }else if(!ship.waiting){
   let future=courseAt(ship,seconds)
   heading=future.heading
   px+=future.x-ship.body.position.x;pz+=future.z-ship.body.position.z
  }
  closest=min(closest,hullGap(px,pz,A,heading,ship.width,ship.length))
 }
 return max(0,closest)
}
function encounters(){
 return traffic.concat(hazards.filter(h=>h.body.visible),pod.filter(p=>p.body.visible&&p.body.position.y> -9&&!p.dove))
}
function overlapShip(X,Z,A,ship){
 let p=ship.body.position
 return hullGap(p.x-X,p.z-Z,A,ship.heading,ship.width,ship.length)<0
}
function checkTraffic(X,Z,A){
 let best=Infinity
 highlight=null
 for(let ship of encounters()){
  if(!ship.body.visible)continue
  let dx=ship.body.position.x-X,dz=ship.body.position.z-Z
  if(Math.hypot(dx,dz)>max(1850,abs(speed)*70))continue
  let gap=hullGap(dx,dz,A,ship.heading,ship.width,ship.length,true)
  let closest=closestPass(ship,dx,dz,A)
  if(ship.swimmers?.body.visible){
   let zone={...ship,width:10,length:24}
   gap=min(gap,hullGap(dx,dz+36,A,ship.heading,10,24,true))
   closest=min(closest,closestPass(zone,dx,dz+36,A))
   if(gap<0&&hullGap(dx,dz,A,ship.heading,ship.width,ship.length)>=0){
    gameOver('Entered swimming area',X,Z,A);return true
   }
  }
  let d=max(0,gap)
  // Allow roughly half a second of travel for sampling and helm response.
  let margin=max(35,abs(speed)*4.6)
  let danger=closest<margin&&d<max(1450,abs(speed)*63)&&abs(speed)>.5
  let wildlife=ship.q===undefined
  let ahead=dx*sin(A)-dz*cos(A)>0
  let weight=d-(danger?2400:0)-(wildlife?350:0)
  if(weight<best&&(danger||ahead&&d<(wildlife?1650:950))){
   best=weight;highlight={ship,danger,d}
  }
  if(gap<0){
   if(!wildlife){gameOver('Collision with a '+ship.kind.toLowerCase(),X,Z,A,ship);return true}
   if(t>=incidentUntil){
    contacts++;incidentUntil=t+3
    voyageEvent('wildlife-contact',{species:ship.kind})
    tell('Wildlife contact · Give more room',3)
   }
   if(wildlife)ship.dove=true
   stop();speed=turn=0;rudder=0
   return true
  }
 }
 return false
}
const coastScenes=[]
function shoreScene(site,kind,r,eye,depth,range){
 let {u,v,y,angle}=shoreAnchor(site),body=new T.Group()
 body.rotation.y=angle
 body.position.set(u+depth*sin(angle),depth>0?0:y,v+depth*cos(angle))
 body.visible=false;S.add(body)
 let scene={kind,body,r,eye,range,origin:body.position.clone(),angle,depth}
 coastScenes.push(scene)
 return scene
}
function lighthouse(site,index){
 const scene=shoreScene(site,'Lighthouse',49,38,-22,1130)
 const {body,angle}=scene,{tier,tube,mesh,bridge,cap,triangle}=shipyard()
 // The first site has a high rock ledge immediately behind the waterline.
 if(index===0){body.position.y+=14;scene.origin.copy(body.position)}
 const paint=0xfff6da,red=0xbf3021,iron=0x263840,stone=0x686761,glass=0x203e4a
 const sides=index%2?8:12,h=index%2?52:61
 function ring(y,r,n=sides){
  return Array.from({length:n},(_,i)=>{
   let a=(i+.5)*2*PI/n
   return [sin(a)*r,y,cos(a)*r]
  })
 }
 function taper(y,z,r,s,color,n=sides){
  let low=ring(y,r,n),high=ring(z,s,n)
  bridge(low,high,color);cap(high,color)
 }
 taper(-32,3,27,20,stone)
 taper(3,6,17,17,iron)
 taper(6,h,15,8,paint)
 if(index%2)taper(28,37,11.9,10.6,red)
 tier(6,12,3.7,12,15,red)
 tier(17,1,4.3,12,16,iron)
 tier(10,5,1.67,14.92,15.32,glass)
 tier(12.27,.34,1.71,15.26,15.54,paint)
 for(let j=0;j<5;j++)tier(3+j*.6,.64,4.67,14,21-j*1.13,stone)
 for(let i=0;i<8;i++){
  const p=ring(h-5,8.32,8)[i],q=ring(h+1,12.86,8)[i]
  tube(p,q,.38,iron)
 }
 for(const s of [-1,1]){
  for(let y of [21,h-11]){
   const x=s*(15-7*(y-6)/(h-6))*cos(PI/sides)
   tier(y,5,.57,-1.93,1.93,iron,0,x)
   tier(y+.58,3.75,.23,-1.35,1.35,glass,0,x+s*.56)
  }
 }
 for(let y of [22,h-11]){
  let r=(15-7*(y-6)/(h-6))*cos(PI/sides)
  tier(y,5,2,r-2,r+.4,iron,.32)
  tier(y+.6,3.7,1.33,r,r+.6,glass,.27)
 }
 taper(h-3,h+1,8.7,13,red)
 taper(h+1,h+2,13,13,iron)
 for(let i=0;i<16;i++){
  let p=ring(h+2,12.5,16)[i],q=ring(h+7,12.5,16)[i]
  tube(p,q,.23,iron)
  tube(q,ring(h+7,12.5,16)[(i+1)%16],.2,iron)
 }
 taper(h+2,h+6,7,7,red)
 taper(h+6,h+15,6.7,6.7,0x314c59)
 for(let p of ring(h+6,6.9,12))tube(p,[p[0],h+15,p[2]],.32,iron)
 taper(h+15,h+16,8.8,8.8,iron)
 taper(h+16,h+22,8.8,1,red)
 tube([0,h+21,0],[0,h+26,0],.45,iron)
 // Small keeper's cottage with a gabled metal roof and chimney.
 const side=index%2?-1:1,u=side*31
 tier(-25,29,14,-20,2,stone,0,u)
 tier(4,14,13,-19,1,paint,0,u)
 for(let s of [-1,1]){
  let edge=u+s*15
  let a=[edge,17,-21],b=[edge,17,3],c=[u,25,3],d=[u,25,-21]
  triangle(a,b,c,red);triangle(a,c,d,red)
  triangle([u,17,1],[u+s*13,17,1],[u,25,1],paint)
  tier(9,6,2.6,1,1.6,glass,0,u+s*7)
  tier(8,1,3.2,1,2,red,0,u+s*7)
 }
 tier(15,12,1.8,-14,-10,stone,0,u+7)
 const station=mesh()
 lightWindows(station.geometry,station.material);body.add(station)
 const lens=new T.Sprite(new T.SpriteMaterial({map:beaconGlow,transparent:true,depthWrite:false,fog:false,color:0xffdfa0,blending:T.AdditiveBlending}))
 lens.position.set(0,h+10,0);body.add(lens)
 const ray=lightShaft(650,34),direction=new V()
 ray.position.copy(lens.position);body.add(ray)
 scene.animate=(time=t)=>{
  let a=time*(.71+index*.047)+index*2
  let strength=weather.night.value
  ray.visible=lens.visible=strength>.001
  if(!ray.visible)return
  let visibility=Math.exp(-((weather.density.value*body.position.distanceTo(boat.position))**2))
  let flash=Math.pow(max(0,cos(a+angle-Math.atan2(x-body.position.x,z-body.position.z))),110)
  // Place the halo on the visible face of the lantern, even when the
  // rotating beam is pointed away from the observer.
  const observer=Math.atan2(x-body.position.x,z-body.position.z)-angle
  lens.position.set(8*sin(observer),h+10,8*cos(observer))
  lens.scale.setScalar(17+strength*13+flash*49)
  lens.material.opacity=strength*(.65+.8*flash)*visibility
  ray.material.uniforms.strength.value=.24*strength*visibility
  ray.quaternion.setFromUnitVectors(upAxis,direction.set(sin(a),-.045,cos(a)).normalize())
 }
}
function mansion(site,index){
 const scene=shoreScene(site,'Waterfront estate',65,25,-25,1150)
 const {tier,tube,mesh,triangle}=shipyard()
 let stone=[0x676363,0x8b7466,0x363c44][index%3],wood=0x925638,trim=index%2?0xf0e3c5:0xe5ece9
 let glass=0x1d4455,frame=0x233139
 tier(-28,33,59,-25,21,stone,3)
 tier(4,2,65,-26,35,trim)
 function floor(x,z,w,y,wall){
  tier(y,14,w,z-19,z+17,wall,0,x)
  tier(y+.6,12,w-2,z+17,z+18,glass,0,x)
  for(let dx=-w+3;dx<w;dx+=7){
   tier(y,13,.37,z+17,z+18.5,frame,0,x+dx)
   if(cos(dx)>0)tier(y+1,10,1.2,z+18,z+18.1,0xdba95e,0,x+dx+2)
  }
  tier(y+13,2,w+4,z-21,z+22,trim,0,x)
  for(let sign of [-1,1]){
   tier(y+1,11,.4,z-12,z+12,glass,0,x+sign*w)
   tier(y-2,17,1,z+17,z+22,wood,0,x+sign*(w-1))
  }
 }
 floor(-22,-4,31,6,wood);floor(30,-7,23,6,stone)
 floor(index%2?-24:17,-5,38,21,trim)
 if(index%3===1)floor(21,-6,21,36,wood)
 tier(6,.7,26,18,33,0x32b8be,0,-16)
 tier(5,2,26,33,34,glass,0,-16)
 for(let i=0;i<3;i++)tier(6,1.4,3,21,31,0xffead2,0,21+i*9)
 for(let x=-63;x<=63;x+=9)tube([x,6,35],[x,10,35],.23,frame)
 tube([-63,10,35],[63,10,35],.33,frame)
 tier(12,33,3,-12,-4,stone,0,index%2?-44:42)
 if(index%3===0){
  for(let [bottom,top,r,color] of [[4,33,15,stone],[33,35,18,trim],[35,47,15,glass],[47,49,18,trim]])
   tube([-44,bottom,0],[-44,top,0],r,color,32)
  for(let i=0;i<16;i++){
   let a=i*PI/8,x=-44+15*cos(a),z=15*sin(a)
   tube([x,35,z],[x,47,z],.45,wood)
  }
 }else if(index%3===1){
  for(let x of [-56,-49,-42,-35,-28,-21]){
   tube([x,36,9],[x,44,9],.5,wood)
   tube([x,44,10],[x,44,-12],.73,wood)
  }
  tier(44,.7,16,-12,10,wood,0,-39)
 }else for(let s of [-1,1]){
  let a=[18+s*42,35,18],b=[18,54,18],c=[18,54,-24],d=[18+s*42,35,-24]
  triangle(a,b,c,frame);triangle(a,c,d,frame)
  triangle(a,b,[18,35,18],glass)
  tube(a,b,1,wood)
 }
 const house=mesh()
 lightWindows(house.geometry,house.material)
 scene.body.updateMatrix()
 for(let [x,y,z] of [[-39,13,16],[-14,13,16],[27,13,13],[43,13,13],[index%2?-24:17,28,15]])
  homeLights.push(new V(x,y,z).applyMatrix4(scene.body.matrix))
 scene.body.add(house)
 // Ripples over the infinity pool catch the light even on sheltered banks.
 const pool=new T.Mesh(new T.PlaneGeometry(51,14),new T.ShaderMaterial({
  uniforms:{time:{value:0},night:weather.night},
  vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p;uniform float time,night;
   void main(){
    float ripple=sin(p.y*48.+time*2.+sin(p.x*32.-time)*2.)*cos(p.x*38.+p.y*20.+time);
    gl_FragColor=vec4(vec3(.02,.47,.53)*(.91-night*.46)+.29*pow(max(0.,ripple),4.),1.);
    #include <colorspace_fragment>
   }`
 }))
 pool.position.set(-16,6.75,25.5);pool.rotation.x=-PI/2
 scene.body.add(pool)
 scene.animate=(time=t)=>pool.material.uniforms.time.value=time
}
// Local beach profile shared by the sand, stones and beach grass. The
// edges taper under the bank without changing the navigable shoreline.
function campBeach(scene,index){
 const level=scene.body.position.y
 function height(x,z){
  let crest=z+1.1*sin(x*.21+index)+.44*cos(x*.59)
  let rough=.29*sin(.44*x+z*.68)+.18*sin(z*1.75+x*.28)+.28*cos(x*.26-z*.32)
  let apron=2.64+.32*cos(x*.16)+rough*(.35+.65*smooth(6,14,crest))
  let back=smooth(12,29,-z)*(3+sin(x*.4)*1.4)
  let edge=smooth(30,51,abs(x)+3*sin(z*.24+index))
  return apron+back-(level+5)*(smooth(8,23,crest)+edge+smooth(30,42,-z))
 }
 scene.sandHeight=height
 const g=new T.PlaneGeometry(112,68,84,60).rotateX(-PI/2).translate(0,0,-9)
 const p=g.attributes.position,colors=[]
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),z=p.getZ(i),y=height(x,z)
  p.setY(i,y)
  let wet=1-smooth(.15,2.2,y+level+.35*sin(x*.55))
  let sand=new T.Color(0xd9bc88).lerp(new T.Color(0x695444),wet)
  let shadow=(1-smooth(8,13,abs(abs(x)-17)))*(1-smooth(8,13,abs(z+4)))
  let log=(1-smooth(1,3.4,abs(abs(x)-8)))*(1-smooth(4,6,abs(z-6)))
  let pit=1-smooth(3,6,Math.hypot(x,z-6))
  sand.multiplyScalar((1-.52*max(shadow,log,pit))*(.89+.09*sin(x*.5+z*.34)+.08*cos(x*.24-z*1.7)))
  colors.push(sand.r,sand.g,sand.b)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
 let material=new T.MeshLambertMaterial({vertexColors:true})
 material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 bank;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bank=position;')
  shader.fragmentShader='uniform sampler2D grain;varying vec3 bank;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 beachUV=(bank.xz+bank.y*vec2(.31,.69))/256.;
   float fleck=texture2D(grain,beachUV*9.).g;
   float dune=texture2D(grain,beachUV*.6).b;
   float ripple=sin(bank.z*6.+bank.x*.73+3.*dune);
   diffuseColor.rgb*=.49+.6*fleck+.42*dune+.07*ripple;
  `)
 }
 scene.body.add(new T.Mesh(g,material))
}
function beachCamp(site,index){
 const scene=shoreScene(site,'Beach campers',30,6,-7,1100)
 if(index===0)scene.body.position.y+=3.6
 const {tier,tube,triangle,mesh}=shipyard(),body=scene.body
 scene.origin.copy(body.position)
 campBeach(scene,index)
 for(let s of [-1,1]){
  let a=s*17,z=-4,canvas=s>0?0x247d82:0xd66827
  for(let j of [-1,1]){
   let bottom=[a+j*10,2,z+9],peak=[a,14,z+9],rear=[a,14,z-9]
   triangle(bottom,peak,rear,canvas);triangle(bottom,rear,[a+j*10,2,z-9],canvas)
   triangle(bottom,peak,[a,2,z+9],j===1?0xf4ac46:canvas)
   tube(bottom,peak,.29,0xeae0c1);tube(peak,rear,.29,0xeae0c1)
   tube(peak,[a+j*13,2,z+13],.088,0xffdd99)
  }
  triangle([a-5,2,z+9.1],[a,11,z+9.1],[a+5,2,z+9.1],0x23262b)
 }
 let people=figure(add=>{
  for(let i=0;i<14;i++){
   let a=i*PI/7
   add(4*cos(a),3,6+4*sin(a),1.16,1.2,1.1,i%2?0x605953:0x8f8478)
  }
  for(let s of [-1,1]){
   let x=s*8,c=s>0?0xc84029:0x28487a,skin=s>0?0xedbb82:0xaa6947
   tube([x,3.5,2],[x,3.5,11],1.45,0x72462e)
   add(x,6.7,6,1.48,2.5,1.7,c,s*.17)
   add(x-s*.52,9.7,6,1.22,1.41,1.25,skin)
   add(x-s*.46,10.55,6,1.37,.91,1.42,s>0?0x203b41:0xe29428)
   for(let j of [-1,1]){
    add(x-s*1.7,5,6+j,.68,2,.68,0x303342,-s*.98)
    add(x-s*2.8,3.6,6+j,.59,1.62,.62,0x303342)
    add(x-s*1.3,6.8,6+j*1.34,.55,1.75,.59,c,-s*.92)
    add(x-s*2.7,6.1,6+j*1.34,.6,.56,.61,skin)
   }
   tube([x-s*2,6,6],[s*1.3,5.5,6],.1,0x482716)
   add(s*1.3,5.5,6,.42,.46,.4,white)
  }
 })
 tier(2,3,2.5,5,9,0x166678,0,15);tier(5,.6,2.7,5,9,white,0,15)
 for(let i=-1;i<=1;i++)tube([-2,3.5,6+i],[2,3.5,6-i],.66,0x472515)
 let fire=new T.Group();fire.position.set(0,3.7,6)
 for(let j=0;j<5;j++){
  let flame=new T.Mesh(new T.ConeGeometry(1.1,3+j*.55,7),new T.MeshBasicMaterial({color:j%2?0xffce45:0xff6417}))
  flame.position.set(sin(j*3)*1.26,1.4,cos(j*3)*1.26);flame.rotation.z=sin(j)*.38;fire.add(flame)
 }
 let glow=new T.Sprite(new T.SpriteMaterial({map:beaconGlow,color:0xff7b1a,opacity:.67,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 glow.scale.set(17,16,1);glow.position.y=2;fire.add(glow)
 body.add(people,mesh(),fire)
 scene.animate=(time=t)=>{fire.scale.y=.96+.23*sin(time*13+index)+.14*sin(time*21)}
}
// Sample strands in unit-sphere coordinates so the coat stays attached
// when the head tips, the paws rise or the animal rolls in the swell.
function otterFur(actor){
 const paint=new T.MeshPhongMaterial({shininess:28,specular:0x302a26})
 paint.customProgramCacheKey=()=> 'otterFur'
 paint.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 coatPoint;flat varying float piece;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   piece=float(gl_InstanceID);
   coatPoint=position;
  `)
  shader.fragmentShader='varying vec3 coatPoint;flat varying float piece;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 p=coatPoint;
   if(diffuseColor.r>.029&&diffuseColor.g>.012&&diffuseColor.r<.98){
    float angle=atan(p.y,p.z+.00001);
    vec2 flow=vec2(angle*.159155,p.x*.08);
    if(piece>=${actor.head}.&&piece<${actor.paws[0]}.){
     float a=atan(p.y,p.x+.0001);
     flow=vec2(a*.31831,p.z*.095);
     if(piece==${actor.head}.){
      float mask=length((abs(p.xy)-vec2(.45,.25))*vec2(.85,1.));
      diffuseColor.rgb*=mix(.36,1.17,smoothstep(.13,.44,mask));
      diffuseColor.rgb*=.81+.4*smoothstep(.04,.62,p.y);
     }
    }
    vec3 mottling=texture2D(grain,p.xy*.036+p.z*.021).rgb;
    vec3 locks=texture2D(grain,flow+mottling.r*.009).rgb;
    float strands=texture2D(grain,flow*vec2(3.,1.7)+locks.r*.007).g;
    diffuseColor.rgb*=.24+.49*locks.r+.58*strands+.52*mottling.b;
    diffuseColor.rgb+=vec3(.15,.119,.098)*smoothstep(.72,.96,locks.g)*strands;
   }
  `)
 }
 return paint
}
function otter(site){
 const scene=shoreScene(site,'Sea otter',7.6,3.4,58,690)
 scene.paws=[];scene.eyes=[]
 const fur=0x51392f,face=0xb49b76,cream=0xead4ae,dark=0x211a19
 scene.body.add(figure((add,count)=>{
  add(-1,.48,0,8,3.25,3.5,fur)
  add(2.85,1.6,0,5.4,2.78,3.38,0x796044)
  add(5.37,3.14,0,3.47,2.84,3.36,face)
  for(let s of [-1,1]){
   add(-7,1.14,1.65*s,2.4,1.16,1.31,fur,-.48)
   for(let i=0;i<5;i++)add(-9.22+i*.26,2.3,s*(.84+i*.43),1.57,.51,.37,0x352720,-.64)
   add(.34,2.8,2.36*s,2.18,1.04,.85,fur,.59)
  }
  scene.head=count()
  add(5.85,4.76,.63,3.39,3.01,3.1,face)
  add(5.85,3.73,3.36,1.36,.81,.82,cream)
  add(5.85,4.01,4.09,.82,.15,.19,dark)
  add(5.85,5.03,4.32,.92,.52,.5,dark)
  add(5.85,4.79,4.51,.48,.37,.29,dark)
  for(let s of [-1,1]){
   add(5.85+s*3.04,5.27,.77,.72,.8,.62,fur)
   add(5.85+s*3.12,5.28,1.11,.48,.53,.36,0x846047)
   add(5.85+s*3.11,5.26,1.27,.33,.42,.23,dark)
   add(5.85+s*1.51,5.56,3.08,.71,.63,.38,0x684636,s*.16)
   scene.eyes.push([count(),count()+4])
   add(5.85+s*1.51,5.58,3.28,.52,.46,.35,0x28180f)
   add(5.85+s*1.49,5.61,3.43,.39,.4,.29,0x0c0a0b)
   add(5.72+s*1.49,5.78,3.67,.12,.095,.085,white)
   add(6.02+s*1.49,5.48,3.7,.043,.04,.036,0xe0ecff)
   add(5.85+s*.85,4.5,3.58,1.14,.82,.97,cream)
   add(5.85+s*.48,5.08,4.72,.22,.116,.089,0x090909,s*.23)
  }
  const start=count()
  add(1.08,4.48,.12,1.23,1.19,1.21,0x452445)
  for(let s of [-1,1]){
   add(1.12,4.03,1.45*s,1.28,.96,.91,fur)
   for(let i=0;i<5;i++){
    let x=.35+.4*i,y=4.62+.14*sin(.88*i)
    add(x,y,s*1.26,.265,.67,.37,0x39271f,-.17,-s*.55)
    add(x+.09,y+.5,s*.97,.107,.19,.103,0x241917,-.17,-s*.63)
   }
  }
  for(let i=start;i<count();i++)scene.paws.push(i)
 }))
 scene.animate=()=>{scene.body.position.y=.44*sin(t*2);scene.body.rotation.z=.075*sin(t*1.9)}
}
function kingfisher(site){
 let scene=shoreScene(site,'Belted kingfisher',10,1,16,625),body=scene.body
 body.rotation.order='YXZ'
 const post=shipyard()
 post.tube([-.7,-3,0],[0,14.6,0],1.05,0x72573e)
 post.tube([-2,14.4,0],[3.7,14.8,0],.63,0x937352)
 post.tube([0,9,0],[4,13,-2],.48,0x795337)
 const perch=scene.perch=post.mesh()
 perch.position.copy(scene.origin);perch.rotation.y=scene.angle;S.add(perch)
 const blue=0x345976,slate=0x203951,ivory=0xfff7e8
 const head=scene.birdHead=new T.Group()
 head.position.set(0,3.85,1.46);body.add(head)
 body.add(figure(add=>{
  add(0,0,0,2,3.14,1.96,ivory,0,.52)
  add(0,.64,-1,2,3.4,1.68,blue,0,.55)
  add(0,1.06,.67,2.13,.94,2,blue,0,.18)
  add(0,2.38,.89,1.97,1.12,1.87,ivory,0,.25)
  for(let i=-2;i<=2;i++)add(.53*i,-1.97,-4,.55,.35,3.42-.16*abs(i),slate,0,-.29)
  for(let s of [-1,1]){
   add(.82*s,-2.75,0,.22,.89,.2,0x413530)
   for(let i=-1;i<=1;i++)add(.82*s+.22*i,-3.02,.36,.105,.14,.54,0x3c312a,0,.32)
  }
 }))
 const folded=scene.folded=figure(add=>{
  for(let s of [-1,1]){
   add(1.65*s,0,-1.3,.82,1.6,2.48,blue,0,-.48)
   for(let i=0;i<4;i++){
    add(s*(1.5+.17*i),-.28-i*.31,-3+.4*i,.43,.56,2.95-i*.31,slate,0,-.41)
    add(2.31*s,.45-.32*i,-1.37+.44*i,.15,.16,.22,ivory)
   }
  }
 })
 body.add(folded)
 head.add(figure(add=>{
  add(0,0,0,2.24,2.03,2.25,blue)
  add(0,-1.21,.96,1.56,.78,1.54,ivory)
  for(let s of [-1,1]){
   add(1.75*s,-.08,.66,.49,.67,1.21,slate)
   add(1.93*s,.18,1.07,.355,.37,.36,0x070d10)
   add(2.15*s,.29,1.28,.085,.085,.085,white)
   add(1.39*s,.34,1.77,.25,.17,.22,ivory)
   add(2*s,-.51,-.62,.2,.24,.46,ivory)
  }
  for(let i=-3;i<=3;i++)add(.51*i,1.43-.12*abs(i),-.99,.56,.7,2.65-.24*abs(i),blue,0,.32)
 }))
 const bill=shipyard(),tip=[0,-.28,7.6]
 bill.bridge([[0,.68,1.45],[.77,0,1.45],[0,-.69,1.45],[-.77,0,1.45]],Array(4).fill(tip),0x151f28)
 for(let i=-3;i<=3;i++)bill.triangle([i*.46-.52,1.53,-.58],[i*.46+.52,1.53,-.58],[i*.65,2.97-.23*abs(i),-4.44+.54*abs(i)],i%2?slate:blue)
 head.add(bill.mesh())
 let wings=[-1,1].map(s=>{let wing=figure(add=>{
  for(let i=0;i<6;i++)add(s*(3.6+i*.43),0,-i*.94,3.6-i*.24,.48,.85,i===2?white:blue)
 });wing.position.set(s*1.65,1,0);body.add(wing);return wing})
 scene.flightWings=wings
 scene.animate=()=>{
  let q=scene.diveStart===undefined?0:(t-scene.diveStart)%10,f=smooth(2,4,q)-smooth(4,7,q),wingbeat=smooth(1.8,2.6,q)-smooth(6.3,7.3,q)
  body.position.copy(scene.origin).addScaledVector(new V(sin(scene.angle),0,cos(scene.angle)),f*51)
  body.position.y=18-16*f+14*sin(PI*f)
  body.rotation.y=scene.angle+.45+PI*(smooth(3.9,4.6,q)-smooth(6.8,7.7,q))
  body.rotation.x=.92*(smooth(2.6,3.8,q)-smooth(3.9,4.4,q))-.38*wingbeat
  scene.spread=wingbeat
  folded.visible=wingbeat<1;folded.scale.x=1-.38*wingbeat
  wings.forEach((wing,i)=>{
   const side=i?1:-1
   wing.visible=wingbeat>0
   wing.rotation.set(0,side*1.45*(1-wingbeat),side*wingbeat*.72*sin(t*23),'ZYX')
   wing.scale.x=.54+.46*wingbeat
  })
 }
}
function porpoises(x,z,angle){
 const body=new T.Group(),kind='Harbour porpoises'
 const animals=[-1,1].map(s=>{
  let p=figure(add=>{
   add(0,0,0,3.45,3.77,12,0x475865)
   add(0,-1.7,-1,3.22,2.68,10.7,0xced5cc)
   add(0,.18,-8,2.9,2.84,5.58,0x495863)
   for(let k of [-1,1]){
    add(k*2.3,.48,-10.72,.35,.34,.41,0x131719)
    add(k*2.61,-.32,11.6,3.3,.55,1.57,0x455462,k*.17)
    add(k*3.4,-1.4,-4,1.71,.58,3.42,0x374957,k*.28)
   }
  })
  let fin=new T.Mesh(new T.ConeGeometry(2.6,5,7),new T.MeshLambertMaterial({color:0x324551}))
  fin.scale.x=.23;fin.position.set(0,5,1);p.add(fin)
  p.position.set(s*11,0,s*16);body.add(p);return p
 })
 body.position.set(x,0,z);body.rotation.y=angle;body.visible=false;S.add(body)
 coastScenes.push({kind,body,origin:body.position.clone(),r:23,eye:2,range:930,animate(time=t){
  animals.forEach((p,i)=>{
   let a=time*1.46+i*.73
   p.position.y=-2.3+2.55*sin(a);p.rotation.x=.28*cos(a)
   p.position.z=(i?16:-16)+sin(time*.49)*7
  })
 }})
}
if(R){
 waterfronts.forEach(waterfront);headlands.forEach(sandstone)
 villaSites.forEach(mansion);campSites.forEach(beachCamp)
 lightSites.forEach(lighthouse)
 // A soft halo keeps distant windows visible below pixel size. Depth
 // testing lets trees and bluffs hide lights on the far bank.
 const halos=new T.Points(new T.BufferGeometry().setFromPoints(homeLights),new T.ShaderMaterial({
  uniforms:weather,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`uniform float density,night;varying float light;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    float d=length(p.xyz);
    light=night*exp(-d*d*density*density)*(1.-smoothstep(3500.,6300.,d));
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(14500./max(d,1.),6.,29.);
   }`,
  fragmentShader:`varying float light;
   void main(){
    float r=length(gl_PointCoord-.5);
    gl_FragColor=vec4(1.,.56,.18,light*(.34*exp(-7.*r)+.52*(1.-smoothstep(0.,.14,r))));
   }`
 }))
 S.add(halos)
 halos.visible=false
 homeHalos=halos
 otter([-4540,10038]);otter([1396,-6897])
 kingfisher([-4187,10758]);kingfisher([1712,-1963])
 porpoises(-5100,8420,-.31);porpoises(-2940,7310,-.35);porpoises(1120,-2350,.42)
}
// Pick widely separated banks on the actual coastal edges. Reuse a small
// pool of actors as the ferry crosses the archipelago, never moving a
// subject that is still within viewing range.
const banks=[],bankActors=[]
let nextBankCheck=0
function prepareBanks(){
 nextBankCheck=0
 for(const actor of bankActors){
  actor.bank=null;actor.body.visible=false;actor.skipped=true;actor.nearby=false
  if(actor.perch)actor.perch.visible=false
 }
 if(mission||banks.length)return
 for(let [a,b] of shores){
  const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)
  if(length<85||abs(a[1]-b[1])>20)continue
  const u=(a[0]+b[0])/2,v=(a[2]+b[2])/2,angle=Math.atan2(dz,-dx)
  if(banks.some(p=>(u-p.u)**2+(v-p.v)**2<1450**2))continue
  if(sailings.some(trip=>trip.points.some(([x,z])=>(x-u)**2+(z-v)**2<1350**2)))continue
  if(haulouts.some(p=>(u-p.x)**2+(v-p.z)**2<610**2))continue
  if(!dry(u-22*sin(angle),v-22*cos(angle))||[16,58,140,275].some(d=>dry(u+d*sin(angle),v+d*cos(angle))))continue
  const h=(a[1]+b[1])/2
  banks.push({u,v,angle,h,kind:h>36?'Belted kingfisher':['Black bears','Sea otter','Belted kingfisher'][banks.length%3]})
 }
 for(let i=0;i<2;i++){
  const body=bears[0].body.clone()
  S.add(body)
  const bear={body,origin:new V(),kind:'Black bears',big:false,skipped:true}
  bears.push(bear);bankActors.push(bear)
  for(let build of [otter,kingfisher]){
   build([-4187,10758])
   const actor=coastScenes.at(-1)
   actor.local=true
   if(actor.perch)actor.perch.visible=false
   bankActors.push(actor)
  }
 }
}
function visitBanks(){
 if(t<nextBankCheck)return
 nextBankCheck=t+.8
 for(const actor of bankActors){
  if(actor.bank&&Math.hypot(x-actor.bank.u,z-actor.bank.v)<3200)continue
  actor.bank=null;actor.body.visible=false;actor.nearby=false;actor.skipped=true
  if(actor.perch)actor.perch.visible=false
  const bank=banks.find(b=>b.kind===actor.kind&&(x-b.u)**2+(z-b.v)**2<2300**2&&!bankActors.some(a=>a.bank===b))
  if(!bank)continue
  actor.bank=bank;actor.skipped=false;actor.seen=false;actor.diveStart=undefined
  const {u,v,h,angle}=bank,d=actor.depth??29
  actor.angle=angle
  actor.origin.set(u+d*sin(angle),actor.local?0:h,v+d*cos(angle))
  actor.body.position.copy(actor.origin)
  actor.body.rotation.y=actor.local?angle:angle-.68
  if(actor.perch){
   actor.perch.position.copy(actor.origin);actor.perch.rotation.y=angle;actor.perch.visible=true
  }
 }
}
function arrangeWildlife(){
 prepareBanks()
 let fulford=sailing===sailings[0]
 let laterBears=fulford&&Math.random()<.42
 bears[0].skipped=laterBears
 alternateBear.skipped=!laterBears
 // The first two routes share the departure channel. Keep a single
 // Bigfoot sighting and separate the ledge from the bear family.
 activeLegend=!mission?legends[Math.floor(Math.random()*legends.length)]:fulford&&(laterBears||Math.random()<.35)?legends[1]:legends[sailings.indexOf(sailing)]
 let sites=shuffled([[-4187,10758],[-4540,10038],[-4356,10506]])
 for(let scene of coastScenes){
  const {body,origin,kind,depth,perch}=scene
  if(scene.local)continue
  if((kind==='Sea otter'||perch)&&origin.z>9500){
   let {u,v,angle}=shoreAnchor(sites.pop())
   scene.angle=body.rotation.y=angle
   origin.set(u+depth*sin(angle),0,v+depth*cos(angle))
   body.position.copy(origin)
   if(perch){perch.position.copy(origin);perch.rotation.y=angle}
  }
  if(kind==='Harbour porpoises'){
   // Keep the entire surfacing pair clear of the bank and piers.
   body.position.copy(origin)
   for(let i=0;i<8;i++){
    let u=origin.x+Math.random()*240-120,v=origin.z+Math.random()*460-230
    if(hitsPier(u,v,0)||[-45,0,45].some(a=>[-45,0,45].some(b=>dry(u+a,v+b))))continue
    body.position.set(u,0,v)
    break
   }
  }
 }
}
function updateCoastScenes(){
 if(!mission)visitBanks()
 for(let scene of coastScenes){
  if(scene.local&&!scene.bank)continue
  let p=scene.body.position,dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)
  scene.body.visible=d<3400
  if(scene.kind==='Belted kingfisher'){
   if(d<scene.range&&scene.diveStart===undefined)scene.diveStart=t-1.4
   if(d>scene.range+200)scene.diveStart=undefined
  }
  scene.distance=hullToPoint(dx,dz,yaw)
  if(scene.body.visible)scene.animate?.()
  scene.nearby=d<scene.range&&dx*sin(yaw)-dz*cos(yaw)>-80&&leg!==goal
 }
}
const lookouts=Array.from({length:3},(_,i)=>{
 const tag=document.createElement('button')
 tag.type='button';tag.className='lookout';tag.hidden=true
 if(!i)tag.id='lookout'
 tag.onclick=()=>expose(subjects().find(o=>o.actor===tag.subject),true)
 document.querySelector('main').append(tag)
 return tag
})
function showLookout(){
 const cues=[],occupied=[]
 if(!failed&&!secured&&intro<=.01&&t>=incidentUntil&&$('panel').hidden){
  if(highlight?.danger)cues.push(highlight)
  else{
   if(timber?.body.visible){
    const p=timber.body.position,d=hullToPoint(p.x-x,p.z-z,yaw)
    if(d<1100)cues.push({ship:timber,d})
   }
   let swimmer=pod[Math.floor(pod.length/2)]
   if(!swimmer?.body.visible||swimmer.dove||swimmer.body.position.y<=-9||!inSight(swimmer))
    swimmer=pod.find(a=>a.body.visible&&!a.dove&&a.body.position.y> -9&&inSight(a))
   if(frenzy?.body.visible&&inSight(frenzy))swimmer=frenzy
   if(swimmer){
    let pos=swimmer.body.position,dx=pos.x-x,dz=pos.z-z
    if(dx*sin(yaw)-dz*cos(yaw)>-70)cues.push({ship:swimmer,d:hullToPoint(dx,dz,yaw)})
   }
   if(glimpse)cues.push(glimpse)
   let nearby=coastScenes.filter(s=>s.nearby).sort((a,b)=>a.distance-b.distance)
   let regional=false
   for(let ship of nearby)if(ship.kind!=='Waterfront estate'){
    if(ship.regional&&(regional||!inSight(ship)))continue
    if(ship.regional)regional=true
    cues.push({ship,d:ship.distance})
   }
   // A small kayak and the shore animals are in view together before
   // the nearest-traffic warning range. Give each its own photo target.
   for(let ship of traffic){
    if(ship.kind!=='Kayak'||!ship.body.visible)continue
    let pos=ship.body.position,dx=pos.x-x,dz=pos.z-z
    let d=hullToPoint(dx,dz,yaw)
    if(d<1520&&dx*sin(yaw)-dz*cos(yaw)>0&&abs(dx*cos(yaw)+dz*sin(yaw))<630)
     cues.push({ship,d})
   }
   if(flight?.body.visible&&flight.body.children[0].material.opacity>.6){
    let pos=flight.body.position,screen=pos.clone().project(C)
    if(abs(screen.x)<.96&&abs(screen.y)<.93&&abs(screen.z)<1)
     cues.push({ship:flight,d:hullToPoint(pos.x-x,pos.z-z,yaw)})
   }
   for(let ship of traffic){
    if(!['Fishing boat','Superyacht','Vintage schooner','Tug and log boom'].includes(ship.kind)||!ship.body.visible)continue
    let dx=ship.body.position.x-x,dz=ship.body.position.z-z,d=hullToPoint(dx,dz,yaw)
    if(d<1240&&dx*sin(yaw)-dz*cos(yaw)>0){
     cues.push({ship,d})
     if(ship.swimmers?.body.visible&&d<780)cues.push({ship:ship.swimmers,d})
    }
   }
   if(highlight&&!pod.includes(highlight.ship)&&!cues.some(c=>c.ship===highlight.ship))cues.push(highlight)
   for(let ship of nearby)if(ship.kind==='Waterfront estate'&&ship.distance<540)cues.push({ship,d:ship.distance})
  }
 }
 const visible=cues.filter(({ship,danger})=>danger||inSight(ship))
 for(let [i,tag] of lookouts.entries()){
  tag.hidden=!visible[i]
  if(visible[i])placeLookout(tag,visible[i],occupied)
 }
}
function placeLookout(lookout,{ship,danger=false,d},occupied){
 lookout.subject=ship
 let unshootable=danger&&!inSight(ship)
 lookout.classList.toggle('noPhoto',unshootable)
 lookout.disabled=unshootable
 let p=ship.body.position.clone();p.y=ship.eye!==undefined?p.y+ship.eye+14:ship===flight?p.y:ship.kind==='Ferry'?91:ship.kind==='Sailboat'?71:ship.kind==='dolphin'?67:43
 p.project(C)
 let label=ship.kind[0].toUpperCase()+ship.kind.slice(1)
 if(ship===timber)label='Floating log'
 if(ship.kind==='Kayak')label='Kayakers'
 if(danger&&ship.swimmers?.body.visible)label='Yacht & swimmers'
 if(ship.kind==='dolphin')label='Dolphins'
 if(ship.kind==='orca')label='Pod of orcas'
 let off=p.z>1||abs(p.x)>.92
 let side=off?(p.x*(p.z>1?-1:1)>0?' →':' ←'):''
 lookout.textContent=(danger?(abs(speed)<.5?'Drifting · ':'Set N · '):'')+label+' · '+distanceText(d)+side
 lookout.classList.toggle('danger',danger)
 let w=lookout.offsetWidth/2+6
 let left=max(w,min(innerWidth-w,(1+p.x)*innerWidth/2))
 let top=max(innerHeight<500?95:innerWidth<700?202:130,min(innerHeight*.65,(1-p.y)*innerHeight/2+(ship===flight?64:-14)))
 if(!pointer.hidden){
  let bounds=pointer.getBoundingClientRect()
  if(left+w>bounds.left-16&&left-w<bounds.right+16&&top>bounds.top-18&&top-lookout.offsetHeight<bounds.bottom+18){
   top=bounds.bottom+lookout.offsetHeight+18
   if(top>innerHeight*.75)top=bounds.top-18
  }
 }
 let h=lookout.offsetHeight
 // Keep offscreen alerts above the hull when looking across the beam.
 if(customView())top=min(top,max(innerHeight<500?98:innerWidth<700?202:135,innerHeight*.35))
 if((!$('msg').hidden||!$('dockTip').hidden)&&top>innerHeight*.5-27&&top-h<innerHeight*.5+27)top=innerHeight*.5-29
 for(let other of occupied.sort((a,b)=>a.top-b.top)){
  if(abs(left-other.left)<w+other.w&&abs(top-other.top)<h+6)top=other.top+h+6
 }
 occupied.push({left,top,w})
 lookout.style.left=left+'px'
 lookout.style.top=top+'px'
}
const difficultyLevels={
 relaxed:{radius:160,interval:31,recovery:10,crossing:Infinity},
 standard:{radius:135,interval:23,recovery:7,crossing:75},
 challenging:{radius:125,interval:18,recovery:5,crossing:44}
}
let difficulty=difficultyLevels[activeLevel]
function applyDifficulty(){
 activeLevel=selectedLevel()
 difficulty=difficultyLevels[activeLevel]
}
// Only optional encounters are paced. Traffic, alerts and collisions always run.
let previousLead
function freshPace(){
 const animals=shuffled(['whale','dolphin','orca'])
 // Avoid repeating the opener on successive sailings in this session.
 if(animals[0]===previousLead)animals.push(animals.shift())
 return {animals,patrolAfter:t+44+Math.random()*26,due:t+10+Math.random()*5,check:t,rest:0,flights:0,flightAfter:t+1.6+Math.random()*3,challengeAfter:t+difficulty.crossing*.55,last:'',nextAnimal:0,occupied:false}
}
let pacing=freshPace()
function scheduleEncounter(){
 const p=pacing
 if(t<p.check)return
 p.check=t+.35
 let final=mission&&(leg===goal||berthFrame(x,z).distance<1250)
 let turnAhead=false
 if(mission&&leg<goal){
  let [a,b]=route[leg]
  let bend=abs(angleDiff(course(route[leg],route[leg+1])-yaw))
  turnAhead=bend>30*rad&&Math.hypot(a-x,b-z)<max(410,speed*9.26*4)
 }
 let busy=abs(turn)>.16||turnAhead||final||intro>0||secured
 let danger=highlight?.danger||t<incidentUntil
 let passing=false
 for(let ship of traffic){
  let dx=ship.body.position.x-x,dz=ship.body.position.z-z,d=Math.hypot(dx,dz)
  if(d>max(1750,abs(speed)*76))continue
  let clearance=closestPass(ship,dx,dz,yaw)
  if(clearance<75)danger=true
  if(d<650||clearance<290)passing=true
 }
 p.occupied=busy||danger||!!incident||!!glimpse||pod.length>0||flight.body.visible
 // A near miss gets a longer recovery than a routine course correction.
 if(danger){
  p.rest=t+difficulty.recovery
  p.challengeAfter=max(p.challengeAfter,t+difficulty.recovery*4)
 }else if(busy||passing||answerShip||t-hornAt<3){
  p.rest=max(p.rest,t+2.5)
 }
 // Flybys are scenery, independent of the wildlife rotation. Reserve a
 // departure and a later pass, then leave longer gaps on extended trips.
 let short=sailing===sailings[0]
 // Photo subjects can share the view. Only hazards need a quiet interval.
 if(t>=p.patrolAfter&&speed>2&&!busy&&!danger&&!incident&&!flight.body.visible&&!pod.length&&!glimpse&&t>=p.rest){
  flight=guard;flyBy(true)
  p.patrolAfter=t+105+Math.random()*50
  p.flightAfter=max(p.flightAfter,t+34);p.due=max(p.due,t+17)
  p.occupied=true
 }
 let due=p.flights===0||(!mission||leg>=3)&&p.nextAnimal>0&&(p.flights===1||!short)
 if(due&&t>=p.flightAfter&&speed>2&&!busy&&!danger&&!incident&&!flight.body.visible){
  flight=plane;flyBy(true)
  if(flight.body.visible){
   p.flights++;p.flightAfter=t+(p.flights===1?30:56)+Math.random()*8
   p.occupied=true
  }
 }
 if(busy||danger||incident||pod.length||speed<2||t<p.due||mission&&leg<2)return
 // Keep parallel sightings available near routine passing traffic.
 // Crossings and incidents still require the full quiet interval.
 let quiet=!passing&&!glimpse&&!flight.body.visible&&t>=p.rest
 if(!quiet&&t<p.due+2)return
 // If the player has been busy, resume with scenery rather than a hazard.
 let late=t-p.due>6,storm=weather.rainfall.value>.5
 let kind=p.animals[p.nextAnimal%p.animals.length]
 let crossing=quiet&&!late&&!storm&&kind!=='dolphin'&&t>=p.challengeAfter&&(speed<24||difficulty===difficultyLevels.challenging)&&(!mission||z>0||x>4200)
 if(quiet&&p.last==='animal'&&p.nextAnimal>=2+2*logbook.events&&startIncident()){
  p.last='incident';p.occupied=true;p.due=t+difficulty.interval+5;return
 }
 if(surface(kind,crossing)){
  if(!p.nextAnimal)previousLead=kind
  p.last='animal';p.nextAnimal++
  if(crossing)p.challengeAfter=t+difficulty.crossing
 }else return
 p.occupied=true
 // Sightings last about 14 seconds. Leave a clear gap before the next one.
 p.due=t+(short?max(18,difficulty.interval-4):difficulty.interval)+Math.random()*3+(storm?3:0)
}
function updateLife(dt){
 updateCoastScenes()
 updateIncident(dt)
 shoreWatch()
 flyBy()
 birds.forEach((b,i)=>{
  let range=b.a===undefined?Infinity:Math.hypot(b.a-x,b.c-z)
  if(range>3550&&t>=(b.retry||0))roost(b,i)
  if(b.a===undefined){b.body.visible=false;return}
  let q=t*(b.eagle?.28:.54)+i*2
  let age=b.escape?t-b.escape.start:-1
  let lift=smooth(0,2.4,age)*(1-smooth(3,8,age))
  let away=smooth(0,4,age)*(1-smooth(4,11,age))
  let distance=away*(b.eagle?128:195)
  let p=b.body.position
  p.set(b.a+sin(q)*b.radius+(b.escape?.dx||0)*distance,
   b.height+9*sin(q*2)+lift*(b.eagle?46:91),b.c+cos(q)*b.radius+(b.escape?.dz||0)*distance)
  if(age>11)b.escape=null
  let opacity=smooth(0,1.6,t-b.born)*(1-smooth(2550,3450,Math.hypot(b.a-x,b.c-z)))
  b.body.visible=opacity>0
  for(let mat of b.materials)mat.opacity=opacity
  const bank=.19+.093*sin(q*2+i)
  b.body.rotation.set(.14*cos(2*q)+lift*.23,q-PI/2,bank,'YXZ')
  const effort=max(lift,smooth(b.eagle?.74:-.28,.99,sin(t*.86+2*i)))
  const stroke=.09+effort*(b.eagle?.39:.57)*sin(t*(b.eagle?5.8:9)+i)
  b.wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*stroke)
 })
 scheduleEncounter()
 frenzy?.animate()
 pod=pod.filter(entry=>{
  let {body,kind,heading,start,u,v,vx,vz}=entry
  let age=t-start
  if(age>14){
   if(entry.splash){
    S.remove(entry.splash)
    entry.splash.geometry.dispose();entry.splash.material.dispose()
   }
   S.remove(body);body.traverse(m=>{if(m.material)m.material.dispose();if(m.geometry&&m.geometry!==sphere)m.geometry.dispose()})
   return false
  }
  let phase=age*PI/14
  let rise=smooth(0,1.1,age)*(1-smooth(11,14,age))
  let leap=age*PI/2.25
  let height=kind==='dolphin'?36*abs(sin(leap))-7:kind==='orca'?-3+2.7*sin(phase*5):-2+2*sin(phase*4)
  body.position.set(u+vx*(age-6),height-33*(1-rise),v+vz*(age-6))
  if(entry.feeding){
   const draw=.19*smooth(1,6,age)*smooth(0,5,12-age)
   const lateral=(u-frenzy.body.position.x)*cos(heading)+(v-frenzy.body.position.z)*sin(heading)
   body.position.x-=draw*lateral*cos(heading)
   body.position.z-=draw*lateral*sin(heading)
  }
  let dive=entry.diveAt===undefined?0:smooth(0,1.6,t-entry.diveAt)
  body.position.y-=dive*60
  if(dive>=1)entry.dove=true
  body.visible=age>=0&&!entry.dove
  const arc=entry.breach&&entry.diveAt===undefined?smooth(3.8,5.3,age)*smooth(0,1.5,6.8-age):0
  const fluke=kind==='whale'?smooth(10.5,12.5,age)*smooth(0,1.55,14-age):0
  body.position.y+=arc*(kind==='whale'?31:19)-fluke*8
  if(kind==='whale')updateBreath(entry,age)
  if(entry.splash){
   let ripple=entry.splash,elapsed=kind==='dolphin'?(age+.12)%2.25:entry.breach?age-6.36:-1
   ripple.visible=body.visible&&dive<.1&&rise>.65&&elapsed>=0&&elapsed<1.3
   if(ripple.visible){
    ripple.position.set(body.position.x-vx*elapsed,.9,body.position.z-vz*elapsed)
    const k=kind==='whale'?2.6:kind==='orca'?1.7:1
    ripple.scale.setScalar(k)
    ripple.material.uniforms.age.value=elapsed/1.3
   }
  }
  body.rotation.set(kind==='dolphin'?.8*cos(leap)*Math.sign(sin(leap)):.14*cos(phase*4),-heading,0,'YXZ')
  body.rotation.x+=arc*(1.05-1.46*smooth(5,6.5,age))-fluke*.99-.4*sin(PI*dive)
  body.rotation.z=arc*.93
  // Submerge if the ferry is already stopped in the animal's path.
  if(abs(speed)<.5&&overlapShip(x,z,yaw,entry))entry.dove=true
  body.visible=body.visible&&!entry.dove&&!dry(body.position.x,body.position.z)
  return true
 })
}
function tell(s,n=2){$('msg').classList.remove('cleared');$('msg').hidden=false;$('msg').textContent=s;notice=n}
function stop(){
 if(failed||secured||!$('panel').hidden)return
 brakeHeld=!!(keys.ArrowUp||keys.ArrowDown)
 setThrottle(0);power=0;brake=true
}

// Keep the view relative to the ferry. Only pointers that start on the
// viewport participate, so a thumb on the helm never becomes a pinch.
const viewport=$('sea'),fingers=new Map()
let orbit=0,elevation=0,zoom=1,angleView=0,pitchView=0,zoomView=1,dragged=false,pinchSpan=0
function canOrbit(){
 return R&&controlsLive()&&(mode===0||mode===2)&&intro<.1&&
  !(mode===0&&leg===goal&&berthFrame(x,z).distance<515)
}
function customView(){return abs(orbit)>.0001||abs(elevation)>.0001||abs(zoom-1)>.0001}
function centreView(immediate=false){
 fingers.clear();orbit=elevation=0;zoom=1
 if(immediate){angleView=pitchView=0;zoomView=1}
}
function zoomBy(factor){
 zoom=max(.62,min(2.4,zoom*factor))
}
function spanBetween(){
 const [a,b]=fingers.values()
 return max(10,Math.hypot(a.x-b.x,a.y-b.y))
}
viewport.onpointerdown=e=>{
 if(!fingers.size)dragged=false
 if(!canOrbit()||e.button!==0||fingers.size>=2)return
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 viewport.setPointerCapture(e.pointerId)
 if(fingers.size===2){dragged=true;pinchSpan=spanBetween()}
}
viewport.onpointermove=e=>{
 const finger=fingers.get(e.pointerId)
 if(!finger||!canOrbit())return
 let dx=e.clientX-finger.x,dy=e.clientY-finger.y
 if(!dragged&&Math.hypot(dx,dy)<7)return
 dragged=true
 finger.x=e.clientX;finger.y=e.clientY
 if(fingers.size===2){
  let span=spanBetween()
  zoomBy(span/pinchSpan);pinchSpan=span
 }else{
  // A thumb rarely follows an exact axis. Ignore drift on nearly
  // straight swipes but allow diagonal drags to move both axes.
  if(abs(dy)<abs(dx)*.24)dy=0
  else if(abs(dx)<abs(dy)*.24)dx=0
  orbit=angleDiff(orbit+dx*PI/min(820,innerWidth*.8))
  elevation=min(61*rad,max(-29*rad,elevation+dy*1.65/min(650,innerHeight*.72)))
 }
}
viewport.onpointerup=viewport.onpointercancel=viewport.onlostpointercapture=e=>fingers.delete(e.pointerId)
viewport.addEventListener('wheel',e=>{
 if(!canOrbit())return
 e.preventDefault()
 zoomBy(Math.exp(-max(-240,min(240,e.deltaY*(e.deltaMode?16:1)))*.0017))
},{passive:false})
function camera(){
 if((R&&intro)||shutterBusy||failed||!$('panel').hidden)return
 if(customView()){centreView();if(pause){angleView=pitchView=0;zoomView=1;renderScene()}return}
 centreView(true)
 mode=(mode+1)%(R?4:3)
 if(pause){if(R)changeWeather(0);renderScene();return}
 if(!R){tell(['Close','North up','Wide'][mode]);return}tell(['Chase','Overhead · North up','Wide chase','Bridge'][mode])}
function freeze(){if(failed||secured)return;releaseControls();pause=!pause;syncSound();tell(pause?'Paused':'Under way',pause?Infinity:1)}
function toggle(){if(shutterBusy||failed||secured)return;let p=$('panel');p.hidden=!p.hidden;releaseControls();if(!p.hidden){chart(true);$('closemap').focus()}else $('chart').focus();syncSound()}
for(let id of ['chart','closemap'])$(id).onclick=toggle
$('chart').onkeydown=e=>{
 if(e.key==='Enter'||e.code==='Space'){
  e.preventDefault();e.stopPropagation()
  if(!e.repeat)toggle()
 }
}
function restart(approach=false){
 centreView(true)
 resetSky()
 if(frenzy){frenzy.start=-Infinity;frenzy.body.visible=false}
 if(!approach)tidePhase=(Math.random()<.5?-1:1)*(.8+.2*Math.random())
 waveUntil=braceUntil=-1;gesture.value.set(0,0,0,0)
 for(let marker of markers)marker.dipAt=marker.riseAt=undefined
 collision=null;if(impactSpray)impactSpray.visible=false
 answerShip=null;hornAt=-10;nextAnswer=0;nextGreeting=0
 arrangeTraffic()
 exhaust?.reset()
 seed=1+Math.floor(Math.random()*2147483646)
 for(let b of birds){b.a=undefined;b.retry=0;b.body.visible=false}
 if(R)arrangeWildlife()
 wildlifeShoulder=0
 for(let scene of coastScenes)scene.diveStart=undefined
 if(flight){flight.body.visible=false;flight.side=Math.random()<.5?-1:1}
 pacing=freshPace()
 incident=null;$('incident').hidden=true
 for(let ship of hazards)ship.body.visible=false
 logbook=newTrip(approach?logbook:null);reaction.value.set(0,0,weather.rainfall.value)
 glimpse=null
 for(let animal of [...bears,...legends]){animal.seen=false;animal.body.visible=false;animal.body.position.copy(animal.origin)}
 releaseControls();setThrottle(0);reset(approach);showSchedule();for(let entry of pod)entry.start=t-20
 contacts=incidentUntil=0;highlight=null
 if(R)moveTraffic(0)
 if(!$('panel').hidden)toggle()
 if(pause)freeze()
 syncSound()
 if(approach)tell('Line up with the mint berth')
 else if(!mission)tell('Explore freely · Finish in Settings')
 else{notice=0;$('msg').hidden=true}
 chart()
}
$('practice').onclick=()=>restart(true)
$('finishRoam').onclick=()=>{
 if(mission)return
 if(logbook.usedThrottle)voyageEvent('roam-finish',{seconds:Math.round(logbook.elapsed)})
 settingsScreen.close()
 secured=true;speed=power=turn=0;setThrottle(0);syncSound()
 const l=logbook,scores=$('scores')
 $('stamp').textContent='LOGGED'
 $('success').querySelector('h2').textContent='Roam Around'
 $('success').querySelector('p').textContent='From Swartz Bay · '+clockText(l.elapsed)
 scores.replaceChildren()
 row(scores,'Distance sailed','',(l.metres/1000).toFixed(1)+' km')
 row(scores,'Sightings','',l.sightings.size)
 row(scores,'Photos','',l.photos.length)
 $('notes').textContent='Open the journal to revisit your sightings and save photos.'
 $('success').hidden=false;$('msg').hidden=true;$('incident').hidden=true
}
$('sailAgain').onclick=()=>restart()

$('changeTrip').onclick=$('again').onclick=()=>showMenu(routeScreen)
// Local Web Audio. Keep the continuous beds alive and automate their levels
// against simulation time. Transient voices end on the audio clock.
let audio,sound,muted=false
function makeSound(ctx){
 const master=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
 master.gain.value=.84
 limiter.threshold.value=-13;limiter.knee.value=9;limiter.ratio.value=5
 limiter.attack.value=.005;limiter.release.value=.28
 master.connect(limiter).connect(ctx.destination)
 const noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
 let samples=noise.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 function voice(freq,harmonics,pan=0){
  const amp=ctx.createGain(),stereo=ctx.createStereoPanner()
  amp.gain.value=0;stereo.pan.value=pan
  amp.connect(stereo).connect(master)
  let source,pitch
  if(harmonics){
   source=ctx.createOscillator()
   source.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length+1),new Float32Array([0,...harmonics])))
   pitch=source.frequency
  }else{
   source=ctx.createBufferSource();source.buffer=noise;source.loop=true
   const filter=ctx.createBiquadFilter()
   filter.type='bandpass';filter.Q.value=.82
   source.connect(filter);filter.connect(amp);pitch=filter.frequency
  }
  if(harmonics)source.connect(amp)
  pitch.value=freq
  source.start(0,harmonics?0:Math.random()*noise.duration)
  return {source,pitch,level:amp.gain,pan:stereo.pan}
 }
 // Each point specifies time from onset, amplitude and fundamental or filter centre.
 function call(delay,pan,harmonics,volume,points){
  const start=ctx.currentTime+delay
  const v=voice(points[0][2],harmonics,pan)
  for(let [time,level,hz] of points){
   v.level.linearRampToValueAtTime(volume*level,start+time)
   v.pitch.linearRampToValueAtTime(hz,start+time)
  }
  v.source.stop(start+points[points.length-1][0]+.04)
 }
 // Embedded clips work both over LAN and from file://. Keep procedural
 // voices available while the browser decodes the compressed samples.
 const clips={}
 for(let id of ['gullA','gullB','blow','chime']){
  const bytes=Uint8Array.from(atob($(id).textContent),c=>c.charCodeAt(0))
  ctx.decodeAudioData(bytes.buffer,buffer=>{clips[id]=buffer},()=>{})
 }
 function play(id,gain,pan,rate=1){
  if(!clips[id])return false
  let src=ctx.createBufferSource(),volume=ctx.createGain(),stereo=ctx.createStereoPanner()
  src.buffer=clips[id];src.playbackRate.value=rate;stereo.pan.value=pan
  volume.gain.value=gain
  src.connect(volume).connect(stereo).connect(master)
  src.start()
  return true
 }
 let lastHorn=-10
 function blast(){
  if(ctx.currentTime-lastHorn<.85)return
  lastHorn=ctx.currentTime
  if(play('chime',.5,0,.72)){
   call(0,0,[1,.65,.25],.14,[[0,0,79],[.12,1,91],[1.54,.9,91],[2.12,0,87]])
   return
  }
  // Stagger the air chimes, then let a quieter reflection trail across the water.
  for(let [hz,gain,lag] of [[109,.32,0],[137.9,.2,.045],[164.3,.17,.024]]){
   let shape=[0.76,1,.63,.38,.5,.24,.19,.12,.1,.06,.04]
   call(lag,0,shape,gain,[[0,0,hz*.88],[.08,.58,hz*.98],[.19,1,hz],[.63,.92,hz*1.004],[1.35,.91,hz],[1.5,.42,hz*.98],[1.77,0,hz*.90]])
   call(.38+lag,-.32,shape.slice(0,4),gain*.17,[[0,0,hz],[.3,1,hz],[1.42,.67,hz],[2.48,0,hz*.99]])
  }
  call(0,0,null,.085,[[0,0,530],[.07,1,930],[.29,.3,1100],[1.38,.25,800],[1.76,0,380]])
 }
 function gull(pan,gain){
  if(play(Math.random()<.5?'gullA':'gullB',gain*4.5,pan,.90+.16*Math.random()))return
  let f=780+Math.random()*180
  for(let i=0;i<(f>890?2:3);i++){
   let k=f*(1-i*.045),length=i?.28:.55
   call(i?.6+(i-1)*.38:0,pan,[1,.49,.28,.11,.08],gain*(i?.68:1),
    [[0,0,k*.6],[.04,.5,k],[.1,1,k*1.23],[length*.48,.77,k*1.14],[length*.67,.54,k*1.11],[length,.0,k*.67]])
  }
 }
 const sea=voice(240,null,-.42),wash=voice(880,null,.46),rain=voice(3600,null),wind=voice(155,null)
 // Twin shafts beat gently under load. Upper harmonics keep the hum audible on phones.
 const shafts=[voice(90,[1,.64,.45,.22,.1,.05],-.18),voice(91,[1,.52,.41,.21,.08],.18)]
 let drive=0
 const diesel=voice(39,[.4,1,.39,.26,.17,.13,.07]),prop=voice(71,[.6,1,.75,.45,.2,.31,.14,.09,.04])
 // The higher engine harmonics carry the flyby on small speakers.
 const air=voice(420,null),radialEngine=voice(151,[.23,.67,1,.42,.29,.19,.09,.06])
 let nextGull=0,last=-1
 function mix(v,gain,hz,pan){
  const now=ctx.currentTime
  v.level.setTargetAtTime(gain,now,.09)
  v.pitch.setTargetAtTime(hz,now,.12)
  if(pan!==undefined)v.pan.setTargetAtTime(pan,now,.09)
 }
 function position(body){
  let dx=body.position.x-x,dz=body.position.z-z,d=Math.hypot(dx,dz)
  return [d,.83*(dx*cos(yaw)+dz*sin(yaw))/max(d,1)]
 }
 // A passing ferry gives two brief notes, distinct from the player's long blast.
 function salute(ship,d,pan){
  let gain=.26/(1+(d/1100)**2)
  for(let [delay,length,rate] of [[0,.36,.84],[.55,.48,.81]]){
   if(!clips.chime){
    call(delay,pan,[1,.78,.4,.22,.12],gain,[[0,0,129],[.06,1,137],[length-.1,.85,137],[length,0,131]])
    continue
   }
   let src=ctx.createBufferSource(),amp=ctx.createGain(),stereo=ctx.createStereoPanner()
   src.buffer=clips.chime;src.playbackRate.value=rate;stereo.pan.value=pan
   let start=ctx.currentTime+delay
   amp.gain.setValueAtTime(0,start)
   amp.gain.linearRampToValueAtTime(gain,start+.06)
   amp.gain.setValueAtTime(gain*.94,start+length-.11)
   amp.gain.linearRampToValueAtTime(0,start+length)
   src.connect(amp).connect(stereo).connect(master)
   src.start(start,.13);src.stop(start+length)
  }
  ship.greeted=true
  nextGreeting=t+36
  nextAnswer=max(nextAnswer,t+5)
 }
 let harbourTick=-1,harbourGull=1.3,harbourHorn=8
 function harbourSound(){
  const now=ctx.currentTime
  if(now-harbourTick<.08)return
  harbourTick=now
  const swell=.5+.5*sin(now*1.14)
  mix(sea,.048+.035*swell,215+75*swell)
  mix(wash,.011+.008*swell,810+230*swell)
  mix(diesel,.018,39+.2*sin(now*3))
  if(now>=harbourGull){
   gull(Math.random()*1.4-.7,.009)
   harbourGull=now+10+Math.random()*9
  }
  if(now>=harbourHorn){
   call(0,-.55,[1,.8,.34,.13],.032,[[0,0,122],[.14,1,127],[.75,.8,127],[1.6,0,122]])
   harbourHorn=now+36+Math.random()*22
  }
 }
 function update(){
  if(t-last<.05)return
  let elapsed=t-last
  last=t
  if(failed||secured)answerShip=null
  for(let ship of traffic){
   if(ship.kind!=='Ferry')continue
   let [d,pan]=position(ship.body)
   if(d>1900)ship.greeted=false
   let closing=d<ship.previousRange
   ship.previousRange=d
   if(pacing.occupied||!ship.pace||!closing||ship.greeted||d>1200||d<350||ship.waiting||t<nextGreeting||answerShip||
      failed||secured||intro||mission&&leg===goal||highlight?.danger||t-hornAt<4)continue
   let p=ship.body.position
   if(closestPass(ship,p.x-x,p.z-z,yaw)>100)salute(ship,d,pan)
  }
  if(answerShip&&highlight?.danger)answerShip=null
  if(answerShip&&t>=answerAt){
   let [d,pan]=position(answerShip.body)
   let gain=.2/(1+(d/1000)**2)
   if(d<2050){
    if(answerShip.kind==='Ferry')salute(answerShip,d,pan)
    else{
     let hz=answerShip.kind==='Sailboat'?383:answerShip.kind==='Superyacht'?174:answerShip.kind==='Fishing boat'?235:295
     for(let delay of [0,.46])call(delay,pan,[1,.7,.32,.08],gain*.53,
      [[0,0,hz*.94],[.04,1,hz],[.26,.87,hz],[.39,0,hz*.98]])
    }
   }
   answerShip=null
  }
  let pace=min(1.25,abs(speed)/22),load=abs(power),gust=weather.breeze.value
  let swell=.5+.32*sin(t*1.22)+.18*sin(t*2.43+sin(t*.4))
  const waterGain=.5
  mix(sea,waterGain*(.19+.19*swell+.15*gust),205+115*swell)
  mix(wash,waterGain*(.035+.074*pace+.045*gust)*(.55+.9*swell),750+420*swell+260*pace)
  mix(wind,.23*gust,140+gust*95+27*sin(.7*t))
  mix(rain,.052*weather.rainfall.value,3400+270*sin(.81*t))
  drive+=(Math.sqrt(load)-drive)*(1-Math.exp(-elapsed*(load>drive*drive?2.8:1.75)))
  let rpm=38+11*drive+6*pace+.16*sin(t*4.7)
  mix(diesel,.021+.093*drive,rpm)
  mix(shafts[0],.056*drive,2*rpm)
  mix(shafts[1],.036*drive,2*rpm+.85+.22*sin(t*1.7))
  if(flight?.body.visible){
   let [d,pan]=position(flight.body),h=flight.heading
   let radial=((flight.body.position.x-x)*sin(h)-(flight.body.position.z-z)*cos(h))/max(d,1)
   let amount=flight.body.children[0].material.opacity/(1+(Math.hypot(d,flight.body.position.y)/1060)**2)
   let pitch=(1-.17*radial)*(1+.006*sin(t*17)+.009*sin(t*4.2))
   if(flight===guard){
    const beat=.74+.26*sin(t*72)
    mix(prop,.21*amount*beat,51*pitch,pan)
    mix(radialEngine,.092*amount,112*pitch,pan)
    mix(air,.26*amount*beat,510*pitch,pan)
   }else{
   mix(prop,.165*amount,81*pitch,pan)
   mix(radialEngine,.088*amount*(1+.09*sin(t*13)),151*pitch,pan)
   mix(air,.24*amount,710*pitch,pan)
   }
  }else{mix(prop,0,80);mix(radialEngine,0,151);mix(air,0,420)}
  if(t>=nextGull&&!pacing.occupied&&!answerShip&&t-hornAt>3){
   let closest=1400,bearing=0
   for(let b of birds)if(!b.eagle&&b.body.visible){
    let [d,pan]=position(b.body)
    if(d<closest){closest=d;bearing=pan}
   }
   if(closest<1400)gull(bearing,.017/(1+closest/620))
   nextGull=t+7+Math.random()*12
  }
  for(let animal of pod){
   if(!animal.body.visible||animal.dove)continue
   let age=t-animal.start,whale=animal.kind==='whale',dolphin=animal.kind==='dolphin'
   if(whale&&(!animal.body.userData.blow.visible||animal.body.userData.blow.material.uniforms.age.value>.4))continue
   let cycle=whale?animal.breathCycle:Math.floor((age-(dolphin?0:.65))/(dolphin?2.25:5.6))
   if(cycle<0||animal.soundCycle===cycle)continue
   animal.soundCycle=cycle
   let [d,pan]=position(animal.body),gain=1/(1+(d/970)**2)
   if(dolphin){
    if(cycle>0)call(0,pan,null,.084*gain,[[0,0,590],[.05,1,1600],[.36,0,800]])
   }else{
    let strength=gain*(whale?1:.56)
    if(whale&&play('blow',.39*gain,pan,1.05+.08*Math.random()))continue
    call(0,pan,null,.57*strength,[[0,0,200],[.14,1,570],[.46,.49,1200],[1.14,.13,680],[1.7,0,280]])
    call(0,pan,[1,.58,.16],.068*strength,[[0,0,83],[.18,1,128],[.53,.52,99],[1.35,0,63]])
   }
  }
 }
 function strike(metal,strength){
  let gain=.28+.72*strength
  call(0,0,[1,.57,.35,.12],gain*.56,[[0,0,146],[.018,1,92],[.13,.68,53],[.65,0,32]])
  call(0,0,null,gain*.72,[[0,0,1730],[.025,1,1100],[.22,.59,490],[.85,0,170]])
  call(.11,0,null,gain*.42,[[0,0,320],[.22,1,1520],[.7,.38,910],[1.56,0,360]])
  for(let i=0;i<5;i++){
   let f=metal?[193,321,566,815,1320][i]:128+Math.random()*240
   call(.03+i*(metal?.009:.085),0,metal?[1,.18]:null,gain*(metal?.062:.45),
    [[0,0,f],[.018,1,f],[.18,.4,f*.97],[metal?1.26:.39,0,f*.92]])
  }
 }
 return {master,blast,update,strike,clips,harbourSound}
}
function syncSound(){
 if(!audio)return
 // A fresh print pauses navigation only. A photo reopened from the
 // journal inherits the journal's audio state.
 const quietMenu=routeScreen.open||weatherScreen.open||$('journal').open||$('postcard').open
 const quiet=muted||graphicsLost||(!opening&&quietMenu)||document.hidden||pause||(failed&&!collision)||secured
 if(quiet&&audio.state==='running')audio.suspend().catch(()=>{})
 if(!quiet&&audio.state!=='running')audio.resume().catch(()=>{})
}
function unlockSound(){
 if(muted)return
 if(!audio){
  const Context=window.AudioContext||window.webkitAudioContext
  if(!Context)return
  audio=new Context()
  sound=makeSound(audio)
 }
 syncSound()
}
addEventListener('pointerdown',unlockSound)
addEventListener('touchend',unlockSound)
addEventListener('keydown',unlockSound)
document.addEventListener('visibilitychange',syncSound)
$('sound').onclick=()=>{
 muted=!muted;answerShip=null
 $('soundState').textContent=muted?'Off':'On'
 $('sound').setAttribute('aria-pressed',String(!muted))
 if(muted)syncSound();else unlockSound()
}
let hornAt=-10,answerAt=0,answerShip=null,nextAnswer=0,nextGreeting=0
function horn(){
 if(!controlsLive()||t-hornAt<1.8)return
 hornAt=t
 if(incident&&incident.ship===trouble&&!incident.answered){
  incident.answered=true;incident.end=t+2.8;logbook.helped++
 }
 if(!muted){unlockSound();sound?.blast()}
 $('horn').classList.add('sounding');setTimeout(()=>$('horn').classList.remove('sounding'),220)
 // React once per pass, with a small delay for more distant animals.
 for(let b of birds){
  if(!b.body.visible||b.escape)continue
  let dx=b.body.position.x-x,dz=b.body.position.z-z,d=Math.hypot(dx,dz)
  if(d<950)b.escape={start:t+.1+d/2100,dx:dx/max(1,d),dz:dz/max(1,d)}
 }
 for(let entry of pod){
  let p=entry.body.position,d=Math.hypot(p.x-x,p.z-z)
  if(d<800&&!entry.dove&&entry.diveAt===undefined)entry.diveAt=t+.18+d/1600
 }
 if(!muted&&t>=nextAnswer&&!answerShip){
  let nearest=1450
  for(let ship of traffic){
   let p=ship.body.position,d=Math.hypot(p.x-x,p.z-z)
   if(ship.kind!=='Kayak'&&ship.body.visible&&d<nearest){nearest=d;answerShip=ship}
  }
  if(answerShip){answerAt=t+2.35+nearest/1900;nextAnswer=t+16}
 }
}

$('horn').onclick=horn
let key=e=>({w:'ArrowUp',a:'ArrowLeft',s:'ArrowDown',d:'ArrowRight'}[e.key]||e.key)
onkeydown=e=>{
 if(photoOrbit){
  if(e.key==='Escape')cancelExposure()
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)captureExposure()}
  return
 }
 if(e.repeat||menuOpen())return;keys[key(e)]=1;if(e.code=='Space'){if(e.target===$('horn'))return;e.preventDefault();stop()}if(e.key=='c')camera();if(e.key=='m'||e.key=='Escape'&&!$('panel').hidden)toggle();if(e.key=='h')horn();if(e.key=='p')freeze()}
onkeyup=e=>keys[key(e)]=0
const helm=$('helm'),lever=$('lever'),rim=$('rim'),throttleRail=$('rail')
let wheelId=null,leverId=null,steering=0,prevAngle=0,centreDrag=false
function releaseControls(){
 fingers.clear()
 keys={};wheelId=leverId=null;steering=0
 helm.classList.remove('drag')
 rim.style.transform='rotate(0deg)'
 helm.setAttribute('aria-valuenow','0')
}
function controlsLive(){return !graphicsLost&&!shutterBusy&&!menuOpen()&&!pause&&!failed&&!secured&&$('panel').hidden}
const wheelTravel=150
let hubStart=0
function updateControlHints(dt){
 if(orbitHintTime){
  const hint=$('orbitHint')
  if(customView()||secured||failed)orbitHintTime=0
  const quiet=orbitHintTime&&!intro&&!helmHintTime&&canOrbit()&&!highlight?.danger&&$('msg').hidden&&$('dockTip').hidden
  if(quiet)orbitHintTime=max(0,orbitHintTime-dt)
  const show=quiet&&orbitHintTime>0&&orbitHintTime<=5
  if(hint.hidden===!!show)hint.hidden=!show
 }
 if(!helmHintTime)return
 if(abs(steering)>.02||secured||failed)helmHintTime=0
 else if(intro)return
 else helmHintTime=max(0,helmHintTime-dt)
 const hint=$('helmHint')
 if(hint.hidden===(helmHintTime===0))return
 hint.hidden=!helmHintTime
 if(hint.hidden)helm.removeAttribute('aria-describedby')
 else helm.setAttribute('aria-describedby','helmHint')
}
function drawWheel(input){
 rim.style.transform='rotate('+(input*wheelTravel)+'deg)'
 helm.setAttribute('aria-valuenow',String(Math.round(input*100)))
}
function turnWheel(e,start){
 const box=helm.getBoundingClientRect()
 const dx=(e.clientX-box.left)/box.width*2-1,dy=(e.clientY-box.top)/box.height*2-1
 let a=Math.atan2(dy,dx)
 if(start){
  centreDrag=Math.hypot(dx,dy)<.42
  hubStart=dx-steering
 }
 if(centreDrag)steering=dx-hubStart
 else if(Math.hypot(dx,dy)<.25)prevAngle=null
 else{
  if(!start&&prevAngle!==null)steering+=angleDiff(a-prevAngle)/(wheelTravel*rad)
  prevAngle=a
 }
 steering=max(-1,min(1,steering))
 drawWheel(steering)
}
helm.onpointerdown=e=>{
 if(!controlsLive()||wheelId!==null)return
 wheelId=e.pointerId;helm.setPointerCapture(wheelId);helm.classList.add('drag')
 turnWheel(e,true)
}
helm.onpointermove=e=>{if(e.pointerId===wheelId)turnWheel(e,false)}
helm.onlostpointercapture=helm.onpointerup=helm.onpointercancel=e=>{
 if(e.pointerId!==wheelId)return
 wheelId=null;helm.classList.remove('drag')
}
// The handle position is requested throttle. Its number and light show
// applied power, including the harbour governor and the engine ramp.
function updateInstruments(applied,distance){
 const pct=Math.round(applied*100),track=$('powerTrack')
 if($('th').textContent!==pct+'%'){
  $('th').textContent=pct+'%'
  track.style.top=(60-max(0,pct)*.6)+'%'
  track.style.height=(pct<0?-pct*40/45:pct*.6)+'%'
  track.classList.toggle('reverse',pct<0)
 }
 const knots=abs(speed)<.05?'0.0':speed.toFixed(1)
 if($('spd').textContent!==knots)$('spd').textContent=knots
 const threshold=distance<420&&berthFrame(x,z).gap<=38?1:distance<165?2.5:6
 $('speedReadout').classList.toggle('fast',distance<700&&abs(speed)>threshold)
}
function setThrottle(value){
 throttle=max(-.45,min(1,value))
 // The scoring clock can also start from motion. Count only a player's
 // first use of the throttle, never passive drift or a docking retry.
 if(throttle&&!opening&&!logbook.usedThrottle){
  logbook.usedThrottle=true
  voyageEvent(logbook.practice?'docking-retry':'voyage-start')
 }
 const pct=Math.round(throttle*100)
 $('handle').style.top=(60-throttle*(throttle<0?40/.45:60))+'%'
 lever.setAttribute('aria-valuenow',String(pct))
 lever.setAttribute('aria-valuetext',pct===0?'Neutral':abs(pct)+'% '+(pct>0?'forward':'reverse'))
}
function moveLever(e){
 let box=throttleRail.getBoundingClientRect(),offset=.6-(e.clientY-box.top)/box.height
 setThrottle(abs(offset)<.09?0:offset>0?offset/.6:offset*.45/.4)
}
lever.onpointerdown=e=>{
 if(!controlsLive()||leverId!==null)return
 moveLever(e)
 if(lever.setPointerCapture&&lever.hasPointerCapture&&!lever.hasPointerCapture(e.pointerId)){
  try{lever.setPointerCapture(e.pointerId)}catch{return}
 }
 leverId=e.pointerId
}
// Android accessibility services can activate a label with a click alone.
lever.onclick=e=>{if(e.detail===0&&controlsLive()&&e.clientY)moveLever(e)}
lever.onpointermove=e=>{if(e.pointerId===leverId)moveLever(e)}
lever.onlostpointercapture=lever.onpointerup=lever.onpointercancel=e=>{
 if(e.pointerId===leverId)leverId=null
}
onblur=releaseControls
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseControls()})
const paths=coast.map(p=>{let a=new Path2D();for(let [x,z] of p)a.lineTo(x,z);a.closePath();return a})
// The close-range inset is fixed to the berth axis, with the ramp at the top.
function dockingChart(g,n,{gap,offset}){
 g.save();g.translate(n/2,n*.35)
 let scale=n/(max(500,gap+310)*1.22)
 g.scale(scale,scale)
 g.fillStyle='#28536a';g.fillRect(-62,-245,124,121)
 g.fillStyle='#ffbc5a';g.fillRect(-55,-130,110,7)
 g.fillStyle='#5af2cd42';g.fillRect(-58,-113,116,264)
 g.strokeStyle='#73ffe3';g.lineWidth=3/scale
 g.strokeRect(-58,-113,116,264)
 g.setLineDash([14/scale,8/scale])
 for(let s of [-1,1]){
  g.beginPath();g.moveTo(s*58,151);g.lineTo(s*58,525);g.stroke()
 }
 g.setLineDash([]);g.translate(offset,gap);g.rotate(yaw-arrival)
 g.fillStyle=abs(offset)<=24&&gap<=38&&abs(angleDiff(yaw-arrival))<=12*rad?'#92ffbe':'#ffc452'
 g.beginPath();g.moveTo(0,-113);g.lineTo(31,-77);g.lineTo(31,111);g.lineTo(-31,111);g.lineTo(-31,-77);g.closePath();g.fill()
 g.strokeStyle='#103549';g.lineWidth=2/scale;g.stroke()
 g.restore()
}
// Locate the contact along the ferry's perimeter in hull coordinates.
// Use the attempted pose for detection and keep the last safe pose for recoil.
function contactPoint(X,Z,A,ship,pier){
 let best=Infinity,fore=Math.sign(speed)*113,side=0
 const shapes=ship?[{point:[ship.body.position.x,ship.body.position.z],axis:ship.heading,w:ship.width,h:ship.length}]:pier?obstacles:[]
 function sample(u,v){
  let px=X+sin(A)*u+cos(A)*v,pz=Z-cos(A)*u+sin(A)*v
  let score=Infinity
  if(!shapes.length){
   if(!dry(px,pz))return
   score=-u*Math.sign(speed)+abs(v)*.08
  }
  for(let {point:[a,b],axis,w,h} of shapes){
   let dx=px-a,dz=pz-b
   score=min(score,max(abs(dx*cos(axis)+dz*sin(axis))-w,abs(dz*cos(axis)-dx*sin(axis))-h))
  }
  // Prefer the middle of a flat contact patch over the first sampled corner.
  score+=.001*(abs(v)+abs(u))
  if(score<best){best=score;fore=u;side=v}
 }
 for(let s of [-1,1]){
  for(let u=-115;u<=115;u+=5)sample(u,s*33)
  for(let v=-33;v<=33;v+=3)sample(s*115,v)
 }
 return {fore,side}
}
const impactSpray=R?new T.InstancedMesh(new T.PlaneGeometry(1,1),
 new T.MeshBasicMaterial({map:beaconGlow,color:0xe1f7ff,transparent:true,depthWrite:false}),520):null
if(impactSpray){impactSpray.visible=false;impactSpray.frustumCulled=false;S.add(impactSpray)}
function gameOver(reason,X=x,Z=z,A=yaw,ship=null){
 let {fore,side}=contactPoint(X,Z,A,ship,reason==='Pier collision')
 let swimming=reason==='Entered swimming area'
 let strength=swimming?0:.14+.86*min(1,Math.hypot(speed*sin(A)-(ship?ship.pace*sin(ship.heading)/9.26:0),
  speed*cos(A)-(ship?ship.pace*cos(ship.heading)/9.26:0))/22)
 let cx=x+sin(A)*fore+cos(A)*side,cz=z-cos(A)*fore+sin(A)*side
 let drops=Array.from({length:impactSpray?.count||0},(_,i)=>{
  let theta=Math.random()*2*PI,r=(14+Math.random()*93)*strength
  return [cos(theta)*r,sin(theta)*r,(24+Math.random()*115)*strength,Math.random()*.19,i%6===0?11+Math.random()*12:1.4+Math.random()*3.7]
 })
 collision={age:0,fore,side,cx,cz,strength,drops,ship,velocity:speed,
  other:ship?.body.position.clone(),attitude:boat.rotation.clone()}
 failed=true;keys={};power=turn=rudder=0;highlight=null
 voyageEvent('collision',{cause:ship?.kind||reason,seconds:Math.round(logbook.elapsed)})
 if(!swimming&&!muted)sound?.strike(!!ship||reason==='Pier collision',strength)
 $('impact').textContent=ship?({Kayak:'Kayak collision',Log:'Struck a floating log'}[ship.kind]||ship.kind+' collision'):reason
 $('lostRoute').textContent=mission?originName()+' → '+destinationName():'Roam Around · Swartz Bay'
 $('lostTime').textContent=clockText(logbook.elapsed)
 $('lostSpeed').textContent=abs(speed).toFixed(1)+(swimming?' kn at entry':' kn at impact')
 $('lesson').textContent=swimming||ship?.kind==='Superyacht'?'Give anchored yachts extra room. Watch for swimmers alongside and steer around the whole group.':
  ship?.kind==='Kayak'?'Shift to neutral earlier and give the paddlers room to cross ahead of you.':ship===timber?'Give drifting timber room to pass along the side of the ferry.':
  ship?'Shift to neutral earlier and let the '+ship.kind.toLowerCase()+' pass'+' before crossing its path.':
  reason==='Pier collision'&&leg===1?'Select forward power to leave the terminal. Keep the wheel centred until the stern clears the pier.':
  reason==='Pier collision'?'Line up with the berth before the final approach. Ease into neutral while you still have room to coast.':
  'Leave more space along the shore. The stern swings out as you turn, even when the bow is clear.'
 $('incidentFrame').hidden=!R
 $('msg').hidden=true;$('dockTip').hidden=true
 $('lever').classList.remove('ready','braking');setThrottle(0);releaseControls()
 $('practice').hidden=!mission||leg<goal-1
}
// Save a single frame of the actual recoil, before the spray settles.
// Aim across the hull from the water side, independent of the helm view.
function photographImpact(hit){
 const saved=C.clone(),canvas=$('incidentFrame')
 const {cx,cz,fore,side,ship}=hit
 let sign=Math.sign(side)||1,foreSign=Math.sign(fore)||1
 let target=new V(cx,14,cz)
 let ahead=new V(sin(yaw),0,-cos(yaw)),right=new V(cos(yaw),0,sin(yaw))
 target.addScaledVector(ahead,-fore*.28)
 if(ship)target.lerp(ship.body.position,.14)
 let range=ship?.kind==='Ferry'?355:252
 for(let s of [sign,-sign]){
  C.position.copy(target).addScaledVector(right,s*range).addScaledVector(ahead,foreSign*range*.21)
  if(!dry(C.position.x,C.position.z))break
 }
 C.position.y=ship?148:194
 C.fov=38;C.near=1;C.aspect=canvas.width/canvas.height
 C.lookAt(target);C.updateProjectionMatrix()
 try{
  // Turn each spray billboard to face this camera just for the still.
  let m=new T.Matrix4(),p=new V(),q=new T.Quaternion(),scale=new V()
  for(let i=0;i<impactSpray.count;i++){
   impactSpray.getMatrixAt(i,m);m.decompose(p,q,scale)
   impactSpray.setMatrixAt(i,m.compose(p,C.quaternion,scale))
  }
  impactSpray.instanceMatrix.needsUpdate=true
  R.setDrawingBufferSize(canvas.width,canvas.height,1)
  renderScene(0,true)
  canvas.getContext('2d').drawImage(R.domElement,0,0)
 }catch(error){
  canvas.hidden=true
  console.warn('Impact photo unavailable',error)
 }finally{C.copy(saved);resize()}
}
function animateImpact(dt){
 let hit=collision
 hit.age+=dt;t+=dt
 let {age,fore,side,cx,cz,strength,ship,other,attitude}=hit
 let impulse=strength*(1-Math.exp(-age*10)),rock=impulse*Math.exp(-age*1.65)
 let sway=side/33,along=fore/115
 speed=hit.velocity*(1-smooth(0,.35,age))
 updateInstruments(0,Infinity)
 let recoil=impulse*(14+7*sin(age*5)*Math.exp(-age))
 let rx=(x-cx)/115,rz=(z-cz)/115
 boat.position.set(x+rx*recoil,rock*5*sin(age*9),z+rz*recoil)
 boat.rotation.set(attitude.x-.12*along*rock*sin(age*8),attitude.y+sway*along*.09*impulse,
  attitude.z+.25*sway*rock*sin(age*7),'YXZ')
 if(ship){
  let push=recoil*(ship.kind==='Ferry'?.63:2.3)
  ship.body.position.set(other.x-rx*push,other.y+rock*3*sin(age*8),other.z-rz*push)
  ship.body.rotation.z=rock*.29*sin(age*8)
  ship.body.rotation.y=-ship.heading+impulse*.15*sin(ship.heading-yaw)
  ship.wake.visible=false
 }
 if(R){
  let pose=new T.Matrix4(),scale=new V(),point=new V()
  impactSpray.visible=age<1.62
  impactSpray.material.opacity=.53*(1-smooth(.43,1.62,age))
  hit.drops.forEach(([vx,vz,vy,delay,size],i)=>{
   let u=age-delay,height=u*(vy-95*u)
   let r=u>0&&height>=0?size*strength:0
   pose.compose(point.set(cx+vx*u,height+2,cz+vz*u),C.quaternion,scale.set(r,r*(1+abs(vy-190*u)*.007),1))
   impactSpray.setMatrixAt(i,pose)
  })
  impactSpray.instanceMatrix.needsUpdate=true
  updateWake(sin(yaw),-cos(yaw));water.material.uniforms.t.value=t
  changeWeather(dt)
  if(age>=.32&&!hit.captured){hit.captured=true;photographImpact(hit)}
 }
 if(sound&&!muted)sound.update()
 renderScene(dt)
 if(age>=1.85){
  collision=null;speed=0;$('loss').hidden=false
  ;($('practice').hidden?$('sailAgain'):$('practice')).focus({preventScroll:true})
  syncSound()
 }
}
// Label the visible part of each island, even when its centre is off the chart.
// Bake interior anchors from the same polygons as the navigation layer.
const islandLabels=[
 [1,'Vancouver Is.'],[2,'Vancouver Is.'],[3,'Salt Spring'],[7,'Galiano'],
 [8,'Saturna'],[9,'N. Pender'],[11,'Mayne'],[16,'Sidney'],[17,'S. Pender'],
 [19,'Prevost'],[21,'Moresby'],[23,'James'],[26,'Portland'],[33,'Piers']
].map(([index,name])=>{
 const ring=coast[index],points=[]
 const [left,top,right,bottom]=bounds[index]
 for(let v=top+100;v<bottom;v+=240){
  const cut=[]
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [a,b]=ring[i],[c,d]=ring[j]
   if((b>v)!==(d>v))cut.push(a+(c-a)*(v-b)/(d-b))
  }
  cut.sort((a,b)=>a-b)
  for(let j=1;j<cut.length;j+=2){
   const mid=(cut[j-1]+cut[j])/2,width=(cut[j]-cut[j-1])/2
   if(width<120)continue
   for(let dx=0;dx<width-75;dx+=320){
    points.push([mid+dx,v,min(740,width-dx)])
    if(dx)points.push([mid-dx,v,min(740,width-dx)])
   }
  }
 }
 return {name,points,left,top,right,bottom}
})
function labelIslands(g,n,k){
 const r=n/2,range=r/k,labels=[]
 g.save();g.setTransform(1,0,0,1,r,r)
 g.font='600 33px Georgia';g.textBaseline='middle'
 g.lineJoin='round';g.lineWidth=7;g.strokeStyle='#113e49';g.fillStyle='#fff3d2'
 for(const island of islandLabels){
  const {name,points,left,top,right,bottom}=island
  if(x+range<left||x-range>right||z+range<top||z-range>bottom)continue
  const half=g.measureText(name).width/2
  let best=null
  for(const [a,b,depth] of points){
   const u=(a-x)*k,v=(b-z)*k
   if(abs(u)>r-half||abs(v)>r-20||(abs(u)+half)**2+(abs(v)+17)**2>(r-6)**2)continue
   if(abs(v)<46&&abs(u)<half+25||v< -116&&abs(u)<half+18)continue
   if(labels.some(l=>l.name===name||abs(l.v-v)<39&&abs(l.u-u)<half+l.half+6))continue
   const retained=island.anchor?.a===a&&island.anchor.b===b
   const score=abs(Math.hypot(u,v)-102)-min(55,depth*k)*.7-(retained?60:0)
   if(!best||score<best.score)best={name,u,v,half,score,a,b}
   if(retained)break
  }
  island.anchor=best
  if(best)labels.push(best)
 }
 for(let {name,u,v} of labels){
  g.strokeText(name,u,v);g.fillText(name,u,v)
 }
 g.restore()
}
function chart(big=false){
 let c=$(big?'map':'chart'),g=c.getContext('2d'),n=c.width,tripChart=mission&&big
 let midX=2600,midZ= -500,span=58000
 if(tripChart){
  let east=route.map(p=>p[0]).concat(x),south=route.map(p=>p[1]).concat(z)
  midX=(min(...east)+max(...east))/2;midZ=(min(...south)+max(...south))/2
  span=max(12200,(max(...east)-min(...east))*1.45,(max(...south)-min(...south))*1.23)
 }
 let k=n/(big?span:mission?4200:9000)
 g.clearRect(0,0,n,n)
 if(!big&&mission&&berthFrame(x,z).distance<420)return dockingChart(g,n,berthFrame(x,z))
 g.save();g.translate(n/2,n/2);g.scale(k,k);g.translate(big?-midX:-x,big?-midZ:-z)
 g.fillStyle='#6b998d'
 paths.forEach(p=>g.fill(p))
 g.textAlign='center';g.font='bold '+(big?22:24)/k+'px system-ui'
 if(!big)labelIslands(g,n,k)
 for(let [name,a,b] of [['Galiano',-5300,-12900],['Mayne',4450,-4930],['Saturna',16100,1100],['North Pender',4950,2150],['South Pender',9900,5900],['Salt Spring',-8900,-2700],['Prevost',-2250,-2900],['Moresby',2870,9250],['Portland',-1850,8210],['Vancouver Island',-10500,18700],['Active Pass',750,-5400]]){
 if(!big||tripChart)continue;g.strokeStyle='#17465a';g.lineWidth=5/k;g.strokeText(name,a,b);g.fillStyle='white';g.fillText(name,a,b)}
 if(mission){
  g.save()
  if(tripChart&&sailing===sailings[0]){
   g.font='bold '+31/k+'px system-ui';g.fillStyle='#c4ebdf'
   for(let [name,a,b] of [['Salt Spring',-9300,5400],['Piers',-4860,10570],['Knapp',-2950,11250],['Satellite Channel',-7550,8830],['Vancouver Island',-7350,13300]]){
    g.strokeStyle='#164456';g.lineWidth=6/k;g.strokeText(name,a,b);g.fillText(name,a,b)
   }
  }
  g.lineJoin='round';g.lineCap='round'
  g.beginPath()
  for(let [a,b] of route)g.lineTo(a,b)
  g.strokeStyle='#062d46';g.lineWidth=9/k;g.stroke()
  g.strokeStyle='#ffdb88';g.lineWidth=4.5/k;g.stroke()
  for(let i=1;i<goal;i++){
   let [a,b]=route[i]
   g.beginPath();g.arc(a,b,7/k,0,PI*2)
   g.fillStyle=i===leg?'#062d46':i<leg?'#7dc3b9':'#ffdc91';g.fill()
   g.strokeStyle='#062d46';g.lineWidth=2/k;g.stroke()
  }
  for(let i of [0,goal]){
   let [a,b]=route[i];g.beginPath();g.arc(a,b,10/k,0,PI*2)
   g.fillStyle=i?'#71ffe0':'#ffcd66';g.fill()
   if(big){
    let text=i?destinationName():originName()
    g.font='bold '+(tripChart?36:24)/k+'px system-ui';g.strokeStyle='#07354a';g.lineWidth=7/k
    g.strokeText(text,a,b+(i?-28:44)/k);g.fillStyle="white";g.fillText(text,a,b+(i?-28:44)/k)
   }
  }
  g.restore()
 }
 if(!mission&&big){
  g.beginPath()
  for(let [a,b] of logbook.path)g.lineTo(a,b)
  g.lineTo(x,z);g.strokeStyle='#ffdf9f';g.lineWidth=3/k;g.stroke()
 }
 if(mission&&!secured){
  let [a,b]=route[leg]
  g.beginPath();g.arc(a,b,10/k,0,PI*2)
  g.lineWidth=4/k;g.strokeStyle='#a2ffe8';g.stroke()
 }
 if(R)for(let ship of encounters()){
  if(!ship.body.visible)continue
  let p=ship.body.position
  g.beginPath();g.arc(p.x,p.z,(big?6:8)/k,0,2*PI)
  g.fillStyle=highlight?.ship===ship&&highlight.danger?'#ff5848':ship.q===undefined?'#77f9ff':'#ffacb9'
  g.fill();g.strokeStyle='#062d46';g.lineWidth=2/k;g.stroke()
 }
 g.translate(x,z);g.rotate(yaw);g.scale(1/k,1/k);g.beginPath();g.moveTo(0,-23);g.lineTo(14,16);g.lineTo(0,10);g.lineTo(-14,16);g.closePath();g.lineWidth=3;g.fillStyle='#ffad39';g.strokeStyle='white';g.fill();g.stroke();g.restore()
 g.fillStyle='white';g.font='bold 26px system-ui';g.textAlign='center';g.fillText('N',n/2,35)
}
let last=performance.now(),tick=0,graphicsLost=false
// Keep the welcome controls out of the first paint until the GPU has
// finished a harbour frame. Poll once per frame without blocking the UI.
let harbourFence=null
function revealHarbour(){
 if(R){
  if(gl.isContextLost())return
  if(!harbourFence){
   harbourFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   if(harbourFence){gl.flush();return}
  }else{
   if(gl.clientWaitSync(harbourFence,0,0)===gl.TIMEOUT_EXPIRED)return
   gl.deleteSync(harbourFence)
   harbourFence=null
  }
 }
 $('loadingHarbour').remove()
 harbour.hidden=false
}
// Android can evict the WebGL context when Chrome goes into the background.
// Hold simulation time until Three has rebuilt its GPU resources.
if(R){
 $('sea').addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  graphicsLost=true
  harbourFence=null
  releaseControls()
  if(!opening)tell('Restoring 3D view…',Infinity)
  syncSound()
 })
 $('sea').addEventListener('webglcontextrestored',()=>{
  resize()
  graphicsLost=false
  last=performance.now()
  if(!opening)tell('3D view restored',1.5)
  syncSound()
 })
}
document.addEventListener('visibilitychange',()=>{last=performance.now()})
// Visual ripples and tide pools only. These do not move the ferry.
const streams=[
 [-4000,10300,1140,.72,-.53],[-4140,9000,1120,-.63,-.75],
 [-5660,6070,1350,-.96,-.38],[-6890,4680,860,.24,-.76],
 [-2700,5920,1500,.6,-.58],[-230,3800,1680,.95,-.22],
 [710,1650,1480,.41,-.83],[730,-1200,1830,-.54,-.88],
 [410,-3730,1420,-.74,-.8],[-300,-5720,1380,-.19,-1.35],
 [510,-6850,1110,1.43,-.16],[1920,-6420,1210,1.22,.32],
 [2930,-7270,1120,.36,-1.24],[3700,-8970,940,.35,-.68]
]
let tidePhase=0
function frame(now){
 requestAnimationFrame(frame)
 if(graphicsLost||document.hidden)return
 let dt=max(0,min(.066,(now-last)/1000));last=now
 if(collision){animateImpact(dt);return}
 if(opening&&audio?.state==='running'&&!muted)sound.harbourSound()
 if(opening&&R){
  if(routeScreen.open)return
  t+=dt
  changeWeather(dt)
  water.material.uniforms.t.value=t
  boat.position.set(x,1.45*sin(t*1.6),z)
  boat.rotation.set(.008*sin(t),-yaw,.013*sin(t*1.3),'YXZ')
  moveTraffic(0)
  renderScene(dt)
  return
 }
 if(photoOrbit){advancePhotoOrbit(dt);return}
 if((shutterBusy||menuOpen()||failed||pause||!$('panel').hidden)&&tick)return
 t+=dt
 if(R)changeWeather(dt)
 if(notice>0&&(notice-=dt)<=0)$('msg').hidden=true
 let adjustment=(keys.ArrowUp||0)-(keys.ArrowDown||0)
 if(!keys.ArrowUp&&!keys.ArrowDown)brakeHeld=false
 if(adjustment&&!brakeHeld&&!secured&&leverId===null)setThrottle(throttle+adjustment*dt*.58)
 // Let the released wheel unwind at a fixed rate. Both the rim and
 // rudder follow the same input, including when the player grabs it again.
 if(wheelId===null){
  let target=(keys.ArrowRight||0)-(keys.ArrowLeft||0)
  let step=dt/(target ? .18 : .9)
  steering+=max(-step,min(step,target-steering))
 }
 if(secured)steering=0
 let steer=steering
 drawWheel(steer)
 updateControlHints(dt)
 // Gentle corrections around centre, with full authority at the end stops.
 steer*=.68+.32*steer*steer
 let gas=secured?0:throttle
 let rangeToDock=mission?berthFrame(x,z).distance:Infinity
 let strait=sailing.fast?smooth(10500,12800,-z)*smooth(2400,4800,inbound?Math.hypot(x-route[0][0],z-route[0][1]):rangeToDock):0
 let cruise=22+14*strait
 let narrow=mission&&z< -3150&&z> -10100
 let limit=rangeToDock<165?2.5:rangeToDock<700?6:narrow?11:cruise
 if(gas&&notice<=0)$('msg').hidden=true
 // Preserve the lever setting while the harbour speed governor limits thrust.
 let targetPower=max(-limit/cruise,min(limit/cruise,gas))
 let knots=abs(speed)
 brake=!gas||gas*speed<0
 let stoppingRate=min(4.6,1.7+.62*knots)
 if(brake){
  power=0
  speed=Math.sign(speed)*max(0,knots-stoppingRate*dt)
 }else{
  let step=dt*(limit>=22?.58:limit/31)
  power+=max(-step,min(step,targetPower-power))
  power=max(-limit/cruise,min(limit/cruise,power))
  let change=(power*cruise-speed)*(1-Math.exp(-dt*.85))
  if(change*speed<0)change=Math.sign(change)*min(abs(change),stoppingRate*dt)
  speed+=change
 }
 // Helm response builds with water speed. Rudder angle can change at
 // rest, but a stationary hull has no yaw, even with residual helm input.
 rudder+=(steer-rudder)*(1-Math.exp(-dt*3))
 turn=.48*rudder*Math.sign(speed)*min(1,max(0,abs(speed)-.08)/12)
 // Hold the establishing shot until the first real throttle input.
 if(intro&&(intro<1||gas)){
  if(intro===1){
   $('startHint').hidden=true
   $('lever').removeAttribute('aria-describedby')
  }
  intro=max(0,intro-dt*.65)
 }
 let a=yaw+turn*dt
 let oldYaw=yaw
 if(!blocked(x,z,a))yaw=a
 else if(abs(speed)>1&&a!==yaw){gameOver(hitsPier(x,z,a)?'Pier collision':'Ran aground',x,z,a);return}
 let dx=sin(yaw),dz=-cos(yaw),d=speed*9.26*dt,X=x+d*dx,Z=z+d*dz
 if(R){
  // Crosswind drift is eased near the berth and disappears at rest.
  let push=windKnots*.28*sin(windAngle-yaw)*smooth(1,10,abs(speed))*smooth(110,590,rangeToDock)
  leeway+=(push-leeway)*(1-Math.exp(-dt*1.75))
  let slip=leeway*dt*smooth(.1,2,abs(speed))
  X-=dz*slip;Z+=dx*slip
  moveTraffic(dt);updateLife(dt);framePod(dt);reactOnDeck(dt)
 }
 if(R&&checkTraffic(X,Z,yaw)){yaw=oldYaw}
 else if((X!==x||Z!==z)&&blocked(X,Z,yaw)){
  let pier=hitsPier(X,Z,yaw)
  if(!pier||abs(speed)>1){gameOver(pier?'Pier collision':'Ran aground',X,Z,yaw);return}
  speed=power=0
 }else{logbook.metres+=Math.hypot(X-x,Z-z);x=X;z=Z}
 if(failed)return
 trackTrip(dt)
 guidance(dt)
 let seas=R?weather.breeze.value*smooth(0,6,abs(speed)):0
 boat.position.set(x,1.8*sin(t*1.7)+seas*1.4*sin(t*2.5),z)
 boat.rotation.set(.012*sin(t)+seas*.019*sin(1.48*t),-yaw,.017*sin(t*1.3)+.04*turn+seas*.047*sin(t*1.76),'YXZ')
 if(R)updateWake(dx,dz)
 else if(abs(speed)>.3)for(let side of [-1,1]){
 let direction=Math.sign(speed),u=-68*direction,r=side*(25+rand()*12)
 trail.push([x+u*dx-r*dz,z+u*dz+r*dx,-dz*side*26-dx*43*direction,dx*side*26-dz*43*direction,t,9+rand()*15])}
 trail=trail.filter(p=>t-p[4]<3.3).slice(-380)
 water.material.uniforms.t.value=t
 updateInstruments(power,rangeToDock)
 if(sound&&audio.state==='running'&&!muted)sound.update()
 if(secured)syncSound()
 if(tick++%4===0)chart()
 renderScene(dt)
}
// Render just the submerged machinery through the sea surface. Project its
// apparent depth onto the water so the opaque hull still occludes it.
const drive=new T.Group(),screws=[]
const bronze=new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
 uniforms:{...weather,wash:{value:0}},
 vertexShader:`varying float gleam,depth;
 uniform float weatherTime;
 void main(){
  vec3 w=(modelMatrix*vec4(position,1.)).xyz;
  vec3 eye=cameraPosition-w;
  depth=max(0.,-w.y);
  gleam=.38+.62*abs(dot(normalMatrix*normal,normalize(vec3(.3,.6,1.))));
  w.xz+=eye.xz*(.53*depth+.35)/max(1.,eye.y);
  w.xz+=.32*sin(w.zx*.85+weatherTime*2.);
  w.y=.35;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`,
 fragmentShader:`varying float gleam,depth;
 uniform float rainfall,wash,dusk;
 void main(){
  vec3 metal=mix(vec3(.075,.24,.26),vec3(.67,.68,.43),gleam);
  float alpha=.72*exp(-.045*depth)*(1.-.77*wash)*(1.-.24*dusk)*(1.-.54*rainfall);
  gl_FragColor=vec4(metal*(1.-.25*dusk),alpha);
 }`
})
function machinery(parent,geo,x,y,z){
 let m=new T.Mesh(geo,bronze)
 m.position.set(x,y,z);m.renderOrder=-1;parent.add(m);return m
}
const blade=new T.Shape()
blade.moveTo(-1,1);blade.bezierCurveTo(-5,5,-4,9,1,8)
blade.bezierCurveTo(4,7,3,4,1,1);blade.closePath()
const foil=new T.ExtrudeGeometry(blade,{depth:.55,bevelEnabled:false,curveSegments:6})
for(let side of [-1,1]){
 let rotor=new T.Group()
 rotor.position.set(side*14,-11,114);drive.add(rotor);screws.push(rotor)
 machinery(drive,new T.CylinderGeometry(1.35,1.35,24,12),side*14,-8,102).rotation.x=1.84
 machinery(rotor,new T.SphereGeometry(2.1,12,8),0,0,0).scale.z=1.5
 for(let i=0;i<4;i++)machinery(rotor,foil,0,0,0).rotation.set(0,.38,i*PI/2,'ZXY')
}
boat.add(drive)
// Photographs use the same world, lighting and reflection camera. Only
// the viewpoint changes. Photos belong to the active crossing.

function showPrint(item,live){
 $('exposure').src=item.src;$('exposure').alt=item.name+' from the ferry'
 $('printMark').textContent='FIELD NOTES   /   No. '+String(logbook.photos.length-logbook.photos.indexOf(item)).padStart(2,'0')
 $('printName').textContent=item.name
 $('caption').textContent=item.place+' · '+item.scene+' · '+new Date(item.id).toLocaleDateString()
 $('resume').textContent=live?'Continue sailing':'Back to journal'
 $('downloadShot').href=item.src;$('downloadShot').download='Island-Passage-'+item.id+'.jpg'
 $('print').classList.toggle('newCapture',live)
 showMenu($('print'))
}
$('print').onclose=()=>{releaseControls();syncSound()}
$('resume').onclick=$('closePrint').onclick=()=>$('print').close()
function photoRoll(){
 let album=logbook.photos
 let roll=$('album')
 roll.replaceChildren()
 $('film').open=album.length>0
 $('photoCount').textContent='Photographs · '+album.length
 if(!album.length)roll.textContent='Tap a boat, animal or lookout label while sailing to take a photograph.'
 for(let item of album){
  let button=document.createElement('button'),img=new Image()
  img.loading='lazy';img.src=item.src;img.alt=''
  button.append(img,item.name);button.onclick=()=>showPrint(item,false)
  roll.append(button)
 }
}
function subjects(){
 let items=[]
 function add(actor,name,p,y,r){
  if(actor.body&&!actor.body.visible||!inPhotoRange(p,actor===flight))return
  const aim=new V(p.x,y,p.z)
  if(visibleFromFerry(aim))items.push({actor,name,aim,r})
 }
 for(let s of encounters()){
  if(s===timber){add(s,'Floating log',s.body.position,3,24);continue}
  let name=({dolphin:'Dolphins',orca:'Pod of orcas',whale:'Whale',Kayak:'Kayakers'})[s.kind]||s.kind
  let p=s.body.position
  let y=subjectHeight(s,p)
  if(s.swimmers?.body.visible)add(s.swimmers,'Swimmers',s.swimmers.body.position,2,15)
  add(s,name,p,y,s.kind==='Sailboat'?36:s.kind==='Superyacht'?62:s.kind==='Fishing boat'?36:s.kind==='Vintage schooner'?48:s.kind==='Tug and log boom'?99:s.length)
 }
 if(frenzy?.body.visible)add(frenzy,frenzy.kind,frenzy.body.position,18,65)
 for(let s of coastScenes)if(s.body.visible&&s.distance<1600)add(s,s.kind,s.body.position,s.body.position.y+s.eye,s.r)
 for(let b of birds)if(t-b.born>1)add(b,b.eagle?'Bald eagle':'Gull',b.body.position,b.body.position.y,b.eagle?23:12)
 for(let s of [...bears,...legends])add(s,s.big?'Bigfoot':'Black bears',s.body.position,s.body.position.y+(s.big?19:11),s.big?23:21)
 for(let p of haulouts)if(Math.hypot(p.x-x,p.z-z)<1800)add(p,'Sea lions',p,12,36)
 if(flight.body.visible)add(flight,flight.kind,flight.body.position,flight.body.position.y,flight===guard?47:55)
 return items
}
// Generate tapered locks once per joint when the viewfinder opens.
const coats=new Map(),photoSphere=new T.SphereGeometry(1,32,20)
function guardHairs(body,big,otter=false,first=0,end=body.count){
 if(coats.has(big))return coats.get(big)
 let seed=117,noise=()=> (seed=seed*16807%2147483647)/2147483647
 let vertices=[],colors=[],normals=[],m=new T.Matrix4(),color=new T.Color()
 for(let i=first;i<end;i++){
  body.getMatrixAt(i,m);body.getColorAt(i,color)
  if(otter?![0x51392f,0xb49b76,0xead4ae,0x796044].includes(color.getHex()):big?color.r<.44:color.getHex()!==0x292427)continue
  let scale=new V().setFromMatrixScale(m),area=scale.x*scale.y+scale.x*scale.z+scale.y*scale.z
  let normalMatrix=new T.Matrix3().getNormalMatrix(m)
  for(let j=0;j<area*(otter?86:big?36:9);j++){
   let a=noise()*PI*2,y=noise()*2-1,r=Math.sqrt(1-y*y)
   let root=new V(r*cos(a),y,r*sin(a)),normal=root.clone().applyNormalMatrix(normalMatrix)
   root.applyMatrix4(m)
   if(big&&root.y>28&&root.y<32.8&&root.z>4.5&&abs(root.x)<2.45)continue
   let length=(otter?.23:big?1.5:.69)*(.31+noise())*min(1,scale.x*.61)
   let across=new V(normal.z,0,-normal.x).normalize().multiplyScalar((.055+noise()*.11)*(otter?.38:1))
   let tip=root.clone().addScaledVector(normal,length*.38)
   tip.y-=length;tip.x+=length*(sin(root.x*1.6+root.y*.6)*.12+noise()*.21-.105)
   let shade=otter?.85+.28*noise():(.56+.48*noise())*(1+.24*normal.y)
   for(let side of [-1,1,0]){
    let p=side?root.clone().addScaledVector(across,side):tip
    let f=shade*(otter?1:side===0?1.23:.82)
    vertices.push(p.x,p.y,p.z);colors.push(color.r*f,color.g*f,color.b*f)
    normals.push(normal.x,normal.y,normal.z)
   }
  }
 }
 const geo=new T.BufferGeometry()
 for(let [key,data] of [['position',vertices],['normal',normals],['color',colors]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3))
 let mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:otter?T.FrontSide:T.DoubleSide}))
 if(big)coats.set(big,mesh)
 return mesh
}
// The first instances support the animals. Texture the stone separately
// so fur, whiskers and wet fur highlights stay independent of the ledge.
function portraitMaterial(count,marine){
 const paint=new T.MeshPhongMaterial({shininess:marine?24:6,specular:marine?0x45433e:0x0e0f10})
 paint.customProgramCacheKey=()=> 'portrait'+count
 paint.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 anchored;varying float baseRock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   anchored=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
   baseRock=gl_InstanceID<${count}?1.:0.;
  `)
  shader.fragmentShader='uniform sampler2D grain;varying vec3 anchored;varying float baseRock;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 uv=(anchored.xz+anchored.y*vec2(.52,.78))/256.;
   float field=texture2D(grain,uv*.41).r;
   float grit=texture2D(grain,uv*5.).b;
   float seam=smoothstep(.74,.96,sin(anchored.y*2.7+anchored.x*.58+field*3.3+grit*.9));
   vec3 stone=mix(diffuseColor.rgb,vec3(.16,.22,.054),smoothstep(.63,.86,field*.68+grit*.42)*.82);
   stone*=(.32+.56*field+.78*grit)*(1.-.37*seam)*(.52+.48*smoothstep(0.,6.,anchored.y));
   diffuseColor.rgb=mix(diffuseColor.rgb*(.82+.38*grit),stone,baseRock);
  `)
 }
 return paint
}
// Render higher-resolution curves and small fittings only while exposing.
// All temporary changes are reversed before the next navigation frame.
// Close-up rock ledges and understory are ephemeral. They share the
// coastal site's transform but never enter the shoreline or collision data.
function shoreLens(actor,restore){
 const shore=new T.Group(),lion=!actor.body,big=actor.big
 let seed=113,random=()=> (seed=seed*16807%2147483647)/2147483647
 if(lion){
  shore.position.set(actor.x,0,actor.z);shore.rotation.y=actor.axis
 }else{
  shore.position.copy(actor.origin);shore.rotation.y=actor.body.rotation.y
  shore.scale.copy(actor.body.scale)
 }
 S.add(shore)
 restore.push(()=>{
  S.remove(shore)
  for(let m of shore.children){m.geometry.dispose();m.material.dispose();m.dispose?.()}
 })
 const ledges=[],foliage=[],rockColors=[0x605c56,0x736e65,0x92826e,0x786d5c,0x4e504a]
 function part(group,x,y,z,w,h,d,color,tilt=0,turn=0){
  let m=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,turn,tilt,'YXZ'))
  group.push([m.scale(new V(w,h,d)).setPosition(x,y,z),new T.Color(color)])
 }
 function rock(x,y,z,w,h,d){
  part(ledges,x,y,z,w,h,d,rockColors[Math.floor(random()*5)],(random()-.5)*.24,random()*.52-.26)
 }
 function sprig(x,y,z,k){
  for(let j=0;j<9;j++){
   let a=j*2.4,h=k*(.45+.8*random())
   part(foliage,x+cos(a)*h*.4,y+h*.48,z-sin(a)*h*.4,.12*h,h*.84,.21*h,
    [0x6d8137,0x354b22,0x81904a,0x365b34,0x94a647][j%5],-.2-random()*.96,a)
  }
 }
 if(actor.sandHeight){
  const height=actor.sandHeight
  for(let i=0;i<920;i++){
   let x=(random()-.5)*91,z=9+random()*10+1.2*sin(x*.25)
   if(i%3===0)z=-18+random()*28
   let y=height(x,z),size=.11+random()**4*(abs(x)>31?2.3:.56)
   if(y+shore.position.y<.1)continue
   rock(x,y,z,size*1.6,size*.59,size)
   if(i%4===0&&(z< -12||abs(x)>31&&z<9))sprig(x,y,z,1.3+random()*2.5)
  }
  // Broken driftwood and a line of wrack above the wet sand.
  for(let s of [-1,1]){
   for(let i=0;i<12;i++){
    let x=s*(20+i*1.16),z=11+.15*i
    part(ledges,x,height(x,z)+.26,z,1.26,.53,.51,i%3?0x92714c:0xb19369,0,-s*.12)
   }
  }
  for(let i=0;i<130;i++){
   let x=random()*77-39,z=13+sin(x*.27)+random()*1.6
   part(foliage,x,height(x,z)+.11,z,.24+random(),.14,.28,i%2?0x615329:0x67642e,0,random())
  }
 }else{
  const width=lion?46:big?20:26,top=lion?5.3:big?2:2.6
  // Offset shelves and splintered stone along the waterline.
  for(let row=0;row<4;row++){
   for(let a=-width;a<=width;a+=4+random()*6){
    let z=6+row*3+random()*3,h=4+random()*4
    let y=top-(row+1)**1.7*1.27-random()*1.7
    rock(a,y-h,z,5+random()*6,h,5+random()*4)
   }
  }
  for(let j=0;j<200;j++){
   let a=(random()-.5)*width*2,z=(random()-.5)*22
   let y=top-1.6*(a/width)**2-1.4*(z/11)**2
   let k=.22+random()**2*2.7
   if(big===false&&Math.hypot(a,z)<21)continue
   rock(a,y-k*.24,z,k,k*.54,k*.81)
   if(!lion&&abs(a)>10&&random()<.32)sprig(a,y,z,.75+random()*2.2)
  }
 }
 if(!lion){
  // Anchor thickets on the actual terrain triangles behind the subject.
  shore.updateMatrixWorld()
  const inv=shore.matrixWorld.clone().invert(),near=[]
  for(let i=0;i<pos.length;i+=9){
   let a=pos[i],b=pos[i+2],u=pos[i+3],v=pos[i+5],m=pos[i+6],n=pos[i+8]
   let {x,z}=shore.position
   if(min(a,u,m)>x+175||max(a,u,m)<x-175||min(b,v,n)>z+175||max(b,v,n)<z-175)continue
   near.push(i)
  }
  for(let j=0;j<660;j++){
   let local=new V((random()-.5)*188,0,-10-random()*140)
   let {x,z}=local.applyMatrix4(shore.matrixWorld)
   for(let i of near){
    let a=pos[i],b=pos[i+2],u=pos[i+3]-a,v=pos[i+5]-b,m=pos[i+6]-a,n=pos[i+8]-b
    let det=u*n-v*m
    if(abs(det)<.001)continue
    let p=((x-a)*n-(z-b)*m)/det,q=(u*(z-b)-v*(x-a))/det
    if(p<0||q<0||p+q>1)continue
    local.y=pos[i+1]*(1-p-q)+pos[i+4]*p+pos[i+7]*q
    local.applyMatrix4(inv)
    let size=1.2+random()**2*6
    if(actor.sandHeight){
     // Low sedges near the camp give way to taller plants up the bank.
     size*=.34+.36*smooth(16,82,-local.z)
     if(abs(local.x)<32&&local.z> -17)break
    }
    if(j%4===0)rock(local.x,local.y,local.z,size*1.5,size,size)
    else sprig(local.x,local.y-.42,local.z,size)
    break
   }
  }
 }
 function batch(parts,shape,stone){
  if(!parts.length){shape.dispose();return}
  const mat=new T.MeshLambertMaterial({flatShading:true})
  if(stone)mat.onBeforeCompile=shader=>{
   shader.uniforms.grain={value:grain}
   shader.vertexShader='varying vec3 shelf;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n shelf=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;')
   shader.fragmentShader='uniform sampler2D grain;varying vec3 shelf;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uv=(shelf.xz+shelf.y*vec2(.52,.78))/256.;
    float field=texture2D(grain,uv*.41).r;
    float grit=texture2D(grain,uv*5.).b;
    float split=smoothstep(.78,.98,sin(shelf.y*2.7+shelf.x*.58+field*3.3+grit*.9));
    float lichen=smoothstep(.63,.86,field*.63+grit*.24+texture2D(grain,uv*1.5).r*.31);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.19,.056),lichen*.86);
    diffuseColor.rgb*=(.38+.58*field+.69*grit)*(1.-.36*split)*(.55+.45*smoothstep(0.,6.,shelf.y));
   `)
  }
  let m=new T.InstancedMesh(shape,mat,parts.length)
  parts.forEach(([pose,tint],i)=>{m.setMatrixAt(i,pose);m.setColorAt(i,tint)})
  shore.add(m)
 }
 batch(ledges,new T.DodecahedronGeometry(1,0),true)
 batch(foliage,new T.OctahedronGeometry(1),false)
}
function dressSubject({actor,name},restore,updates){
 // Bind high-detail fur and props to the same poses as the live model.
 function follow(object,mesh,index){
  const bind=new T.Matrix4()
  mesh.getMatrixAt(index,bind);bind.invert()
  object.matrixAutoUpdate=false
  updates.push(()=>{
   mesh.getMatrixAt(index,object.matrix)
   object.matrix.multiply(bind)
   object.matrixWorldNeedsUpdate=true
  })
 }
 function fur(mesh,start,end,otter=false){
  const coat=guardHairs(mesh,false,otter,start,end)
  attach(body,coat);follow(coat,mesh,start)
  restore.push(()=>{coat.geometry.dispose();coat.material.dispose()})
 }
 if(actor.sandHeight||actor.big!==undefined||!actor.body)shoreLens(actor,restore)
 const body=actor.body
 function change(obj,key,value){
  const old=obj[key];restore.push(()=>{obj[key]=old});obj[key]=value
 }
 function attach(parent,child){
  parent.add(child);restore.push(()=>parent.remove(child))
 }
 function fittings(parent,build){
  let detail=figure(build)
  detail.geometry=photoSphere;attach(parent,detail)
  restore.push(()=>detail.dispose())
  return detail
 }
 if(!body){
  const paint=portraitMaterial(2,true)
  change(actor.mesh,'geometry',photoSphere);change(actor.mesh,'material',paint)
  restore.push(()=>paint.dispose())
  return
 }
 body.traverse(part=>{
  if(part.geometry===sphere||part.geometry===detailShape)change(part,'geometry',photoSphere)
 })
 if(actor.paws){
  const mesh=body.children[0]
  fur(mesh,0,actor.head,true)
  fur(mesh,actor.head,actor.paws[0],true)
  fur(mesh,actor.paws[0],mesh.count,true)
  const m=new T.Matrix4()
  mesh.getMatrixAt(actor.paws[0],m)
  const centre=new V().setFromMatrixPosition(m)
  const spines=fittings(body,add=>{
   for(let i=0;i<110;i++){
    const y=2*i/109-1,r=Math.sqrt(1-y*y),a=i*2.4
    add(centre.x+1.36*r*sin(a),centre.y+1.15*y,centre.z+1.31*r*cos(a),.112,.17,.114,i%3?0x795286:0x452a54)
   }
  })
  follow(spines,mesh,actor.paws[0])
  const follicles=fittings(body,add=>{
   for(let side of [-1,1])for(let i=0;i<9;i++)add(5.85+side*(.57+i%3*.31),4.18+.21*Math.floor(i/3),4.49-.052*abs(i%3-1),.046,.046,.046,0x805f49)
  })
  follow(follicles,mesh,actor.head)
  const whiskers=shipyard()
  for(let side of [-1,1])for(let i=0;i<16;i++){
   const slope=.44-.056*i,len=2.1+.66*cos(5*i)
   let last=[5.85+side*(.74+.1*(i%4)),4.36+.13*sin(i*4),4.41]
   for(let j=1;j<=5;j++){
    const f=j/5
    const next=[last[0]+side*len/5,last[1]+.4*slope-.17*f*f,4.44+.66*f-.78*f*f+.13*sin(i*3)]
    whiskers.tube(last,next,.023-.003*j,i%3?0xffe8c6:0xd4c7b5,4)
    last=next
   }
  }
  const wires=whiskers.mesh()
  attach(body,wires);follow(wires,mesh,actor.head)
  restore.push(()=>{wires.geometry.dispose();wires.material.dispose()})
  const paint=otterFur(actor)
  change(mesh,'material',paint);restore.push(()=>paint.dispose())
 }
 if(coastScenes.includes(actor))return
 const dark=0x192735,ink=0x121921
 if(actor.big!==undefined){
  let portrait=portraitMaterial(3,false)
  change(body,'material',portrait);restore.push(()=>portrait.dispose())
  if(actor.big)attach(body,guardHairs(body,true))
  else{
   const joints=body.userData.bearJoints
   joints.forEach(({torso,head,end},j)=>{
    fur(body,torso,head);fur(body,head,end);fur(body,end,joints[j+1]?.torso??body.count)
   })
   const turn=Math.atan2(C.position.x-body.position.x,C.position.z-body.position.z)
   let key=new T.DirectionalLight(0xffefd7,1.85)
   key.position.set(sin(turn+.95),.76,cos(turn+.95))
   key.target=body
   key.position.multiplyScalar(90).add(body.position)
   attach(S,key)
  }
 }else if(actor.wings){
  fittings(body,add=>{
   for(const s of [-1,1]){
    add(s*1.16,.98,-4.46,.072,.17,.17,actor.eagle?0xe6a534:ink)
    add(s*1.22,.98,-4.46,.05,.092,.1,ink)
    add(s*1.26,1.03,-4.49,.02,.031,.029,white)
    add(s*.34,.54,-5.98,.082,.063,.17,0x8d511b)
   }
  })
 }else if(['whale','dolphin','orca'].includes(actor.kind)){
  let whale=actor.kind==='whale',orca=actor.kind==='orca'
  // Surface disturbance follows the water plane rather than the pitching body.
  {
   let ripples=new T.Group()
   ripples.position.set(body.position.x,.36,body.position.z)
   ripples.rotation.y=body.rotation.y;attach(S,ripples)
   let points=[],seed=7,scale=body.scale.x
   const noise=()=> (seed=seed*16807%2147483647)/2147483647
   for(let i=0;i<1600;i++){
    let a=noise()*PI*2,r=1+noise()**3*.65
    points.push(cos(a)*r*scale*4.2,noise()**3*.8,(sin(a)*r*16-1)*scale)
   }
   let geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
   let mat=new T.PointsMaterial({size:2.2,sizeAttenuation:false,color:0xcce9dc,transparent:true,opacity:.46,depthWrite:false})
   updates.push(s=>{ripples.visible=body.position.y<6;ripples.scale.setScalar(1+.07*sin(s*2))})
   attach(ripples,new T.Points(geo,mat));restore.push(()=>{geo.dispose();mat.dispose()})
  }

  fittings(body,add=>{
   add(0,orca?4.32:whale?3.96:3.62,-6,.54,.15,.76,ink)
   for(let s of [-1,1]){
    add(s*(orca?3.45:whale?4.2:2.87),orca?.22:-.21,orca?-11.09:-10.35,.035,.05,.06,white)
    if(whale){
     for(let i=0;i<7;i++){
      const z=-14+i*.94
      add(s*(1.27+i*.16),1.69+.29*i-.012*i*i,z,.2,.23,.28,0x60707b)
     }
    }
   }
  })
 }else if(name==='Superyacht'||name==='Fishing boat'){
  // The deck rails, winch and bridge are already part of these hulls.
  fittings(body,add=>{
   for(let s of [-1,1]){
    if(name==='Superyacht')add(s*10,29,-17,.35,.38,.78,s>0?green:red)
    else add(s*10,19,-14,.38,.48,.76,s>0?green:red)
   }
  })
 }else if(name==='Seaplane'){
  fittings(body,add=>{
   for(let s of [-1,1]){
    add(s*7.26,1.16,-.88,.16,.13,.2,s>0?green:red)
    add(s*1.43,-2.59,-.3,.1,.085,3,0x516471)
    add(s*1.04,.19,.93,.06,.12,1.7,0xef5620)
    add(s*2,1.35,-.6,.08,.08,.24,dark)
   }
   add(0,0,-4.81,.26,.26,.36,0xb6bdc2)
  })
 }else if(name==='Ferry'){
  const fittings=shipyard()
  for(const side of [-1,1])for(const z of [-104,84]){
   const x=side*25
   for(const h of [17.6,19])fittings.tube([x,h,z],[x,h,z+19],.14,rail)
   for(let j=0;j<=4;j++)fittings.tube([x,15,z+19*j/4],[x,19,z+19*j/4],.17,rail)
  }
  const rails=fittings.mesh()
  attach(body,rails);restore.push(()=>{rails.geometry.dispose();rails.material.dispose()})
 }
}
let shutterBusy=false,photoOrbit=null
const finder=$('finder'),crop=$('crop'),lensPointers=new Map()
function expose(item,fromLabel=false){
 if(!item||!R||!controlsLive()||intro>.01)return
 shutterBusy=true
 releaseControls()
 const travel=fromLabel&&mode!==1&&mode!==3&&leg!==goal&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 const origin=C.position.clone(),distance=Math.hypot(origin.x-x,origin.z-z)
 const start=Math.atan2(x-origin.x,origin.z-z)
 const frame=photoFrame(item)
 const turn=angleDiff(Math.atan2(frame.aim.x-x,z-frame.aim.z)-start)
 const look=C.getWorldDirection(new V()).multiplyScalar(distance).add(origin)
 photoOrbit={item,frame,origin,distance,start,turn,look,fov:C.fov,elapsed:0,duration:travel?.58+.39*abs(turn)/PI:0,
  zoom:1,panX:0,panY:0,ready:false,motion:0,restore:[],camera:C.clone()}
 harbour.classList.add('framing')
 harbour.inert=true
 for(let tag of lookouts)tag.hidden=true
 pointer.hidden=true
 $('subjectTitle').textContent=item.name
 $('lensZoom').textContent='1×'
 finder.classList.add('approaching')
 finder.hidden=false
 if(!travel)advancePhotoOrbit(0)
}
// Pose only the subject. The voyage clock, crossing traffic and collision
// state never advance while the photographer waits for the shutter.
function subjectMotion(shot){
 const {actor}=shot.item
 const poses=[]
 function watch(object,animate){
  const p=object.position.clone(),r=object.rotation.clone(),scale=object.scale.clone()
  shot.restore.push(()=>{object.position.copy(p);object.rotation.copy(r);object.scale.copy(scale)})
  poses.push(seconds=>animate(object,p,r,seconds,smooth(0,.8,seconds)))
 }
 // Keep the sea and local effects alive without advancing simulation time.
 for(const clock of [water.material.uniforms.t,weather.weatherTime]){
  const start=clock.value
  poses.push(seconds=>clock.value=start+seconds)
  shot.restore.push(()=>clock.value=start)
 }
 // Launch droplets in world space. They stay at the waterline during
 // a roll or breach, while the animal rises through the spray.
 function burst(object,cycle,width,height,duration){
  const spray=surfaceSpray()
  spray.scale.set(width,height,width)
  shot.sprays.push({size:spray.material.uniforms.spraySize,factor:height<.1?.46:height<.5?.74:1})
  spray.visible=false
  shot.restore.push(()=>{S.remove(spray);spray.geometry.dispose();spray.material.dispose()})
  poses.push(seconds=>{
   const elapsed=cycle(seconds)
   const active=elapsed>=0&&elapsed<duration
   if(active&&!spray.visible){
    object.getWorldPosition(spray.position)
    spray.position.y=.66
   }
   spray.visible=active
   spray.material.uniforms.age.value=elapsed/duration
  })
 }
 function instances(mesh,animate){
  const buffer=mesh.instanceMatrix,base=buffer.array.slice(),m=new T.Matrix4()
  const read=i=>m.fromArray(base,i*16)
  shot.restore.push(()=>{buffer.array.set(base);buffer.needsUpdate=true})
  poses.push(seconds=>{animate(seconds,read);buffer.needsUpdate=true})
 }
 if(actor.kind==='Swimmers'||actor.swimmers?.body.visible){
  const party=actor.swimmers||actor
  party.body.children.forEach((person,i)=>watch(person,(o,p,r,s)=>{
   o.position.y=p.y+.38*sin(s*2.4+i*2)
   o.rotation.z=r.z+.13*sin(s*2+i)
  }))
 }
 if(actor.big===false){
  const body=actor.body,eye=body.worldToLocal(shot.frame.eye.clone())
  const angle=angleDiff(Math.atan2(eye.x,eye.z)-.51)
  const turn=new T.Matrix4().makeRotationY(angle),pose=new T.Matrix4(),offset=new T.Matrix4(),angles=new T.Euler()
  instances(body,(s,read)=>{
   body.userData.bearJoints.forEach(({torso,head,end,pivot,k},j)=>{
    const a=s*(j?1.95:1.27)+j*2,lift=.28*k*sin(a)
    angles.set(0,.38*sin(a*.84),.23*sin(a*1.5)-.12,'YXZ')
    pose.makeRotationFromEuler(angles).setPosition(pivot)
    pose.multiply(offset.makeTranslation(-pivot.x,-pivot.y,-pivot.z))
    const last=body.userData.bearJoints[j+1]?.torso??body.count
    for(let i=torso;i<last;i++){
     const m=read(i)
     if(i>=head&&i<end)m.premultiply(pose)
     if(i<end)m.elements[13]+=lift
     body.setMatrixAt(i,m.premultiply(turn))
    }
   })
  })
 }else if(actor.heads){
  const pose=new T.Matrix4(),offset=new T.Matrix4(),pivot=new V()
  instances(actor.mesh,(s,read)=>actor.heads.forEach(({first,end},j)=>{
   pivot.setFromMatrixPosition(read(first))
   pose.makeRotationY(.45*sin(s*1.55+j*2)).setPosition(pivot)
   pose.multiply(offset.makeTranslation(-pivot.x,-pivot.y,-pivot.z))
   // Head, muzzle and the facial details on either side. Leave flippers planted.
   for(let i=first;i<end;i++){
    const m=read(i).premultiply(pose)
    m.elements[13]+=.48*sin(s*2+j)
    actor.mesh.setMatrixAt(i,m)
   }
  }))
 }else if(actor.big){
  const height=actor.body.scale.y
  watch(actor.body,(o,p,r,s)=>o.scale.y=height*(1+.014*sin(2*s)))
 }else if(actor.paws){
  const mesh=actor.body.children[0]
  const d=shot.frame.eye.clone().sub(actor.body.position)
  watch(actor.body,(o,p,r,s)=>{
   o.rotation.y=r.y+angleDiff(Math.atan2(d.x,d.z)-r.y)*smooth(0,.8,s)
   o.position.y=.44*sin((t+s)*2)
   o.rotation.z=.09*sin((t+s)*1.9)
   o.rotation.x=r.x+.18*sin(1.6*s)
  })
  burst(actor.body,s=>s%3.3,.73,.055,2.1)
  const pivot=new V(5.85,3.88,.38),neck=new T.Matrix4(),back=new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z)
  const angles=new T.Euler()
  instances(mesh,(s,read)=>{
   const lift=(.5-.5*cos(3*s))**2
   angles.set(.12*lift-.11,.23*sin(s*1.87)-.29*lift,.14*sin(s*2.7)+.11*lift)
   neck.makeRotationFromEuler(angles).setPosition(pivot).multiply(back)
   const blink=1-.94*Math.exp(-Math.pow((s%4.7-2.83)/.088,2))
   for(let i=actor.head;i<actor.paws[0];i++){
    const m=read(i)
    if(actor.eyes.some(([a,b])=>i>=a&&i<b)){
     m.elements[5]*=blink;m.elements[13]=5.57+(m.elements[13]-5.57)*blink
    }
    mesh.setMatrixAt(i,m.premultiply(neck))
   }
   for(const i of actor.paws){
    const m=read(i)
    m.elements[12]+=1.21*lift;m.elements[13]+=.85*lift;m.elements[14]+=.43*lift
    mesh.setMatrixAt(i,m)
   }
  })
 }else if(actor.birdHead){
  const d=shot.frame.eye.clone().sub(actor.body.position)
  const view=Math.atan2(d.x,d.z)
  watch(actor.body,(o,p,r,s,k)=>{
   const side=sin(r.y-view)<0?-1:1
   o.rotation.y=r.y+k*angleDiff(view+side*1.16-r.y)
   o.position.y=p.y+actor.spread*.55*sin(6*s)
  })
  watch(actor.birdHead,(o,p,r,s)=>{
   o.rotation.y=r.y+.31*sin(2.1*s)
   o.rotation.x=r.x+.24*sin(3*s)+.09
  })
  actor.flightWings.forEach((wing,i)=>watch(wing,(o,p,r,s)=>o.rotation.z=(i?1:-1)*actor.spread*.72*sin((t+s)*23)))
 }else if(coastScenes.includes(actor)&&actor.animate){
  poses.push(s=>actor.animate(t+s));shot.restore.push(()=>actor.animate())
  if(actor.kind==='Harbour porpoises')actor.body.children.forEach((animal,i)=>{
   burst(animal,s=>((t+s)*1.46+i*.73)%(2*PI)/1.46,1.24,.32,1.46)
  })
 }
 if(frenzy.body.visible){
  poses.push(s=>frenzy.animate(t-frenzy.start+s,true))
  shot.restore.push(()=>frenzy.animate())
 }
 if(pod.includes(actor)||actor===frenzy){
  for(const [i,entry] of pod.entries()){
   if(!entry.body.visible||entry.dove)continue
   const dolphin=entry.kind==='dolphin',whale=entry.kind==='whale'
   const leap=whale||entry.kind==='orca'&&i===0
   const phase=s=>s%(whale?13:10)
   if(whale){
    const mist=entry.body.userData.blow,u=mist.material.uniforms.age
    const visible=mist.visible,age=u.value
    poses.push(s=>{u.value=(phase(s)+5)%13;mist.visible=u.value<2.92})
    shot.restore.push(()=>{mist.visible=visible;u.value=age})
   }
   watch(entry.body,(body,p,r,seconds,mix)=>{
    const a=seconds*(dolphin?2.8:whale?.93:1.45)+1.77*i
    const rise=.5+.5*sin(a)
    const h=dolphin?-3+21*rise*rise:whale?-4+6*rise:-5+6*rise
    body.position.y=p.y+(h-p.y)*mix
    body.rotation.x=r.x+(cos(a)*(dolphin?.68:.2)-r.x)*mix
    body.rotation.z=r.z+(.09*sin(a*.8)-r.z)*mix
    if(leap){
     const age=phase(seconds),arc=smooth(3.8,5.3,age)*smooth(0,1.5,6.8-age)
     body.position.y+=arc*(whale?27:16)
     body.rotation.x+=arc*(1.05-1.46*smooth(5,6.5,age))
     body.rotation.z+=arc*.93
    }
   })
   if(entry.splash){
    const visible=entry.splash.visible
    entry.splash.visible=false
    shot.restore.push(()=>entry.splash.visible=visible)
   }
   if(leap){
    burst(entry.body,s=>phase(s)-4.02,whale?2.12:1.46,whale?1.48:1,1.98)
    burst(entry.body,s=>phase(s)-6.02,whale?2.77:1.96,whale?2.1:1.47,1.68)
   }
   const rate=dolphin?2.8:whale?.93:1.45
   const surfacing=s=>((s*rate+1.77*i+PI*.21)%(2*PI))/rate
   burst(entry.body,s=>leap&&phase(s)>3.7&&phase(s)<7.8?-1:surfacing(s),
    whale?2:dolphin?.91:1.37,dolphin?.76:.34,dolphin?1.16:1.57)
   if(dolphin)burst(entry.body,s=>surfacing(s)-1.13,1.16,.95,1.1)
  }
 }else if(actor.wings){
  actor.wings.forEach((wing,j)=>watch(wing,(w,p,r,s,k)=>{
   w.rotation.z=r.z+((j?1:-1)*(.1+.48*sin(s*(actor.eagle?5:8)))-r.z)*k
  }))
 }else if(actor===flight){
  watch(actor.body,(o,p,r,s)=>o.rotation.z=r.z+.075*sin(1.4*s))
  for(const prop of [actor.prop,actor.tail])if(prop)watch(prop,(o,p,r,s)=>o.rotation.z=r.z+s*29)
 }else if(traffic.includes(actor)||hazards.includes(actor)){
  watch(actor.body,(o,p,r,s)=>{o.position.y=p.y+.45*sin(1.5*s);o.rotation.z=r.z+.012*sin(1.8*s)})
 }
 return seconds=>{for(const pose of poses)pose(seconds)}
}
function composedFrame(shot){
 const {aim,eye,fov}=shot.frame
 const axis=aim.clone().sub(eye)
 const half=axis.length()*Math.tan(fov*rad/2)
 const right=axis.clone().cross(C.up).normalize(),up=right.clone().cross(axis).normalize()
 const target=aim.clone().addScaledVector(right,shot.panX*half).addScaledVector(up,shot.panY*half)
 return {eye,aim:target,fov:2*Math.atan(Math.tan(fov*rad/2)/shot.zoom)/rad}
}
function advancePhotoOrbit(dt){
 const shot=photoOrbit
 const {frame,origin,distance,start,turn,look,fov,duration}=shot
 shot.elapsed+=dt
 const u=duration?smooth(0,duration,shot.elapsed):1,v=duration?smooth(duration*.49,duration+.32,shot.elapsed):1
 if(v===1&&!shot.ready){
  shot.ready=true
  C.position.copy(frame.eye)
  shot.updates=[];shot.sprays=[]
  dressSubject(shot.item,shot.restore,shot.updates)
  shot.pose=subjectMotion(shot)
  shot.lens=createPhotoLens(shot)
  if(handheld)R.setPixelRatio(min(devicePixelRatio,2,Math.sqrt(1600000/(innerWidth*innerHeight))))
  shot.restore.push(()=>shot.lens.dispose())
  finder.classList.remove('approaching')
  $('shutter').focus({preventScroll:true})
 }
 if(shot.ready){
  shot.motion+=dt
  shot.pose(shot.motion)
  for(const update of shot.updates)update(shot.motion)
  const view=composedFrame(shot)
  C.position.copy(view.eye);C.lookAt(view.aim)
  // Fit the exact 3:2 image inside the centred frame in either orientation.
  C.fov=2*Math.atan(Math.tan(view.fov*rad/2)*innerHeight/crop.getBoundingClientRect().height)/rad
 }else{
  const a=start+turn*u,back=distance+(min(distance,310)-distance)*u
  const height=max(172,origin.y)
  C.position.set(x-sin(a)*back,origin.y+(height-origin.y)*u,z+cos(a)*back).lerp(frame.eye,v)
  C.lookAt(look.clone().lerp(new V(x,45,z),u).lerp(frame.aim,v))
  const fit=2*Math.atan(Math.tan(frame.fov*rad/2)*innerHeight/crop.getBoundingClientRect().height)/rad
  C.fov=fov+(fit-fov)*v
 }
 C.near=12-11.5*v;C.updateProjectionMatrix()
 const visible=boat.visible
 if(v>.53)boat.visible=false
 try{if(shot.ready)shot.lens.render(false);else renderScene()}finally{boat.visible=visible}
}
function finishExposure(){
 const shot=photoOrbit
 if(shot){
  for(const undo of shot.restore.reverse())undo()
  C.copy(shot.camera)
 }
 lensPointers.clear()
 finder.hidden=true
 harbour.inert=false
 harbour.classList.remove('framing')
 shutterBusy=false;photoOrbit=null
 resize();renderScene()
}
function cancelExposure(){
 if(photoOrbit)finishExposure()
}
function captureExposure(){
 if(!photoOrbit?.ready||graphicsLost)return
 takePhoto(photoOrbit.item,composedFrame(photoOrbit))
}
$('cancelShot').onclick=cancelExposure
$('shutter').onclick=captureExposure
function lensZoom(value){
 if(!photoOrbit?.ready)return
 photoOrbit.zoom=max(.5,min(3,value))
 $('lensZoom').textContent=Number(photoOrbit.zoom.toFixed(2))+'×'
}
$('lensZoom').onclick=()=>{
 const level=photoOrbit.zoom
 lensZoom(level<1?1:level<1.5?1.5:level<2?2:level<3?3:.5)
}
finder.onwheel=e=>{
 e.preventDefault()
 lensZoom(photoOrbit.zoom*Math.exp(-e.deltaY*.0018))
}
finder.onpointerdown=e=>{
 if(e.target.closest('button')||e.button!==0||lensPointers.size>=2)return
 lensPointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 finder.setPointerCapture(e.pointerId)
}
finder.onpointermove=e=>{
 const p=lensPointers.get(e.pointerId),shot=photoOrbit
 if(!p||!shot)return
 const dx=e.clientX-p.x,dy=e.clientY-p.y
 if(lensPointers.size===2){
  const other=[...lensPointers.values()].find(o=>o!==p)
  lensZoom(shot.zoom*Math.hypot(e.clientX-other.x,e.clientY-other.y)/max(1,Math.hypot(p.x-other.x,p.y-other.y)))
 }else{
  const k=2/(crop.getBoundingClientRect().height*shot.zoom)
  shot.panX=max(-1.25,min(1.25,shot.panX-dx*k))
  shot.panY=max(-.85,min(.85,shot.panY+dy*k))
 }
 p.x=e.clientX;p.y=e.clientY
}
finder.onpointerup=finder.onpointercancel=finder.onlostpointercapture=e=>lensPointers.delete(e.pointerId)
function photoFrame(item){
 const aim=item.aim.clone(),r=item.r
 // Frame the whole visible group even when the outer animal was tapped.
 let radius=r
 if(item.actor.kind==='whale'){aim.y=14;radius=max(45,r)}
 if(item.actor.kind==='dolphin'||item.actor.kind==='orca'){
  const group=pod.filter(a=>a.body.visible&&!a.dove&&a.body.position.y> -9&&inSight(a))
  if(group.length>1){
   aim.set(0,0,0)
   for(let a of group)aim.add(a.body.position)
   aim.divideScalar(group.length);aim.y=max(7,aim.y)
   let bearing=Math.atan2(aim.x-x,z-aim.z)
   for(let a of group){
    let delta=a.body.position.clone().sub(aim)
    radius=max(radius,(abs(delta.x*cos(bearing)+delta.z*sin(bearing))+21)/1.65,abs(delta.y)+13)
   }
  }
 }
 // The orbit and the journal share a composition at the outward rail.
 const eye=railEye(aim,new V())
 const fov=max(2,min(78,2*Math.atan2(radius*1.3,eye.distanceTo(aim))/rad))
 return {aim,eye,fov}
}
// Reuse one depth buffer and lens throughout the exposure. The live image
// and JPEG use the same focus distance, lighting and subject geometry.
function createPhotoLens({item,frame,restore,sprays}){
 const focus=frame.eye.distanceTo(item.aim)
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),colorSpace:T.SRGBColorSpace})
 const density=S.fog.density,fill=ambient.color.clone(),strength=ambient.intensity
 restore.push(()=>{S.fog.density=weather.density.value=density;ambient.color.copy(fill);ambient.intensity=strength})
 ambient.color.lerp(new T.Color(0xfffbf5),.63-.39*weather.night.value)
 ambient.intensity=max(1.86-.61*weather.night.value,strength*1.17)
 S.fog.density=weather.density.value=max(.002*weather.mistLevel.value,min(density,.53/max(1,focus)))
 const lens=new T.ShaderMaterial({
  depthTest:false,depthWrite:false,
  uniforms:{picture:{value:target.texture},depthMap:{value:target.depthTexture},
   planes:{value:new T.Vector2(C.near,C.far)},focus:{value:focus},
   radius:{value:max(item.r,focus*.055)},pixel:{value:new T.Vector2()},cropScale:{value:new T.Vector2()},
   strength:{value:1-.66*smooth(15,85,item.r)}},
  vertexShader:`varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 coord;
   uniform sampler2D picture,depthMap;
   uniform float focus,radius,strength;
   uniform vec2 planes,pixel,cropScale;
   float background(vec2 p){
    float z=texture2D(depthMap,p).r;
    float distanceToEye=planes.x*planes.y/mix(planes.y,planes.x,z);
    return smoothstep(radius*1.14,radius*4.+focus*.38,distanceToEye-focus);
   }
   void main(){
    vec2 d=pixel*.36;
    vec3 color=(texture2D(picture,coord+d).rgb+texture2D(picture,coord-d).rgb+
     texture2D(picture,coord+vec2(d.x,-d.y)).rgb+texture2D(picture,coord+vec2(-d.x,d.y)).rgb)*.25;
    float blur=background(coord)*strength*min(1.,1./(pixel.y*cropScale.y*1200.));
    if(blur>.08){
     vec3 sum=color;
     float weight=1.;
     vec2 v=vec2(1.,0.);
     for(int i=1;i<=16;i++){
      v=mat2(-.737,.675,-.675,-.737)*v;
      vec2 p=coord+pixel*v*sqrt(float(i))*blur*1.52;
      float keep=smoothstep(.0,.28,background(p));
      sum+=texture2D(picture,p).rgb*keep;
      weight+=keep;
     }
     color=sum/weight;
    }
    vec2 delta=clamp((coord-.5)*cropScale,-.5,.5);
    color*=1.-.27*dot(delta,delta);
    color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,1.045);
    gl_FragColor=vec4(max(color,vec3(0.)),1.);
    #include <colorspace_fragment>
   }`
 })
 const print=new T.Mesh(new T.PlaneGeometry(2,2),lens)
 print.frustumCulled=false
 return {
  render(saving){
   const size=saving?(handheld?1800:2100):0
   const w=size||R.domElement.width,h=saving?size*2/3:R.domElement.height
   const rect=crop.getBoundingClientRect()
   target.setSize(w,h)
   const scale=saving?size/600:max(.72,w*rect.width/innerWidth/600)
   for(const {size,factor} of sprays)size.value=scale*factor
   lens.uniforms.planes.value.set(C.near,C.far)
   lens.uniforms.pixel.value.set(1/w,1/h)
   lens.uniforms.cropScale.value.set(saving?1:innerWidth/rect.width,saving?1:innerHeight/rect.height)
   renderScene(0,saving,target)
   R.render(print,C)
  },
  dispose(){target.dispose();print.geometry.dispose();lens.dispose()}
 }
}
function takePhoto(item,frame){
 const {name}=item,{aim,eye,fov}=frame
 let original=boat.visible,src
 try{
  C.position.copy(eye)
  C.lookAt(aim);C.aspect=1.5;C.near=.5;C.fov=fov
  C.updateProjectionMatrix()
  boat.visible=false
  R.setDrawingBufferSize(1500,1000,1)
  photoOrbit.lens.render(true)
  src=R.domElement.toDataURL('image/jpeg',.96)
 }finally{
  boat.visible=original
  finishExposure()
 }
 if(species.includes(name))record(name)
 let itemData={id:Date.now(),src,name,place:inbound?sailing.name+' → Swartz Bay':sailing.name,scene:document.querySelector('[data-scene='+sceneKey+']').textContent.trim()}
 logbook.photos.unshift(itemData)
 voyageEvent('photo-taken',{subject:name})
 showPrint(itemData,true)
 return itemData
}
viewport.onclick=e=>{
 if(dragged||!R||!controlsLive()||intro>.01)return
 let chosen=null,best=Infinity
 for(let item of subjects()){
  let p=item.aim.clone().project(C)
  if(abs(p.z)>1||abs(p.x)>1.05||abs(p.y)>1.05)continue
  let d=Math.hypot((1+p.x)*innerWidth/2-e.clientX,(1-p.y)*innerHeight/2-e.clientY)
  let size=item.r*innerHeight/(2*Math.tan(C.fov*rad/2)*C.position.distanceTo(item.aim))
  if(d<max(23,min(100,size))&&d<best){chosen=item;best=d}
 }
 if(boat.visible&&reaction.value.z<.45)for(let guest of deckGuests){
  let p=guest.clone().applyMatrix4(boat.matrixWorld).project(C)
  if(abs(p.z)<=1&&Math.hypot((1+p.x)*innerWidth/2-e.clientX,(1-p.y)*innerHeight/2-e.clientY)<min(best,21)){
   waveUntil=t+2.8
   return
  }
 }
 expose(chosen)
}

function renderScene(dt=0,shooting=false,target=null){
 if(graphicsLost)return
 if(!R){overhead();if(harbour.hidden)revealHarbour();return}
 let dx=sin(yaw),dz=-cos(yaw)
 for(const ship of traffic)if(ship.body.visible&&ship.swimmers)ship.body.userData.party(t+(photoOrbit?.motion||0))
 syncSeaLife(water.material.uniforms)
 water.material.uniforms.hullPose.value.set(boat.position.x,boat.position.z,cos(boat.rotation.y),-sin(boat.rotation.y))
 let k=mode===2?2.2:1
 if(!shooting&&!photoOrbit){
 C.fov=mode===3?65:49+(mode===0?abs(wildlifeShoulder)*.105:0);C.near=mode===3?.3:mode===1?60:12;C.updateProjectionMatrix()
 if(mode===3){
  C.position.set(0,52.65,-72).applyQuaternion(boat.quaternion).add(boat.position)
  C.quaternion.copy(boat.quaternion);C.rotateX(-.055)
 }else if(mode===1){C.position.set(x,3100,z+1);C.lookAt(x,0,z)}
 else{
  let portrait=1-smooth(.42,1,C.aspect)
  let side=mode===0?108-76*portrait+wildlifeShoulder*portrait:0,range=mode===0?380+42*portrait:550
  let reveal=mode===0?smooth(0,1,intro):0
  let offset=(143+portrait*14)*reveal*rad
  let back=range*k+(990-range+portrait*440)*reveal
  let focus=(mode===0?137:275)*k*(1-reveal)-reveal*322
  let height=(mode===0?173:255)*k
  // Ease across the ±180° seam. Increase the broadside viewing distance
  // for portrait screens so the bow and stern both fit at normal zoom.
  let ease=1-Math.exp(-dt*18)
  angleView=angleDiff(angleView+angleDiff(orbit-angleView)*ease)
  pitchView+=(elevation-pitchView)*ease
  zoomView+=(zoom-zoomView)*ease
  let broad=abs(sin(angleView)),turned=smooth(0,.87,abs(angleView))
  let manual=max(turned,smooth(0,.6,abs(zoomView-1)),smooth(0,.32,abs(pitchView)))
  let distance=max(back,broad*285/(2*Math.tan(C.fov*rad/2)*C.aspect))
  let az=yaw-offset+angleView,radius=distance/zoomView
  let sideAz=yaw+angleView
  side*=1-manual
  let eye=30+(height-30+(distance-back)*.16+(660-height)*reveal)/zoomView
  // Rotate around the ferry at constant range, from the water to above the mast.
  const arm=Math.hypot(radius,eye-30)
  const pitch=min(79*rad,max(Math.asin(-18/arm),Math.atan2(eye-30,radius)+pitchView))
  radius=arm*cos(pitch);eye=30+arm*sin(pitch)
  C.position.set(x-sin(az)*radius+cos(sideAz)*side,eye,z+cos(az)*radius+sin(sideAz)*side)
  // Lift the orbit over the ramp hardware when it lies between hull and eye.
  for(const {point:[a,b],axis} of terminals){
   const u=a-171*sin(axis)-x,v=b+171*cos(axis)-z
   const cx=C.position.x-x,cz=C.position.z-z
   const f=(u*cx+v*cz)/(cx*cx+cz*cz)
   if(f<=0||f>=1.3)continue
   const weight=(1-smooth(40,125,Math.hypot(u-f*cx,v-f*cz)))*(1-smooth(1,1.3,f))
   C.position.y+=weight*max(0,30+14/max(.16,f)-C.position.y)
  }
  let aim=(1-reveal)*k*(22+26*weather.dusk.value+38*weather.night.value)
  aim+=(31+25/zoomView-aim)*manual
  C.lookAt(x+dx*focus*(1-manual),aim,z+dz*focus*(1-manual))
  // Blend from chase to a berth-aligned overhead view. Distance drives
  // the blend in either direction and the other cameras remain manual.
  if(mode===0&&mission&&leg===goal){
   const {distance,offset,gap}=berthFrame(x,z)
   let blend=1-smooth(120,515,distance)
   if(blend>0){
    if(blend===1&&customView())centreView(true)
    let course=yaw+blend*angleDiff(arrival-yaw)
    let ahead=3+min(80,max(0,gap)*.21)
    let lateral=max(-40,min(40,offset*.45))*blend
    let ax=sin(course),az=-cos(course)
    let targetX=x+dx*focus*(1-blend)+ax*ahead*blend+az*lateral
    let targetZ=z+dz*focus*(1-blend)+az*ahead*blend-ax*lateral
    let top=410+portrait*119+min(200,max(0,gap)*.84)
    C.position.lerp(new V(x-ax*95+az*lateral,top,z-az*95-ax*lateral),blend)
    C.lookAt(targetX,(1-blend)*(22+26*weather.dusk.value+38*weather.night.value),targetZ)
   }
  }
 }
 if(collision&&mode!==1){
  let jolt=collision.strength*Math.exp(-collision.age*5)
  C.rotateZ(.032*jolt*sin(collision.age*33))
  C.translateY(6*jolt*sin(collision.age*44))
 }
 }
 if(opening){
  let portrait=1-smooth(.43,1.4,C.aspect)
  let [a,b]=bayPoint(575+portrait*245,-515-portrait*190)
  let [u,v]=bayPoint(-35,100)
  C.position.set(a,248+portrait*78,b)
  C.lookAt(u,24,v)
  C.fov=43+portrait*12;C.updateProjectionMatrix()
 }
 if(secured&&!shooting){
  berth.visible=false
  if(!arrivalView)arrivalView={position:C.position.clone(),rotation:C.quaternion.clone(),fov:C.fov,elapsed:matchMedia('(prefers-reduced-motion: reduce)').matches?2:0}
  const start=arrivalView
  start.elapsed+=dt
  const blend=smooth(0,1.35,start.elapsed),a=(mission?arrival:yaw)+.68
  const reach=410+180*(1-smooth(.45,1.1,C.aspect))
  C.position.set(x-reach*sin(a),reach*.41,z+reach*cos(a))
  C.lookAt(x,40,z)
  C.position.lerp(start.position,1-blend)
  C.quaternion.slerp(start.rotation,1-blend)
  C.fov=start.fov+(48-start.fov)*blend;C.updateProjectionMatrix()
 }
 // Ease birds out only in the immediate camera near field.
 for(let b of birds)if(b.body.visible){
  let k=shooting||photoOrbit?.ready?1:smooth(12,72,b.body.position.distanceTo(C.position))
  b.body.scale.setScalar((b.eagle?1.65:.85)*(.35+.65*k))
  for(let material of b.materials)material.opacity=smooth(0,1.6,t-b.born)*(1-smooth(2550,3450,Math.hypot(b.a-x,b.c-z)))*k
 }
 trimScenery()
 updateShoals()
 updateBuoys()
 if(shooting||opening||photoOrbit||secured){
  checkpoint.z=0
  for(let marker of markers)marker.buoy.visible=false
 }
 // Reflect the view across sea level and invert screen Y in the water shader.
 C.updateMatrixWorld()
 // Integrate velocity instead of multiplying a changing wind by the
 // entire elapsed time, which made rain jump during gusts and turns.
 if(weather.rainfall.value>0){
  let dir=weather.gustDir.value,force=.56*weather.breeze.value
  dropVelocity.set(dir.x*force,-1,dir.y*force).applyMatrix3(rainRotation.setFromMatrix4(C.matrixWorldInverse))
  weather.rainTravel.value.x+=dropVelocity.x*dt
  weather.rainTravel.value.y+=min(-.42,dropVelocity.y)*dt
 }
 flyEnsign(boat,speed,dt)
 for(const ferry of mooredFerries)flyEnsign(ferry,0,dt)
 for(const ship of traffic)if(ship.kind==='Ferry'&&ship.body.visible)flyEnsign(ship.body,ship.pace/9.26,dt)
 bronze.uniforms.wash.value=min(1,abs(speed)/17)
 screws[0].rotation.z+=dt*(power*6+speed*.063)
 screws[1].rotation.z=-screws[0].rotation.z
 lightBow();lightShips()
 exhaust.update(dt,shooting||photoOrbit?.ready)
 drive.visible=false
 mirror.copy(C)
 mirror.position.y*=-1
 let flip=new T.Matrix4().makeScale(1,-1,1)
 mirror.quaternion.setFromRotationMatrix(flip.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(C.quaternion)).multiply(flip))
 reflection.setSize(shooting?900:Math.ceil(innerWidth*.45),shooting?600:Math.ceil(innerHeight*.45))
 rainField.visible=false
 water.visible=foam.visible=false
 // The mirrored camera is underwater. Exclude submerged bodies from this pass.
 for(let entry of pod){entry.visible=entry.body.visible;entry.body.visible=false}
 for(let marker of markers){
  marker.reflectHidden=marker.buoy.visible&&marker.buoy.position.y< -3
  if(marker.reflectHidden)marker.buoy.visible=false
 }
 R.setRenderTarget(reflection);R.render(S,mirror);R.setRenderTarget(null)
 for(let marker of markers)if(marker.reflectHidden)marker.buoy.visible=true
 for(let {body,visible} of pod)body.visible=visible
 rainField.visible=weather.rainfall.value>.01
 drive.visible=mode===0&&intro<.6
 water.visible=foam.visible=true
 if(target){
  water.material.uniforms.photoTarget.value=true
  try{R.setRenderTarget(target);R.render(S,C)}
  finally{R.setRenderTarget(null);water.material.uniforms.photoTarget.value=false}
 }else R.render(S,C)
 if(opening&&harbour.hidden)revealHarbour()
 if(shooting||opening||photoOrbit||secured)return
 scanWildlife()
 showPointer()
 showLookout()
}
// Small landscape plates for the weather selector. Use a private seed
// so opening a menu never changes wildlife or the simulated weather.
for(let button of document.querySelectorAll('.scenes button')){
 let storm=button.dataset.scene==='storm',dusk=button.dataset.scene==='sunset',night=button.dataset.scene==='night'
 let canvas=document.createElement('canvas'),large=button.closest('#weatherMenu')
 canvas.width=large?900:330;canvas.height=235;button.append(canvas)
 let g=canvas.getContext('2d'),w=canvas.width,s=371
 const noise=()=> (s=s*16807%2147483647)/2147483647
 let colors=night?['#010a25','#153264','#5681ac','#2c5477','#031328']:dusk?['#544867','#ff9164','#ffdf91','#cd6961','#272f52']:
 storm?['#152739','#48647b','#a3abb3','#516e7d','#163548']:
 ['#6a9bb5','#bad5d7','#fff3d2','#a2c5c5','#265165']
 let sky=g.createLinearGradient(0,0,0,235)
 colors.forEach((c,i)=>sky.addColorStop([0,.34,.57,.62,1][i],c))
 g.fillStyle=sky;g.fillRect(0,0,w,235)
 let sunX=w*(dusk?.64:.42)
 if(night){
  g.fillStyle='#ddf3ff'
  for(let i=0;i<w*.35;i++)g.fillRect(noise()*w,noise()*106,2,2)
  g.shadowBlur=23;g.shadowColor='#a6d4ff'
 }
 if(!storm){
  g.fillStyle=dusk?'#fff4b2':'#fff8e3'
  g.beginPath();g.arc(sunX,dusk?103:67,dusk?28:17,0,PI*2);g.fill()
  for(let i=0;i<65;i++){g.fillStyle='#ffedbd88';g.fillRect(sunX-30+noise()*50,131+noise()*73,3+noise()*30,1.7)}
 }
 g.shadowBlur=0
 for(let i=0;i<(night?0:68);i++){
  g.fillStyle=storm?'#24384b45':'#fff0cf35'
  g.beginPath();g.ellipse(noise()*w,noise()*92,12+noise()*94,storm?noise()*21:noise()*4,0,0,PI*2);g.fill()
 }
 for(let j=0;j<4;j++){
  g.fillStyle=(night?['#19345a','#132747','#091936','#060f21']:dusk?['#a96364','#764360','#412f4b','#112a39']:storm?['#536574','#354956','#253746','#102734']:['#96adb0','#7e9b9d','#4e737a','#153f4b'])[j]
  let base=125+j*15
  for(let i=0;i<w;i++){
   let r=i/w,h=(j%2?r:1-r)**2*(62+j*10)+9*sin(i*.034+j)+8*cos(i*.059)+9-j*7
   if(h<0)continue
   g.fillRect(i,base-h,1,h+1)
   if(j>1&&noise()<.18){
    let k=(.25+noise())*j*10
    g.beginPath();g.moveTo(i-k*.24,base-h+6);g.lineTo(i,base-h-k);g.lineTo(i+k*.24,base-h+6);g.fill()
   }
  }
 }
 g.strokeStyle='#ebf4ea88'
 for(let i=0;i<w*.46;i++){
  let a=noise()*w,b=storm?noise()*200:noise()*57+130
  g.beginPath();g.moveTo(a,b);g.lineTo(a+(storm?-5:noise()*22),b+(storm?13:0));g.stroke()
 }
 let shade=g.createLinearGradient(0,130,0,235)
 shade.addColorStop(0,'#071f3100');shade.addColorStop(1,'#05212ffd');g.fillStyle=shade;g.fillRect(0,130,w,105)
}
$('newGame').onclick=()=>showMenu(routeScreen)
// Browsers that block autoplay resume the same context on the first gesture.
if(opening)unlockSound()
onresize=()=>{resize();if(tick)renderScene()}
requestAnimationFrame(frame)
if(!R)mode=2
let atlas;function overhead(){
 const g=$('sea').getContext('2d'),w=innerWidth,h=innerHeight,k=min(h/1000,w/650)*[.83,.24,.42][mode],u=mode===1?0:yaw
 let sea=g.createLinearGradient(0,0,w,h);sea.addColorStop(0,'#126783');sea.addColorStop(.55,'#159da7');sea.addColorStop(1,'#076983');g.fillStyle=sea;g.fillRect(0,0,w,h)
 g.save();g.translate(w/2,h*(mode===1?.5:.61));g.scale(k,k);g.rotate(-u);g.translate(-x,-z)
 let range=(w+h)*.8/k
 g.fillStyle='#caffff63'
 for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++){
 let a=(Math.floor(x/130)+i)*130,b=(Math.floor(z/110)+j)*110
 g.fillRect(a+sin(b+a)*60+sin(t+a)*10,b+cos(a-b)*45+sin(t+b)*9,16+12*cos(t+a+b),2.5)}
 if(!atlas){
 atlas=document.createElement('canvas');atlas.width=atlas.height=4096
 const g=atlas.getContext('2d')
 g.scale(.07,.07);g.translate(26000,30000)
  paths.forEach((p,i)=>{let [l,o,r,b]=bounds[i];
 g.lineJoin='round';for(let [m,c] of [[75,'#51c7bb70'],[27,'#b1efda'],[16,'#f5d48d']]){g.strokeStyle=c;g.lineWidth=m;g.stroke(p)}
 g.fillStyle='#77ae69';g.fill(p)})
 for(let [a,b,c,d] of trees){
 let X=a,Y=c,r=d*.24
 g.fillStyle='#205d48';g.beginPath();g.moveTo(X,Y-r);g.lineTo(X-r*.6,Y+r*.6);g.lineTo(X+r*.6,Y+r*.6);g.fill()
 g.fillStyle='#39855a';g.beginPath();g.moveTo(X,Y-r);g.lineTo(X-r*.6,Y+r*.6);g.lineTo(X,Y+r*.6);g.fill()}
 }
 g.drawImage(atlas,-26000,-30000,4096/.07,4096/.07)
 g.fillStyle='#e4ffff9a'
 for(let [a,b,l,v,s,r] of trail){let e=t-s;g.beginPath();g.arc(a+l*e,b+v*e,r*(1-e/3.3),0,2*PI);g.fill()}
 g.translate(x,z);g.rotate(yaw)
 function rect(c,a,b,w,h,r=2){g.fillStyle=c;g.beginPath();g.roundRect(a-w/2,b-h/2,w,h,r);g.fill()}
 rect('#063d5677',6,6,76,231,26);rect('#112e46',0,0,68,226,24);rect('#fcf5da',0,0,63,220,22);rect('#1b897d',0,0,57,192,12);rect('#fdf9e9',0,0,49,167,8)
 for(let s of [-1,1]){
 rect('#193b51',0,s*68,49,21,6);rect('white',0,s*65,44,15,4)
 rect('#f26739',s*21,0,7,40,4);rect('#1a495a',s*8,4,10,22)
 for(let j=-4;j<=4;j++)rect('#165566',s*27,j*11,4,6)}
 rect('#df4932',0,-97,6,6);g.restore()
}
