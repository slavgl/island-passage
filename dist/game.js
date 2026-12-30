const handheld=matchMedia('(pointer:coarse)').matches
const T=THREE,$=id=>document.getElementById(id),V=T.Vector3, S=new T.Scene(),gl=$('sea').getContext('webgl2',{antialias:true}),R=gl?new T.WebGLRenderer({canvas:$('sea'),context:gl}):null,C=new T.PerspectiveCamera(49,1,2,34000)
const {sin,cos,PI,abs,min,max}=Math
// Respond to sustained slow windows only. Keep the HUD and photographs
// at their own resolution. Recovery is deliberately slower than backoff.
let opening=true
// Give the harbour a separate pixel budget. On dense phone displays the
// voyage can trade detail for frame time without softening the title scene.
function displayRatio(){
 if(!handheld)return min(devicePixelRatio,1.6)*(opening?1:max(.78,sailingScale))
 const pixels=innerWidth*innerHeight
 if(opening)return min(devicePixelRatio,2.5,Math.sqrt(2000000/pixels))
 const top=min(devicePixelRatio,1.9,Math.sqrt(1250000/pixels))
 const floor=min(top,1.15,Math.sqrt(560000/pixels))
 return max(floor,top*sailingScale)
}
let sailingScale=1,sampleMs=0,slowMs=0,cleanWindows=0
function adaptResolution(ms){
 if(!R||ms<=0||ms>500)return
 sampleMs+=ms
 // A steady 30 Hz display delivers frames about 33 ms apart. Allow for
 // timer jitter so a capped browser doesn't drift to minimum resolution.
 if(ms>37)slowMs+=ms
 if(sampleMs<2400)return
 const pressure=slowMs/sampleMs
 cleanWindows=pressure<.045?cleanWindows+1:0
 const step=pressure>.25?-1:cleanWindows>=3?1:0
 sampleMs=slowMs=0
 if(!step)return
 cleanWindows=0
 const next=max(handheld ? .54 : .78,min(1,sailingScale+.09*step))
 if(abs(next-sailingScale)<.01)return
 sailingScale=next
 if(abs(R.getPixelRatio()-displayRatio())>.001)R.setPixelRatio(displayRatio())
}
let binoculars=null
function resize(){
 if(!R){$('sea').width=innerWidth;$('sea').height=innerHeight;return}
 R.setDrawingBufferSize(innerWidth,innerHeight,displayRatio())
 C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()
}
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
const shores=[],surfaceTypes=[],villageGrass=[],habitat=[]
const smooth=(a,b,v)=>{let f=max(0,min(1,(v-a)/(b-a)));return f*f*(3-2*f)}
// Local metres, east / south. Final legs define the berth axes.
const outbound=[swartz,channel,[-4120,9770]]
const islands=[...outbound,[-3540,7460],[-2520,5900],[-240,3820],[720,1780]]
const north=[...islands,[730,-1100],[630,-3060]]
const pass=[...north,[-320,-5360],[-270,-6280],[270,-7000],[920,-6890],[1680,-6520],[2570,-6410],[2970,-7160],[3090,-7860]]
// Preserve the instruments and engine response while slowing map travel.
const travelRate=.70
const metresPerKnotSecond=9.26*travelRate
function crossingTarget(schedule,level){
 if(!schedule||level==='relaxed')return
 // Waiting for other traffic still costs the same number of seconds.
 const underway=schedule[level]-schedule.traffic
 return 5*Math.round((underway/travelRate+schedule.traffic)/5)
}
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
// One approach per port. Preserve the long straight section on the
// Tsawwassen causeway, starting the inland curve only past the narrows.
const accessRoads=[...landings,{a:swartz[0],b:swartz[1],angle:bayAngle}].map(({a,b,angle,centre},i)=>{
 const wide=i>=4,main=i===4
 const bend=main?2870:wide?1070:710
 const end=main?3310:wide?1500:990
 const turn=[-177,154,-161,151,-220,-238][i]
 function axis(v){
  const start=main?-67-.233*(v-998):wide?-45:centre(v)
  return start+turn*smooth(bend,end+15,v)
 }
 return {a,b,angle,axis,bend,end,wide,main}
})
function onApproach(x,z){
 for(const {a,b,angle,axis,end,wide} of accessRoads){
  if(abs(x-a)>end+300||abs(z-b)>end+300)continue
  const u=(x-a)*cos(angle)+(z-b)*sin(angle),v=(z-b)*cos(angle)-(x-a)*sin(angle)
  if(v>(wide?990:680)&&v<end-55&&abs(u-axis(v))<(wide?93:46))return true
 }
 return false
}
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
  // Grade only inland vertices under the highway where the causeway
  // joins the mainland. Leave every coastal vertex untouched.
  const highway=accessRoads[4]
  if(!rim.has(i)&&abs(x-highway.a)<3900&&abs(z-highway.b)<3900){
   const [u,v]=landings[4].local(x,z)
   const shoulder=max(abs(u-highway.axis(v))-135,1170-v,v-3180)
   height-=max(0,height-13)*(1-smooth(0,133,shoulder))
  }
  if(deltaPort.contains(x,z))height=min(height,7)
  return [x,height,z,k]
 })
 // Bake local sky obstruction and sun exposure from the graded mesh.
 // A cove has a high uphill horizon. South-facing and convex ground dries out.
 for(let i=0;i<points.length;i++){
  const p=points[i]
  let shade=0,aspect=0,crest=0
  for(const j of neighbors[i]){
   const q=points[j],dx=q[0]-p[0],dz=q[2]-p[2],span=max(1,Math.hypot(dx,dz))
   const grade=(p[1]-q[1])/span,slope=grade/Math.hypot(1,grade)
   shade+=max(0,-slope)
   aspect+=slope*(dz-.38*dx)/span
   crest+=slope
  }
  const n=max(1,neighbors[i].size)
  p.shade=smooth(.025,.38,shade/n)
  p.dry=smooth(.06,.8,.25+(1.52*aspect+.87*crest)/n+.15*sin(p[0]/235+p[2]/178)
   +.22*smooth(45,155,p[1])+(rim.has(i)?.27*(1-p[3]):0)-.24*p.shade)
 }
 for(let [i,j] of boundary.values())shores.push([points[i],points[j]])
 return points
}
function face(a,b,c,color,k=1){let q=new T.Color(color).multiplyScalar(k);for(let p of [a,b,c]){pos.push(p[0],p[1],p[2]);surfaceTypes.push(p[3])}for(let i=0;i<3;i++)col.push(q.r,q.g,q.b)}
// Fit the old reclaimed southern tip inside the new Roberts Bank quay.
// Apply the same adjustment to the terrain and collision/chart outlines.
// The offshore islands and the causeway behind the yard are untouched.
function fitSouthApron(p,i){
 const dx=p[0]-deltaPort.x,dz=p[i]-deltaPort.z
 if(abs(dx)>1100||abs(dz)>1100)return
 const c=cos(deltaPort.angle),s=sin(deltaPort.angle)
 const u=dx*c-dz*s,v=dx*s+dz*c
 if(u>=-380||u< -750||v< -520||v> -105)return
 const trim=(-380-u)*.61
 p[0]+=trim*c;p[i]-=trim*s
}
for(const ring of coast)for(const point of ring)fitSouthApron(point,1)
const terrainTopology=[]
for(let [original,fs] of land){
 for(const point of original)fitSouthApron(point,2)
 let vs=shapeIsland(original,fs)
 const faces=gradeLandmarks(vs,fs)
 terrainTopology.push([vs,faces])
 for(let [i,j,k] of faces){
 let a=vs[i],b=vs[k],c=vs[j],h=(a[1]+b[1]+c[1])/3
 for(const p of [a,b,c]){
  villageGrass.push(1-smooth(145,320,landingDistance(p[0],p[2])))
  habitat.push(p.dry,p.shade)
 }
 face(a,b,c,h<15?0xb8aa85:h<37?0x819052:h>300?0x305d49:0x497547,.82+rand()*.22)
 if(h>15||apronDistance(a[0],a[2])<600){
  let area=abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))*.5
  let count=min(25,Math.floor(area/1460+rand()))
  for(let n=0;n<count;n++){
   let u=rand(),v=rand()
   if(u+v>1){u=1-u;v=1-v}
   let point=a.slice(0,3).map((q,l)=>q+u*(b[l]-q)+v*(c[l]-q))
   if(deltaPort.contains(point[0],point[2]))continue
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
    const exposure=a.dry+u*(b.dry-a.dry)+v*(c.dry-a.dry)
    trees.push([...point,h,false,undefined,exposure])
    // Keep the root of every sapling on this exact triangle. A short
    // displacement toward a random corner follows even steep slopes.
    if(R&&forestRand()<.94){
     const q=[a,b,c][Math.floor(forestRand()*3)]
     const f=min(.78,(12+forestRand()*16)/max(1,Math.hypot(q[0]-point[0],q[2]-point[2])))
     const [x,y,z]=point.map((v,i)=>v+(q[i]-v)*f)
     if(y>19&&apronDistance(x,z)>12)trees.push([x,y,z,h*(.43+.46*forestRand()),true,undefined,exposure])
    }
   }
  }
 }
 }}
const wallStart=pos.length/3,cliffTiles=new Map()
// Average the direction of adjoining shores, independently of the forest
// floor. Share the lighting across tile boundaries without moving the rim.
const rimNormals=new Map(),wallRuns=[]
const highBluff=(a,b)=>min(a[1],b[1])>30&&a[3]+b[3]<.9
for(const [a,b] of shores){
 const dx=b[0]-a[0],dz=b[2]-a[2],span=Math.hypot(dx,dz)
 const n=new V(dz,0,-dx).multiplyScalar(1/Math.sqrt(max(1,span)))
 for(const p of [a,b]){
  if(!rimNormals.has(p))rimNormals.set(p,new V())
  const rim=rimNormals.get(p).add(n)
  rim.reach=min(rim.reach??1,highBluff(a,b)?span/36:0)
 }
}
for(const n of rimNormals.values())n.normalize()
// Split the vertical wall into fitted, fractured faces. The top lip and
// waterline still follow the source boundary; only the relief varies.
for(let [a,b] of shores){
 const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)||1
 const relief=min(1,(a[1]+b[1])/42,1-(a[3]+b[3])*.5)
 const key=Math.floor((a[0]+b[0])/7600)+','+Math.floor((a[2]+b[2])/7600)
 if(!cliffTiles.has(key))cliffTiles.set(key,[])
 const startIndex=pos.length/3
 // Only the higher bluffs need extra ledges. Anchor the base at
 // sea level, so even an overhang cannot displace the mapped waterline.
 const bluff=highBluff(a,b)
 const cuts=bluff?min(12,Math.ceil(len/20)):relief>.23&&len>14?min(9,max(2,Math.ceil(len/33))):1
 let last
 for(let i=0;i<=cuts;i++){
  const f=i/cuts,u=a[0]+dx*f,v=a[2]+dz*f,h=a[1]+(b[1]-a[1])*f,k=a[3]+(b[3]-a[3])*f
  // Neighbours meet at the same displaced profile, even across tiles.
  const corner=i===0?rimNormals.get(a):i===cuts?rimNormals.get(b):null
  const bend=corner?(bluff?corner.reach:0):relief*min(1,len/40)
  const joint=sin(u*.16+v*.08)
  const point=(y,d)=>[u+(corner?corner.x:dz/len)*d*bend,y,v+(corner?corner.z:-dx/len)*d*bend,k]
  const fault=sin(.055*u-.037*v),rib=sin(.21*u+.17*v)
  const lip=.59+.09*fault+.03*joint,depth=min(1,h/60)
  const shelf=depth*(4.2+3.3*rib+2.4*joint)
  const edge=bluff?[
   point(h,0),point(h*(.85+.046*joint),depth*(2+4*joint)),
   point(h*lip,shelf),point(h*(lip-.043),shelf-depth*(3.6+2.2*fault)),
   point(h*(.43+.049*joint),depth*(1.7+2.6*fault+1.9*rib)),
   point(h*(.39+.049*joint),depth*(.31+2.5*fault+1.4*rib)),
   point(h*(.29+.075*joint),depth*(1.7+4.6*rib-2*fault)),
   point(h*(.12+.03*rib),depth*(4+3*joint)),point(0,0),point(-6,0)
  ]:cuts===1?[point(h,0),point(-6,0)]:[
   point(h,0),point(h*(.66+.11*joint),1.8+4*joint),
   point(h*(.48+.09*joint),-2.4+2*joint),point(h*.17,4+2*joint),point(-6,0)]
  if(last)for(let j=1;j<edge.length;j++){
   face(last[j-1],edge[j-1],edge[j],0x586044)
   face(last[j-1],edge[j],last[j],0x586044)
  }
  last=edge
 }
 wallRuns.push([startIndex,cuts,(pos.length/3-startIndex)/cuts,rimNormals.get(a),rimNormals.get(b)])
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
// Negative values identify rock walls and carry occlusion beneath
// shelves, avoiding an extra vertex attribute across the islands.
turfMask.fill(-1,wallStart)
geo.setAttribute('village',new T.BufferAttribute(turfMask,1))
const siteMask=new Uint8Array(pos.length/3*2)
for(let i=0;i<habitat.length;i++)siteMask[i]=Math.round(habitat[i]*255)
habitat.length=0
geo.setAttribute('habitat',new T.BufferAttribute(siteMask,2,true))
geo.setAttribute('shoreType',new T.Float32BufferAttribute(surfaceTypes,1))
// Scene inputs: wind (knots), rain, fog, dusk and cloud cover.
const weatherPresets={
 morning:[6,0,.77,0,.53,0],
 storm:[29,1,0,0,.94,0],
 sunset:[4,0,0,1,.39,0],
 night:[5,0,0,0,0,1]
}
// One sky per departure. Switching scenes and rewinding keep this composition.
// Coverage offset, copper warmth, violet tint and high silk strength.
// The voyage seed is retained when changing scenes or opening the lens.
const sunsetLooks=[
 [-.016, .03,.38,1.04], // peach and lavender
 [ .004, .95,.04, .79], // copper and gold
 [-.026,-.26,.96, .95], // rose and violet
 [ .021, .26,.32, .44], // broken cloud
 [-.119, .16,.19, .32]  // open sky
]
function sunsetLook(seed){
 return sunsetLooks[Math.min(4,Math.floor(seed*5))]
}
const skyPlan=new T.Vector4(0,0,0,0)
// A single baked channel carries window spill across terrain and trees.
const villageMap=R?new T.DataTexture(new Uint8Array(2048*2048),2048,2048,T.RedFormat):null
function bakeVillageLight(){
 const data=villageMap.image.data
 for(const p of homeLights){
  const u=p.x/32+1024,v=p.z/32+1024
  for(let i=Math.floor(u)-3;i<=u+3;i++)for(let j=Math.floor(v)-3;j<=v+3;j++){
   if(i<0||j<0||i>=2048||j>=2048)continue
   const d=(i+.5-u)**2+(j+.5-v)**2,k=j*2048+i
   data[k]=min(255,data[k]+Math.round(56*Math.exp(-d*.86)+6*Math.exp(-d*.23)))
  }
 }
 villageMap.magFilter=T.LinearFilter;villageMap.minFilter=T.LinearMipmapLinearFilter
 villageMap.generateMipmaps=true;villageMap.needsUpdate=true
}
// Shared by the sea, deck materials, viewfinder and replay. No extra passes.
const graphicsKey='island-passage.enhanced',graphicsButton=$('enhancedGraphics')
// Periodic cloud bank in horizontal X/Z and vertical height. Store a
// smooth union of ellipsoids, then erode the edges with smaller cells.
function cloudVolume(){
 const width=128,height=32,data=new Uint8Array(width*width*height)
 let seed=7521
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 function puff(x,z,y,r,d,h){
  for(let j=max(1,Math.floor(y-h));j<=min(height-2,y+h);j++){
   const v=((j-y)/h)**2
   for(let k=Math.floor(z-d);k<=z+d;k++){
    const q=v+((k-z)/d)**2
    if(q>1)continue
    const row=(j*width+(k&127))*width
    for(let i=Math.floor(x-r);i<=x+r;i++){
     const f=1-q-((i-x)/r)**2
     if(f<=0)continue
     const index=row+(i&127)
     data[index]=min(255,max(data[index],f*305))
    }
   }
  }
 }
 for(let i=0;i<21;i++){
  const x=128*random(),z=128*random(),r=7+random()*11
  puff(x,z,5,r*1.3,r*.83,4)
  for(let j=0;j<15;j++){
   const a=random()*6.283,b=random(),w=r*(.18+random()*.36)
   const rise=3+w*(1.1-.56*b)
   const u=x+Math.cos(a)*b*r,v=z+Math.sin(a)*b*r*.72
   puff(u,v,rise,w,w*.84,rise*.86)
   for(let k=0;k<4;k++)puff(u+w*(random()-.5)*1.7,v+w*(random()-.5)*1.6,
    rise*(1.1+.59*random()),w*.47,w*.44,rise*.44)
  }
 }
 // Lift pockets within the common condensation level. Bake the relief
 // into density so shadow rays follow the same folds as the visible base.
 const layer=width*width
 function relief(n){
  const grid=Float32Array.from({length:n*n},()=>random()-.5)
  const ease=t=>t*t*(3-2*t)
  return (x,z)=>{
   const u=x*n/width,v=z*n/width,i=Math.floor(u),j=Math.floor(v)
   const a=ease(u-i),b=ease(v-j),k=(i+1)%n
   const row=r=>grid[r*n+i]*(1-a)+grid[r*n+k]*a
   return row(j)*(1-b)+row((j+1)%n)*b
  }
 }
 const rolling=relief(11),fold=relief(23),wisp=relief(41)
 for(let z=0;z<width;z++)for(let x=0;x<width;x++){
  const lift=2.5+3.1*rolling(x,z)+1.88*fold(x,z)+.84*wisp(x,z)
  // Read downwards in place, leaving the upper billows untouched.
  for(let j=15;j>0;j--){
   const y=max(0,j-lift*(1-j/16)**2),lo=Math.floor(y),p=z*width+x
   data[p+j*layer]=Math.round(data[p+lo*layer]*(1-y+lo)+data[p+(lo+1)*layer]*(y-lo))
  }
 }
 return {data,width,height}
}
const enhanced={value:0},windSea={value:null},cloudBank={value:null}
const graphicsAvailable=!!(R&&T.Data3DTexture&&typeof windSeaVolume==='function'&&gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)>=128)
function setGraphics(on){
 if(on&&graphicsAvailable&&!windSea.value){
  const {data,size,frames}=windSeaVolume()
  const volume=new T.Data3DTexture(data,size,size,frames)
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping
  volume.minFilter=volume.magFilter=T.LinearFilter
  volume.needsUpdate=true
  windSea.value=volume
  const bank=cloudVolume()
  const field=new T.Data3DTexture(bank.data,bank.width,bank.width,bank.height)
  field.format=T.RedFormat
  field.wrapS=field.wrapT=T.RepeatWrapping
  field.generateMipmaps=true
  field.minFilter=T.LinearMipmapLinearFilter;field.magFilter=T.LinearFilter
  field.needsUpdate=true
  cloudBank.value=field
 }
 enhanced.value=on&&graphicsAvailable?1:0
 graphicsButton.disabled=!graphicsAvailable
 graphicsButton.setAttribute('aria-pressed',String(!!enhanced.value))
 graphicsButton.lastElementChild.textContent=enhanced.value?'On':'Off'
}
let preferEnhanced=true
try{preferEnhanced=localStorage.getItem(graphicsKey)!=='off'}catch{}
setGraphics(preferEnhanced)
graphicsButton.onclick=()=>{
 setGraphics(!enhanced.value)
 try{localStorage.setItem(graphicsKey,enhanced.value?'on':'off')}catch{}
}
const weather={
 enhanced,
 villageMap:{value:villageMap},
 skyPlan:{value:skyPlan},sunsetStyle:{value:new T.Vector4()},
 stormCell:{value:new V()},sheetLight:{value:0},aurora:{value:0},rainbow:{value:0},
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
 rainbowAt=-Infinity;nightTime=0;weather.aurora.value=0;nextShower=13+Math.random()*13;shower=null
 for(let m of meteors)m.w=0
}
function updateSky(dt){
 const bow=t-rainbowAt
 weather.rainbow.value=.56*smooth(2,8,bow)*smooth(0,13,26-bow)*conditions[3]
 // Count only time underway in Starry Night, leaving a minute of clear sky.
 const glow=nightTime%210
 weather.aurora.value=smooth(60,85,glow)*(1-smooth(115,142,glow))
 if(!weather.night.value||opening||globalThis.voyageHighlights?.active)return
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
  // Stop at burnout. The remaining time belongs to the fading train.
  const travel=.15*Math.min(1,f/.74)
  tail.copy(motion).multiplyScalar(travel)
  p.set(head.x+tail.x,head.y+tail.y,head.z+tail.z,f)
  tail.copy(motion).multiplyScalar(Math.min(travel,.094))
 })
 if(age>6.6&&!meteors.some(m=>m.w>0))shower=null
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
// Low marine layers travel across the channels. Shared with airLayers,
// inPhotoRange samples the bank along the sightline, not just at the helm.
function fogBank(u,v,time){
 const a=u-19*time,b=v+8*time
 return smooth(-1.05,1.05,sin(.0027*a+.0019*b)+.66*cos(.0041*b-.0013*a)+.35*sin(.006*a+.005*b))
}
const bankGLSL=`
 float fogBank(vec2 q,float clock){
  q-=vec2(19.,-8.)*clock;
  return smoothstep(-1.05,1.05,sin(.0027*q.x+.0019*q.y)+.66*cos(.0041*q.y-.0013*q.x)+.35*sin(.006*q.x+.005*q.y));
 }
`
// Use voyage time for the flash and its delayed sound. A replay or
// paused camera can sample the sky without scheduling any audio.
function stormEvent(time,seed){
 const cycle=Math.floor(time/52),phase=cycle*2.39+seed*6.28
 const age=time-cycle*52-23-10*sin(phase)
 const bearing=phase*1.71,delay=2.4+1.55*(1+cos(phase*2.7))
 return {age,bearing,delay}
}
function changeWeather(dt,replayConditions){
 let target=weatherPresets[sceneKey]
 transitionAge=min(transitionSeconds,transitionAge+dt)
 conditions=replayConditions??(transitionAge===transitionSeconds?target:
  blendWeather(originWeather,target,smooth(0,transitionSeconds,transitionAge)))
 let [wind,rain,fog,evening,cloud,night]=conditions
 if(fog>0)fog*=.58+.69*fogBank(x,z,t)
 // Broad bands of rain pass across the route without switching scenes.
 if(rain>0){
  const cell=fogBank(.46*x+skyPlan.z*8000,.46*z,t*.72)
  rain*=.76+.24*cell
  wind*=.91+.09*cell
  cloud-=.055*(1-cell)
 }
 const style=weather.sunsetStyle.value.fromArray(sunsetLook(skyPlan.z))
 cloud+=evening*(skyPlan.x*.065+style.x)
 weather.night.value=night
 if(stars)stars.visible=night>.001
 if(homeHalos)homeHalos.visible=night>.001
 updateSky(dt)
 if(incident&&!incident.ship){
  let bank=smooth(0,5,t-incident.start)*smooth(0,6,incident.end-t)
  // Fade any existing bank with the scene instead of tinting it sunset pink.
  fog+=max(0,.72-fog)*bank*max(0,1-evening-night)
 }
 windKnots=wind*(1+.14*sin(.91*t)+.09*sin(2.2*t)+.055*sin(3.14*t))
 windAngle=1.12+skyPlan.y*.17+.48*sin(.091*t)+.18*sin(.43*t)
 let gust=windKnots/32
 weather.breeze.value=gust;weather.gustDir.value.set(sin(windAngle),-cos(windAngle))
 weather.rainfall.value=rain;weather.dusk.value=evening;weather.clouds.value=cloud
 weather.sheetLight.value=0
 if(rain>.1){
  const {age,bearing}=stormEvent(t,skyPlan.z)
  weather.stormCell.value.set(sin(bearing),age,-cos(bearing))
  if(!reduceMotion.matches)weather.sheetLight.value=rain*smooth(-.11,0,age)*(1-smooth(0,.84,age))
 }
 weather.mistLevel.value=fog;weather.weatherTime.value=t+ambientOffset
 weather.lightDir.value.set(.44-evening*(.79+.21*skyPlan.y)-night*.08,.57-evening*(.465-.028*skyPlan.x)-fog*.49-night*.45,-1).normalize()
 // Keep the chart-like overhead view legible even above a fog bank.
 // At Tsawwassen the first forested ridges are over 15 km away.
 // Leave a veil on distant ridges, with clearer mid-distance silhouettes.
 // Ease morning extinction without changing photo range or challenge eligibility.
 const fogDensity=.00122-.00022*smooth(0,.77,conditions[2])
 let opacity=mode===1?.000093:.000124+.000057*cloud-.000085*evening+.00049*rain+fogDensity*fog*(1-.66*intro)
 S.fog.density=weather.density.value=opacity
 let storm=rain*.93+fog*.48
 horizon.setHex(0xc4e4ed).lerp(air.setHex(0x758995),storm).lerp(air.setHex(0xf6d6bc),fog*.55).lerp(air.setHex(0xc2a5a2),evening)
 horizon.r+=evening*.036*style.y
 horizon.g-=evening*.047*style.z
 horizon.b+=evening*(.044*style.z-.055*style.y)
 S.fog.color.copy(horizon.lerp(air.setHex(0x254766),night))
 ambient.color.setHex(0xfff9ed).lerp(air.setHex(0xa6bdd0),storm).lerp(air.setHex(0xe4d8dc),evening)
 ambient.groundColor.setHex(0x9fbace).lerp(air.setHex(0x756d81),evening)
 ambient.intensity=1.65-.49*rain-.32*evening
 sun.color.setHex(0xffedce).lerp(direct.setHex(0xffb16c),evening)
 sun.position.copy(weather.lightDir.value)
 sun.intensity=(2.26-1.94*rain-1.81*fog)*(1-.32*cloud)
 ambient.color.lerp(air.setHex(0x9abff9),night)
 ambient.groundColor.lerp(air.setHex(0x52688b),night)
 ambient.intensity-=.78*night
 sun.color.lerp(direct.setHex(0xb4d5ff),night)
 sun.intensity*=1-(.72+.09*(1-cos(skyPlan.w)))*night
 if(enhanced.value){
  // Cool skylight in shadow, warm raking light at dusk. Let the sky
  // remain directional even through a rain squall.
  ambient.color.lerp(air.setHex(0xb7d7ff),.24*evening+.16*rain)
  ambient.intensity*=1-.105*evening-.08*rain
  sun.intensity*=1+.23*evening
  sun.intensity+=rain*(.32+weather.sheetLight.value*1.65)
  sun.color.lerp(direct.setHex(0xd7eeff),rain*.85)
 }
 rainField.visible=rain>.01
//  let label=document.querySelector('[data-scene='+sceneKey+']').textContent
//  let tooltip=label+' · '+Math.round(windKnots)+' kn'
//  if($('forecast').title!==tooltip)$('forecast').title=tooltip
}
// NASA/GSFC/Arizona State University, CGI Moon Kit. Keep the map local
// for file previews. The shader maps the near hemisphere onto the sky.
const lunarMap=R?new T.TextureLoader().load('data:image/jpeg;base64,'+$('moonMap').textContent):null
// One fixed plane for both the diffuse Milky Way and its star clusters.
const galacticPole=new V(.87,-.49,-.045).normalize()
// A distant ridge and the rain behind it must converge to the same
// colour along the same sightline, including in the reflected camera.
const stormAirGLSL=`
 vec3 stormAir(vec3 haze,float elevation,float rain){
  float layer=smoothstep(.005,.23,elevation)*smoothstep(.05,.72,rain);
  return haze*mix(vec3(1.),vec3(.53,.59,.66),layer);
 }
`
const sky=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
 uniforms:{...weather,cloudBank,finderScale:{value:1},grain:{value:grain},lunarMap:{value:lunarMap},galacticPole:{value:galacticPole},meteors:{value:meteors},trails:{value:trails}},side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 skyDir;varying float lens;uniform float finderScale;
 void main(){
  skyDir=position;
  lens=smoothstep(3.,13.,projectionMatrix[1][1]*finderScale);
  vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=p.xyww;
 }`,
 fragmentShader:stormAirGLSL+cloudField+`varying vec3 skyDir;varying float lens;uniform sampler2D grain,lunarMap;uniform vec4 skyPlan,sunsetStyle;
 uniform float enhanced,rainfall,dusk,clouds,mistLevel,weatherTime,breeze,night,aurora,rainbow,sheetLight;
 uniform vec3 galacticPole,stormCell;
 uniform vec4 meteors[4];uniform vec3 trails[4];
 uniform vec3 lightDir,haze;
 uniform highp sampler3D cloudBank;
 // Integrate along the eye ray, with short probes toward the actual sun.
 // Texture Z is height. Horizontal travel is limited near the horizon.
 vec3 throughCloud(vec3 skyColor,vec3 ray,float alt,float facing,float marine){
  float fade=smoothstep(.064,.22,alt)*(1.-.75*marine)*(1.-night);
  vec2 anchor=cameraPosition.xz-vec2(28.,-13.)*weatherTime;
  float slope=inversesqrt(alt*alt+.014);
  vec2 start=(anchor+ray.xz*slope*max(230.,1150.-abs(cameraPosition.y)))/8500.+skyPlan.zx;
  vec2 span=ray.xz*(slope*.098);
  // Estimate the pixel footprint before any neighbouring ray exits.
  // Near the horizon a single pixel can cover several noise texels.
  vec2 flow=start+span*.42;
  vec2 dx=dFdx(flow),dy=dFdy(flow);
  if(fade<.001)return skyColor;
  // Sample toward the sun in cloud-space units. At dusk light travels
  // farther through the sides of the bank than through its roof.
  vec3 sunStep=lightDir.xzy*vec3(.025,.025,.25)*(1.+.55*dusk);
  float solarSide=pow(facing,4.);
  float skyFill=.5+.5*ray.y;
  vec3 base=mix(vec3(.29,.36,.48),vec3(.103,.077,.149),dusk);
  vec3 light=mix(vec3(.98,.96,.9),vec3(1.,.46,.22),dusk);
  base=mix(base,vec3(.042,.062,.094),rainfall);
  light=mix(light,vec3(.39,.47,.54),rainfall);
  vec3 sum=vec3(0.);
  float trans=1.;
  // Interleave samples spatially. Never change the pattern with frame time:
  // stills, slow pans and the reflected sky must not sparkle.
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float forwardGlow=pow(facing,9.);
  // A grazing ray can cross 90 horizontal voxels. Keep the projected
  // distance per sample smooth as the lens tilts across the horizon.
  float travel=length(span)*128.;
  float steps=clamp(17.+.44*travel,20.,42.);
  // Distort the bank as one continuous field. Keep wisps anchored to
  // the moving deck instead of stamping them on each sampled slice.
  vec3 billow=textureGrad(grain,flow*.39,dx*.54,dy*.54).rgb-.5;
  vec3 fray=textureGrad(grain,flow*1.09+billow.xy*.003,dx*1.65,dy*1.65).rgb-.5;
  vec3 thread=textureGrad(grain,flow*2.63+fray.xy*.001,dx*4.,dy*4.).rgb-.5;
  vec3 warp=billow+.35*fray+.095*thread;
  vec2 shear=vec2(.009,-.004)*(.35+.65*rainfall)*(.6+warp.z);
  start+=warp.xy*.009;
  float stride=1./steps;
  float lod=clamp(log2(max(1.,travel*stride*1.12)),0.,1.4);
  float extinction=(.29+.18*rainfall)*slope*20.*stride;
  for(int i=0;i<42;i++){
   float h=(float(i)+.5+.085*(jitter-.5))*stride;
   if(h>=1.)break;
   vec3 p=vec3(start+(span+shear*h)*h,h+warp.z*.055);
   float core=textureLod(cloudBank,p,lod).r;
   if(core<.016)continue;
   float shade=textureLod(cloudBank,p+sunStep*.54,max(.75,lod)).r;
   float farShade=textureLod(cloudBank,p+sunStep*1.76,1.65).r;
   // Filter detail along the ray. Unfiltered texels repeat in stripes
   // where successive depth slices project to the same curl.
   float erosion=textureLod(grain,p.xy*.44+vec2(h*.016,-h*.023)+weatherTime*.00013,lod*.68).g;
   float curl=warp.x+.45*warp.z;
   float edge=smoothstep(.016,.21,core)*(1.-core);
   float density=smoothstep(.035,.72,core+(.20*(erosion-.5)+.12*curl)*edge);
   float optical=2.86*shade+1.64*farShade+.52*density;
   float direct=exp(-optical);
   // One wider scattering lobe lets skylight leak into thick shoulders.
   float bounce=.32*exp(-.38*optical);
   float scatter=.035+.38*h+.59*direct+bounce;
   vec3 lit=mix(base,light,min(1.,scatter*scatter));
   // Let light wrap around low lobes and deepen the recesses between them.
   float underside=1.-smoothstep(.14,.46,h);
   float shelter=smoothstep(.09,.8,.65*shade+.35*farShade);
   float folds=clamp(.58*(core-shade)+.39*(shade-farShade)+.25*curl+.27*(erosion-.5),-.48,.48);
   lit*=1.+underside*(.09-.47*shelter)+folds*(.39+.31*underside);
   // Blue skylight in recesses, soft copper beneath the lower lobes.
   lit+=vec3(.018,.033,.063)*shelter*skyFill*(1.-rainfall*.58);
   lit+=dusk*vec3(.29,.074,.014)*underside*(.28+.72*solarSide)*(1.-shelter*.74);
   lit+=light*edge*direct*(.13+.44*forwardGlow)*(1.-rainfall*.68);
   lit+=light*underside*max(0.,core-shade)*.32;
   lit+=base*(.12+.26*h)*density;
   lit+=light*(.1+.59*forwardGlow)*direct*(1.-density*.64)*(1.-rainfall);
   float opacity=1.-exp(-density*extinction);
   sum+=trans*opacity*lit;
   trans*=1.-opacity;
   if(trans<.018)break;
  }
  // Thin haze separates high banks from nearby fragments.
  sum=mix(sum,skyColor*(1.-trans),(.07+.21*marine)*(1.-smoothstep(.09,.47,alt)));
  float weight=fade*mix(.48,.97,smoothstep(.19,.44,clouds));
  return mix(skyColor,skyColor*trans+sum,weight);
 }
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
  vec2 drift=vec2(.00048,.00018)*weatherTime+vec2(.083,.071)*skyPlan.z;
  vec2 uv=sky*.009+cameraPosition.xz*.000003-drift;
  mat2 spin=mat2(.8,.6,-.6,.8);
  vec2 warp=texture2D(grain,spin*uv*.64+weatherTime*vec2(.000061,-.000085)).gb-.5;
  uv+=warp*.0024;
  vec2 mid=spin*uv*2.13;
  float bank=texture2D(grain,uv).r*.58+texture2D(grain,mid).g*.42;
  float curls=texture2D(grain,spin*mid*2.12).b*.67+texture2D(grain,mid*4.72).r*.23+texture2D(grain,spin*mid*10.1).g*.10;
  // Taller, slower towers behind a wind-sheared lower deck. Sample
  // along the sun vector to shadow hollows without marching a volume.
  vec2 sunUV=normalize(lightDir.xz);
  vec2 highUV=spin*uv*.73+drift*.39+.0016*warp;
  vec2 curlUV=spin*mid*2.12;
  float tower=texture2D(grain,highUV).r;
  float billows=texture2D(grain,curlUV*2.8+.003*warp+weatherTime*vec2(-.00041,.00032)).g;
  // Resolve wispy edges gradually with focal length, including reflections.
  float lace=0.;
  if(lens>.001){
   vec2 detail=spin*curlUV*13.+warp*.023;
   lace=lens*(.68*texture2D(grain,detail).b+.32*texture2D(grain,spin*detail*3.17).r-.5);
   billows+=.55*lace;
  }
  // Project the moving shadow field back onto a low cloud deck.
  vec2 deck=cameraPosition.xz+sky*max(130.,780.-cameraPosition.y);
  float front=cloudCover(deck,weatherTime);
  float mass=bank*.58+curls*.19+tower*.16+billows*.07;
  float upSun=texture2D(grain,uv+.0016*sunUV).r*.58+
     texture2D(grain,mid+spin*sunUV*.0034).g*.42;
  float relief=clamp(.48+2.4*(bank-upSun)+.62*(billows-.5),0.,1.);
  float shadow=smoothstep(.42,.76,texture2D(grain,highUV+spin*sunUV*.003).r);
  float cotton=smoothstep(.525,.70,tower*.65+bank*.20+billows*.15);
  mass+=.075*cotton*smoothstep(.07,.32,alt);
  // Sample three heights along the sightline. Wind shear separates
  // the top of a billow from its darker, flatter base.
  float towerDepth=0.,sunDepth=0.;
  if(alt>.015&&night<.999){
   for(int j=0;j<3;j++){
    float h=float(j)*.5;
    vec2 level=uv+sky*(.00091*h)+h*vec2(.00052,-.00026)+.0017*warp;
    float lump=texture2D(grain,level).r;
    float edgeDetail=texture2D(grain,spin*level*4.34+.002*warp).g;
    float field=.54*lump+.18*edgeDetail+.28*tower-.13*(h-.34)*(h-.34)+.026*lace;
    float filled=smoothstep(.51,.66,field+.058*rainfall);
    towerDepth+=filled*(1.-towerDepth)*.68;
    sunDepth+=filled*smoothstep(.38,.73,texture2D(grain,level+sunUV*.0024).r)*.33;
   }
  }
  towerDepth*=smoothstep(.015,.17,alt);
  mass+=towerDepth*.108+(.083+.052*rainfall)*(front-.5)+.035*lace;
  float threshold=.64-clouds*.39;
  float cover=smoothstep(threshold,threshold+.155,mass);
  // Thin, wind-combed ice cloud with broken ends and crosswind shear.
  vec2 high=spin*sky*vec2(.006,.018+.004*skyPlan.y)-drift*vec2(.24,-.46);
  high+=.0032*warp.yx+.0021*(texture2D(grain,high*.61).gr-.5);
  float veil=.61*texture2D(grain,high).g+.39*texture2D(grain,spin*high*2.07+.004*warp).r;
  float wisps=smoothstep(.4,.85,veil*.64+.36*curls+.12*lace);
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
  lining*=.76+.56*relief-.19*shadow;
  lining=mix(lining,mix(shade,bright,smoothstep(.26,.94,.47+.6*relief-.68*sunDepth)),towerDepth*.67);
  lining+=glow*rim*(.06+.28*relief)*(.21+.79*facing)*(1.-rainfall);
  color=mix(color,mix(shade,bright,.23+.53*relief),cotton*.55);
  if(enhanced>.5){
   // Soft self-shadowing inside tall banks, with a sun-facing rim.
   float pocket=towerDepth*sunDepth;
   lining*=1.-.43*pocket;
   lining+=bright*rim*(.14+.27*facing)*smoothstep(.28,.8,relief)*(1.-sunDepth);
  }
  color=mix(color,lining,cover);
  float diffusion=smoothstep(.04,.72,mistLevel);
  float disc=(1.-smoothstep(.019-.012*diffusion,.0215+.028*diffusion,length(dir-lightDir)));
  disc*=(1.-smoothstep(.23,.62,rainfall))*(1.-.97*diffusion);
  color+=vec3(1.,.93,.59)*disc*1.7*(1.-.75*cover)*(1.-rainfall);
  float marine=min(1.,mistLevel);
  color=mix(haze,color,smoothstep(.0,.108+.058*rainfall,alt)*(1.-marine*(.76-.43*smoothstep(.07,.44,alt))));
  if(marine>.001){
   float opening=(1.-front)*(1.-cover)*smoothstep(.11,.48,alt);
   color=mix(color,vec3(.38,.63,.86),.52*opening*marine);
   color=mix(color,haze*1.12,marine*.56*pow(facing,16.)*smoothstep(.0,.085,alt));
  }
  if(rainfall>.001){
   float shelf=smoothstep(.05,.22,alt)*(1.-smoothstep(.29,.65,alt));
   float depth=smoothstep(.34,.78,mass+.08*front);
   color*=1.-rainfall*shelf*(.16+.31*front)*depth;
   if(enhanced>.5){
    // A distant shower shears sideways below the cloud base.
    vec2 bearing=normalize(dir.xz+vec2(.0001))+.13*alt*vec2(.88,.48);
    vec2 track=bearing*.021+weatherTime*vec2(.00011,-.00006);
    float shower=smoothstep(.39,.73,texture2D(grain,track).r);
    float streak=texture2D(grain,track*9.+alt*.002).g;
    float sheet=shower*(1.-smoothstep(.045,.24+.11*shower,alt))*smoothstep(.0,.047,alt);
    color=mix(color,haze*vec3(.69,.76,.83),rainfall*sheet*(.3+.44*streak));
   }
   float gap=pow(facing,6.)*(1.-.79*front)*(1.-.73*depth);
   color+=rainfall*vec3(.39,.42,.44)*gap*smoothstep(.01,.21,alt);
  }
  if(dusk>.001){
   // Peach near the sun, rose on the opposite horizon, indigo overhead.
   // The second bank runs across the wind, leaving a gap at the disc.
   float distanceSun=length(dir-lightDir);
   // Wind-sheared scattering breaks up the colour above a backlit ridge.
   float amber=exp(-6.6*length((dir-lightDir)*vec3(.84,1.28,.84)));
   // Distort the scatter with the same moving cloud field as the sky.
   float scatter=clamp(.55*bank+.31*curls+.14*billows,0.,1.);
   float aureole=exp(-(22.+18.*scatter)*distanceSun);
   float low=smoothstep(.0,.16,alt);
   vec3 horizon=mix(vec3(.53,.324,.313),vec3(.99,.468,.189),facing*facing);
   vec3 twilight=mix(horizon,vec3(.22,.213,.326),smoothstep(.04,.37,alt));
   twilight=mix(twilight,vec3(.042,.092,.214),smoothstep(.18,.69,alt));
   twilight+=vec3(1.,.40,.085)*(amber*.52+aureole*.49);
   // The antisolar side keeps a cool band below the pink afterglow.
   float eastGlow=smoothstep(.03,.15,alt)*(1.-smoothstep(.16,.35,alt))*(1.-facing);
   twilight+=vec3(.086,.019,.034)*eastGlow;
   twilight=mix(twilight,vec3(.137,.142,.242),.25*(1.-facing)*(1.-smoothstep(.036,.15,alt)));
   vec3 grade=vec3(.075,-.008,-.103)*sunsetStyle.y+vec3(.026,-.049,.086)*sunsetStyle.z;
   twilight+=grade*(.36+.64*exp(-4.2*alt));
   vec2 band=mat2(.96,.28,-.28,.96)*sky*vec2(.006,.012)+vec2(alt*.007,.017*alt)-drift*.29;
   band+=vec2(.006,.007)*warp+.0032*(texture2D(grain,spin*uv*1.79).gr-.5);
   vec2 stratus=texture2D(grain,band).rg;
   vec2 ribbons=spin*band*vec2(2.7,3.8)+.004*warp;
   float silk=mix(texture2D(grain,ribbons).b,texture2D(grain,ribbons*2.16+curlUV*.24).r,.32);
   float streak=smoothstep(.46,.74,.55*stratus.x+.21*silk+.24*curls);
   float flame=smoothstep(.39,.77,.64*veil+.36*silk+.11*lace);
   float back=exp(-4.2*alt);
   twilight=mix(twilight,mix(vec3(.88,.237,.188),vec3(1.,.563,.23),amber)+grade,(.17*flame+.14*streak)*(.36+.64*back)*sunsetStyle.w);
   float billow=.47*mass+.25*stratus.y+.19*bank+.09*silk;
   vec2 scud=texture2D(grain,band*vec2(5.6,8.9)+.004*warp).rb-.5;
   billow+=.067*scud.x+.028*scud.y+.041*(curls-.5);
   float massed=smoothstep(.494,.611,billow+.065*towerDepth-.13*aureole+sunsetStyle.x+.024*lace);
   float edgeLight=4.*massed*(1.-massed);
   vec3 bankShade=mix(vec3(.172,.118,.16),vec3(.071,.082,.148),low);
   vec3 underside=mix(vec3(.56,.273,.207),vec3(1.,.46,.142),facing*facing);
   float warmth=clamp(.46*contour*contour+.42*back+.23*amber+.14*scud.y,0.,1.);
   bankShade+=vec3(.024,.007,.069)*sunsetStyle.z;
   underside+=grade*.85;
   float hollow=towerDepth*sunDepth;
   vec3 bankLight=mix(bankShade,underside,clamp(warmth+.13*towerDepth-.38*hollow+.12*lace,0.,1.));
   bankLight+=vec3(.91,.37,.132)*edgeLight*(.105+.29*amber+.15*contour);
   bankLight*=.79+.47*relief-.14*shadow;
   bankLight+=towerDepth*(underside*.19*(1.-sunDepth)-bankLight*.27*sunDepth);
   bankLight+=underside*(.16+.21*amber)*edgeLight*relief;
   bankLight+=vec3(1.,.61,.24)*edgeLight*pow(facing,8.)*(.12+.26*relief)*(1.-sunDepth);
   twilight=mix(twilight,mix(bankShade,underside,.24+.39*relief),cotton*.32*sunsetStyle.w);
   if(enhanced>.5){
    vec2 offset=vec2(dot(dir.xz,vec2(lightDir.z,-lightDir.x)),alt-lightDir.y);
    vec2 rays=offset/max(.025,length(offset));
    vec2 aperture=rays*.014+weatherTime*vec2(.00018,-.00012);
    float shaft=smoothstep(.38,.72,texture2D(grain,aperture).r+.18*(texture2D(grain,aperture*3.).g-.5));
    twilight+=vec3(.195,.102,.032)*shaft*pow(facing,9.)*smoothstep(.03,.13,distanceSun)*(1.-massed);
    bankLight*=1.-.32*hollow;
    bankLight+=vec3(.43,.235,.097)*edgeLight*(1.-sunDepth)*pow(facing,4.);
   }
   twilight=mix(twilight,bankLight,massed*(enhanced>.5?.29:.81));
   float wisps=smoothstep(.29,.69,silk*.39+stratus.x*.37+veil*.24);
   twilight+=vec3(.96,.57,.21)*aureole*(.68+.32*wisps)*(1.-.77*massed);
   twilight+=vec3(.22,.093,.038)*(wisps-.46)*exp(-3.8*distanceSun)*(1.-massed);
   float radius=length((dir-lightDir)*vec3(1.,1.08,1.));
   float sunFace=1.-smoothstep(.0205,.0235,radius);
   twilight+=vec3(.16,.092,.033)*exp(-62.*abs(radius-.021))*(1.-massed);
   twilight=mix(twilight,vec3(1.,.96,.68),sunFace*(1.-.76*massed));
   // Enrich the sky and its reflection before the horizon haze blends in.
   float luminance=dot(twilight,vec3(.2126,.7152,.0722));
   twilight=max(vec3(0.),mix(vec3(luminance),twilight,1.10));
   color=mix(color,mix(haze,twilight,smoothstep(0.,.068,alt)),dusk);
  }
  if(enhanced>.5)color=throughCloud(color,dir,alt,facing,marine);
  if(rainfall>.001){
   // Ragged scud drifts under the shelf, dissolving into the same mist
   // as the ridges. The opaque horizon hides the far terrain boundary.
   float shelfHeight=.213+.086*warp.g+.033*(curls-.5);
   float rainVeil=smoothstep(.05,.72,rainfall)*(1.-smoothstep(.09,shelfHeight,alt));
   float hanging=smoothstep(.46,.71,bank*.48+curls*.24+veil*.28);
   float lowBank=1.-smoothstep(.18,.47,alt);
   float throat=smoothstep(.32,.68,.46*mass+.32*bank+.22*curls);
   float opening=smoothstep(.18,.81,facing)*(1.-throat);
   color*=1.-rainfall*(hanging*.23+throat*.16)*lowBank;
   color+=vec3(.125,.147,.169)*rainfall*opening*lowBank*(1.-.64*hanging);
   // Fall streaks dissolve into the horizon before the ridge line.
   vec2 windswept=normalize(dir.xz+vec2(.0001))+.29*alt*vec2(.9,-.43);
   vec2 showerUV=windswept*.045+weatherTime*vec2(.00019,-.00008);
   float shafts=texture2D(grain,showerUV+warp*.0016).b;
   float rainLayer=smoothstep(.35,.73,.59*shafts+.26*bank+.15*curls);
   color=mix(color,haze*vec3(.62,.73,.81),rainfall*lowBank*rainLayer*.54);
   color=mix(color,stormAir(haze,alt,rainfall),rainVeil);
  }
  if(sheetLight>.001){
   vec3 source=normalize(vec3(stormCell.x,.17,stormCell.z));
   float facingCell=max(0.,dot(dir,source));
   color+=vec3(.28,.34,.46)*sheetLight*pow(facingCell,11.)*(.46+.54*cover)*smoothstep(.01,.15,alt);
   // A fixed, crooked channel with a short fork below the cloud base.
   if(facingCell>.94&&stormCell.y<.28){
    float u=dot(dir.xz,vec2(-stormCell.z,stormCell.x)),h=alt+.31*stormCell.x;
    float bend=texture2D(grain,vec2(h*.21,.64)).r-.5;
    float fine=texture2D(grain,vec2(h*.91,.27)).g-.5;
    float channel=u+.13*(alt-.12)+bend*.029+fine*.009;
    float fork=channel+.54*(.113-alt)+.012*fine;
    float d=min(abs(channel),abs(fork)*1.9+.4*max(0.,alt-.113));
    float width=clamp(fwidth(u),.00065,.005);
    float bolt=(1.-smoothstep(.0,width*1.3,d))*min(1.,.0017/width)+.22*exp(-d*172.);
    float veil=smoothstep(.027,.085,alt)*(1.-smoothstep(.128,.205,alt));
    color+=vec3(.68,.79,1.)*bolt*veil*sheetLight*(1.-smoothstep(.035,.28,stormCell.y));
   }
  }
  // Broken rays fan out from the solar disc. Attenuate the halo as
  // the view turns away, and let foreground terrain mask it naturally.
  if(facing>.84&&night<1.){
   vec3 east=normalize(cross(lightDir,vec3(0.,1.,0.)));
   vec2 offset=vec2(dot(dir,east),dot(dir,cross(east,lightDir)));
   float radius=length(offset);
   // Follow a full circle around the sun without folding the lower half
   // of the sky onto the upper half. The drifting gaps modulate each ray.
   vec2 path=offset*(.015/max(.001,radius))+vec2(.0018,.00064)*weatherTime;
   vec2 gaps=texture2D(grain,path).rg;
   float ray=.64*gaps.x+.36*texture2D(grain,path*2.3-drift).g;
   float shaft=smoothstep(.35,.82,ray)*smoothstep(.055,.16,radius)*(1.-smoothstep(.17,.48,radius));
   float flare=pow(max(0.,-(mat3(viewMatrix)*lightDir).z),32.);
   float veil=mix(1.-.64*marine,.81*(1.-front),rainfall)*(1.-night)*(.95-.68*cover)*smoothstep(.0,.085,alt);
   float filterLight=(1.-.69*cover)*(.63+.54*gaps.y);
   color+=glow*veil*((.044+.061*dusk*filterLight)*shaft+.128*flare*exp(-10.*radius));
  }
  if(rainbow>.001){
   float radius=dot(dir,-lightDir);
   vec3 band=(vec3(.734,.744,.754)-radius)*125.;
   color+=rainbow*smoothstep(.0,.13,alt)*(.24*exp(-band*band));
  }
  if(night>0.){
   float r=length(dir-lightDir);
   float pixel=max(.00001,length(dFdy(dir)));
   vec3 dark=mix(vec3(.021,.067,.137),vec3(.001,.005,.023),smoothstep(0.,.32,alt));
   vec3 east=normalize(cross(lightDir,vec3(0.,1.,0.)));
   float phaseGlow=.61+.39*cos(skyPlan.w);
   float litSide=dot(dir,east)*sin(skyPlan.w)/max(.0215,r);
   float haloDistance=max(.0215,r);
   dark+=phaseGlow*vec3(.62,.8,1.)*(.10*exp(-12.*haloDistance)+.23*exp(-66.*haloDistance))*(1.+.65*litSide);
   // Directional coordinates avoid a seam at the meridian. The dust
   // filaments and star clouds stay fixed as atmospheric layers drift.
   float latitude=dot(dir,galacticPole);
   if(abs(latitude)<.44){
    // Follow the same great circle as the star clusters. Put the
    // longitude seam below the horizon so neither end stretches.
    vec3 along=normalize(cross(vec3(0.,1.,0.),galacticPole));
    vec3 up=cross(galacticPole,along);
    float longitude=atan(dot(dir,along),dot(dir,up));
    float centre=longitude-1.03;
    float bulge=exp(-5.2*centre*centre);
    vec2 field=vec2(-longitude,latitude)*vec2(.046,.071)+vec2(.02,.31);
    vec2 basin=textureLod(grain,field,0.).rg-.5;
    vec2 whorl=textureLod(grain,spin*field*3.2+basin*.003,0.).gb-.5;
    float dust=textureLod(grain,field*9.6+whorl*.002,0.).b-.5;
    float lane=latitude+.083*basin.r+.031*whorl.y+.014*dust;
    // Broken, branching dust lanes and cool knots around the warmer core.
    vec2 fine=textureLod(grain,spin*field*29.+whorl*.013,0.).rb-.5;
    float spur=lane+.049+.07*basin.g+.024*whorl.x+.012*fine.r;
    float width=clamp(1.+1.2*basin.y+.84*whorl.r,.43,1.65);
    float split=(1.-.79*exp(-1330.*lane*lane/width))*(1.-.55*exp(-6300.*spur*spur));
    float clouds=clamp(.56+.55*basin.g+.38*whorl.x+.3*dust,.05,1.);
    float band=(.24*exp(-29.*lane*lane)+.76*exp(-109.*lane*lane))*split;
    float core=smoothstep(.29,.87,clouds+.25*whorl.y+.19*fine.g);
    vec3 tint=mix(vec3(.016,.038,.098),vec3(.068,.054,.105),core);
    tint=mix(tint,vec3(.114,.071,.048),core*smoothstep(-.11,.29,basin.r+.4*dust));
    float knots=smoothstep(.15,.45,fine.y+.49*dust+.42*whorl.y);
    tint+=vec3(.034,.016,.032)*knots;
    // Resolve a pale core and mottled dust lanes without brightening the horizon.
    float filaments=clamp(.89+.88*whorl.y+.63*dust+.53*fine.x,.27,1.68);
    // Warm central bulge behind the rift, fading to bluer outer arms.
    float windowLight=smoothstep(.03,.22,alt)*(1.-smoothstep(.30,.44,abs(latitude)));
    windowLight*=smoothstep(.028,.23,r+.08*(1.-phaseGlow));
    float gas=exp(-44.*lane*lane)*bulge*split;
    float dustLight=smoothstep(.37,.83,clouds+.36*fine.x);
    vec3 coreLight=vec3(.069,.045,.023)*gas*(.25+.75*dustLight);
    vec3 armLight=mix(tint*vec3(.65,.87,1.09),tint,bulge);
    float grains=textureLod(grain,field*96.+fine*.003,clamp(log2(pixel*1200.),0.,3.)).g;
    float starscape=.88+.36*grains*grains;
    dark+=windowLight*(coreLight+armLight*band*clouds*(1.35+1.02*bulge))*filaments*starscape;
   }
   for(int i=0;i<4;i++){
    if(meteors[i].w>0.){
     vec3 head=normalize(meteors[i].xyz);
     vec3 line=normalize(meteors[i].xyz-trails[i])-head;
     float f=clamp(dot(dir-head,line)/max(dot(line,line),.000001),0.,1.);
     float d=length(dir-normalize(head+line*f));
     float tail=1.-f;
     float age=meteors[i].w;
     float ignition=smoothstep(0.,.14,age);
     float burn=ignition*(1.-smoothstep(.54,.75,age));
     float flare=1.+.85*exp(-430.*(age-.54)*(age-.54));
     float train=ignition*(1.-smoothstep(.58,1.,age));
     float width=.00014+.00043*tail;
     float feather=width+.56*pixel;
     float streak=exp(-d*d/(feather*feather))*width/feather;
     float spark=length(dir-head);
     vec3 trailTint=mix(vec3(.31,.56,.95),vec3(1.,.94,.77),tail*burn);
     dark+=trailTint*(1.45*streak+.04*exp(-415.*d))*tail*train*(.32+.68*burn*tail);
     dark+=vec3(1.,.93,.83)*burn*flare*(1.16*exp(-spark/(.00086+.29*pixel))+.061*exp(-190.*spark));
    }
   }
   if(aurora>.001&&dir.z<0.){
    // Two curtains at different distances. Folds travel along the
    // lower rim while the vertical rays drift more slowly above it.
    float time=weatherTime*.14;
    float bearing=atan(dir.x,-dir.z);
    vec3 curtains=vec3(0.);
    for(int layer=0;layer<2;layer++){
     float far=float(layer);
     float u=bearing+far*.76+alt*(.14-.23*far);
     float fold=sin(u*4.7+time*.53)+.36*sin(11.*u-time*.82);
     float arc=u+.087*fold+.021*sin(u*18.+time);
     vec2 ripple=texture2D(grain,vec2(arc*.057+time*.0016,.34+far*.27)).rg-.5;
     float edge=.184-.065*far+.058*fold+.024*sin(arc*17.-time)+.031*ripple.x;
     float h=alt-edge;
     float rayUV=arc+.035*h*fold+.018*ripple.y;
     vec2 strands=texture2D(grain,vec2(.31*rayUV+.003*time,.21+.006*h+far*.31)).rg;
     float silk=texture2D(grain,vec2(rayUV*.93-time*.006,.57+far*.15)).b;
     float ray=.25+.46*strands.x+.29*silk;
     float activity=smoothstep(.09,.86,.49+.54*ripple.y+.31*sin(arc*7.+time));
     float height=.078+.15*activity+.075*strands.y;
     float curtain=smoothstep(-.024,.008,h)*exp(-max(0.,h)*2.1/height);
     float seam=exp(-abs(h)*85.);
     vec3 tint=mix(vec3(.013,.46,.21),vec3(.043,.23,.31),smoothstep(.005,.092,h));
     tint=mix(tint,vec3(.32,.055,.29),smoothstep(.069,.22,h));
     curtains+=(tint*curtain*ray+vec3(.031,.096,.051)*seam)*(.14+.89*activity)*(1.-.48*far);
    }
    dark+=curtains*aurora*(.52+.48*smoothstep(.02,.13,r))*smoothstep(0.,.79,-dir.z)*smoothstep(.019,.11,alt);
   }
   // Diffuse harbour glow stays low over the settlements.
   vec2 coastDir=normalize(dir.xz+vec2(.00001));
   vec2 town=vec2(-4490.,11950.)-cameraPosition.xz;
   float glowTown=pow(max(0.,dot(coastDir,normalize(town+.01))),10.)*(1.-smoothstep(3000.,11800.,length(town)));
   dark+=vec3(.053,.021,.005)*glowTown*exp(-alt*11.);
   // A distant aircraft beacon moves continuously across the sky.
   float flight=weatherTime*.011+skyPlan.x*6.;
   vec3 plane=normalize(vec3(sin(flight),.215+.043*cos(flight*4.),-cos(flight)));
   float signal=pow(max(0.,cos(4.1*weatherTime)),22.);
   dark+=vec3(1.,.21,.064)*(.07+.57*signal)*exp(-length(dir-plane)/max(.00041,pixel*.65));
   float cirrus=smoothstep(.47,.74,.37*mass+.43*veil+.2*wisps+.06*lace)*smoothstep(.012,.14,alt);
   float fringe=smoothstep(.047,.19,alt)*(1.-smoothstep(.22,.41,alt));
   dark+=vec3(.005,.011,.02)*fringe*(.27+.73*curls);
   dark+=vec3(.008,.015,.024)*fringe*cirrus*(.29+.71*phaseGlow);
   dark+=vec3(.008,.015,.032)*phaseGlow*exp(-7.*r)*smoothstep(.028,.13,alt);
   float silver=4.*cirrus*(1.-cirrus)*exp(-5.4*r);
   dark*=1.-.39*cirrus*smoothstep(.03,.16,r);
   dark+=phaseGlow*vec3(.016,.025,.042)*wisps*cirrus*exp(-2.9*r)*smoothstep(.015,.17,alt);
   dark+=vec3(.42,.64,1.)*(.03*silver+.004*cirrus)*smoothstep(.026,.09,r)*smoothstep(.01,.12,alt);
   // Anchor lunar north to the sky, independent of orbit, zoom and roll.
   // Composite the opaque disc over stars and halo to retain contrast.
   float radius=.0215;
   float aa=max(.00001,.62*fwidth(r));
   if(r<radius+aa){
    vec3 north=cross(east,lightDir);
    vec2 face=vec2(dot(dir,east),dot(dir,north))/radius;
    face=mat2(.966,.259,-.259,.966)*face;
    float z=sqrt(max(0.,1.-dot(face,face)));
    vec2 mapUV=.5+vec2(atan(face.x,z)*.159155,asin(clamp(face.y,-1.,1.))*.31831);
    float lod=max(.5,log2(max(1.,aa*205./radius))+.16);
    vec3 rock=textureLod(lunarMap,mapUV,lod).rgb;
    float relief=clamp(.76+(dot(rock,vec3(.25,.65,.10))-.49)*1.18,.48,.94);
    float limb=.81+.19*z;
    // Side light picks out relief along the terminator. Filter it out
    // when the lunar disc is only a few pixels across.
    vec2 stepUV=vec2(.0028,0.)*sign(sin(skyPlan.w));
    float ridge=rock.g-textureLod(lunarMap,mapUV+stepUV,lod).g;
    float lit=face.x*sin(skyPlan.w)+z*cos(skyPlan.w);
    float grazing=(1.-smoothstep(.0,.48,abs(lit)))*abs(sin(skyPlan.w));
    relief=clamp(relief+ridge*grazing*1.7,.34,1.);
    limb*=.69+.31*smoothstep(.0,.51,lit);
    vec3 moon=mix(vec3(.69,.78,.93),vec3(1.,.975,.895),relief)*relief*limb;
    float terminator=max(.026,aa/radius);
    lit+=.048*ridge*grazing;
    vec3 earthshine=dark*.82+vec3(.009,.016,.026)*relief*(.77+.23*z);
    moon=mix(earthshine,moon,smoothstep(-terminator,terminator,lit));
    dark=mix(dark,moon,1.-smoothstep(radius-aa,radius+aa,r));
   }
   color=mix(color,dark,night);
  }
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
 }`
}))
sky.frustumCulled=false;sky.renderOrder=5
if(R)S.add(sky)

// Scatter points in solid angle rather than a latitude/longitude grid.
// Keep a private seed so the sky cannot change the voyage random sequence.
function nightStars(){
 let seed=70921
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const positions=[],traits=[]
 function add(p,scale){
  if(p.y<.018)return
  positions.push(p.x,p.y,p.z)
  const hue=random()
  traits.push(scale*(.105+.895*random()**4),hue<.14?-1:hue<.56?1:0,random()*2*PI)
 }
 for(let i=0;i<4800;i++){
  const a=random()*2*PI,y=random(),r=Math.sqrt(1-y*y)
  add(new V(r*cos(a),y,r*sin(a)),1)
 }
 const along=new V(0,1,0).cross(galacticPole).normalize()
 const up=galacticPole.clone().cross(along)
 for(let i=0;i<98;i++){
  const a=random()*PI,spread=.007+.089*random()**2
  const center=along.clone().multiplyScalar(cos(a)).addScaledVector(up,sin(a))
   .addScaledVector(galacticPole,(random()-.5)*.34).normalize()
  const across=center.clone().cross(galacticPole)
  for(let j=0;j<22;j++){
   const b=random()*2*PI,r=spread*random()**.68
   add(center.clone().addScaledVector(across,r*cos(b)).addScaledVector(galacticPole,r*sin(b)).normalize(),.59+.22*(1-r/spread))
  }
 }
 const g=new T.BufferGeometry()
 // A few brighter points in the low northern sky, fixed in world space.
 for(const [x,y,brightness] of [[.329,.155,.68],[.413,.131,.52],[.393,.184,.39],[.298,.104,.79],[.342,.087,.57]]){
  const p=new V(x,y,-1).normalize()
  positions.push(p.x,p.y,p.z);traits.push(brightness,0,random()*2*PI)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('traits',new T.Float32BufferAttribute(traits,3))
 const mat=new T.ShaderMaterial({
  uniforms:{...weather,resolution:{value:1},starExposure:{value:1}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`attribute vec3 traits;
   uniform vec3 lightDir;
   uniform float weatherTime,night,resolution,starExposure;
   varying vec3 tint;
   varying float power,bright;
   void main(){
    vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=p.xyww;
    bright=traits.x;
    gl_PointSize=(2.7+4.7*bright)*resolution;
    float moon=smoothstep(.023,.051,length(position-lightDir));
    float air=smoothstep(.018,.144,position.y);
    float phase=traits.z+weatherTime*(1.7+.32*traits.z);
    float scintillation=.67*sin(phase)+.33*sin(phase*2.37+traits.z);
    float amplitude=.17+.18*bright+.15*(1.-smoothstep(.08,.55,position.y));
    float flicker=1.+amplitude*scintillation;
    power=starExposure*night*moon*air*flicker*(.18+.91*bright);
    tint=mix(vec3(1.,.97,.91),traits.y<0.?vec3(1.,.73,.49):vec3(.64,.81,1.),abs(traits.y));
   }`,
  fragmentShader:`varying vec3 tint;
   varying float power,bright;
   void main(){
    vec2 q=gl_PointCoord-.5;
    float d=dot(q,q);
    float light=exp(-d*49.)+.19*bright*exp(-d*12.);
    float rays=exp(-45.*min(abs(q.x),abs(q.y)))*exp(-d*9.);
    light+=.23*rays*smoothstep(.72,1.,bright);
    gl_FragColor=vec4(tint,power*light);
   }`
 })
 const field=new T.Points(g,mat)
 field.frustumCulled=false;field.renderOrder=-5;field.visible=false
 const viewport=new T.Vector4()
 field.onBeforeRender=renderer=>{
  renderer.getCurrentViewport(viewport)
  // In portrait the saved frame occupies only a fraction of the screen.
  // The viewfinder blends in linear space, making faint stars look brighter.
  const photo=photoOrbit?.ready&&renderer.getRenderTarget()===optics?.target
  const height=photo?viewport.w/optics.lens.uniforms.cropScale.value.y:viewport.w
  mat.uniforms.resolution.value=photo?max(.72,min(1.72,height/735)):max(.92,min(2.4,height/715))
  // Sub-pixel stars in the reduced water pass otherwise expand into
  // broad smears after the wave distortion and reflection upscaling.
  const reflected=renderer.getRenderTarget()===reflection
  if(reflected)mat.uniforms.resolution.value*=.64
  mat.uniforms.starExposure.value=reflected ? .21 : photo ? .34 : 1.12
 }
 S.add(field)
 return field
}
const stars=R?nightStars():null

// Depth-tested rain streaks surround the view. The mirrored water pass
// excludes them so streaks are never reflected into the sky.
function makeRain(){
 // One quad per drop, one shared draw. Seed once so a shutter press
 // and a change in drawing-buffer resolution preserve the same shower.
 const geo=new T.InstancedBufferGeometry()
 geo.setIndex([0,1,2,0,2,3])
 geo.setAttribute('position',new T.Float32BufferAttribute([
  -.5,-.5,0, .5,-.5,0, .5,.5,0, -.5,.5,0
 ],3))
 let seed=219
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const samples=Float32Array.from({length:1800*4},random)
 geo.setAttribute('drop',new T.InstancedBufferAttribute(samples,4))
 geo.instanceCount=samples.length/4
 const material=new T.ShaderMaterial({uniforms:{...weather,rainFrame:{value:0}},transparent:true,depthWrite:false,
  vertexShader:`uniform float rainfall,breeze,rainFrame,sheetLight; uniform vec2 gustDir,rainTravel;
   attribute vec4 drop;
   varying vec2 trail;
   varying float strength;
   void main(){
    float farDrop=drop.z;
    float depth=10.+farDrop*205.;
    vec3 velocity=mat3(viewMatrix)*vec3(gustDir.x*breeze*.56,-1.,gustDir.y*breeze*.56);
    vec2 flow=vec2(velocity.x,min(-.42,velocity.y));
    // Work in units of frame height. Travel and exposure use the
    // same axes even in portrait or with a narrow telephoto crop.
    float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
    float height=2./projectionMatrix[1][1];
    if(rainFrame>0.){height=rainFrame;aspect=1.5;}
    float scale=clamp(sqrt(aspect),.68,1.38);
    vec2 extent=vec2(aspect,1.)+.18*scale;
    float nearDrop=1.-farDrop;
    float rate=(.29+.97*nearDrop*nearDrop)*(.77+.49*drop.w)*scale;
    vec2 centre=(fract(drop.xy+rainTravel*rate/extent)-.5)*extent;
    vec2 side=normalize(vec2(flow.y,-flow.x));
    float lengthScale=rate*(.013+.024*drop.w);
    float soft=nearDrop*nearDrop*nearDrop;
    float width=(.00165+.0012*drop.w+.0036*soft)*scale;
    trail=vec2(2.*position.x,position.y+.5);
    vec2 offset=side*position.x*width+flow*position.y*lengthScale;
    gl_Position=projectionMatrix*vec4((centre+offset)*height*depth,-depth,1.);
    strength=rainfall*(.12+.15*nearDrop)*(.52+.74*drop.w)*(1.-.54*soft);
    strength*=1.18+.48*sheetLight;
   }`,
  fragmentShader:`varying vec2 trail;varying float strength;
   #ifdef PHOTO_RAIN
    uniform highp sampler2D depthMap;
    uniform vec2 outputSize;
   #endif
   void main(){
    #ifdef PHOTO_RAIN
     if(gl_FragCoord.z>texture2D(depthMap,gl_FragCoord.xy/outputSize).r)discard;
    #endif
    float along=trail.y;
    float taper=mix(.48,1.,along);
    float across=trail.x/taper;
    float pixel=fwidth(trail.x);
    float core=exp(-3.7*across*across/(1.+.18*pixel*pixel));
    float ends=smoothstep(0.,.59,along)*(1.-smoothstep(.72,1.,along));
    float fade=core*(1.-smoothstep(.68,1.,abs(trail.x)))*ends;
    gl_FragColor=vec4(.76,.85,.92,strength*fade);
   }`
 })
 const field=new T.Mesh(geo,material)
 field.frustumCulled=false;field.renderOrder=9
 return field
}
const rainField=makeRain()
const dropVelocity=new V(),rainRotation=new T.Matrix3()
if(R)S.add(rainField)
// else $('forecast').hidden=true


// Island tops are expanded for per-face attributes. Recover their shared
// lighting from the original island indices without welding in the cliffs.
function shadeIslandTops(geometry,islands){
 const {normal,color,position}=geometry.attributes
 const n=new V(),tint=new T.Color(),sand=new T.Color(0xb8aa85),dry=new T.Color(0x819052)
 const moss=new T.Color(0x497547),pine=new T.Color(0x305d49)
 let start=0
 for(const [vertices,faces] of islands){
  const sums=new Float32Array(vertices.length*3)
  let offset=start
  for(const face of faces){
   n.fromBufferAttribute(normal,offset)
   for(const id of face){
    sums[3*id]+=n.x;sums[3*id+1]+=n.y;sums[3*id+2]+=n.z
   }
   offset+=3
  }
  for(const [a,b,c] of faces)for(const id of [a,c,b]){
   const i=start++,y=position.getY(i)
   n.fromArray(sums,3*id).normalize()
   if(n.lengthSq())normal.setXYZ(i,n.x,n.y,n.z)
   tint.copy(sand).lerp(dry,smooth(6,23,y)).lerp(moss,smooth(19,61,y)).lerp(pine,smooth(213,345,y))
   color.setXYZ(i,.93*tint.r,.93*tint.g,.93*tint.b)
  }
 }
}
geo.computeVertexNormals()
shadeIslandTops(geo,terrainTopology)
terrainTopology.length=0
{
 const attr=geo.attributes.normal,n=new V(),rim=new V()
 // Each strip has two triangles per tier. Keep some fractured relief
 // between the joined edges and taper it toward each shared corner.
 const right=[0,1,1,0,1,0],lower=[0,0,1,0,1,1]
 for(const [start,cuts,stride,a,b] of wallRuns){
  for(let j=0;j<cuts*stride;j++){
   const f=(Math.floor(j/stride)+right[j%6])/cuts
   rim.lerpVectors(a,b,f).normalize()
   if(!rim.lengthSq())continue
   n.fromBufferAttribute(attr,start+j)
   const tier=Math.floor(j%stride/6)+lower[j%6]
   let relief=.92*f*(1-f)
   if(stride===42){
    const reach=f===0?a.reach:f===1?b.reach:1
    if(tier===3)turfMask[start+j]-=.48*reach
    // The lip can catch light, but neighbouring strips must share
    // a horizontal normal at the corners to avoid bright vertical seams.
    if(f===0||f===1)n.set(rim.x,n.y,rim.z).normalize()
    relief=(tier===2||tier===3 ? .48 : .23)*reach
   }
   n.lerp(rim,1-relief).normalize()
   attr.setXYZ(start+j,n.x,n.y,n.z)
  }
 }
 rimNormals.clear();wallRuns.length=0
}
// Bake a soft canopy mask in world space so shade follows the slopes.
const shadeSize=4096
const shade=R?new Uint8Array(shadeSize*shadeSize):null
const canopy=R?new T.DataTexture(shade,shadeSize,shadeSize,T.RedFormat):null
if(R){
 canopy.magFilter=T.LinearFilter;canopy.minFilter=T.LinearMipmapLinearFilter
 canopy.generateMipmaps=canopy.needsUpdate=true
}
function shadeGround(a,c,h,footprint=0){
 let u=(a+h*.05)/16+2048,v=(c-h*.03)/16+2048,r=footprint||h*.02+.55
 for(let j=Math.floor(v-r);j<v+r;j++)for(let i=Math.floor(u-r);i<u+r;i++){
  let dark=1-((i+.5-u)**2+(j+.5-v)**2)/(r*r)
  if(dark>0){
   let k=j*shadeSize+i
   shade[k]=max(shade[k],dark*(footprint?154:184))
  }
 }
}
// Shared by the forest and the land so the base of a tree stays in
// the same pocket of mist as the slope it grows on.
const ridgeAirGLSL=stormAirGLSL+`
 // A little more transmission up high keeps successive forest ridges
 // distinct while low-lying drizzle still fills the channels.
 float stormDepth(float height,float rain){
  return 1.-rain*(.12+.17*smoothstep(25.,245.,height));
 }
 uniform float enhanced;
 // One world-space mist field shared by foliage and terrain.
 float driftAir(vec3 p,float range,float clock,float mist,float rain,float night){
  vec2 uv=p.xz*.0021+clock*vec2(-.017,.008);
  float roll=sin(uv.x+.82*sin(uv.y))+cos(uv.y*1.7+uv.x*.62);
  float low=1.-smoothstep(8.,90.+roll*24.,p.y);
  return enhanced*(.042+.31*mist+.14*rain)*(1.-night)*low*
   smoothstep(290.,1600.,range)*smoothstep(-1.26,1.47,roll);
 }
 float valleyAir(vec3 p,float range,float mist){
  if(mist<.001)return 0.;
  return mist*(1.-smoothstep(15.,172.,p.y))*smoothstep(160.,920.,range)
   *(.59+.22*sin(p.x*.0028+p.z*.005)+.19*cos(p.z*.0039-p.x*.001));
 }
 vec3 ridgeAir(vec3 rgb,float range,float night,float valley){
  float veil=smoothstep(850.,8400.,range)*(1.-night);
  return mix(rgb,vec3(.22,.32,.42),veil*(.19+.094*enhanced))+vec3(.12,.165,.19)*valley;
 }
`
// Both rock batches use world-space mineral bands. Fade detail narrower
// than a pixel and reuse the channels already sampled for mottling.
const graniteGLSL=`
 // Blend cliff faces at close range. The footprint also admits telephoto
 // views without paying for three projections over distant islands.
 vec3 stoneGrain(sampler2D source,vec3 p,vec2 uv,float scale){
  vec3 dx=dFdx(p),dy=dFdy(p);
  float span=max(dot(dx,dx),dot(dy,dy));
  vec3 singleFace=texture2D(source,uv*scale).rgb;
  if(span>16.)return singleFace;
  vec3 w=abs(normalize(cross(dx,dy)));
  w*=w;w*=w;w/=max(.001,w.x+w.y+w.z);
  vec3 q=p*(scale/256.);
  mat2 r=mat2(.94,.34,-.34,.94);
  float lod=max(0.,.5*log2(max(.00001,span*scale*scale)));
  vec3 blended=textureLod(source,r*q.zy,lod).rgb*w.x+textureLod(source,r*q.xz,lod).rgb*w.y+textureLod(source,r*q.xy,lod).rgb*w.z;
  return mix(blended,singleFace,smoothstep(5.,16.,span));
 }
 vec3 rockRelief(vec3 stone,vec3 p,vec3 chips,vec3 light,float rain){
  vec3 dx=dFdx(p),dy=dFdy(p);
  float span=max(dot(dx,dx),dot(dy,dy));
  if(span>=16.)return stone;
  vec3 n=normalize(cross(dx,dy));
  float joint=dot(p,vec3(.059,.172,-.043))+.58*sin(p.x*.096+p.z*.035)+.26*chips.g+.43*sin(.071*p.y+.05*p.z);
  float line=abs(sin(joint));
  float fissure=1.-smoothstep(.018,.105+fwidth(joint),line);
  // Cross joints interrupt the bedding at oblique angles. Quartz follows
  // one lip of the break, with darker moss in the sheltered recess.
  float fault=dot(p,vec3(.135,-.041,.094))+.78*sin(joint*.56)+.52*chips.b;
  float width=fwidth(fault);
  float crack=(1.-smoothstep(.014,.059+width,abs(sin(fault))))*(1.-smoothstep(.11,.52,width));
  float vein=(1.-smoothstep(.012,.074+width,abs(sin(fault+.14))))*smoothstep(.38,.74,chips.g);
  float height=.135*chips.g+.06*chips.b-.34*fissure-.21*crack+.07*vein;
  vec3 grad=cross(dy,n)*dFdx(height)+cross(n,dx)*dFdy(height);
  vec3 rough=normalize(n-grad/max(.0001,length(cross(dx,dy))));
  float lightShift=dot(rough-n,light);
  float damp=max(rain*.76,1.-smoothstep(2.,8.,p.y+chips.b*2.));
  float lichen=smoothstep(.56,.86,chips.r+.19*fissure)*smoothstep(6.,14.,p.y);
  vec3 surface=mix(stone,vec3(.22,.244,.106),.33*lichen);
  surface=mix(surface,vec3(.48,.43,.36),.29*vein);
  surface=mix(surface,vec3(.065,.095,.027),crack*smoothstep(3.,14.,p.y)*smoothstep(.34,.75,chips.r));
  surface*=max(.19,1.-.31*crack-.39*fissure*smoothstep(.19,.62,chips.b)+.51*lightShift-.16*damp);
  surface+=vec3(.12,.14,.16)*damp*pow(max(0.,dot(reflect(normalize(p-cameraPosition),rough),light)),14.);
  return mix(stone,surface,1.-smoothstep(2.,16.,span));
 }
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
  float shells=smoothstep(.41,.64,patchiness)*smoothstep(.39,.68,chips.b)*(1.-smoothstep(1.2,3.9,height));
  stone=mix(stone,vec3(.014,.019,.032)+chips.g*.041,.87*shells);
  barnacles*=.45+smoothstep(.36,.69,chips.g);
  float branch=abs(sin(p.x*.66+p.z*.43-p.y*.67+patchiness*3.));
  stone*=1.-.46*(1.-smoothstep(.025,.11,branch))*(1.-smoothstep(.1,.56,fwidth(branch)));
  float mussels=smoothstep(.49,.67,patchiness+.22*(chips.g-.5))*(1.-smoothstep(1.,3.4,height));
  stone=mix(stone,vec3(.022,.027,.044)+vec3(.058,.076,.087)*pow(chips.b,4.),mussels*.88);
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
  return base*mineral*(1.-.29*mica*detail)+vec3(.081,.077,.069)*(.54*vein+quartz*detail);
 }
`
const movingAir=R?airLayers():null
// The same incoming fronts drive foam on the water and run-up on land.
const swashGLSL=`
 float swashPhase(vec2 q,float clock){
  return clock*1.34+dot(q,vec2(.013,-.009))+.73*sin(dot(q,vec2(.021,.037))-.31*clock);
 }
 float wetEdge(vec3 site,float clock,float wind,float noise){
  float front=swashPhase(site.xz,clock);
  float flood=smoothstep(-.64,.96,sin(front));
  float limit=1.2+(.9+2.6*wind)*(.52*flood+.48*(.5+.5*sin(front-.88)));
  return 1.-smoothstep(limit-.9,limit+1.5,site.y+1.3*(noise-.5));
 }
`
const ground=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
ground.onBeforeCompile=shader=>{
 shader.uniforms.enhanced=enhanced
 shader.uniforms.grain={value:grain}
 shader.uniforms.canopy={value:canopy};shader.uniforms.villageMap=weather.villageMap
 shader.uniforms.skyClock=weather.weatherTime;shader.uniforms.skyNight=weather.night;shader.uniforms.surfWind=weather.breeze;shader.uniforms.skyDusk=weather.dusk;shader.uniforms.skyLight=weather.lightDir
 shader.uniforms.shoreHaze=weather.haze;shader.uniforms.skyRain=weather.rainfall;shader.uniforms.skyMist=weather.mistLevel
 shader.vertexShader='attribute vec2 habitat; varying vec2 climate; attribute float shoreType,village; varying float category,localGrass; varying vec3 site;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n site=(modelMatrix*vec4(position,1.)).xyz;category=shoreType;localGrass=village;climate=habitat;')
 shader.fragmentShader=ridgeAirGLSL+'uniform vec3 shoreHaze;uniform float skyRain,skyMist;varying vec2 climate;\n'+shader.fragmentShader
 shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
  #ifdef USE_FOG
   float depth=vFogDepth*fogDensity*stormDepth(site.y,skyRain);
   float elevation=(site.y-cameraPosition.y)/max(rangeToEye,1.);
   vec3 fogTone=linearToOutputTexel(vec4(stormAir(shoreHaze,elevation,skyRain),1.)).rgb;
   gl_FragColor.rgb=mix(fogTone,gl_FragColor.rgb,exp(-depth*depth));
  #endif
 `)
 shader.fragmentShader=cloudField+graniteGLSL+swashGLSL+'uniform float skyClock,skyNight,surfWind,skyDusk;uniform vec3 skyLight;uniform sampler2D grain,canopy,villageMap; varying float category,localGrass; varying vec3 site;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 // Cross the vertical grain at different angles for each octave so
 // a corner cannot switch the entire rock pattern to another axis.
 vec3 facet=normalize(cross(dFdx(site),dFdy(site)));
 vec2 uvRock=stoneUV(site);
 bool steep=localGrass<0.||abs(facet.y)<.5;
 vec2 coarse=steep?vec2(site.x+.57*site.z,site.y-.21*site.z)/256.:uvRock;
 vec2 middle=steep?vec2(site.z-.69*site.x,site.y+.32*site.x)/256.:uvRock;
 vec3 block=texture2D(grain,coarse*.1).rgb;
 vec3 grit=texture2D(grain,middle*.38).rgb;
 float rock=block.r*.5+grit.g*.3+texture2D(grain,uvRock).b*.2;
 float patchiness=texture2D(grain,site.xz/16500.).r-.5;
 float kind=category+.21*patchiness+.12*(rock-.5);
 float sand=smoothstep(.57,.84,kind);
 float gravel=smoothstep(.21,.54,kind);
 float strata=site.y*.36+dot(site.xz,vec2(.038,.016))+1.42*rock+patchiness*3.+.81*sin(dot(site,vec3(.044,.062,-.052)));
 float seam=smoothstep(.53,.99,sin(strata))*(1.-smoothstep(.42,2.6,fwidth(strata)));
 vec3 chips=stoneGrain(grain,site,uvRock,3.6);
 float fleck=chips.r;
 // Cool slate, warm weathered exposures and pale mineral inclusions.
 // Vary the mineral palette at a larger scale than the surface grain.
 vec3 geology=texture2D(grain,coarse*.017+middle*.006).rgb;
 float warm=smoothstep(.33,.81,geology.r+.24*(block.b-.5));
 vec3 bed=mix(vec3(.106,.142,.184),vec3(.256,.184,.119),warm);
 vec3 stone=bed*(.42+1.16*smoothstep(.18,.84,rock));
 float inclusion=smoothstep(.61,.85,.52*block.g+.32*grit.r+.16*geology.b);
 stone=mix(stone,vec3(.45,.435,.403),inclusion*.63);
 // Irregular intersecting joints with a recessed core and a chipped lip.
 // Fade subpixel fractures before they can shimmer in the distance.
 float cut=sin(dot(site,vec3(.104,.039,-.086))+1.8*geology.g+.52*block.b+.16*grit.b+.075*chips.g);
 float fracture=abs(cut),band=fwidth(cut);
 float resolved=(1.-smoothstep(.08,.42,band))*smoothstep(.32,.7,block.g+.31*(geology.g-.5));
 float groove=1.-smoothstep(.008,.035+band*.42,fracture);
 float edge=1.-smoothstep(.012,.047,abs(cut-.055));
 stone*=1.+resolved*(.23*edge-.64*groove);
 stone*=1.-.33*smoothstep(.09,.76,-facet.y);
 stone*=1.+min(0.,localGrass+1.)*(.7+.56*grit.g);
 stone=granite(stone,site,chips,rock)*(1.-.115*seam+.28*(fleck-.5));
 float mossCover=smoothstep(.55,.79,.44*block.g+.36*geology.b+.20*grit.b-.21*patchiness);
 stone=mix(stone,vec3(.102,.134,.047)*(.67+.56*rock),mossCover*(.34+.47*max(0.,facet.y)));
 stone=tideline(stone,site,chips,rock);
 stone=rockRelief(stone,site,chips,skyLight,skyRain);
 vec3 shingle=mix(vec3(.105,.102,.09),vec3(.49,.45,.36),rock*.54+.46*fleck);
 vec3 beach=mix(vec3(.52,.38,.21),vec3(.94,.81,.55),.54*rock+.43*patchiness+.21+.06*sin(site.y*1.5+rock*4.));
 vec3 coastColor=mix(mix(stone,shingle,gravel),beach,sand);
 float wet=1.-smoothstep(1.,5.5,site.y+2.6*(rock-.5));
 if(site.y<8.){
  float swash=wetEdge(site,skyClock,surfWind,rock)*(1.-sand);
  coastColor*=1.-wet*.26-.32*swash;
  vec3 reflectedSky=reflect(normalize(site-cameraPosition),facet);
  float sheen=.026+.09*max(reflectedSky.y,0.)+.38*pow(max(dot(reflectedSky,skyLight),0.),12.);
  coastColor+=mix(vec3(.67,.87,1.),vec3(1.,.64,.39),skyDusk)*sheen*swash*(.34+chips.r)*(1.-.71*sand);
 }
 // Broken ribbons of shingle and wrack follow the high-water mark.
 // Work in world space to carry the line across triangle boundaries.
 if(gravel>.01 && site.y<21. && enhanced>.5){
  vec2 strand=(site.xz+site.y*vec2(.37,-.69))/256.;
  vec3 shoal=texture2D(grain,strand*.047+.002*block.gb).rgb;
  vec3 shell=texture2D(grain,strand*1.54).rgb;
  float level=site.y+2.3*(shoal.r-.5)+.83*(grit.b-.5)+.41*(shell.r-.5);
  float damp=1.-smoothstep(2.2,6.3,level);
  float ridge=(1.-smoothstep(.21,1.68,abs(level-4.7-2.2*block.g)))*smoothstep(.24,.69,shoal.g);
  float stones=smoothstep(.38,.71,shoal.g*.52+grit.r*.29+shell.g*.19+.26*ridge);
  float washed=sin(4.7*level+2.1*grit.b);
  vec3 gravelBed=mix(vec3(.088,.08,.066),vec3(.46,.42,.36),shell.g);
  gravelBed*=.66+.52*chips.b+.24*block.g;
  float scatter=stones*mix(1.,.76,sand)*(.31+.69*smoothstep(.3,2.6,level));
  float wrackLine=ridge*smoothstep(.35,.73,shoal.b*.65+.35*shell.r);
  vec3 strandColor=mix(coastColor,gravelBed,scatter);
  strandColor=mix(strandColor,vec3(.096,.069,.032)*(.57+.73*chips.g),wrackLine*.78);
  strandColor*=1.-.3*damp+.057*washed*(1.-stones)+.23*(grit.r-.5);
  coastColor=mix(coastColor,strandColor,gravel*(1.-smoothstep(11.,21.,site.y)));
 }
 float top=mix(34.,17.,gravel)+sand*5.+10.*patchiness;
 float slope=localGrass<0.?abs(facet.y):abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y);
 // Damp recesses and weathered lips interrupt long faces below the trees.
 float ledge=site.y+.16*site.x-.087*site.z+4.8*geology.b+2.6*block.g+.58*grit.r;
 float lip=sin(.68*ledge);
 float splitRock=(1.-slope)*(1.-sand)*smoothstep(2.,10.,site.y)*(1.-smoothstep(.4,3.,fwidth(ledge)));
 coastColor*=1.+splitRock*(.21*lip-.36*smoothstep(.68,.99,-lip))*(.34+.66*block.r);
 float moss=smoothstep(top-10.,top+12.,site.y+11.*(rock-.5))*smoothstep(.08,.62,slope);
 float bedPhase=site.y*.22+site.x*.021-site.z*.01+rock*3.;
 float beds=sin(bedPhase)*(1.-smoothstep(.6,2.8,fwidth(bedPhase)));
 coastColor*=1.+(1.-slope)*(.074*beds-.12*smoothstep(.8,1.,beds))*smoothstep(.24,.65,chips.g);
 vec3 grass=diffuseColor.rgb*(.47+.61*rock+.16*patchiness)*(1.-texture2D(canopy,site.xz/65536.+.5).r);
 // Dry openings, moss under the canopy, granite on steeper ground.
 vec3 floorNoise=texture2D(grain,site.xz*.00019+.002*rock).rgb;
 float canopyShade=texture2D(canopy,site.xz/65536.+.5).r;
 float litter=.5*floorNoise.b+.5*rock+.18*(chips.g-.5)-.31*canopyShade;
 grass=mix(grass,grass*vec3(1.87,1.24,.63),smoothstep(.4,.68,litter));
 float cover=smoothstep(.44,.78,floorNoise.g+.52*canopyShade+.19*(rock-.5));
 grass=mix(grass,vec3(.063,.133,.031)*(.36+rock+.38*chips.g),.69*cover);
 float meadow=(1.-smoothstep(.02,.31,canopyShade))*smoothstep(.43,.74,floorNoise.g+.24*patchiness);
 grass=mix(grass,vec3(.32,.258,.085)*(.42+.88*rock+.34*chips.g),meadow*.77);
 // Moss hummocks, duff and exposed soil vary at a finer scale than
 // the canopy mask. Keep fine contrast out of the distant hills.
 float rangeToEye=length(site-cameraPosition);
 float nearby=1.-smoothstep(300.,1150.,rangeToEye);
 if(nearby>0.){
  vec3 tufts=texture2D(grain,site.xz*.0016+.002*floorNoise.rg).rgb;
  float soil=smoothstep(.48,.74,.55*tufts.r+.45*floorNoise.b+.16*canopyShade);
  grass=mix(grass,vec3(.113,.075,.036)*(.47+.96*chips.g),soil*nearby*.75);
  float humps=smoothstep(.39,.71,.6*tufts.g+.4*rock+.23*canopyShade);
  grass=mix(grass,vec3(.088,.151,.043)*(.48+.81*tufts.b),nearby*humps*.76*(1.-meadow));
  grass*=1.+nearby*(.51*(tufts.r-.5)+.45*(chips.g-.5));
 }
 grass=mix(grass,vec3(.41,.319,.127)*(.42+.82*rock),climate.x*meadow*.76);
 grass*=vec3(.84,.98,.95)+vec3(.31,.03,-.21)*climate.x;
 // Project neighbouring canopy shade into the clearing and let small
 // shafts of sun break through on exposed slopes, muted in rain and fog.
 float canopyCast=texture2D(canopy,(site.xz+skyLight.xz*31.)/65536.+.5).r;
 float direct=(1.-skyNight)*(1.-skyRain)*(1.-skyMist);
 float shaft=smoothstep(.48,.76,.58*floorNoise.g+.42*block.g)*(1.-canopyCast);
 grass*=mix(vec3(1.),vec3(.56,.66,.78),min(1.,canopyShade+.58*canopyCast*direct));
 grass*=1.+vec3(.62,.44,.17)*shaft*direct*(1.-canopyShade);
 float outcrop=smoothstep(.61,.84,.49*floorNoise.r+.35*rock+.84*(1.-slope)+.13*chips.b);
 // Weathered bedrock breaks through dry ground between stands of trees.
 // The same broad folds guide the small group of instanced granite crowns.
 float fold=sin(.026*site.x+.011*site.z)+cos(.039*site.z-.015*site.x);
 float bare=fold+.78*(floorNoise.b-.5)+.53*(rock-.5)+.36*climate.x-.95*canopyShade;
 float exposure=smoothstep(.88,1.49,bare)*smoothstep(18.,36.,site.y)*(1.-localGrass);
 vec3 pavement=stone*vec3(1.11,1.14,1.18)*(.83+.31*floorNoise.r);
 grass=mix(grass,pavement,max(outcrop,exposure));
 float wrack=smoothstep(.51,.76,.58*floorNoise.g+.42*rock+.24*(chips.b-.5));
 coastColor*=1.-.31*sand*wrack*smoothstep(3.,13.,site.y);
 moss=max(moss,smoothstep(13.,27.,site.y+7.*(floorNoise.g-.5))*smoothstep(.15,.65,slope));
 float rimGrowth=smoothstep(.28,.76,.63*block.g+.37*grit.b+.17*(chips.r-.5));
 float rooting=smoothstep(7.,22.,site.y+9.*(block.g-.5))*(1.-sand);
 coastColor=mix(coastColor,vec3(.068,.107,.029)*(.33+rock),rooting*rimGrowth*(1.-slope)*.73);
 vec2 relative=site.xz-vec2(-4490.,11950.);
 vec2 lot=vec2(dot(relative,vec2(.928,.373)),dot(relative,vec2(-.373,.928)));
 float verge=(1.-smoothstep(230.,450.,max(abs(lot.x+40.)-510.,abs(lot.y-680.)-495.)))*smoothstep(7.,10.,site.y);
 vec3 turf=vec3(.085,.165,.045)*(.4+rock)*(1.-texture2D(canopy,site.xz/65536.+.5).r);
 diffuseColor.rgb=mix(mix(coastColor,grass,localGrass<0.?0.:moss),turf,verge);
 diffuseColor.rgb=mix(diffuseColor.rgb,turf*vec3(1.24,.99,.78),.86*max(0.,localGrass)*smoothstep(.55,.9,slope));
 float valley=valleyAir(site,rangeToEye,skyMist)+driftAir(site,rangeToEye,skyClock,skyMist,skyRain,skyNight);
 if(enhanced>.5){
  // Approximate soft directional tree and building shadows with the canopy atlas.
  vec2 drift=skyLight.xz*mix(26.,77.,1.-skyLight.y);
  float shadeNear=texture2D(canopy,(site.xz+drift*.41)/65536.+.5).r;
  float shadeFar=texture2D(canopy,(site.xz+drift)/65536.+.5).r;
  float shadeCast=.63*shadeNear+.37*shadeFar;
  diffuseColor.rgb*=1.-.22*canopyShade-.57*shadeCast*(1.-skyRain*.79)*(1.-skyNight);
  if(nearby>0.){
   float fissure=smoothstep(.71,.98,cos(site.y*.91+rock*4.+.23*site.x-.15*site.z))*(1.-smoothstep(.45,2.,fwidth(site.y)));
   float lichen=smoothstep(.63,.79,.5*chips.b+.32*grit.g+.18*block.r);
   float faceRock=nearby*(1.-sand)*(1.-moss)*smoothstep(2.,9.,site.y);
   diffuseColor.rgb*=1.-faceRock*fissure*(.08+.32*mossCover);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.313,.119)*(.4+.84*rock),lichen*faceRock*.66);
  }
 }
 diffuseColor.rgb*=1.-.35*climate.y-.19*canopyShade;
 diffuseColor.rgb=ridgeAir(diffuseColor.rgb,rangeToEye,skyNight,valley);
 float sunPatch=1.-cloudCover(site.xz,skyClock);
 diffuseColor.rgb+=vec3(.084,.041,.014)*sunPatch*skyDusk*max(0.,dot(inverseTransformDirection(gl_FrontFacing?vNormal:-vNormal,viewMatrix),skyLight))*(1.-climate.y);
 diffuseColor.rgb*=patchLight(1.-sunPatch,skyNight,skyRain,skyMist,skyDusk);
 diffuseColor.rgb+=vec3(.024,.051,.103)*skyNight*max(0.,dot(facet,skyLight))*(1.-canopyShade);
 if(skyNight>.001)diffuseColor.rgb+=skyNight*vec3(.41,.13,.029)*texture2D(villageMap,site.xz/65536.+.5).r;
 diffuseColor.rgb+=skyDusk*sunPatch*smoothstep(94.,280.,site.y)*vec3(.063,.025,.014)*(1.-canopyShade);
 `)
 // Ground relief follows the light. Use world-space derivatives so
 // zooming into a clearing resolves smaller clumps without moving them.
 shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 if(enhanced>.5&&localGrass>=0.){
  vec3 sx=dFdx(site),sy=dFdy(site);
  float footprint=max(length(sx),length(sy));
  vec2 bedUV=mat2(.8,.6,-.6,.8)*site.xz;
  vec3 clumps=texture2D(grain,bedUV/1390.+.004*block.rg).rgb;
  float tuft=smoothstep(.23,.8,.72*clumps.r+.28*grit.b);
  float sandWave=sin(.83*bedUV.x+.19*bedUV.y+4.*block.g+.55*clumps.g);
  float soilRelief=1.72*block.g+.72*tuft+.33*grit.r+.053*chips.b;
  float beachRelief=.53*block.g+.12*grit.g+.052*sandWave+.025*chips.r;
  float rise=mix(soilRelief,beachRelief,sand*(1.-moss));
  vec3 tilt=(cross(sy,facet)*dFdx(rise)+cross(facet,sx)*dFdy(rise))/max(.00001,length(cross(sx,sy)));
  float resolved=(1.-smoothstep(.8,6.,footprint))*(1.-.74*verge);
  normal=normalize(normal-mat3(viewMatrix)*tilt*resolved/max(1.,2.1*length(tilt)));
  diffuseColor.rgb*=1.+resolved*mix(.13,.39,moss)*(tuft-.62);
 }
 `)
}
// Share vertex buffers with the land. Each cliff draw has its own
// conservative bounds, allowing both passes to cull unseen coast.
geo.setDrawRange(0,wallStart)
const terrainMesh=new T.Mesh(geo,ground)
S.add(terrainMesh)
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
 canvas.width=2048*scale;canvas.height=768*scale
 const g=canvas.getContext('2d')
 g.scale(scale,scale)
 g.lineCap='round'
 function stroke(x,y,u,v,width,color){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 // The second row uses a private generator so atlas additions never
 // move houses, landmarks or other scenery seeded by the first row.
 function paintRow(extra,rand){
 g.save()
 if(extra)g.translate(0,384)
 for(let type=0;type<4;type++){
  g.save();g.beginPath();g.rect(type*256+2,2,252,380);g.clip()
  let cx=type*256+128,lean=rand()*26-13
  // Tapered trunks with fissures and short broken lower limbs.
  stroke(cx,384,cx+lean,12,4,'#423930')
  for(let i=0;i<37;i++){
   const f=i/37,y=384-365*f,x=cx+lean*f
   stroke(x,y,x+lean/37,y-11,9-7*f,'#504438')
   stroke(x-2+f,y,x-1+f,y-8,1.4,i%4?'#72614a':'#392f25')
   if(i>2&&i%3===0)stroke(x,y,x+9*sin(i*3.6),y-4,1.6,'#514235')
  }
  stroke(cx-1,384,cx+lean*.61-1,155,2,'#846348')
  // Older Douglas fir, drooping cedar, open shore pine and grand fir.
  let layers=(extra?[23,36,14,33]:[27,39,16,31])[type]
  let bottom=(extra?[283,341,202,312]:[322,355,243,344])[type]
  for(let j=layers;j>=0;j--){
   let f=j/layers,y=10+f*bottom,root=cx+lean*(1-f)
   for(let branch=0;branch<7;branch++){
    let phase=branch*2.4+j*3.7
    let len=(5+99*Math.pow(f,[.71,.54,.55,.86][type]))*(.43+rand()*.66)
    if(type===2)len*=.86+.19*cos(j*2.3)
    if(type===3)len*=1-.28*f*f
    let dx=cos(phase)*len,dy=(rand()-.46)*22+sin(phase)*len*.16+len*(type===1?.26:.08)
    if(extra){
     const spread=[1.14,.95,1.38,1.03][type]*(.85+.19*cos(j*2.73))
     dx*=spread
     if(type===2)dx+=17*(1-f)
     dy+=[-6,12,-14,-4][type]*f
    }
    // Leave gaps between whorls and break the even outline of the tiers.
    dx*=.9+.16*cos(phase*.48+type)+.11*sin(j*1.23+type)
    dy+=sin(phase*1.62)*len*.094
    let light=.5+rand()*.3-.17*cos(phase)-.24*f
    // Thin forked boughs show through breaks in the outer needles.
    if(branch%2===0){
     const fork=root+dx*.72,elbow=y+dy*.72
     stroke(root,y,fork,elbow,2.3,'#423b29')
     stroke(fork,elbow,fork+.33*dx,elbow-6,1.5,'#4d5734')
     for(let q=0;q<5;q++)stroke(fork+q*.06*dx,elbow-q,fork+q*.06*dx+3,elbow-q-4,1.3,'#486143')
    }
    stroke(root,y,root+dx,y+dy,4,'#192f27')
    for(let k=0;k<42;k++){
     let u=rand(),x=root+dx*u,v=y+dy*u
     let l=(.23+rand())*(4+11*(1-u)+len*.083)
     let tone=light*(.55+rand()*.73)
     const colour=extra?[[55,98,67],[67,101,57],[80,105,57],[53,99,81]][type]:[46,96,69]
     g.fillStyle='rgb('+[colour[0]*tone,colour[1]*tone+15,colour[2]*tone+11].map(Math.round).join(',')+')'
     const tip=x+rand()*14-7+dx*.11
     const droop=extra?[.48,.94,-.48,-.65][type]:type===1?.65:type===2?.32:-.75
     g.beginPath();g.moveTo(x-3.4,v+2);g.lineTo(x+3.4,v+3)
     g.lineTo(tip,v+l*droop);g.fill()
     stroke(x,v,tip+dx*.065,v+l*droop*.79,1.25,g.fillStyle)
    }
   }
  }
  g.restore()
 }
 // Branches carry separate sprays of leaves. Work in a local tile
 // so no fine twigs or highlights bleed into neighbouring species.
 for(let type=4;type<8;type++){
  const scrub=extra&&type>=6,oak=extra&&type===5,arbutus=type<6&&!oak,cx=type*256+128
  g.save();g.translate(cx,0);g.beginPath();g.rect(-125,2,250,382);g.clip()
  const sway=(type%2?1:-1)*(scrub?4:(extra?27:11)+rand()*13),crowns=[]
  function limb(x,y,u,v,w){
   const bend=(rand()-.5)*2
   const dx=u-x,dy=v-y
   const curl=arbutus?min(21,Math.hypot(dx,dy)*.21):oak?14:5
   const a=x+dx*.14+curl*bend,b=y+dy*.47
   const c=u-dx*.06-curl*(bend+.45),d=v-dy*.26
   function curve(offset,width,color){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath()
    g.moveTo(x+offset,y)
    g.bezierCurveTo(a+offset,b,c+offset*.7,d,u+offset*.55,v)
    g.stroke()
   }
   curve(0,w,arbutus?'#503e35':'#554535')
   curve(-w*.09,w*.73,arbutus?'#84543d':'#79654b')
   curve(-w*.24,w*.31,arbutus?'#a77652':'#b4a183')
   if(arbutus){
    // Thin patches of exposed bark follow the same curved trunk.
    g.setLineDash([w*.57,w*1.43,w*1.37,w*.72])
    curve(-w*.21,w*.16,'#ba9167')
    curve(w*.14,w*.23,'#684232')
    g.setLineDash([])
   }
  }
  const forkY=scrub?382:oak?318:arbutus?312:268
  limb(0,390,sway,forkY,arbutus?12:9)
  const heights=type===4?[191,128,91,154,124,198]:[169,201,136,86,113,184]
  for(let j=0;j<6;j++){
   const x=(j-2.5)*(scrub?29:26)
   const y=scrub?127+abs(j-2.5)*46+rand()*53:arbutus?heights[j]+rand()*32:84+abs(j-2.5)*34+rand()*53
   const fork=sway+(x-sway)*.61
   const split=arbutus?(j<2?-.52:j<4?.16:.65):0
   limb(sway+split*5,forkY-abs(split)*6,fork,y+47,arbutus?6.7-abs(j-2.5)*1.04:oak?10:5)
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
   const stretch=scrub?3.82:arbutus?1.56:oak?1.28:1.73
   for(let n=0;n<155;n++){
    const angle=rand()*PI*2,d=Math.sqrt(rand())*r
    const spray=1+.14*sin(5*angle+u)+.12*cos(3*angle+v)
    const dx=d*cos(angle)*spray,dy=d*sin(angle)*stretch*spray
    const light=(.64+rand()*.54-.28*dy/r-.12*dx/r)*(1.21-v/494)
    const size=(scrub?4:3.5)+rand()*(scrub?5:4.3)
    const x=u+dx,y=v+dy
    const tone=scrub?(type===6?[57,98,44]:[92,110,48]):arbutus?[72,103,68]:oak?[89,114,62]:[81,121,68]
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
 g.restore()
 }
 paintRow(false,rand)
 let variantSeed=741
 paintRow(true,()=> (variantSeed=variantSeed*16807%2147483647)/2147483647)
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
lots=lots.filter(p=>!nearShore(p,34)&&!onApproach(p[0],p[2]))
// Beyond 2.85 optical depths foliage contributes under 0.2%.
// Both cameras share X/Z, so this conservative test covers both.
// Shoreline landmarks use local +Z towards the water. Keep the real
// terrain edges and clear just the trees and cottages under each site.
// Fictional light stations on existing shore segments. No navigation
// geometry is added or displaced.
const lightSites=[[-4251,10622],[-5714,6957],[-2601,5054],[1606,-781],[2644,-7545]]
const villaSites=[[-3688,11012],[-6766,5361],[2644,798],[1092,-5597],[1669,-6247],[3238,-7429]]
const campSites=[[-6246,4852],[-2723,5149],[1809,-2240],[1244,-7036],[3620,-7776]]
// Surveyed shoreline segments, in sailing order. Reserve the same small
// clearing on return crossings, without modifying any terrain vertices.
const driftSites=[[-5955,5012],[1212,-6339],[2461,7],[3610,-6639]]
const stoneSites=[[-4997,9971],[2320,-2444],[2814,-7938]]
const artSites=driftSites.concat(stoneSites)
const poleSites=[[-6078,6078],[2158,-37],[-268,-3396],[2673,-7081],[755,-6482]]
function siteClear(x,z){
 if(deltaPort.contains(x,z))return true
 if(artSites.some(([u,v])=>(u-x)**2+(v-z)**2<92**2))return true
 if(poleSites.some(([u,v])=>(u-x)**2+(v-z)**2<64**2))return true
 if(landingDistance(x,z)<166||onApproach(x,z))return true
 return landmarkSites.some(([a,b,,,,,radius])=>(a-x)**2+(b-z)**2<radius**2)||lightSites.some(([a,b])=>(a-x)**2+(b-z)**2<76**2)||villaSites.some(([a,b])=>(a-x)**2+(b-z)**2<100**2)||campSites.some(([a,b])=>(a-x)**2+(b-z)**2<48**2)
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
const clearTerrain=R?terrainVisibility(geo.attributes.position.array):()=>true
// Survey before clearing trees so a rejected hillside keeps its forest.
// Test both the building footprint and the approach to the porch.
function cottageSite(x,z,altitude,occupied){
 const probe=new V(),below=new V()
 function ground(a,b){
  probe.set(a,altitude+100,b);below.set(a,0,b)
  return probe.y-clearTerrain(probe,below,'ground')
 }
 let best=null,score=Infinity
 for(let j=0;j<19;j++){
  const angle=j*2.39996+x*.03,d=j?19+3.4*j:0
  const u=x+d*cos(angle),v=z+d*sin(angle),y=j?ground(u,v):altitude
  if(!(y>=16&&y<=110)||apronDistance(u,v)<24||siteClear(u,v))continue
  const east=ground(u+19,v)-ground(u-19,v),north=ground(u,v+19)-ground(u,v-19)
  const grade=Math.hypot(east,north)
  if(!(grade<7.8)||grade+.023*d>=score)continue
  if(occupied.some(p=>(p[0]-u)**2+(p[2]-v)**2<82**2)||nearShore([u,y,v],42))continue
  const yaw=Math.atan2(-east,-north),c=cos(yaw),s=sin(yaw)
  const sample=(a,b)=>ground(u+c*a+s*b,v-s*a+c*b)
  const levels=[sample(-22,-15),sample(22,-15),sample(-22,18),sample(22,18),sample(0,18)]
  const floor=min(...levels),high=max(...levels),entry=sample(0,27)
  if(high-floor>7.4||high-y>4.6||entry<y-5.4||entry>y+2.2||!Number.isFinite(entry))continue
  const rank=grade+.023*d+.4*(high-floor)
  if(rank>=score)continue
  score=rank
  best=[u,max(y-1.6,high-2.1),v,yaw]
  if(rank<3.7)break
 }
 return best
}
if(R){
 const chosen=[]
 for(const lot of lots){
  if(siteClear(lot[0],lot[2]))continue
  const site=cottageSite(lot[0],lot[2],lot[1],chosen)
  if(!site){lot.unbuilt=true;continue}
  lot[0]=site[0];lot[1]=site[1];lot[2]=site[2];lot.heading=site[3]
  chosen.push(lot)
 }
}
// Keep farm clearings out of the forest pass and away from other homes.
const paddocks=R?surveyFarms(lots):[]
function shoreAnchor([u,v]){
 let [a,b]=shores.find(([p,q])=>Math.round((p[0]+q[0])/2)===u&&Math.round((p[2]+q[2])/2)===v)
 let angle=Math.atan2(b[2]-a[2],a[0]-b[0])
 return {u,v,y:(a[1]+b[1])/2,angle}
}
function trimScenery(){
 updateParking()
 updateTrunks()
 const detailScale=binoculars?min(2.4,Math.sqrt(binoculars.zoom)):1
 const branchRange=930*min(binoculars?2.65:1.82,max(1,C.projectionMatrix.elements[5]/2.1))
 const tideOffset=-1.6+1.6*cos(t*.012+tidePhase*1.5)
 const limit=2.85/(weather.density.value*cos(Math.atan(Math.tan(C.fov*PI/360)*Math.hypot(1,C.aspect))))
 for(let tile of sceneryTiles){
  if(tile.userData.spray&&weather.rainfall.value<.01){tile.visible=false;continue}
  if(tile.userData.tidal)tile.position.y=tideOffset
  const {center,radius}=tile.userData.worldBounds||tile.boundingSphere
  const range=tile.userData.boughs?branchRange:(tile.userData.range??Infinity)*detailScale
  tile.visible=(C.position.x-center.x)**2+(C.position.z-center.z)**2<(min(limit,range)+radius)**2
 }
}
const groves=new Map(),bareLedges=new Map()
if(R){
 const atlas=treeAtlas()
 const needles=new T.ShaderMaterial({
  uniforms:{...weather,atlas:{value:atlas},shadeMap:{value:canopy}},side:T.DoubleSide,
  transparent:true,forceSinglePass:true,depthWrite:true,
  vertexShader:cloudField+ridgeAirGLSL+`uniform sampler2D villageMap,shadeMap;uniform float density,breeze,weatherTime,rainfall,dusk,night,mistLevel; uniform vec3 lightDir; uniform vec2 gustDir; varying vec2 tex;varying vec3 tint,air;varying float mist,treeFade,layer,elevation,leafTransmission,boughHeight;
  void main(){
   vec4 base=instanceMatrix[3];
   vec3 right=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
   vec3 up=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
   float pitch=abs(viewMatrix[1].z);
   vec3 axis=mix(vec3(0.,1.,0.),up,smoothstep(.6,1.,pitch)*.54);
   float range=length(cameraPosition.xz-base.xz);
   layer=position.z;
   boughHeight=uv.y;
   bool branch=layer>.5;
   float apparentRange=range*clamp(2.1/projectionMatrix[1].y,.55,1.);
   if(branch&&apparentRange>930.){
    gl_Position=vec4(2.,2.,2.,1.);return;
   }
   if(branch){
    float a=base.x*.17+base.z*.31;
    right=vec3(cos(a),0.,sin(a))*.93;
   }
   float crown=(instanceColor.x==2.||instanceColor.x==10.)?.53:.37;
   float level=branch?mix(crown,1.,uv.y):uv.y;
   vec3 world=base.xyz+right*position.x*instanceMatrix[0].x+axis*(level-.04)*instanceMatrix[1].y;
   float gust=.62+.38*sin(dot(base.xz,vec2(.015,-.007))-weatherTime*1.19);
   float height=instanceMatrix[1].y;
   float flutter=sin(weatherTime*(1.66+35./(height+13.))+base.x*.033+base.z*.047);
   float tip=branch?sin(weatherTime*3.2+base.z*.74+position.x*4.)*.19:0.;
   world.xz+=gustDir*level*level*min(1.34,height*.024)*(.3+breeze*3.1)*gust*(flutter+tip);
   float side=fract(sin(base.x*.67+base.z)*782.4);
   float tile=instanceColor.x;
   tex=vec2((mix(uv.x,1.-uv.x,step(.5,side))+mod(tile,8.))*.125,
            (.006+.988*level+1.-floor(tile*.125))*.5);
   // More asymmetric crowns on open shore pine and younger cedar.
   float lean=(tile==10.||tile==2.) ? .24 : (tile==1.||tile==9.) ? .145 : .093;
   world.x+=level*height*lean*(side-.5);
   float shelter=texture2D(shadeMap,(base.xz+lightDir.xz*height*.45)/65536.+.5).r;
   float sunward=dot(right,lightDir)*position.x;
   float lit=1.-cloudCover(base.xz,weatherTime);
   float back=max(0.,dot(normalize(base.xyz-cameraPosition),lightDir));
   float rim=(.46+sunward)*(.14+.86*level)*(.43+.69*lit)*(1.-rainfall);
   tint=vec3(instanceColor.y,1.,instanceColor.z)*(.32+1.04*level)
        +rim*mix(vec3(.46,.31,.09),vec3(.84,.51,.23),dusk);
   tint*=(.82+.36*side)*patchLight(1.-lit,night,rainfall,mistLevel,dusk);
   float edge=smoothstep(.62,1.,level)+smoothstep(.13,.47,abs(position.x));
   tint+=vec3(1.,.56,.16)*edge*lit*dusk*(.14+.78*pow(back,6.));
   tint+=vec3(.10,.24,.46)*night*max(0.,sunward+.16)*level;
   if(night>.001&&range<2800.)tint+=night*vec3(5.7,1.12,.16)*texture2D(villageMap,base.xz/65536.+.5).r*(1.-level)*(1.-smoothstep(1300.,2800.,range));
   if(tile==4.||tile==5.||tile==12.)tint=mix(tint,vec3(.84,.94,.91),.36);
   // Neighbouring stands cool the lower canopy. Leave the exposed
   // edges warm with occasional pools of sunlight in the openings.
   float gapLight=.5+.5*sin(dot(base.xz,vec2(.079,-.063)));
   tint*=mix(vec3(.64,.76,.87),vec3(1.),level);
   tint*=1.-.37*shelter*(1.-level*.79);
   tint+=vec3(.19,.137,.046)*lit*gapLight*level*(1.-shelter)*(1.-rainfall);
   if(branch)tint*=.83;
   // Thin foliage transmits light near the silhouette. Compute the
   // angular term once per vertex rather than per alpha-tested pixel.
   leafTransmission=enhanced*back*back*back*lit*(1.-rainfall)*(1.-night)*(.22+.78*level)*(1.-.63*shelter);
   float shaft=pow(back,7.)*lit*dusk*(1.-shelter)*gapLight;
   tint+=enhanced*vec3(.35,.19,.056)*shaft*(.22+level);
   float d=abs((viewMatrix*vec4(world,1.)).z);
   // Fade distant foliage before removing entire groves on long crossings.
   treeFade=1.-smoothstep(18000.,22000.,range);
   if(branch){
    // Suppress edge-on cards and avoid a second set of exposed trunks.
    float facing=abs(dot(right,vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x)));
    treeFade=(1.-smoothstep(390.,930.,apparentRange))*smoothstep(.24,.65,facing);
   }
   float valley=valleyAir(world,range,mistLevel)+driftAir(world,range,weatherTime,mistLevel,rainfall,night);
   air=ridgeAir(vec3(0.),range,night,valley);
   tint*=1.-(.19+.094*enhanced)*smoothstep(850.,8400.,range)*(1.-night);
   d*=stormDepth(world.y,rainfall);
   mist=1.-exp(-d*d*density*density);
   elevation=(world.y-cameraPosition.y)/max(1.,length(world-cameraPosition));
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`,
  fragmentShader:stormAirGLSL+`uniform vec3 haze;uniform float dusk,rainfall,night;uniform sampler2D atlas; varying vec2 tex;varying vec3 tint,air;varying float mist,treeFade,layer,elevation,leafTransmission,boughHeight;
  void main(){
   vec4 leaf=texture2D(atlas,tex);
   if(layer>.5&&leaf.r>leaf.g*.98)discard;
   // Retain subpixel coverage at the edge of a leaf. Keep the
   // interior opaque so distant slopes do not show through the canopy.
   // Instances in a grove share one depth buffer. Avoid writing depth
   // for nearly clear pixels over another tree or the bright horizon.
   if(leaf.a<.28||treeFade<.001)discard;
   float coverage=.64+.36*smoothstep(.28,.66,leaf.a);
   // Feather the cut at the base of each secondary crown. A sharp
   // horizontal crop is especially visible through the telephoto lens.
   if(layer>.5)coverage*=smoothstep(0.,.21,boughHeight)*smoothstep(.28,.54,leaf.a);
   vec3 foliage=leaf.rgb*tint/max(leaf.a,.65)*mix(vec3(1.),vec3(.88,.69,.55),dusk)*(1.-rainfall*.32)*mix(vec3(1.),vec3(.1,.17,.31),night);
   float hollow=1.-smoothstep(.39,.97,leaf.a);
   foliage+=mix(vec3(.043,.063,.012),vec3(.115,.052,.009),dusk)*leafTransmission*(.18+.82*hollow);
   gl_FragColor=mix(linearToOutputTexel(vec4(foliage+air,1.)),linearToOutputTexel(vec4(stormAir(haze,elevation,rainfall),1.)),mist);
   gl_FragColor.a=coverage*treeFade;
  }`
 })
 const clears=new Map()
 function cell(a,c,w){return Math.floor(a/w)+','+Math.floor(c/w)}
 for(let lot of lots){
  if(lot.unbuilt)continue
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
   let id=cell(lot[0]+u*50,lot[2]+v*50,50)
   if(!clears.has(id))clears.set(id,[])
   clears.get(id).push(lot)
  }
 }
 const roots=new Set(),lowPlants=new Map()
 for(let tree of trees){
  let [a,,c]=tree,id=cell(a,c,2000)
  if(siteClear(a,c)||paddocks.some(f=>abs(f.x-a)<295&&abs(f.z-c)<295&&f.inside(a,c)))continue
  // Broad openings follow a warped contour, with ragged edges at sapling scale.
  const u=a+49*sin(c*.009+a*.005),v=c+41*cos(a*.012-c*.006)
  const clearing=sin(u*.014+v*.009)+cos(v*.014-u*.005)+.38*sin(a*.041-c*.024)
  const understory=tree[4],ridge=.65*sin(.036*a+.025*c)+.52*cos(.051*c-.042*a)
  const dry=tree[6]
  const gap=smooth(1.12,1.94,clearing+.38*ridge+1.24*(dry-.38))
  if(tree[1]>18&&tree[1]<136&&apronDistance(a,c)>24&&
     (gap>.25||understory||ridge>.82)&&!clears.has(cell(a,c,50))){
   // Reservoir sampling spreads a fixed plant budget over the entire tile
   // instead of filling the first few triangles in coastline order.
   if(!lowPlants.has(id))lowPlants.set(id,{anchors:[],seen:0})
   const patch=lowPlants.get(id)
   const count=++patch.seen
   const budget=1250
   const slot=count<=budget?count-1:Math.floor(count*Math.abs(sin(a*7.1+c*5.7)*43758.54%1))
   if(slot<budget)patch.anchors[slot]=[a,tree[1],c,gap]
  }
  // Use surveyed triangle points in natural gaps. Keep out of gardens
  // and away from the waterline, with at most one crown per 75 m cell.
  if(gap>.7&&!understory&&tree[1]>35&&sin(.026*a+.011*c)+cos(.039*c-.015*a)>1.12
    &&!clears.has(cell(a,c,50))&&landingDistance(a,c)>120&&apronDistance(a,c)>100){
   bareLedges.set(cell(a,c,75),tree)
  }
  if(forestRand()<gap*(understory?.99:.94))continue
  const root=cell(a,c,10)
  if(roots.has(root))continue
  roots.add(root)
  if(clears.get(cell(a,c,50))?.some(([u,,v])=>(a-u)**2+(c-v)**2<2500))continue
  if(!groves.has(id))groves.set(id,[])
  groves.get(id).push(tree)
 }
 // Keep rooted plants off tree anchors. Small opaque 3D leaves stay
 // fixed on slopes when the camera turns past a trunk.
 const plane=new T.PlaneGeometry(1,1)
 const brush=shipyard()
 for(let i=0;i<9;i++){
  const a=i*2.4,d=1.8+1.44*sin(i*5),h=2.64+.91*cos(i*4)
  const stem=[d*cos(a),h,d*sin(a)]
  brush.triangle([-.29,-1,0],[.29,-1,.15],stem,0x473c27)
  for(let j=0;j<5;j++){
   const b=a+j*2.4,l=1.24+.52*cos(i+j*4)
   const leaf=(u,v,k)=>[stem[0]*(.63+j*.09)+u*cos(b)-v*sin(b),h*(.6+j*.1)+k,stem[2]*(.63+j*.09)+u*sin(b)+v*cos(b)]
   const root=leaf(0,0,0),tip=leaf(l,0,.27+.24*cos(b)),left=leaf(.48*l,.43,.45),right=leaf(.5*l,-.37,.36)
   brush.triangle(root,left,right,0x253e28,0x435537,0x355134)
   brush.triangle(left,right,tip,0x425f37,0x385533,j%2?0x68814c:0x587143)
   if(j===4&&i%3===0){
    for(let k=0;k<3;k++){
     const u=.17*k
     brush.triangle(leaf(u,0,0),leaf(u+.16,-.1,-.19),leaf(u+.24,.11,-.08),0x523544,0x251e27,0x584451)
    }
   }
  }
 }
 const sprig=brush.mesh(),pose=new T.Matrix4(),plantScale=new V(),colour=new T.Color()
 for(const {anchors} of lowPlants.values()){
  const open=anchors.filter(([x,,z])=>!roots.has(cell(x,z,10)))
  if(!open.length)continue
  groundPlants(open.filter((_,i)=>i%3===0).slice(0,handheld?225:285))
  const plants=open.filter((_,i)=>i%3!==0).slice(0,320)
  if(!plants.length)continue
  const shrubs=new T.InstancedMesh(sprig.geometry,sprig.material,plants.length)
  plants.forEach(([x,y,z,gap],i)=>{
   const a=x*.83+z*.32,k=(1.3+.48*sin(a))*(1-.45*gap)
   pose.makeRotationY(a).scale(plantScale.set(k,k*(.84+.21*cos(i)),k)).setPosition(x,y-.33,z)
   shrubs.setMatrixAt(i,pose)
   shrubs.setColorAt(i,colour.setHex(i%3?0xb7c6ae:0xd1c781))
  })
  shrubs.computeBoundingSphere();shrubs.userData.range=1200
  sceneryTiles.push(shrubs);S.add(shrubs)
 }
 // Sample the graded top triangles so village evergreens only grow on land.
 for(const {a,b,angle,axis,bend,end,wide,main} of accessRoads){
  const canopy=[],green=[]
  const cx=a+axis(bend)*cos(angle)-bend*sin(angle),cz=b+axis(bend)*sin(angle)+bend*cos(angle)
  for(let i=0;i<wallStart*3;i+=9){
   if(abs(pos[i]-cx)>1450||abs(pos[i+2]-cz)>1450)continue
   canopy.push(pos.slice(i,i+9))
  }
  function plant(u,v,height){
   const x=a+u*cos(angle)-v*sin(angle),z=b+u*sin(angle)+v*cos(angle)
   for(const [l,y,m,r,h,n,o,k,q] of canopy){
    const det=(r-l)*(q-m)-(n-m)*(o-l)
    if(!det)continue
    const f=((x-l)*(q-m)-(z-m)*(o-l))/det,g=((z-m)*(r-l)-(x-l)*(n-m))/det
    if(f<0||g<0||f+g>1)continue
    green.push([x,y+f*(h-y)+g*(k-y),z,height,false])
    break
   }
  }
  if(!wide)for(let side of [-1,1])for(let j=0;j<18;j++){
   const v=365+20*j+6*sin(j*4)
   plant(axis(v)+side*(158+14*sin(j*7)),v,36+20*sin(j*14+side))
  }
  // Layer short alders in front of taller trees along each shoulder.
  for(let s of [-1,1])for(let j=0;j<32;j++){
   const v=bend+16+(end-bend)*j/32+5*sin(j*3.8+s)
   const gap=(wide?92:44)+8*sin(7*j+s)
   plant(axis(v)+s*gap,v,29+13*cos(j*2.7))
   plant(axis(v)+s*(gap+30+9*sin(j)),v+6,72+19*sin(j*1.47+s))
  }
  for(let j=-8;j<=8;j++){
   const v=(main?3060:wide?1360:end-91)+12*sin(j*3.71)
   plant(axis(v)+j*(wide?13:8),v,75+22*cos(j*4.13))
  }
  if(!wide)for(const side of [-1,1])for(let j=0;j<6;j++){
   const v=bend+79+13*j
   plant(axis(v)+side*(34+3*sin(j)),v,80+13*cos(j))
  }
  if(green.length)groves.set('landing'+a,green)
 }
 // A small group of broadleaf trees around the Village Bay picnic launch.
 const bay=landings[2]
 groves.set('picnic',[[ -152,292,62,13],[-178,324,73,6],[-147,342,59,7],[-54,325,49,13]].map(([u,v,h,type])=>[
  bay.a+u*cos(bay.angle)-v*sin(bay.angle),13,bay.b+u*sin(bay.angle)+v*cos(bay.angle),h,false,type
 ]))
 // Crossed, world-oriented boughs add parallax up close. Share the
 // instance data with the distant silhouettes and fade before culling.
 // A fading branch must never occlude an entire tree drawn later.
 // Draw all primary silhouettes first, then depth-test the boughs against
 // those silhouettes without replacing their depth. Share the atlas and wind.
 const boughMaterial=new T.ShaderMaterial({
  uniforms:needles.uniforms,vertexShader:needles.vertexShader,fragmentShader:needles.fragmentShader,
  side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false
 })
 const fins=new T.PlaneGeometry(1,1,1,2)
 const verts=fins.attributes.position
 for(let i=0;i<verts.count;i++)verts.setZ(i,1)
 for(let group of groves.values()){
  let mesh=new T.InstancedMesh(plane,needles,group.length)
  group.forEach(([a,b,c,h,young,planted,exposure=.35],i)=>{
   let grove=.5+.25*sin(a*.009+c*.014)+.25*cos(c*.021-a*.011)
   let stand=sin(a*.012+c*.007)+cos(c*.019-a*.004)+.46*sin(c*.034+a*.026)
   let coastal=b<110&&stand>-.65
   let type=forestRand()<(coastal&&!young?.01+.14*exposure**2:.003)?4+Math.floor(forestRand()*2):
    forestRand()<(stand>1?.25:.032)?6+Math.floor(forestRand()*2):
    forestRand()<.62?Math.floor(forestRand()*4):(stand<0&&!young?2:1)
   // Different mixes on sheltered slopes and drier exposed bluffs.
   const dry=exposure>.62,variant=Math.abs(sin(a*31.7+c*13.4)*7947%1)
   if(dry&&variant>.57)type=variant>.94?13:10
   if(exposure<.19&&variant>.66)type=variant>.82?9:1
   if(type<4&&variant<.42)type=8+(dry&&variant<.2?2:type)
   else if(type===4&&variant<.48)type=12
   else if(type===6&&dry&&variant<.62)type=13
   if(planted!==undefined)type=planted
   let width=[.62,.56,.47,.67,1.03,1.08,.92,.79,.59,.62,.89,.59,1.12,1.26][type]
   h*=[1.14,1.04,1.52,.89,.73,.66,.91,.86,1.29,1.06,.79,1.18,.69,.82][type]*(.74+.56*grove)
   // Clustering follows the same stands that select the species.
   width*=1.07+.12*grove+.045*stand
   if(young)width*=1.23
   h*=1.06-.36*exposure
   shadeGround(a,c,h)
   mesh.setMatrixAt(i,new T.Matrix4().makeScale(h*width*(.81+forestRand()*.5),h,1).setPosition(a,b,c))
   mesh.setColorAt(i,new T.Color(type,.79+forestRand()*.34+grove*.19+exposure*.22,.86+forestRand()*.29-.21*exposure))
  })
  mesh.computeBoundingSphere();mesh.boundingSphere.radius+=220;mesh.userData.range=22000;sceneryTiles.push(mesh);S.add(mesh)
  mesh.renderOrder=-.5
  const branches=new T.InstancedMesh(fins,boughMaterial,0)
  branches.count=mesh.count
  branches.instanceMatrix=mesh.instanceMatrix;branches.instanceColor=mesh.instanceColor
  branches.boundingSphere=mesh.boundingSphere;branches.userData.boughs=true
  sceneryTiles.push(branches);S.add(branches)
  forestFloor(group)
  registerTrunks(mesh)
  // Keep only a small sample of anchors for the bird routes.
  group.length=min(group.length,800)
 }
}
if(R)trees.length=0
const reflection=new T.WebGLRenderTarget(1,1),mirror=C.clone()
// Sample the nearest coastline segment on a world-locked grid. A single
// distance per texel avoids overlapping surf ribbons at bends and coves.
const gridSize=1536,cell=4,span=gridSize*cell
const surfRocks=[],sandFronts=[]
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
 // Rasterize the protruding feet of the rocks into the distance field.
 // This affects surf only. Charts, land vertices and collisions stay fixed.
 for(const [u,v,r] of surfRocks){
  const a=(u-left)/cell,b=(v-top)/cell,reach=(r+48)/cell
  if(a< -reach||b< -reach||a>gridSize+reach||b>gridSize+reach)continue
  for(let j=max(0,Math.ceil(b-reach));j<=min(gridSize-1,b+reach);j++)
  for(let i=max(0,Math.ceil(a-reach));i<=min(gridSize-1,a+reach);i++){
   const k=(j*gridSize+i)*2,d=cell*Math.sqrt((a-i)**2+(b-j)**2)-r
   const shore=data[k]*96/255
   if(d<shore)data[k]=Math.round(255*max(0,d+(shore-d)*smooth(21,48,d))/96)
  }
 }
 // The campsite sand extends past the chart line. Sample its actual
 // waterline in local space and blend back to the chart at either end.
 for(const {x,z,c,s,edge} of sandFronts){
  const a=(x-left)/cell,b=(z-top)/cell
  for(let j=max(0,Math.ceil(b-24));j<=min(gridSize-1,b+24);j++)
  for(let i=max(0,Math.ceil(a-24));i<=min(gridSize-1,a+24);i++){
   const dx=(i-a)*cell,dz=(j-b)*cell,u=dx*c-dz*s,v=dx*s+dz*c
   if(abs(u)>=51||v<0||v>=74)continue
   const n=Math.floor(u)+51,f=u-Math.floor(u),k=(j*gridSize+i)*2
   const distance=max(0,v-edge[n]*(1-f)-edge[n+1]*f)
   const weight=(1-smooth(31,51,abs(u)))*(1-smooth(34,74,v))*smooth(0,6,v)
   data[k]=Math.round(data[k]+weight*(distance*255/96-data[k]))
   data[k+1]=Math.round(data[k+1]+weight*(255-data[k+1]))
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
const checkpoint=new T.Vector3(),navTrail=new T.Vector4(),riskRing=new T.Vector3(),clearedRing=new T.Vector4()
let clearedAt=-10,offCourseAt=null,trailCheck=0,trailEnd=0,trailLeg=-1
// A shared, world-locked exposure field. Coast samples calm narrow channels,
// while each terminal gets a wider lee. No per-frame coastline searches.
const leeSize=512,leeCell=128,leeData=new Uint8Array(leeSize*leeSize).fill(255)
function shelter(px,pz,inner,outer){
 const u=px/leeCell+255.5,v=pz/leeCell+255.5,r=outer/leeCell
 for(let j=max(0,Math.ceil(v-r));j<=min(511,v+r);j++)
 for(let i=max(0,Math.ceil(u-r));i<=min(511,u+r);i++){
  const k=j*leeSize+i
  leeData[k]=min(leeData[k],Math.round(255*smooth(inner,outer,leeCell*Math.hypot(i-u,j-v))))
 }
}
for(const [a,b] of shores){
 const count=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/100)
 for(let i=0;i<count;i++)shelter(a[0]+(b[0]-a[0])*i/count,a[2]+(b[2]-a[2])*i/count,85,425)
}
for(const port of accessRoads)shelter(port.a,port.b,360,1160)
const leeMap=new T.DataTexture(leeData,leeSize,leeSize,T.RedFormat)
leeMap.minFilter=leeMap.magFilter=T.LinearFilter
leeMap.needsUpdate=true
function seaExposure(px,pz){
 const u=max(0,min(510.999,px/leeCell+255.5)),v=max(0,min(510.999,pz/leeCell+255.5))
 const i=u|0,j=v|0,k=j*leeSize+i,f=u-i,g=v-j
 return ((1-g)*((1-f)*leeData[k]+f*leeData[k+1])+g*((1-f)*leeData[k+512]+f*leeData[k+513]))/255
}
// World wave vectors, angular speeds and amplitudes. Generate the shader
// from the CPU spectrum so hull sampling and displaced vertices agree.
const swells=[[.012,-.005,.91,4.3],[.009,.017,1.17,2.25],[.032,-.004,1.54,1.16],[-.016,.041,1.79,.56]]
// Close frequencies form travelling sets with pauses between them.
// The shorter cross sea cuts each breaking lip into separate sections.
const stormWaves=[[.044,-.021,1.78,1.24],[.052,-.017,1.89,.87],[.026,-.056,2.01,.64]]
function swellGain(){
 if(opening)return .72
 return .15+.04*weather.mistLevel.value+.81*weather.rainfall.value+.21*weather.dusk.value
}
// A short history of the actual stern path, shared by boats, blades
// and shore wash. The outer waves keep travelling after slowing down.
const washPath=Array.from({length:7},()=>new T.Vector4())
const washCount={value:0}
function sampleWash(){
 washCount.value=0
 // Sample fixed ages rather than snapping each wave to the first
 // recorded point past a threshold as the frame rate changes.
 if(!track.length)return
 let j=0
 for(let i=0;i<washPath.length;i++){
  const age=.8*i,time=t-age
  while(j<track.length-1&&track[j+1].t>=time)j++
  const a=track[j],b=track[j+1]||a
  if(time<b.t)break
  const u=max(0,min(1,(a.t-time)/max(.0001,a.t-b.t)))
  washPath[washCount.value++].set(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u,age,a.intensity+(b.intensity-a.intensity)*u)
 }
}
function passingWash(px,pz,lag=0){
 let strength=0,wave=0
 for(let i=1;i<washCount.value;i++){
  const a=washPath[i-1],b=washPath[i],dx=b.x-a.x,dz=b.y-a.y
  const u=max(0,min(1,((px-a.x)*dx+(pz-a.y)*dz)/max(.01,dx*dx+dz*dz)))
  const age=a.z+(b.z-a.z)*u-lag,dist=Math.hypot(px-a.x-dx*u,pz-a.y-dz*u)
  const off=dist-31-age*39
  const amp=(a.w+(b.w-a.w)*u)*smooth(0,.88,age)*(1-smooth(2.3,5.4,age))*(1-smooth(0,61,abs(off)))
  if(amp>strength){strength=amp;wave=amp*cos(off*.122)}
 }
 return wave
}
const washGLSL=`
 uniform vec4 washPath[7];uniform int washCount;
 float passingWash(vec2 point){
  float strength=0.,wave=0.;
  for(int i=1;i<7;i++){
   if(i>=washCount)break;
   vec4 a=washPath[i-1],b=washPath[i];
   vec2 delta=b.xy-a.xy;
   float u=clamp(dot(point-a.xy,delta)/max(.01,dot(delta,delta)),0.,1.);
   vec4 samplePoint=mix(a,b,u);
   float age=samplePoint.z,off=distance(point,samplePoint.xy)-31.-age*39.;
   float amp=samplePoint.w*smoothstep(0.,.88,age)*(1.-smoothstep(2.3,5.4,age))*(1.-smoothstep(0.,61.,abs(off)));
   if(amp>strength){strength=amp;wave=amp*cos(off*.122);}
  }
  return wave;
 }
`
const washUniforms={washPath:{value:washPath},washCount}
function seaLevel(px,pz,clock=t,hullFilter=0,vx=0,vz=0){
 clock+=ambientOffset
 let h=0
 for(const [kx,kz,w,a] of swells){
  const s=sin(px*kx+pz*kz-clock*w)
  // A broad hull rides the longer swells. Filter by wavelength, not
  // frame time, so rewinds and photographs retain the same attitude.
  const rate=kx*vx+kz*vz-w
  const gain=hullFilter?1-hullFilter*(1-1/(1+1280*(kx*kx+kz*kz)+.16*rate*rate)):1
  h+=a*gain*(s+enhanced.value*.19*(1-hullFilter)*(s*s-.5))
 }
 const exposure=seaExposure(px,pz)
 if(weather.rainfall.value>0&&exposure>0){
  let chop=0
  for(const [kx,kz,w,a] of stormWaves){
   const s=sin(px*kx+pz*kz-clock*w)
   chop+=a*(s+.36*(s*s-.5))
  }
  h+=chop*weather.rainfall.value*exposure*(1-.985*hullFilter)
 }
 return h*swellGain()*(.24+.76*exposure)+crossingWave(px,pz)
}
// Sample the footprint rather than tilting long hulls to every ripple.
function rideSea(body,heading,halfLength,halfBeam,clock,response=1,lead=0,origin=body.position){
 const dx=sin(heading),dz=-cos(heading)
 const px=origin.x+lead*dx,pz=origin.z+lead*dz
 const roll=body===boat||halfBeam>24?0:1.44*(1-smooth(14,24,halfBeam))
 const hullFilter=body===boat?weather.rainfall.value:0
 const pace=hullFilter?speed*metresPerKnotSecond:0
 const sample=(a,b)=>seaLevel(a,b,clock,hullFilter,pace*dx,pace*dz)+(roll?roll*passingWash(a,b):0)
 const bow=sample(px+dx*halfLength,pz+dz*halfLength)
 const stern=sample(px-dx*halfLength,pz-dz*halfLength)
 const right=sample(px-dz*halfBeam,pz+dx*halfBeam)
 const left=sample(px+dz*halfBeam,pz-dx*halfBeam)
 body.position.y=(bow+stern+right+left+2*sample(px,pz))/6
 body.rotation.set(response*Math.atan2(bow-stern,2*halfLength),-heading,
  response*Math.atan2(right-left,2*halfBeam),'YXZ')
 body.position.y-=lead*sin(body.rotation.x)
}
function floatCraft(ship,clock){
 const tow=ship.kind==='Tug and log boom'
 // The tug's origin is midway down the tow. Sample under its hull.
 rideSea(ship.body,ship.heading,tow?28:ship.length*.69,tow?12:ship.width*.76,clock,.94,tow?128:0)
 // A light hull rocks back after each crest has passed. Evaluate from
 // the same path in photo mode without integrating the motion twice.
 if(ship.kind==='Kayak'||ship.kind==='Paddleboarders'||ship.kind==='Sailboat'||ship.kind==='Log'){
  const {x,z}=ship.body.position,a=ship.heading
  const side=6*cos(a),forward=6*sin(a)
  const rebound=passingWash(x+side,z+forward,.45)-passingWash(x-side,z-forward,.45)
  ship.body.rotation.z-=rebound*(ship.kind==='Sailboat'?.034:.067)
  if(ship.kind==='Log')ship.body.rotation.y+=.12*rebound
 }
 if(ship===trouble){
  // Flooded bow, high cockpit. Hold the trim until help arrives.
  ship.body.position.y-=5.62+.22*sin(clock*1.55)
  ship.body.rotation.x-=.255+.023*sin(clock*1.41)
  ship.body.rotation.z+=.254+.054*sin(clock*1.13)
 }
}
// A finite Kelvin wake packet with two diverging arms. The rendering
// and buoyancy samples share its origin, strength and wavelength.
const linerFrequency=.036,linerSpread=146
const linerWake=new T.Vector4(),linerPower={value:0},bloom={value:0}
function crossingWave(px,pz){
 if(!linerPower.value)return 0
 const {x:a,y:b,z:dx,w:dz}=linerWake
 const back=-((px-a)*dx+(pz-b)*dz)
 if(back<=0||back>=1900)return 0
 const off=abs((px-a)*dz-(pz-b)*dx)-34-.33*back
 const spread=linerSpread+.046*back
 if(abs(off)>spread)return 0
 const envelope=smooth(0,140,back)*(1-smooth(340,1900,back))*(1-smooth(0,spread,abs(off)))
 return linerPower.value*envelope*cos(off*linerFrequency)
}
const seaUniforms={stormSea:weather.rainfall,enhanced,...washUniforms,linerWake:{value:linerWake},linerPower,bloom,harbourLight:{value:0},seaCentre:{value:new T.Vector2()},leeMap:{value:leeMap},seaTime:{value:0},seaGain:{value:0}}
// A point at height y casts its shadow y * light.xz/light.y away
// from the sun. Rasterize the union of island tops AND vertical walls
// onto sea level, including terrain behind the camera. Eight metres per
// texel, snapped to the world so camera motion cannot move the shadow.
function islandSunMask(terrain){
 const target=new T.WebGLRenderTarget(2048,2048,{format:T.RedFormat,depthBuffer:false})
 const centre=new T.Vector2(),slope=new T.Vector2(),uniforms={
  islandShade:{value:target.texture},shadowOrigin:{value:centre},shadowSlope:{value:slope}
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',terrain.attributes.position)
 const scene=new T.Scene(),camera=new T.Camera()
 scene.background=new T.Color(0)
 const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
  uniforms:{shadowOrigin:uniforms.shadowOrigin,shadowSlope:uniforms.shadowSlope},
  side:T.DoubleSide,depthTest:false,depthWrite:false,
  vertexShader:`uniform vec2 shadowOrigin,shadowSlope;
   void main(){
    vec2 projected=position.xz-position.y*shadowSlope;
    gl_Position=vec4((projected-shadowOrigin)/8192.,0.,1.);
   }`,
  fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
 }))
 mesh.frustumCulled=false
 scene.add(mesh)
 let valid=false
 function update(renderer,eye,light){
  const u=Math.round(eye.x/2048)*2048,v=Math.round(eye.z/2048)*2048
  const x=light.x/max(.04,light.y),z=light.z/max(.04,light.y)
  if(valid&&centre.x===u&&centre.y===v&&abs(x-slope.x)<.003&&abs(z-slope.y)<.003)return
  centre.set(u,v);slope.set(x,z)
  const previous=renderer.getRenderTarget()
  try{
   renderer.setRenderTarget(target)
   renderer.render(scene,camera)
   valid=true
  }finally{renderer.setRenderTarget(previous)}
 }
 return {uniforms,update,invalidate(){valid=false}}
}
const coastSun=islandSunMask(geo)
const swellShader=`
 uniform vec2 seaCentre;
 uniform sampler2D leeMap;
 uniform float seaTime,seaGain,linerPower,enhanced,stormSea;
 uniform vec4 linerWake;
 vec4 surfaceAt(vec2 point){
  float shelter=texture2D(leeMap,point/65536.+.5).r;
  vec3 surface=vec3(0.);
  ${swells.map(([kx,kz,w,a])=>`{
   vec2 k=vec2(${kx},${kz});
   float phase=dot(point,k)-seaTime*${w};
   float s=sin(phase);
   surface+=${a}*vec3(k*cos(phase)*(1.+.38*enhanced*s),s+.19*enhanced*(s*s-.5));
  }`).join('')}
  if(stormSea>0.&&shelter>0.){
   ${stormWaves.map(([kx,kz,w,a])=>`{
    vec2 k=vec2(${kx},${kz});
    float phase=dot(point,k)-seaTime*${w};
    float s=sin(phase);
    surface+=stormSea*shelter*${a}*vec3(k*cos(phase)*(1.+.72*s),s+.36*(s*s-.5));
   }`).join('')}
  }
  surface*=seaGain*(.24+.76*shelter);
  if(linerPower>0.){
   vec2 q=point-linerWake.xy,forward=linerWake.zw,right=vec2(forward.y,-forward.x);
   float back=-dot(q,forward),side=dot(q,right);
   float off=abs(side)-34.-.33*back,spread=${linerSpread}.+.046*back;
   if(back>0.&&back<1900.&&abs(off)<spread){
    float amp=linerPower*smoothstep(0.,140.,back)*(1.-smoothstep(340.,1900.,back))*(1.-smoothstep(0.,spread,abs(off)));
    surface+=amp*vec3(-${linerFrequency}*sin(off*${linerFrequency})*(sign(side)*right+.33*forward),cos(off*${linerFrequency}));
   }
  }
  surface*=1.-smoothstep(520.,1350.,distance(seaCentre,point));
  return vec4(surface,shelter);
 }
`
// One continuous grid. Small cells around the viewer stretch progressively
// towards the horizon, without tile boundaries or geometry regeneration.
function oceanGrid(){
 const n=handheld?64:80
 const grid=new T.PlaneGeometry(2,2,2*n,2*n),attr=grid.attributes.position
 function spacing(x){
  const f=abs(x)
  return x*(350+460*f*f+900*f**5+60000*f**38)
 }
 for(let i=0;i<attr.count;i++)attr.setXY(i,spacing(attr.getX(i)),spacing(attr.getY(i)))
 return grid
}
// Resolve the pressure ridge in the surface grid for nearby hulls.
 // The foam mesh still carries the fine edge of the bow wave.
const bowSlots=8
const bows={value:Array.from({length:bowSlots},()=>new T.Vector4())}
const beams={value:Array.from({length:bowSlots},()=>new T.Vector4())}
const bowCount={value:0}
function markBows(centre){
 const d2=p=>(p.x-centre.x)**2+(p.z-centre.y)**2
 let n=0
 function mark(p,heading,length,beam,force,spacing=0){
  if(n>=bowSlots||d2(p)>1450**2||force<.01)return
  const sx=sin(heading),sz=-cos(heading)
  bows.value[n].set(p.x+sx*length,p.z+sz*length,sx,sz)
  beams.value[n++].set(beam,length,force,spacing)
 }
 if(boat.visible)mark(boat.position,speed<0?yaw+PI:yaw,93,24,smooth(1,19,abs(speed)))
 for(const ship of traffic.filter(s=>s.body.visible&&s.wake.visible).sort((a,b)=>d2(a.body.position)-d2(b.body.position))){
  const tug=ship.kind==='Tug and log boom'
  const cat=ship.kind==='Catamaran'
  mark(ship.body.position,ship.heading,tug?161:ship.length,tug?14:cat?3.65:ship.width,ship.wake.material.uniforms.power.value,cat?11:0)
  if(n===bowSlots)break
 }
 bowCount.value=n
}
const seaLifeSlots=12
// Use identical hull displacement for the ocean and its foam overlay.
const pressureShader=`uniform vec4 bows[${bowSlots}],beams[${bowSlots}];uniform int bowCount;
 vec4 hullSurface(vec2 point){
  vec4 sea=surfaceAt(point);
  for(int i=0;i<${bowSlots};i++){
   if(i>=bowCount)break;
   vec2 q=point-bows[i].xy,fwd=bows[i].zw;
   float beam=beams[i].x,aft=-dot(q,fwd);
   if(aft< -beam*1.3||aft>beams[i].y*2.4)continue;
   vec2 across=vec2(-fwd.y,fwd.x);
   float side=dot(q,across);
   side-=sign(side)*beams[i].w;
   float width=max(5.,.56*beam);
   float edge=abs(side)-beam*.74-.24*aft;
   if(abs(edge)>3.*width)continue;
   float amp=beams[i].z*min(1.91,beam*.078)*smoothstep(-beam,beam*.55,aft)
             *(1.-smoothstep(.28,2.4,aft/beams[i].y));
   float u=edge/width;
   float crest=amp*exp(-u*u),hollow=.46*amp*exp(-1.4*(u+1.35)*(u+1.35));
   sea.z+=crest-hollow;
   sea.xy+=(across*sign(side)+.24*fwd)*(-2.*u*crest+2.8*(u+1.35)*hollow)/width;
  }
  return sea;
 }
`
const water=new T.Mesh(oceanGrid(),new T.ShaderMaterial({
 uniforms:{...weather,...seaUniforms,...coastSun.uniforms,windSea,
  bows,beams,bowCount,lensPower:{value:0},photoTarget:{value:false},divers:{value:Array.from({length:seaLifeSlots},()=>new T.Vector4())},
  divePose:{value:Array.from({length:seaLifeSlots},()=>new T.Vector4())},
  diverBounds:{value:new T.Vector4()},dives:{value:Array.from({length:seaLifeSlots},()=>new T.Vector4())},diverCount:{value:0},
  rip:{value:new T.Vector4()},ripDir:{value:new T.Vector2()},
  kelp:{value:R?kelpCanopy():null},hullPose:{value:new T.Vector4()},t:{value:0},grain:{value:grain},reflected:{value:reflection.texture},shoals:{value:shoals},shoalOrigin:{value:shoalOrigin},shoalSpan:{value:span},checkpoint:{value:checkpoint},navTrail:{value:navTrail},riskRing:{value:riskRing},clearedRing:{value:clearedRing}},
 vertexShader:washGLSL+swellShader+pressureShader+`
 uniform sampler2D shoals;uniform vec2 shoalOrigin;uniform float shoalSpan;
 varying float washHeight;varying vec3 p; varying vec4 clipPos,sea;
 void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  sea=hullSurface(p.xz);
  washHeight=distance(p.xz,seaCentre)<1230.?passingWash(p.xz):0.;
  // Let the existing swell settle across sand without a second breaking wave.
  vec2 bankUV=(p.xz-shoalOrigin)/shoalSpan;
  if(max(abs(bankUV.x),abs(bankUV.y))<.49){
   vec2 shore=texture2D(shoals,bankUV+.5).rg;
   float dist=shore.r*96.;
   float sand=shore.g*(1.-smoothstep(5.,36.,dist));
   sea.xyz*=1.-.71*sand;
   washHeight*=1.-.72*sand;
  }
  p.y+=sea.z+1.44*washHeight;
  clipPos=projectionMatrix*viewMatrix*vec4(p,1.);
  gl_Position=clipPos;
 }`,
 fragmentShader:cloudField+swashGLSL+bankGLSL+`varying float washHeight;varying vec3 p; varying vec4 clipPos,sea;
 uniform vec4 skyPlan;uniform bool photoTarget;uniform sampler2D grain,reflected,shoals,kelp;uniform vec2 shoalOrigin;uniform float shoalSpan;uniform vec3 checkpoint,riskRing;uniform vec4 navTrail,clearedRing; uniform float t,density,dusk,rainfall,breeze,mistLevel,night,weatherTime;uniform vec3 lightDir,haze;uniform vec2 gustDir;
 uniform float harbourLight,lensPower,enhanced;
 uniform sampler2D islandShade;
 uniform vec2 shadowOrigin,shadowSlope;
 float directSun(vec3 point){
  // Sample in sea coordinates, independent of view angle or photo crop.
  vec2 uv=(point.xz-point.y*shadowSlope-shadowOrigin)/16384.+.5;
  vec2 edge=abs(uv-.5);
  float fade=1.-smoothstep(.39,.5,max(edge.x,edge.y));
  vec2 d=vec2(.8/2048.,0.);
  float shade=texture2D(islandShade,uv).r*.4;
  shade+=.15*(texture2D(islandShade,uv+d).r+texture2D(islandShade,uv-d).r+
              texture2D(islandShade,uv+d.yx).r+texture2D(islandShade,uv-d.yx).r);
  return 1.-smoothstep(.03,.94,shade)*fade*smoothstep(0.,.35,dusk);
 }
 uniform highp sampler3D windSea;
 uniform float bloom;uniform vec4 hullPose,rip,diverBounds,divePose[${seaLifeSlots}],divers[${seaLifeSlots}],dives[${seaLifeSlots}];uniform int diverCount;uniform vec2 ripDir;
 // A field of short, wind-driven facets. Combine two wave trains so
 // highlights form and vanish in place. Fade each scale at its pixel limit.
 float glitterBand(vec2 uv,float footprint,float rate){
  float resolved=1.-smoothstep(.54,2.1,footprint);
  if(resolved<=0.)return 0.;
  float phase=weatherTime*rate;
  vec2 cell=uv+vec2(-.23,.41)*phase;
  vec2 tilt=textureLod(grain,cell/256.,0.).rg-.5;
  vec2 crossSea=textureLod(grain,(mat2(.8,-.6,.6,.8)*uv+vec2(.36,.19)*phase)/256.,0.).ba-.5;
  float slope=tilt.x+.69*crossSea.x+.28*tilt.y;
  return resolved*smoothstep(.205,.545,slope)*(.74+.51*crossSea.y);
 }
 // Signed edge distances for the deck footprint swept away from the
 // sun. Measuring in world units keeps the softness stable through turns.
 float shadeDeck(vec2 q,vec2 slope,vec2 size,float height){
  vec2 sweep=slope*height*.5;
  vec2 center=q+sweep;
  vec2 edge=abs(center)-size-abs(sweep);
  vec2 side=vec2(-slope.y,slope.x)/max(length(slope),.001);
  float flank=abs(dot(center,side))-dot(abs(side),size);
  float gap=max(max(edge.x,edge.y),flank);
  float blur=10.+height*.32+.055*length(sweep);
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
  // Slower groups of waves overtake one another. Bend the fronts with
  // the existing drifting noise instead of aligning every crest with wind.
  float group=.5+.5*sin(dot(wind,vec2(.013,.009))-t*.108+warp.y*2.);
  float energy=smoothstep(.04,.93,.62*group+.38*(.5+warp.x)+.34*swell.y);
  vec2 phase=wind+22.*swell+41.*warp+rainfall*(32.*swell.yx+28.*warp.yx);
  float primary=phase.x*.064+phase.y*.014-t*.86;
  float secondary=phase.x*.058-phase.y*.071-t*1.09;
  float shortSea=phase.x*.139+phase.y*.042-t*1.48+1.6*swell.y;
  float longWave=sin(primary),crossWave=sin(secondary);
  float ridge=sin(shortSea);
  float waveSet=(.86+.28*warp.r+.15*crossWave)*mix(1.,.53+.91*energy,rainfall);
  float oblique=dot(phase,vec2(.031,.084))-t*1.14+1.8*swell.x;
  float crossing=sin(oblique);
  vec2 slope=vec2(.98,.21)*cos(primary)*(.038+.067*heavy)*waveSet*(1.+.35*longWave)
            +vec2(.63,-.77)*cos(secondary)*(.021+.039*heavy)
            +vec2(.96,.29)*cos(shortSea)*(.016+.063*heavy)*(1.+.48*ridge);
  slope+=rainfall*(1.2-.62*energy)*vec2(.36,.93)*cos(oblique)*(.064+.022*crossing);
  vec2 drift=wind/256.;
  vec2 ripple=texture2D(grain,drift*vec2(.22,.059)-vec2(.006,.001)*weatherTime+swell*.015).rg-.5;
  vec2 chop=texture2D(grain,a*vec2(.14,.49)+vec2(-.002,.006)*weatherTime+ripple*.004).ba-.5;
  vec2 detail=texture2D(grain,drift*vec2(1.23,.57)-.018*weatherTime+chop*.004).gr-.5;
  vec2 n=mat2(.90,-.436,.436,.90)*slope*waveFade;
  n+=(.102*ripple+.081*chop+.054*detail)*(.68+1.08*breeze)*(1.-.54*smoothstep(600.,4100.,d));
  n+=shear*(chop*.21+ripple*.16);
  n+=vec2(.045,-.027)*offshore*waveFade*cos(wind.x*.035+wind.y*.008-t*.66+warp.x*1.4);
  // Fine rain roughens the distant surface. At close range resolve
  // individual impacts in world space, even with a telephoto lens.
  vec2 drops=vec2(0.);
  float rainPixel=length(fwidth(p.xz)),rainCrown=0.;
  if(rainfall>.001){
   drops=texture2D(grain,a*2.21+vec2(.2,-.18)*t).rg-.5;
   if(enhanced>.5&&rainPixel<.88){
    vec2 cell=p.xz*.24;
    vec4 seed=textureLod(grain,(floor(cell)+.5)/256.,0.);
    float cycle=weatherTime*(.87+.82*seed.b)+seed.a;
    vec2 point=fract(seed.rg+floor(cycle)*vec2(.618,.382));
    vec2 diff=fract(cell)-.5-.51*(point-.5);
    float radius=length(diff);
    float age=fract(cycle);
    float front=radius-.196*age;
    float aa=.024+.087*rainPixel;
    float inner=front+.047;
    float ring=exp(-front*front/(aa*aa))-exp(-inner*inner/(aa*aa));
    float strength=smoothstep(0.,.09,age)*(1.-smoothstep(.26,.93,age));
    strength*=1.-smoothstep(.09,.85,rainPixel);
    strength*=1.-smoothstep(.18,.238,radius);
    drops+=diff/max(.012,radius)*ring*strength*.86;
    // A short catch of skylight on the windward lip, fading before
    // the disturbance reaches the edge of its cell.
    rainCrown=max(0.,ring)*strength*(.53+clamp(dot(diff,gustDir)*3.,-.48,.47));
   }
  }
  // Keep the silhouette, reflected sky and whitewater on the same swell.
  n=n*mix(.58,1.,sea.w)*(1.-.38*rainfall)-sea.xy*(1.+.33*dusk);
  // Low, wind-driven wavelets break up the terminal reflection.
  n+=harbourLight*(.69*n+.035*vec2(longWave,crossWave));
  n+=drops*.081*rainfall+washHeight*(.068*chop+vec2(.032,.046));
  // Two asynchronous wind seas. Filter by the actual pixel footprint
  // so a telephoto lens resolves crests that would shimmer in chase view.
  vec4 spectrum=vec4(0.);
  float fetch=0.;
  if(enhanced>.5){
   float pixel=length(fwidth(wind));
   float coarse=1.-smoothstep(2.,15.,pixel);
   float fine=1.-smoothstep(.5,4.,pixel);
   vec2 field=wind+warp*19.+swell*8.;
   mat2 turn=mat2(.8,.6,-.6,.8);
   vec4 aSea=texture(windSea,vec3(field/246.,weatherTime*.063))-.5;
   vec4 bSea=texture(windSea,vec3(turn*field/73.+.37,weatherTime*.117))-.5;
   bSea.xy=bSea.xy*turn;
   spectrum=aSea*coarse+.59*bSea*fine;
   fetch=(.28+.72*sea.w)*(.72+.44*energy);
   n+=mat2(.90,-.436,.436,.90)*spectrum.xy*(.235+.39*heavy-.24*rainfall)*fetch;
  }
  vec3 normal=normalize(vec3(n.x,1.,n.y));
  vec3 ray=reflect(-v,normal);
  vec2 uv=.5+clipPos.xy/clipPos.w*vec2(.5,-.5);
  // Project wave tilt onto the screen axes as the camera orbits. Taper
  // distortion near the horizon and edges instead of stretching border texels.
  vec2 tilt=(mat3(viewMatrix)*vec3(n.x,0.,n.y)).xy;
  vec2 edge=min(uv,1.-uv);
  float distortion=smoothstep(0.,.046,min(edge.x,edge.y));
  vec2 bend=vec2(tilt.x,-dot(n,v.xz))*vec2(.074,.132);
  // Keep horizontal ripples visible even when the photo lens looks
  // almost parallel to the sea and distant normals have faded out.
  float lowView=1.-smoothstep(.025,.26,v.y);
  bend*=distortion*(1.-.38*lowView);
  bend.y+=distortion*lowView*(.014*ripple.x+.009*chop.y+.006*warp.x);
  // A long lens resolves shorter ripples. Broaden the reflected
  // image along the vertical ripple direction, leaving the subject sharp.
  vec2 sampleUV=uv+bend;
  if(lensPower>.001){
   sampleUV+=distortion*lensPower*(.57*bend+vec2(.006*detail.x,.021*detail.y+.013*ripple.y));
  }
  vec3 image=texture2D(reflected,clamp(sampleUV,.001,.999)).rgb;
  if(lensPower>.001){
   vec2 blur=vec2(.0013*chop.r,.004+.012*abs(ripple.y)+.004*breeze)*lensPower;
   vec3 spread=texture2D(reflected,clamp(sampleUV+blur,.001,.999)).rgb+
               texture2D(reflected,clamp(sampleUV-blur,.001,.999)).rgb;
   image=mix(image,spread*.5,.52*lensPower);
  }
  float fresnel=.066+.86*pow(1.-clamp(dot(v,normal),0.,1.),3.65);
  float light=.48+swell.x*.37+dot(n,vec2(.46,.87))*.81+longWave*(.036+.045*heavy)*waveFade+warp.y*.1;
  vec3 inlet=mix(vec3(.012,.152,.162),vec3(.04,.42,.354),light);
  vec3 strait=mix(vec3(.012,.077,.161),vec3(.045,.275,.39),light);
  float blueWater=clamp(.69*offshore+.29*sea.w+.12*warp.r,0.,1.);
  vec3 base=mix(inlet,strait,blueWater);
  base=mix(base,vec3(.075,.11,.15)+light*vec3(.05,.10,.126),rainfall);
  base=mix(base,vec3(.048,.097,.147)+light*vec3(.147,.136,.112),dusk);
  base+=mix(vec3(.0,.034,.009),vec3(-.018,-.018,.032),blueWater)*dusk;
  base+=vec3(.008,.045,.042)*(swell.r+warp.g+.46*detail.x);
  base=mix(base,vec3(.016,.055,.115)+light*vec3(.025,.065,.11),night);
  // Average the broad reflection over small sunset ripples. Keep the
  // sharp facets for sun glitter without turning whole rows of water gold.
  float grazing=pow(1.-clamp(v.y,0.,1.),3.65);
  fresnel=mix(fresnel,.095+.67*grazing,.55*dusk);
  if(rainfall>.001){
   // A steep back-facing ripple reflects neighbouring water. Avoid
   // clamping an entire wave face to the same flat patch of sky.
   float viewSlope=dot(v,normal);
   float rounded=.5*(viewSlope+sqrt(viewSlope*viewSlope+.034));
   float visibleSky=smoothstep(-.21,.17,ray.y);
   float wetFace=.08+.88*pow(max(0.,1.-rounded),3.3)*(.32+.68*visibleSky);
   fresnel=mix(fresnel,wetFace,rainfall);
  }
  // Blend grazing reflections into the local water and sky colours.
  float scatter=lowView*clamp(.34+.17*ripple.y+.12*chop.x,.22,.48);
  vec3 softened=mix(sqrt(max(image,vec3(0.))),mix(base,sqrt(haze),.44),scatter);
  vec3 c=mix(base,softened,fresnel*(1.-.16*lensPower));
  if(enhanced>.5){
   // A cool trough and a translucent windward lip. Clouds soften the
   // horizon reflection while the silvery break follows the light.
   float facing=max(0.,dot(ray,lightDir));
   float rim=smoothstep(.035,.38,spectrum.z+.46*spectrum.w);
   float sunward=max(0.,dot(-v.xz,lightDir.xz));
   float skyFace=smoothstep(-.12,.34,ray.y);
   float shadeWave=clamp(.72*dot(normal.xz,lightDir.xz)+.75*spectrum.z,-.42,.48);
   c*=1.+fetch*shadeWave*(.38+.33*rainfall);
   c+=fetch*rim*(.24+.76*sunward)*mix(mix(vec3(.024,.12,.114),vec3(.049,.075,.084),rainfall),vec3(.145,.078,.035),dusk)*(1.-.86*night);
   vec3 silver=mix(vec3(.55,.63,.69),vec3(.92,.69,.49),dusk);
   if(rainfall>.001){
    float openSea=rainfall*sea.w*waveFade;
    float face=dot(normal.xz,lightDir.xz);
    float trough=1.-smoothstep(-3.8,1.9,sea.z+face*6.);
    c*=1.-openSea*(.11+.29*trough);
    float sheen=smoothstep(-.03,.19,face+.046*spectrum.z);
    float silhouette=smoothstep(.4,4.7,sea.z);
    c+=openSea*silhouette*(.24+.76*sheen)*vec3(.046,.078,.086);
    float path=pow(facing,19.)*(.48+.52*sheen);
    float brokenLight=smoothstep(-.31,.46,detail.x+.72*chop.y+.32*ripple.g);
    float gleam=.14*skyFace+.55*path+.95*pow(facing,155.);
    // Small facets pick out broken silver ridges under gaps in cloud.
    // Attenuate them by pixel footprint before they shimmer at a distance.
    float streaks=smoothstep(-.17,.47,detail.g+.63*chop.x+.55*spectrum.x);
    float facets=streaks*brokenLight*(1.-smoothstep(1.2,6.,length(fwidth(wind))));
    gleam+=openSea*(sheen*brokenLight*(.18+.61*path)
      +facets*(.14+.46*sheen+.67*path)*(.46+.54*silhouette));
    c+=silver*rainfall*gleam*(.36+.64*fresnel)*(1.-.38*trough);
    c=mix(c,vec3(dot(c,vec3(.21,.72,.07)))*vec3(.84,1.,1.1),openSea*.29);
   }
   c+=vec3(.022,.037,.059)*skyFace*(1.-night)*(.5+.5*mistLevel);
  }
  c+=harbourLight*vec3(.185,.178,.151)*smoothstep(.056,.155,dot(n,vec2(.61,.79))+.034*ridge)*waveFade;
  vec2 rel=p.xz-hullPose.xy;
  float shade=0.,contact=0.;
  if(dot(rel,rel)<640000.){
   mat2 axes=mat2(hullPose.z,-hullPose.w,hullPose.w,hullPose.z);
   vec2 q=axes*rel;
   // Bow searchlight. Use hull coordinates so changing the view cannot
   // turn the light. Modulate the pool with the same waves as the sea.
   if(night>0.&&q.y< -110.){
    float reach=-q.y-82.;
    float width=14.+reach*.25;
    float pool=smoothstep(55.,134.,reach)*(1.-smoothstep(183.,365.,reach));
    float across=(q.x+5.*n.x)/width;
    pool*=exp(-2.1*across*across)*night;
    c+=vec3(.86,.9,.79)*pool*clamp(.24+.44*light+1.4*n.y,.13,.84);
   }
   vec2 slope=axes*lightDir.xz/max(.095,lightDir.y);
   float end=max(0.,abs(q.y)-88.);
   float hullEdge=max(abs(q.x)+end*.5-28.5,abs(q.y)-112.);
   contact=1.-smoothstep(-4.,22.,hullEdge);
   q+=axes*(n*24.+swell*5.);
   shade=max(shadeDeck(q,slope,vec2(28.,106.),15.),
             shadeDeck(q+vec2(0.,12.),slope,vec2(26.,77.),41.));
   shade=max(shade,max(shadeDeck(q+vec2(0.,65.),slope,vec2(23.,15.),58.),
                       shadeDeck(q-vec2(0.,40.),slope,vec2(23.,15.),58.)));
   float direct=clamp(1.-.91*rainfall-1.14*mistLevel-.85*night,0.,1.);
   shade*=direct*(1.-smoothstep(665.,795.,length(rel)));
   c*=1.-.19*contact-.155*shade;
  }
  float sunlight=dusk>.001?directSun(p):1.;
  float spec=max(dot(ray,lightDir),0.);
  vec3 sunTint=mix(vec3(1.,.94,.77),vec3(1.,.51,.18),dusk);
  sunTint=mix(sunTint,vec3(.48,.68,.99),night);
  float glint=.15*pow(spec,36.)+.47*pow(spec,300.)+1.18*pow(spec,1050.);
  // Mip-filtered glints follow the reflected sun and break up at grazing angles.
  float sparkle=smoothstep(.11,.38,detail.x+.56*ripple.y+.38*chop.x);
  glint+=sparkle*pow(spec,182.)*.94*(1.-night);
  // Small, drifting groups of glints. Reduce contrast beyond pixel resolution.
  float facets=smoothstep(.03,.41,detail.y+.58*ripple.x+.29*chop.y);
  float glimmer=mix(.38,1.62,facets);
  glint=mix(glint,glint*glimmer+.39*facets*pow(spec,92.),dusk*(1.-smoothstep(500.,2700.,d)));
  // Brief highlights where crossing wavelets tip toward the setting sun.
  if(dusk>.01 && fetch>0.){
   float facet=smoothstep(.06,.34,spectrum.x-.45*spectrum.y+.31*spectrum.w);
   glint+=dusk*fetch*facet*(.8*pow(spec,62.)+1.6*pow(spec,420.));
  }
  // Constrain capillary flashes to the sun path. The footprint includes
  // foreshortening, so telephoto views resolve more of the same facets.
  float glitter=0.;
  if(enhanced>.5&&dusk>.001){
   vec2 axis=normalize(lightDir.xz);
   vec2 across=vec2(-axis.y,axis.x);
   vec2 uv=vec2(dot(p.xz,across),dot(p.xz,axis))*vec2(.66,.44);
   float footprint=max(length(dFdx(uv)),length(dFdy(uv)));
   float spread=.158+.26*v.y;
   float offAxis=dot(v.xz,across)/spread;
   float path=exp(-offAxis*offAxis)*smoothstep(.38,.91,-dot(v.xz,axis));
   if(path>.002){
    vec2 shift=vec2(swell.x+.36*chop.y,swell.y+.17*ripple.x);
    float stars=glitterBand(uv*3.5+shift,footprint*3.5,1.51)
               +glitterBand(uv+shift*.61,footprint,.98)
               +.81*glitterBand(uv*.25+shift*.47,footprint*.25,.64)
               +.58*glitterBand(uv*.061+shift*.18,footprint*.061,.38);
    float alignment=.21*pow(spec,4.)+.62*pow(spec,18.)+.48*pow(spec,87.);
    glitter=sunlight*dusk*path*alignment*stars*(1.-.93*shade)*(1.-mistLevel)*(1.-rainfall);
   }
  }
  // Moonlight should break into dim patches instead of white bands.
  glint*=mix(1.,(.085+.16*facets+.08*sparkle)*(.63+.37*cos(skyPlan.w)),night);
  if(night>.001){
   // A broken column of reflected lunar light follows the viewer's bearing.
   vec2 look=-v.xz/max(.001,length(v.xz));
   vec2 moonDir=normalize(lightDir.xz);
   float path=1.-smoothstep(.01,.11+.085*v.y,length(look-moonDir)+.037*chop.y);
   float phase=.29+.71*pow(.5+.5*cos(skyPlan.w),2.);
   float silver=smoothstep(.03,.51,ripple.x+.58*detail.y+.17*chop.x);
   glint+=night*phase*path*(.065+.98*silver*silver)*smoothstep(.6,.99,spec)*(1.-smoothstep(.38,.84,v.y));
  }
  glint*=1.-rainfall;
  glint*=(1.-mistLevel)*(1.-.84*shade);
  // Roll off highlights before they clip to yellow stripes.
  vec3 gleam=sunTint*glint*sunlight;
  c+=mix(gleam,(1.-c)*(1.-exp(-gleam*1.23)),dusk);
  vec3 foamTint=mix(vec3(.75,.89,.86),vec3(.23,.42,.49),night);
  foamTint=mix(foamTint,vec3(.91,.64,.47),dusk);
  // Keep the current's surface distortion, but break up moonlit foam
  // into faint flecks instead of continuous bright bands across the pass.
  float ripFoam=smoothstep(-.18+.26*night,.37+.18*night,chop.x+ripple.y);
  c=mix(c,foamTint,(.51-.25*dusk-.38*night)*min(shear,1.45)*ripFoam*waveFade);
  // Body, tapered tail and flukes beneath the refracting surface.
  // Reject the water outside the pod before checking individual wakes.
  if(diverCount>0&&all(lessThanEqual(abs(p.xz-diverBounds.xy),diverBounds.zw)))
  for(int i=0;i<${seaLifeSlots};i++){
   if(i>=diverCount)break;
   vec2 delta=p.xz-divers[i].xy;
   float size=dives[i].x,depth=dives[i].y;
   if(dot(delta,delta)>size*size*2.6)continue;
   // Project the animal's axis and sample depth along it. A steep
   // spyhop leaves a short footprint, a level pass shows the whole tail.
   vec4 pose=divePose[i];
   vec2 forward=divers[i].zw;
   float reach=max(.28,sqrt(max(0.,1.-pose.x*pose.x)));
   float along=dot(delta,forward)/size;
   depth=max(0.,depth-size*pose.x*clamp(along/reach,-.94,.94));
   delta+=n*(depth*.58+2.4);
   float u=dot(delta,forward)/(size*reach);
   float lateral=dot(delta,vec2(-forward.y,forward.x))/size;
   float side=abs(lateral+.036*sin(t*3.+u*4.)*(1.-smoothstep(-.88,.07,u)));
   float body=length(vec2((u-.15)*1.28,side/pose.z));
   float tail=length(vec2((u+.47)*2.1,side*9.));
   float fin=length(vec2((u+.82+side*.43)*11.,side*2.7));
   float flipper=length(vec2((u-.34+side*.62)*9.,(side-.22)*5.7));
   if(pose.w==2.)flipper=length(vec2((u-.39+side*.63)*10.,(side-.36)*3.6));
   float edge=pose.w==3.?length(vec2(u,side*2.7)):min(min(body,flipper),min(tail,fin));
   float mask=1.-smoothstep(.74,1.08+depth*.021,edge);
   float foamPath=(1.-smoothstep(.05,.22,side))*smoothstep(-1.54,-.92,u)*(1.-smoothstep(-.45,.12,u));
   float caustic=smoothstep(.10,.47,chop.x+.33*ripple.g+.16*ridge);
   float sunlit=(1.-rainfall*.7)*(1.-night);
   float whiteMark=0.;
   if(pose.w==1.){
    vec2 mark=vec2((u-.47)*7.,(lateral+.06*pose.y)*13.);
    mark.y=abs(mark.y)-2.05;
    whiteMark=.68*(1.-smoothstep(.48,1.16,length(mark)));
    whiteMark+=.19*(1.-smoothstep(.42,1.,length(vec2((u+.23)*6.,side*6.))));
   }else if(pose.w==2.)whiteMark=.56*(1.-smoothstep(.4,1.,flipper));
   else if(pose.w==0.)whiteMark=.21*smoothstep(.045,.17,side);
   float transmission=exp(-depth*mix(.093,.067,enhanced));
   if(enhanced>.5){
    caustic+=.27*(1.-smoothstep(.01,.105,abs(spectrum.x+.51*chop.y)))*transmission;
    mask*=1.-.19*smoothstep(.21,.59,abs(spectrum.y)+depth*.006);
   }
   vec3 scatter=vec3(.018,.137,.168)*sunlit;
   vec3 hide=vec3(.009,.036,.051)+sunlit*(vec3(.08,.14,.14)*caustic+vec3(.32,.63,.58)*whiteMark);
   float cover=dives[i].z*(1.-.74*fresnel);
   c=mix(c,mix(scatter,hide,transmission),mask*cover*(.25+.57*transmission));
   // Thin, broken meniscus and soft occlusion, confined to the wet flank.
   float contact=cover*transmission*(1.-smoothstep(4.,10.,depth));
   float rim=1.-smoothstep(.02,.26,abs(body-1.04+.09*chop.x));
   c*=1.-contact*.29*(1.-smoothstep(.74,1.32,edge));
   c+=vec3(.39,.56,.54)*contact*rim*(.08+.27*caustic)*sunlit;
   c+=vec3(.018,.68,.93)*night*(.035+bloom)*(.87*foamPath+.53*mask*dives[i].z)*dives[i].w*(.22+.78*smoothstep(-.18,.34,ripple.r+detail.y));
  }
  // Low sunlight passes through thin, steep crests facing the viewer.
  float through=smoothstep(.49,.94,-dot(v.xz,lightDir.xz));
  float lip=smoothstep(.35,1.15,sea.z+ridge*.22)*smoothstep(.005,.034,length(sea.xy));
  c+=mix(vec3(.04,.19,.14),vec3(.29,.16,.065),dusk)*lip*through*(1.-night)*(1.-.75*rainfall)*(1.-shade);
  float crest=.46*longWave+.21*crossWave+.42*ridge+.31*swell.y;
  // Only short stretches break, with gaps where crossing swells cancel.
  crest+=rainfall*(.22*crossing+.31*(energy-.5)+.21*swell.x+.09*ridge);
  float caps=smoothstep(.52,.96,crest+.26*chop.x)*smoothstep(.12,.62,ripple.x+.44*detail.y+.4);
  caps*=mix(1.,.4+.6*smoothstep(-.28,.36,chop.y+.6*ripple.y+.2*crossing),rainfall);
  // Broken streaks ride steep, high sections of the swell. Wind peels
  // foam off the crests, with only small ripples surviving in the lee.
  float spindrift=smoothstep(2.3,5.7,sea.z+1.7*chop.y+.85*ripple.x);
  spindrift*=smoothstep(.021,.091,length(sea.xy)+.054*detail.y+.03*chop.x);
  float foamCover=max(caps*smoothstep(.39,1.,breeze),rainfall*spindrift);
  if(enhanced>.5){
   float breaker=smoothstep(.23,.56,spectrum.w+.48*spectrum.z+.12*chop.x);
   float lace=smoothstep(-.27,.28,detail.y+.64*ripple.x+.4*chop.y);
   foamCover=foamCover*(.55+.36*lace)+rainfall*breaker*(.26+.66*lace)*fetch;
  }
  if(rainfall>.001){
   // The fastest part of a crest breaks first. Leave streaks of bubbles
   // on the rear slope, with quieter gaps between passing wave groups.
   float slopeWind=dot(sea.xy,vec2(.90,-.436));
   float peak=sea.z+.82*ridge+.64*chop.r+1.1*spectrum.z;
   float spill=smoothstep(2.65,5.9,peak)*smoothstep(.025,.155,length(sea.xy)+.03*ripple.x);
   float curl=1.-smoothstep(.024,.154,abs(slopeWind+.072+.044*crossWave));
   float trailing=smoothstep(.025,.23,slopeWind);
   float bubbles=smoothstep(-.26,.32,ripple.y+.54*chop.x+.42*detail.y+.21*crossWave);
   float threads=smoothstep(.12,.58,ripple.x+.45*detail.y+.23*chop.r);
   float whitewater=spill*(.16+.84*bubbles)*(.29+.91*curl+.39*trailing);
   whitewater+=.31*threads*trailing*smoothstep(1.2,4.2,peak)*(.52+.48*energy);
   foamCover=mix(foamCover,.32*foamCover+whitewater,rainfall);
   spindrift*=mix(1.,.33+.64*curl,rainfall);
  }
  c+=vec3(.088,.112,.13)*rainCrown*rainfall;
  c=mix(c,foamTint,.23*smoothstep(.17,.97,washHeight)*(.63+.55*ripple.x));
  float spray=spindrift*smoothstep(.36,.91,breeze)*smoothstep(.08,.39,ripple.x+.4*detail.y);
  vec3 foamColour=mix(vec3(.81,.92,.94),vec3(.79,.855,.89),rainfall);
  c=mix(c,foamColour,min(.93,foamCover*.78+spray*.39)*waveFade*sea.w);
  vec2 local=(p.xz-shoalOrigin)/shoalSpan;
  vec2 coast=texture2D(shoals,local+.5).rg;
  float shoreFade=(1.-smoothstep(.39,.49,max(abs(local.x),abs(local.y))))*(1.-smoothstep(3150.,5200.,d));
  float metres=coast.r*96.;
  float beach=coast.g;
  float fringe=clamp(.47+swell.x+.35*warp.x,.0,1.);
  // Estimated optical depth. Gravel shelves drop faster than sand.
  float depthBelow=max(0.,metres*mix(.37,.105,beach)*(.72+.55*fringe)+sea.z);
  float visibleBed=exp(-depthBelow*.21)*(1.-smoothstep(65.,94.,metres));
  vec3 tint=mix(vec3(.054,.36,.322),vec3(.256,.498,.388),beach);
  tint+=vec3(.014,.084,.089)*(1.-smoothstep(1.,8.,depthBelow));
  tint*=.76+.32*light+.32*fringe+.22*chop.y;
  // Refract a stationary cobble bed, with a dark lee edge under each stone.
  if(metres<42.&&d<1250.){
   vec2 bottom=(p.xz+n*min(depthBelow,5.)*1.7+warp*3.)*.00068;
   vec2 rock=texture2D(grain,bottom).rg;
   float relief=smoothstep(.44,.65,rock.x+.21*(rock.y-.5));
   float lee=smoothstep(.44,.65,texture2D(grain,bottom+.0013*lightDir.xz).r);
   float clarity=(1.-beach)*(1.-smoothstep(19.,42.,metres))*(1.-smoothstep(720.,1250.,d));
   tint=mix(tint,tint*(1.-.52*lee)+vec3(.12,.095,.062)*relief,clarity);
  }
  if(enhanced>.5&&metres<94.&&shoreFade>0.){
   // Sand reflects more light through the water than the dark granite bed.
   float clearWater=(1.-rainfall*.87)*(1.-night)*(1.-mistLevel*.56);
   float optical=depthBelow*(1.18-.4*beach);
   vec3 absorption=exp(-vec3(.36,.095,.13)*optical);
   vec3 bottomLight=tint*absorption+vec3(.008,.22,.213)*(1.-absorption);
   float sunPool=1.-cloudCover(p.xz,weatherTime);
   if(d<1600.&&optical<12.){
    // Refracted, intersecting light filaments on the stationary seabed.
    vec2 floorUV=(p.xz+1.9*n+warp*1.2)*.0024;
    vec2 lens=texture2D(grain,floorUV+weatherTime*.0031).rg
      +texture2D(grain,floorUV.yx*1.47-weatherTime*.0042).gb-1.;
    vec2 line=1.-smoothstep(vec2(.007),vec2(.072),abs(lens));
    float net=max(line.x,line.y)+line.x*line.y*.4;
    bottomLight+=vec3(.14,.22,.17)*net*sunPool*exp(-.19*optical)*(1.-smoothstep(710.,1600.,d));
   }
   tint=mix(tint,bottomLight+vec3(.006,.057,.065),clearWater*.88);
   visibleBed=mix(visibleBed,exp(-optical*.135)*(1.-smoothstep(61.,94.,metres)),clearWater);
  }
  c=mix(c,tint,visibleBed*shoreFade*(.76-.46*fresnel)*(1.-.51*rainfall-.32*dusk-.88*night));
  if(metres<90.&&beach<.6&&d<1800.){
   float shelf=smoothstep(12.,26.,metres)*(1.-smoothstep(48.,90.,metres));
   float beds=smoothstep(.22,.54,warp.x+.52+.28*swell.y)*shelf*shoreFade;
   beds*=(1.-smoothstep(.28,.6,beach))*(1.-smoothstep(950.,1800.,d));
   float surge=sin(swashPhase(p.xz,t)-.075*metres);
   vec2 kelpUV=(p.xz+gustDir*(surge*(1.4+2.3*breeze)+washHeight*5.)+warp*35.+swell*4.+n*4.+vec2(longWave,crossWave)*.65)/187.;
   vec4 blades=texture2D(kelp,kelpUV);
   // Subsurface fronds trail down-current at two optical depths. Vary
   // refraction by layer so the submerged bed shifts under the canopy.
   if(d<820.&&beds>.015){
    vec2 look=v.xz/max(.42,abs(v.y));
    float clear=beds*(1.-smoothstep(495.,820.,d))*(1.-.85*rainfall)*(1.-night)*(1.-.82*fresnel);
    for(int layer=0;layer<2;layer++){
     float h=layer==0?6.:2.4;
     vec2 drift=gustDir*(1.9*sin(.78*t+warp.y*4.+h)+2.*h);
     vec2 refracted=(p.xz+drift-look*h*.45+n*h*1.4+warp*4.+swell*.65)/(69.+h*3.)+vec2(.17,.39)*h;
     vec4 leaves=texture2D(kelp,refracted);
     vec3 pigment=mix(leaves.rgb*vec3(.71,.93,.54),vec3(.012,.089,.085)*leaves.a,h*.117);
     float weight=clear*(.89-.042*h)*(.84+.25*ripple.g);
     c=c*(1.-weight*leaves.a)+weight*pigment;
    }
   }
   float cover=beds*.94*(1.-.20*fresnel);
   c=c*(1.-cover*blades.a)+cover*blades.rgb*(.83+.14*light-.21*rainfall-.15*dusk-.69*night);
  }
  // Travel time grows faster per metre in the shallows. The phase
  // contours curl around headlands and boulders as the front comes in.
  float travel=2.07*(sqrt(metres+4.)-2.);
  float incoming=swashPhase(p.xz,t)+travel+.64*swell.x+.31*warp.y;
  float resolved=1.-smoothstep(.56,2.6,fwidth(incoming));
  float rockySurf=1.-smoothstep(.26,.57,beach);
  if(metres<62.&&rockySurf>0.){
   float breakAt=12.+10.*beach+8.*breeze+6.*swell.y;
   float surf=1.-smoothstep(breakAt*.54,breakAt+17.,metres);
   float lipPhase=sin(incoming);
   float peel=smoothstep(-.26,.34,swell.x+.59*warp.y+.27*chop.x+.18);
   // Time since the last crest. The trailing foam moves shoreward more
   // slowly than the leading edge and decays without a history buffer.
   float age=fract((incoming-1.57)*.159155);
   float trail=smoothstep(0.,.09,age)*(1.-smoothstep(.12,.85,age));
   vec2 flow=texture2D(grain,vec2(travel*.013+t*.009,dot(p.xz,vec2(.0016,.0011)))+warp*.009).rg;
   float lace=smoothstep(.24,.65,.59*flow.r+.41*flow.g+.45*detail.x+.21*ripple.y-.27*age);
   float wash=smoothstep(.64,1.,lipPhase+.26*chop.x)*(.25+.75*lace);
   float suds=(wash+.76*trail*lace)*surf*peel*resolved;
   float cling=(1.-smoothstep(1.,6.+4.*beach,metres))*smoothstep(.26,.72,flow.g+.5*chop.x);
   c+=vec3(.013,.053,.044)*surf*lipPhase*resolved*rockySurf*shoreFade*(1.-night);
   // The return flow pulls strands offshore while bubbles linger in pockets.
   // Broken current seams curl around rocky points.
   float seam=sin(.23*metres+.73*sin(.065*metres-t*.49)+warp.y*7.+swell.x*3.-t*.29);
   float eddy=smoothstep(.72,1.,seam)*lace*resolved*smoothstep(8.,29.,metres)*(1.-smoothstep(40.,61.,metres));
   c+=vec3(.043,.092,.074)*eddy*rockySurf*shoreFade*(1.-beach)*(1.-night);
   float reach=6.+8.*beach+5.*breeze;
   float retreat=metres/reach-.49+.38*sin(swashPhase(p.xz,t)-1.22)+.24*chop.y;
   float strands=(1.-smoothstep(.03,.31,abs(retreat)))*smoothstep(.29,.7,flow.r+.32*detail.y);
   float pocket=(1.-peel)*cling*(.54+.46*flow.r);
   float froth=.76*abs(washHeight)*surf+max(suds,cling*.51)+.28*strands*resolved+.28*pocket;
   if(enhanced>.5){
    // Follow the distance contour around each exposed rock, including its lee.
    vec2 stepUV=vec2(4./shoalSpan,0.);
    vec2 gradient=vec2(texture2D(shoals,local+.5+stepUV).r,texture2D(shoals,local+.5+stepUV.yx).r)-coast.rr;
    float windward=clamp(.48-10.*dot(gradient,gustDir),.08,.95);
    float collar=1.-smoothstep(.4,2.9+windward*4.,abs(metres-2.1-1.1*lipPhase-1.3*chop.y));
    froth+=collar*(.14+.61*windward)*(.21+.79*lace)*resolved;
   }
   c=mix(c,foamTint,min(.92,froth*rockySurf*shoreFade*(.61+.29*breeze)));
  }
  // Blend directly into the sea so the ring cannot flicker against it.
  if(checkpoint.z>0.){
   float edge=length(p.xz-checkpoint.xy)-checkpoint.z;
   float aa=max(fwidth(edge),1.);
   float ring=1.-smoothstep(0.,2.6+aa,abs(edge));
   float pulse=.5+.5*cos(navTrail.w*2.65);
   float glow=1.-smoothstep(0.,14.+aa,abs(edge));
   c=mix(c,vec3(.34,1.,.80),(.49*ring+glow*(.13+.19*pulse))*min(1.,9./aa));
   if(navTrail.x>0.){
    vec2 line=checkpoint.xy-hullPose.xy;
    vec2 dir=line/max(1.,length(line)),q=p.xz-hullPose.xy;
    float along=dot(dir,q),across=abs(dot(vec2(-dir.y,dir.x),q));
    float notch=along+across*.61;
    float mark=abs(mod(notch+40.,80.)-40.);
    float fade=smoothstep(115.,170.,along)*(1.-smoothstep(navTrail.x-58.,navTrail.x,along));
    float band=1.-smoothstep(2.,6.+aa,mark);
    c=mix(c,vec3(.46,1.,.84),fade*band*(1.-smoothstep(15.,21.,across))*(.52+.19*cos(along*.014-navTrail.w*3.)));
   }
  }
  if(clearedRing.w>0.){
   float d=length(p.xz-clearedRing.xy)-clearedRing.z;
   c=mix(c,vec3(.55,1.,.89),clearedRing.w*(1.-smoothstep(0.,12.,abs(d))));
  }
  if(navTrail.y>0.){
   vec2 q=p.xz-hullPose.xy;
   float aft=dot(q,vec2(-hullPose.w,hullPose.z));
   float side=dot(q,hullPose.zw);
   float offset=abs(side-navTrail.z*(aft-97.)*(.54+.001*aft));
   float path=1.-smoothstep(1.8,4.,offset);
   float dash=1.-smoothstep(12.,15.,mod(aft,22.));
   c=mix(c,vec3(1.,.67,.21),.88*smoothstep(99.,110.,aft)*(1.-smoothstep(205.,245.,aft))*dash*path);
  }
  if(riskRing.z>0.){
   float rim=abs(length(p.xz-riskRing.xy)-riskRing.z);
   c=mix(c,vec3(1.,.48,.055),(.69+.17*cos(navTrail.w*3.))*(1.-smoothstep(1.,8.+fwidth(rim),rim)));
  }
  float shadowCloud=cloudCover(p.xz,t);
  // Hot cores approach ivory, with amber edges. Let cloud shadows
  // interrupt the path instead of laying a continuous stripe over it.
  if(glitter>0.){
   vec3 warmth=mix(vec3(1.,.57,.18),vec3(1.,.96,.76),smoothstep(.05,.49,glitter));
   c+=max(vec3(0.),1.-c)*(1.-exp(-4.8*glitter*warmth))*(1.-.79*shadowCloud);
  }
  c*=sqrt(patchLight(shadowCloud,night,rainfall,mistLevel,dusk));
  c+=vec3(.029,.012,.004)*sunlight*dusk*(1.-shadowCloud)*pow(max(0.,dot(normalize(p-cameraPosition),lightDir)),6.);
  // Let drifting banks vary the optical depth continuously across the sea.
  float optical=d*density*(1.+mistLevel*(.12+.26*warp.x+.14*warp.y));
  if(mistLevel>.01){
   float bank=fogBank(mix(cameraPosition.xz,p.xz,.62),t);
   optical*=1.+mistLevel*.64*(bank-.5);
  }
  vec3 horizonTone=mix(sqrt(haze),1.055*pow(haze,vec3(1./2.4))-.055,rainfall);
  vec3 seaColor=mix(c,horizonTone,1.-exp(-optical*optical));
  // The water shader already produces display colours. The photo pass
  // works in linear light, including reflections and the shoreline.
  if(photoTarget)seaColor=mix(seaColor/12.92,pow(max(vec3(0.),(seaColor+.055)/1.055),vec3(2.4)),step(vec3(.04045),seaColor));
  // The opaque sea can mark its own pixels in the offscreen photo buffer.
  // The lens restores opaque alpha after separating reflections from hulls.
  gl_FragColor=vec4(seaColor,photoTarget?0.:1.);
 }`}))
water.rotation.x=-PI/2;S.add(water)
// Angular sandstone shelves and smaller cobbles. Place the long axis
// parallel to the bank and keep their centres on the landward side.
const cameraBlocks=new Map()
function buildShore(){
 const terraces=villaSites.map(shoreAnchor)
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
  // Scattered low cobbles in sandy coves. Keep the shoreline seed and
  // the navigable edge unchanged, including the terminal approaches.
  if(a[3]+b[3]>1.22){
   for(let s=16;s<length;s+=31){
    const x=a[0]+dx*s/length,z=a[2]+dz*s/length
    if(sin(x*.11+z*.153)<-.21||apronDistance(x,z)<160||landingDistance(x,z)<90||deltaPort.contains(x,z))continue
    const id=Math.floor(x/3000)+','+Math.floor(z/3000)
    if(!groups.has(id))groups.set(id,[])
    for(let j=0;j<6;j++){
     const r=.54+2.9*(.5+.5*cos(x+j*4.3))**2,offset=9*sin(j*2.4+z)
     const inset=1.1+2.6*cos(x*.74+j*1.8)
     const m=new T.Matrix4().makeRotationY(-Math.atan2(dz,dx)+.59*sin(s+j))
     m.scale(new V(r*1.43,r*.56,r)).setPosition(x-nx*inset-nz*offset,.19*r,z-nz*inset+nx*offset)
     groups.get(id).push([m,new T.Color(0x817363).multiplyScalar(.72+.29*sin(x+2*j))])
    }
   }
  }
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
   // Keep the low waterline rocks, but clear the actual rotated terrace
   // footprint of high outcrops before registering camera obstructions.
   const top=(ledge?base:h*.27)+h
   const intrudes=waterfronts.some(([u,v,,style,,height,r])=>
    (style==='launch'||top>height-.6)&&(u-x)**2+(v-z)**2<r*r)||terraces.some(site=>{
    if(top<site.y+4||Math.abs(site.u-x)>180||Math.abs(site.v-z)>180)return false
    const a=x-nx*inset-site.u,b=z-nz*inset-site.v,r=1.42*size
    return abs(a*cos(site.angle)-b*sin(site.angle))<67+r&&abs(a*sin(site.angle)+b*cos(site.angle)+20)<33+r
   })
   if(!intrudes&&top>10)
    cameraBlock(x-nx*inset,z-nz*inset,-angle,size*2.84,depth*2,(ledge?base:h*.27)+h)
   let color=new T.Color(0x393937).lerp(new T.Color(0xa49782),random()*.78)
   if(intrudes||deltaPort.contains(x,z)&&z> -24320||artSites.some(([u,v])=>(u-x)**2+(v-z)**2<49**2)
    ||poleSites.some(([u,v])=>(u-x)**2+(v-z)**2<34**2))continue
   groups.get(id).push([pose,color])
   // Small angular talus at the foot of broken bluffs. Share the existing
   // rock batch and avoid consuming the shoreline placement RNG.
   if(base>23&&k<.35&&sin(x*.13+z*.09)>.63){
    for(let j=0;j<3;j++){
     const side=(j-1)*4+sin(z+j),r=1.8+1.17*cos(x*1.53+j*2.4)
     const reach=3.6+1.5*sin(z*.63+j)
     const chip=new T.Matrix4().makeRotationY(angle+j*2.4)
     chip.scale(new V(r*1.56,r*.72,r)).setPosition(x+nx*reach+side*nz,r*.27,z+nz*reach-side*nx)
     groups.get(id).push([chip,color.clone().multiplyScalar(.68+.13*j)])
    }
   }
   if(depth>8&&(!ledge||base<h+1))surfRocks.push([x-nx*inset,z-nz*inset,depth*.93])
  }
 }
 // Embed squat, overlapping slabs in the hillside. Reuse the coastal
 // batches and leave the seed sequence for the shoreline untouched.
 for(const [x,y,z] of bareLedges.values()){
  const group=groups.get(Math.floor(x/3000)+','+Math.floor(z/3000))
  if(!group||villaSites.some(([a,b])=>(a-x)**2+(b-z)**2<110**2))continue
  const angle=.42+.46*sin(z*.017),r=12+4*cos(x*.081+z*.064)
  for(let j=0;j<2;j++){
   const pose=new T.Matrix4().makeRotationFromEuler(new T.Euler(.15*sin(x+j),angle+j*.39,.14*cos(z+j),'YXZ'))
   pose.scale(new V(r*(1.34-.45*j),r*(.47-.12*j),r*(.78-.15*j)))
   pose.setPosition(x+j*r*.43,y-r*.14,z+j*r*.21)
   group.push([pose,new T.Color(j?0x777672:0x868582)])
  }
 }
 bareLedges.clear()
 // One shared mesh with worn shoulders and a fractured crown. Blend
 // face and radial normals for rounded edges without a spherical sheen.
 const rock=new T.DodecahedronGeometry(1),material=new T.MeshLambertMaterial()
 const vertices=rock.attributes.position,normal=rock.attributes.normal
 const point=new V(),radial=new V()
 for(let i=0;i<vertices.count;i++){
  point.fromBufferAttribute(vertices,i)
  const {x,y,z}=point
  point.multiplyScalar(.93+.076*sin(x*7+y*3+z*5)+.051*cos(y*6-z*7))
  point.y+=.104*x-.07*z-.16*max(0,y-.35)
  vertices.setXYZ(i,point.x,point.y,point.z)
 }
 rock.computeVertexNormals()
 for(let i=0;i<vertices.count;i++){
  point.fromBufferAttribute(normal,i).lerp(radial.fromBufferAttribute(vertices,i).normalize(),.54).normalize()
  normal.setXYZ(i,point.x,point.y,point.z)
 }
 material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.uniforms.surfClock=weather.weatherTime;shader.uniforms.surfWind=weather.breeze
  shader.vertexShader='varying vec3 rockSite;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rockSite=(instanceMatrix*vec4(position,1.)).xyz;')
  shader.fragmentShader=graniteGLSL+swashGLSL+'uniform float surfClock,surfWind; varying vec3 rockSite; uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 uvStone=stoneUV(rockSite);
   vec3 chips=stoneGrain(grain,rockSite,uvStone,3.6);
   float mottling=texture2D(grain,uvStone*.26).g+chips.b*.56;
   diffuseColor.rgb=granite(diffuseColor.rgb,rockSite,chips,mottling*.64);
   diffuseColor.rgb=tideline(diffuseColor.rgb,rockSite,chips,mottling*.64);
   diffuseColor.rgb=rockRelief(diffuseColor.rgb,rockSite,chips,rockLight,rockRain);
   float film=wetEdge(rockSite,surfClock,surfWind,chips.g);
   float gleam=pow(1.-min(1.,abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)))),3.);
   diffuseColor.rgb=diffuseColor.rgb*(1.-.32*film)+vec3(.14,.19,.21)*film*gleam;
   float phase=rockSite.y*.36+rockSite.x*.038+rockSite.z*.016+mottling*.57;
   float line=sin(phase)*(1.-smoothstep(.42,2.6,fwidth(phase)));
   diffuseColor.rgb*=(.39+.73*mottling)*(.52+.48*smoothstep(.2,5.,rockSite.y))*(1.-.18*smoothstep(.68,1.,line));
  `)
  shader.uniforms.rockLight=weather.lightDir;shader.uniforms.rockRain=weather.rainfall
  shader.fragmentShader='uniform vec3 rockLight;uniform float rockRain;\n'+shader.fragmentShader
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
   vec3 chips=stoneGrain(grain,bed,uvBed,6.);
   float patchiness=texture2D(grain,uvBed*.65).g;
   float seam=abs(sin(.82*(bed.x-bed.z)+.3*bed.y+patchiness));
   float crack=1.-smoothstep(.012,.055+fwidth(seam),seam);
   vec3 base=granite(diffuseColor.rgb,bed,chips,patchiness);
   vec3 bedrock=tideline(base,bed,chips,patchiness)*(.60+.58*patchiness);
   diffuseColor.rgb=bedrock*(1.-.73*crack*(1.-smoothstep(.1,.5,fwidth(seam))));
  `)
 }
 const surface=material.onBeforeCompile
 material.onBeforeCompile=shader=>{
  surface(shader)
  shader.uniforms.night=weather.night
  shader.fragmentShader='uniform float night;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float glint=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
   outgoingLight+=vec3(.083,.114,.132)*glint*(1.-smoothstep(1.,5.,bed.y))*(1.-.84*night);
   #include <opaque_fragment>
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
   if(deltaPort.contains(x,z)&&z> -24320||apronDistance(x,z)<75||a[1]+(b[1]-a[1])*f<5)continue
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
 // Sparse spray follows the same impact phase as wet rock and breaking foam.
 const sprayPlane=new T.PlaneGeometry(1,1)
 const sprayPaint=new T.ShaderMaterial({uniforms:{...weather,grain:{value:grain}},transparent:true,depthWrite:false,
  vertexShader:swashGLSL+`uniform float weatherTime,rainfall;uniform vec2 gustDir;
   varying vec2 st;varying float opacity;
   void main(){
    vec3 foot=instanceMatrix[3].xyz;
    foot.xz+=instanceMatrix[2].xz*2.;
    float phase=swashPhase(foot.xz,weatherTime);
    float life=fract((phase+.22)*.159155);
    float pulse=smoothstep(.0,.16,life)*(1.-smoothstep(.16,.48,life));
    float range=length(cameraPosition-foot);
    opacity=pulse*rainfall*(1.-smoothstep(430.,980.,range))*(.46+.34*sin(foot.x*.38+weatherTime*.41));
    st=uv;
    vec3 p=foot;
    p.xz+=gustDir*life*uv.y*16.;
    p.y+=uv.y*(3.+12.*pulse)-.55;
    vec4 view=viewMatrix*vec4(p,1.);
    view.x+=position.x*(10.+life*26.);
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`uniform sampler2D grain;uniform float weatherTime;varying vec2 st;varying float opacity;
   void main(){
    vec2 q=st*vec2(2.,1.)-vec2(1.,0.);
    float mist=texture2D(grain,st*.031+vec2(.0,-weatherTime*.017)).g;
    float edge=1.-smoothstep(.09,1.,dot(q,q)+.38*(.5-mist));
    gl_FragColor=vec4(.74,.86,.9,opacity*edge*smoothstep(.18,.78,mist));
    #include <colorspace_fragment>
   }`})
 for(const tile of shelfTiles.values()){
  const plumes=tile.ledges.filter((_,i)=>i%3===1)
  if(plumes.length){
   const spray=new T.InstancedMesh(sprayPlane,sprayPaint,plumes.length)
   plumes.forEach(([m],i)=>spray.setMatrixAt(i,m))
   spray.computeBoundingSphere();spray.boundingSphere.radius+=30
   spray.userData.range=990;spray.userData.spray=true
   sceneryTiles.push(spray);S.add(spray)
  }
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
const deckGuests=[]
const {box,deck,roundPart,car,longLoad,passenger}=ferryKit(boat,deckGuests)
function ferryKit(boat,deckGuests=[]){
 function box(x,y,z,w,h,d,c,parent=boat){
  let m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}))
  m.position.set(x,y,z);parent.add(m);return m}
 function deck(y,h,w,d,cut,color,offset=0){
  let a=w/2,b=d/2,shape=new T.Shape()
  const shell=y<15&&d>140
  const corners=[[-a+cut,-b],[a-cut,-b],[a,-b+cut*2],[a,b-cut*2],[a-cut,b],[-a+cut,b],[-a,b-cut*2],[-a,-b+cut*2]]
  if(shell){
   const contour=hullCurve(corners.map(([x,z])=>[x,0,z]))
   contour.forEach(([x,,z],i)=>i?shape.lineTo(x,z):shape.moveTo(x,z))
  }else corners.forEach(([x,z],i)=>i?shape.lineTo(x,z):shape.moveTo(x,z))
  shape.closePath()
  let m=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}),new T.MeshLambertMaterial({color}))
  if(shell)m.userData.lamp=hullCode('ferry',14.4)
  m.rotation.x=-PI/2;m.position.set(0,y,offset);boat.add(m)
 }
 function roundPart(x,y,z,r,h,color,axis='y'){
  let m=new T.Mesh(new T.CylinderGeometry(r,r,h,12),new T.MeshLambertMaterial({color}))
  if(axis==='x')m.rotation.z=PI/2
  if(axis==='z')m.rotation.x=PI/2
  m.position.set(x,y,z);boat.add(m)
 }
 // Bow the bonnet, hatch and side panels between rounded corners. Use
 // the denser sections only where the ends of the lanes are visible.
 function coachwork(x,z,paint,sections,crown=0){
  const points=[],indices=[],close=abs(z)>73,stride=close?24:8
  for(const [y,w,a,b,cut] of sections){
   const n=points.length/3
   if(close){
    const rx=min(w*.81,1.54*cut),rz=min((b-a)*.38,cut*1.58)
    for(let corner=0;corner<4;corner++){
     const sx=corner<2?1:-1,sz=corner===0||corner===3?-1:1
     const cx=sx*(w-rx),cz=sz<0?a+rz:b-rz
     for(let k=0;k<=4;k++){
      const angle=(corner-1+k*.25)*PI/2
      points.push(cx+rx*cos(angle),y,cz+rz*sin(angle))
     }
     if(corner%2)points.push(0,y,sz<0?a-.085:b+.055)
     else points.push(sx*(w+.064),y,(a+b)/2)
    }
   }else for(const [u,d] of [[-w+cut,a],[w-cut,a],[w,a+cut],[w,b-cut],[w-cut,b],[-w+cut,b],[-w,b-cut],[-w,a+cut]])points.push(u,y,d)
   // The roof drops towards both gutters. Bow the ends towards the
   // wheel arches instead of cutting the glazing off on a flat plane.
   if(close&&crown)for(let j=n*3;j<points.length;j+=3){
    const lateral=(points[j]/w)**2
    points[j+1]-=crown*lateral
    points[j+2]-=.41*lateral*(points[j+2]-(a+b)*.5)/(b-a)
   }
   if(n)for(let j=0;j<stride;j++){
    const l=n+j,r=n+(j+1)%stride
    indices.push(l-stride,l,r,r,r-stride,l-stride)
   }
  }
  const n=points.length/3-stride
  if(close){
   const [y,,a,b]=sections.at(-1),centre=points.length/3
   points.push(0,y,(a+b)/2)
   for(let i=0;i<stride;i++)indices.push(centre,n+(i+1)%stride,n+i)
  }else for(let i=1;i<stride-1;i++)indices.push(n,n+i+1,n+i)
  const g=new T.BufferGeometry().setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.computeVertexNormals()
  const m=new T.Mesh(g,new T.MeshLambertMaterial({color:paint}))
  m.position.set(x,15.15,z);boat.add(m)
  return m
 }
 function car(x,z,paint,tall,variant){
  const y=15.15,outer=variant!==undefined&&Math.abs(z)>73
  variant??=Math.floor((z+200)/16)+Math.floor((x+12)/8)*3
  const pickup=tall&&variant%4===0
  const sport=!tall&&variant%3!==2
  const h=tall?3.36:sport?2.92:3.14,top=h+(pickup?1.96:tall?1.77:sport?1.24:1.53)
  const back=pickup?1.28:tall?5.94:sport?5.71:5.98
  const lip=back-(pickup?.47:tall?1.96:sport?3.66:2.49)
  const front=tall?-4.54:-4.18,rake=front+(pickup?1.68:tall?2.06:sport?2.96:2.58)
  const chrome=0xbac7ca,trim=0x18212b
  function part(u,v,d,w,k,l,c){return box(x+u,y+v,z+d,w,k,l,c)}
  if(outer)part(0,.82,0,5.53,.46,11.74,trim)
  // Only the outward faces of the hubs are visible between the lanes.
  for(const d of [-4.15,4.15]){
   if(!outer){
    const tyre=new T.Mesh(new T.CylinderGeometry(1,1,6.29,8),new T.MeshLambertMaterial({color:0x121920}))
    tyre.rotation.z=PI/2;tyre.position.set(x,y+1,z+d);boat.add(tyre);continue
   }
   part(0,.93,d,5.11,.36,.42,trim)
   for(const s of [-1,1]){
    roundPart(x+s*2.76,y+.9,z+d,1.05,.84,0x121920,'x')
    const hub=new T.Mesh(new T.CircleGeometry(.58,10),new T.MeshLambertMaterial({color:chrome}))
    hub.rotation.y=s*PI/2;hub.position.set(x+s*3.2,y+.9,z+d);boat.add(hub)
   }
  }
  coachwork(x,z,paint,[[.87,2.79,-6.12,6.25,.8],[1.42,3.09,-6.64,6.62,.67],
   [h-.63,3.12,-6.49,6.58,.74],[h-.29,3.05,-5.97,6.5,.67],[h,2.87,-5.03,6.17,.62]],.12)
  const crown=pickup?.12:sport?.25:.21
  const glasshouse=coachwork(x,z,0x0e1b24,[[h-.04,2.9,front,back,.68],
   [h+(top-h)*.46,2.68,front+(rake-front)*.35,back+(lip-back)*.3,.82],
   [h+(top-h)*.81,2.47,front+(rake-front)*.73,back+(lip-back)*.64,.84],
   [top,2.18,rake,lip,.73]],crown)
  glasshouse.userData.lamp=7
  const roofPaint=!pickup&&(variant%3===2||tall)?trim:paint
  coachwork(x,z,roofPaint,[[top-.1,2.26,rake-.24,lip+.29,.79],[top+.13,2.03,rake+.08,lip-.06,.72],
   [top+.19,1.43,rake+.49,lip-.46,.36]],crown*.71)
  for(const s of [-1,1]){
   const upright=pickup
   part(s*(pickup?2.42:1.93),h-.74,6.55,pickup?.65:1.39,pickup?1.21:.36,.22,0x820e20)
   part(s*2.32,tall?2.29:2.09,-6.5,pickup?.99:1.28,tall?.78:.39,.33,0xfff3ce)
   part(s*3.1,h+.16,front+1.38,.73,.29,.57,trim)
   const pillar=part(s*2.69,h+(top-h)*.5,pickup?-.86:.6,.18,top-h,.29,trim)
   pillar.rotation.z=s*.17
   if(!outer)continue
   for(const d of [-1,2.45])if(!pickup||d<0)part(s*3.07,h-.48,d,.12,.14,.68,chrome)
   part(s*(upright?2.42:1.93),h-.76,6.68,upright?.45:1.35,upright?.77:.14,.08,0xff3431)
   if(!pickup){
    part(s*2.76,h-.71,6.26,.19,.24,.93,0xba1724).rotation.y=-s*.71
    if(!sport)part(s*2.5,h-.91,6.64,.16,.36,.09,red)
    else part(s*2.07,h-.96,6.664,1.01,.085,.07,red).rotation.z=s*.09
   }
   part(s*(upright?2.42:1.79),h-(upright?1.21:.94),6.67,upright?.52:.33,.13,.08,pearl)
   part(s*2.29,1.14,6.57,.67,.16,.12,red)
   part(s*2.21,1.38,-6.64,.54,.19,.12,tall?white:rubber)
   if(tall)part(s*2.33,2.21,-6.69,1.13,.14,.09,trim)
   // Continuous swept C-pillars follow the rounded rear quarter glass.
   const pillarPoints=[[2.66,h-.16,back-.69],[2.52,h+(top-h)*.46-.23,back+(lip-back)*.3-.59],
    [2.25,h+(top-h)*.81-.24,back+(lip-back)*.64-.53],[2.01,top-.22,lip-.57]]
   for(let i=1;i<pillarPoints.length;i++){
    const [u,v,w]=pillarPoints[i-1],[a,b,c]=pillarPoints[i]
    const beam=part(s*(u+a)/2,(v+b)/2,(w+c)/2,.24,Math.hypot(a-u,b-v,c-w)+.12,.29,roofPaint)
    beam.quaternion.setFromUnitVectors(new V(0,1,0),new V(s*(a-u),b-v,c-w).normalize())
   }
  }
  coachwork(x,z,trim,[[.74,2.37,5.87,6.29,.13],[1.16,2.94,5.77,6.62,.4],[1.35,2.9,5.85,6.57,.33]])
  if(!pickup&&variant%3!==1)part(0,h-.72,6.63,3.28,.115,.08,0xce1426)
  part(0,tall?2.01:1.56,-6.56,pickup?3.58:tall?3.16:3.63,tall?1.39:.67,.26,trim)
  part(0,1.64,6.69,1.44,.52,.1,pearl)
  if(outer){
   // Recessed plates, split rear valance and a lip that projects over the glass.
   part(0,1.64,6.63,1.8,.71,.13,trim)
   part(0,1.67,6.76,1.05,.15,.05,0x527086)
   part(0,1.18,6.72,3.66,.1,.08,steel)
   if(!pickup){
    if(!sport)coachwork(x,z,roofPaint,[[top-.05,2.11,lip-.35,lip+.77,.38],[top+.1,1.96,lip-.31,lip+.61,.42]],crown*.7)
    if(!tall)coachwork(x,z,paint,[[h-.19,2.66,5.74,6.35,.29],[h+.09,2.46,5.87,6.37,.21]],.17)
   }
   for(const s of [-1,1]){
    if(!sport)part(s*1.83,1.94,6.62,.05,1.04,.06,trim)
    part(s*2.03,1.01,6.81,.59,.12,.06,0xc42526)
    part(s*2.12,h-.64,6.73,.68,.068,.05,0xff8067)
   }
   if(tall){
    for(const h of [1.88,2.24,2.6])part(0,h,-6.71,3.16,pickup?.18:.09,.08,chrome)
    part(0,2.22,-6.78,.64,.43,.14,trim)
   }else part(0,2.09,-6.57,3.32,.09,.23,chrome)
   part(0,tall?2.23:2.09,tall?-6.85:-6.69,.33,.22,.08,steel)
   part(0,1.39,-6.73,1.22,.43,.08,pearl)
   if(!sport)part(0,h-.87,6.62,tall?1.33:3.23,.14,.13,trim)
   part(0,h-.85,6.72,.31,.15,.08,chrome)
   part(0,top-.049,lip+(pickup||sport?.33:.803),1.54,.095,.08,0xac2022)
   if(tall&&!pickup)part(-.4,h+.37,back-.27,2.14,.11,.13,trim).rotation.z=-.09
  }
  if(pickup){
   part(0,h,3.78,5.22,.13,4.64,trim)
   for(const s of [-1,1])part(s*2.67,h+.13,3.75,.4,.35,4.85,paint)
   part(0,h+.13,6,5.5,.33,.39,paint)
   for(let i=-2;i<=2;i++)part(i*.92,h+.09,3.7,.16,.09,4.12,0x37414a)
  }else if(tall){
   for(const s of [-1,1])part(s*1.73,top+.091,.79,.17,.35,5.48,trim)
   for(const d of [-.82,3.36])part(0,top+.31,d,3.79,.17,.22,steel)
   if(variant%4===2){
    coachwork(x,z,trim,[[top+.39,1.72,-3.41,5.78,.83],[top+1.26,1.88,-2.94,5.56,.86],[top+1.62,1.53,-1.68,4.96,.94]])
    part(0,top+1,5.71,1.44,.13,.11,steel)
   }
  }else if(variant%3!==1)coachwork(x,z,0x182837,[[top+.09,1.65,rake+.41,lip-.44,.36],[top+.21,1.51,rake+.54,lip-.51,.31]],crown*.54).userData.lamp=7
 }
 function longLoad(x,z,kind){
  const rv=kind==='rv',trailer=kind==='boat',paint=rv?0xf4e8cc:0xc3452c
  function part(y,d,w,h,l,c,u=0){box(x+u,15.15+y,z+d,w,h,l,c)}
  for(let d of trailer?[4,7]:rv?[-8,7]:[-9,5,8]){
   for(const side of [-1,1]){
    roundPart(x+side*2.88,16.25,z+d,1.1,1.18,rubber,'x')
    roundPart(x+side*3.46,16.25,z+d,.61,.09,steel,'x')
   }
  }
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
   // Tapered outboard, saddle and propeller under the transom.
   part(3.54,12,.83,3.58,1.18,rubber)
   coachwork(x,z,0x263947,[[4.09,.81,11.47,13.33,.32],[5.82,.98,11.13,13.42,.41],[6.25,.72,11.48,13.19,.42]])
   part(5.32,13.45,1.17,.15,.09,pearl)
   roundPart(x,17.32,z+12.55,.32,1.1,steel,'z')
   box(x,17.32,z+13,.28,1.44,.18,steel).rotation.z=.84
   part(1.41,12,6.64,.35,.55,rubber)
   part(4.58,10.96,5.43,.34,.58,white)
   for(let side of [-1,1]){
    part(4.72,6,.28,.78,11,white,side*2.53)
    part(5,6.6,1.6,1.35,1.4,0xc87140,side*1.1)
    part(5.77,7.14,1.51,.89,.36,0xf3d8aa,side*1.1)
    part(5.9,.33,.16,2.98,.19,steel,side*1.91)
    part(4.12,11.43,1.85,.2,.12,navy,side*1.85)
    part(2.49,5.5,.66,.25,5.54,pearl,side*3.09)
    box(x+side*2.06,18.21,z+11.69,.19,2.96,.18,0xce6625).rotation.z=-side*.39
   }
   part(7.32,.33,4.02,.16,.21,steel)
  }else{
   part(3.1,-9,6.5,3.9,6.5,paint)
   part(6,-9,6.3,2.35,6.1,glass)
   part(7.4,-9,6.6,.62,6.6,paint)
   part(5.43,3,6.62,7.6,17.9,rv?paint:0x809399)
   part(9.36,3,6.8,.34,18.2,pearl)
   part(3.28,-12.29,4.14,1.82,.18,rubber)
   for(let k=0;k<3;k++)part(2.7+k*.52,-12.41,3.86,.14,.1,steel)
   part(1.51,-12.34,6.64,.59,.41,steel)
   part(6,-12.07,.18,2.31,.18,rubber)
   part(1.46,12.22,6.74,.46,.57,rubber)
   for(const s of [-1,1]){
    part(3.22,-12.29,.96,.67,.2,white,s*2.62)
    part(6.1,-11.99,.33,2.5,.3,paint,s*3)
    part(5.72,-11.63,.38,1.23,.66,rubber,s*3.61)
    part(5.58,-11.69,.76,.18,.22,steel,s*3.34)
    part(8.78,12.05,.38,.23,.19,0xe1a039,s*2.77)
   }
   if(rv){
    part(9.94,1,3.4,.82,4,white)
    for(let d of [-.22,.47,1.16,1.85])part(10.37,d,2.52,.08,.32,steel)
    part(9.72,7.8,2.57,.42,2.83,0x516373)
    part(6.48,11.97,5.02,2.78,.15,rubber)
    part(6.48,12,4.7,2.45,.24,glass)
    part(6.52,12.15,.12,2.42,.08,steel)
    part(4.4,12,6.61,.67,.15,0x298787)
    part(3.83,12,6.61,.21,.15,navy)
    roundPart(x,18.48,z+12.33,1.46,.88,rubber,'z')
    roundPart(x,18.48,z+12.81,.83,.14,steel,'z')
    roundPart(x,18.48,z+12.94,.36,.18,rubber,'z')
    for(let u of [1.91,2.94])part(5.98,12.43,.12,7.4,.14,steel,u)
    for(let j=0;j<8;j++)part(2.84+j*.92,12.44,1.07,.12,.15,steel,2.43)
    for(let side of [-1,1]){
     for(let d of [-2,5,9])part(6.7,d,.22,2.33,3.35,glass,side*3.32)
     part(4.4,3,.19,.7,17.8,0x298787,side*3.32)
    }
   }else{
    for(let d=-5;d<=11;d+=2)part(5.5,d,6.82,7.3,.23,0xaebabc)
    part(5.51,12,6.4,7.11,.17,0xc2cecd)
    part(5.51,12.12,.12,7.14,.15,rubber)
    for(let side of [-1,1]){
     part(5.51,12.19,.14,6.88,.18,0x41515a,side*1.47)
     part(3.51,12.33,.98,.17,.17,rubber,side*1.07)
     for(const h of [3.01,5.54,8.05])part(h,12.19,.74,.27,.2,steel,side*2.88)
     part(2.38,12.18,1.21,.24,.1,0xc82d23,side*.79)
    }
   }
  }
  for(const side of [-1,1]){
   part(2,12.09,1,.58,.36,red,side*2.49)
   part(2.14,12.29,.83,.12,.05,0xffac46,side*2.49)
   part(1.96,12.29,.22,.17,.06,pearl,side*2.18)
   part(.99,trailer?8.43:9.43,1.27,1.37,.16,rubber,side*2.8)
  }
  part(1.46,trailer?12.31:12.54,1.26,.47,.08,pearl,trailer?-1.64:0)
  part(1.46,trailer?12.36:12.59,.86,.14,.04,navy,trailer?-1.64:0)
 }
 function passenger(x,z,heading,h,coat,skin,hair,pose,allWeather=false,seated=false,seatY=32.35){
  deckGuests.push({x,z,height:h,allWeather})
  const scale=h/6,first=boat.children.length
  const officer=seated==="watch",reading=seated==="book",phone=seated==="phone",music=seated==="music",child=seated==="child"
  const phase=deckGuests.length*2.35
  const lean=reading||phone?.11:music?-.09:child?.16:.035+.11*sin(phase)
  // Stance tags distinguish left and right upper arms (±1), forearms
  // (±2), head (3), camera (4), and legs (±5) in the shared hull batch.
  const trim=seated?[0xe7d2aa,0x85b7b6,coat,0x23344b][deckGuests.length%4]:pose===1?0xffdc93:pose===2?0x93d4cc:0xd3dce3
  const pants=pose===2?0x354556:0x202c3c,shoe=0x1d2025
  function oval(x,y,z,w,height,d,color,joint=0){
   const geo=new T.SphereGeometry(1,8,6)
   geo.scale(w*.5,height*.5,d*.5)
   const part=new T.Mesh(geo,new T.MeshLambertMaterial({color}))
   part.position.set(x,y,z);part.userData.arm=joint;boat.add(part)
   return part
  }
  function panel(joint,...args){box(...args).userData.arm=joint}
  // Closed rings give the jacket a shoulder, waist and hem. Bake scale
  // into the geometry before the deck animation applies its stance.
  function garment(x,y,z,rows,depth,color,joint=0){
   const geo=new T.LatheGeometry(rows.map(([r,v])=>new T.Vector2(r,v)),10)
   geo.scale(1,1,depth)
   const part=new T.Mesh(geo,new T.MeshLambertMaterial({color}))
   part.position.set(x,y,z);part.userData.arm=joint;boat.add(part)
   return part
  }
  for(const s of [-1,1]){
   if(seated){
    // Link each shoulder, elbow and hand to its own resting or holding pose.
    oval(s*.35,2.31,.54,.68,.73,2.02,pants,5)
    oval(s*.35,1.55,1.27,.59,1.84,.65,pants,5)
    const sleeve=(a,b,w)=>{
     const v=b.clone().sub(a),mid=a.clone().lerp(b,.5)
     const part=oval(mid.x,mid.y,mid.z,w,v.length()+.32,w,coat)
     part.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize())
    }
    const raised=reading||phone
    const elbow=new V(s*.85,raised?3.37:3.13+.09*s,.18+.14*cos(phase+s))
    const hand=reading?new V(s*.7,3.79,1.44):
     phone?new V(s*.32,3.78,1.44):
     music&&s===1?new V(.76,4.98,.12):
     officer?new V(s*.66,3.34,1.56):
     seated==="chat"&&s===-1?new V(-.61,3.55,1.27):
     new V(s*(.31+.13*sin(phase)),2.93+.08*s,1.05+.19*cos(phase+s))
    if(music&&s===1)elbow.set(1.21,3.9,.72)
    sleeve(new V(s*.72,4.27,0),elbow,.57)
    sleeve(elbow,hand,.47)
    oval(hand.x,hand.y,hand.z,.41,.39,.5,skin)
    oval(hand.x-s*.17,hand.y+.071,hand.z+.093,.17,.21,.255,skin)
    oval(s*.35,.59,1.39,.648,.515,1.12,shoe,5)
    oval(s*.35,.414,1.39,.67,.181,1.16,trim,5)
    if(reading){
     box(s*.43,3.94,1.43,.89,1.03,.09,0x217269).rotation.y=s*.33
     box(s*.43,3.96,1.36,.82,.95,.058,0xf5e9c8).rotation.y=s*.33
    }
    if(phone&&s===1){
     box(0,3.98,1.39,.56,.94,.11,0x17262e)
     box(0,4,1.32,.49,.78,.04,0x78b5bc)
    }
    continue
   }
   garment(s*.31,0,s*.12,[[0,.21],[.243,.24],[.264,1.32],[.312,2.34],[0,2.6]],1.14,pants,s*5)
   oval(s*.31,.22,s*.12+.14,.61,.47,1.1,shoe,s*5)
   panel(s*5,s*.31,.09,s*.12+.14,.54,.13,.96,trim)
   for(const v of [.21,.34])panel(s*5,s*.31,.447,s*.12+v,.31,.044,.058,trim)
   garment(s*.84,0,0,[[0,3.02],[.253,3.12],[.33,4.05],[.28,4.3],[0,4.49]],1.07,coat,s)
   garment(s*.84,0,0,[[0,2.32],[.211,2.37],[.275,3.17],[0,3.42]],1.08,coat,s*2)
   panel(s*2,s*.84,2.43,0,.43,.18,.49,trim)
   oval(s*.84,2.18,0,.38,.49,.43,skin,s*2)
   for(let j=-1;j<=1;j++)oval(s*.84,1.995,.116*j,.287,.235-.025*abs(j),.128,skin,s*2)
   oval(s*.68,2.17,.14,.2,.33,.23,skin,s*2)
  }
  // Waterproof jacket, storm flap, zipped pockets and a raised collar.
  garment(0,0,0,[[0,2.31],[.78,2.39],[.806,2.66],[.75,3.09],[.866,3.84],[.87,4.15],[.61,4.41],[0,4.54]],.73,coat)
  garment(0,0,0,[[0,2.35],[.806,2.395],[.814,2.51],[0,2.52]],.74,navy)
  oval(0,4.58,0,.456,.72,.476,skin)
  box(0,3.45,.625,.052,1.96,.046,navy)
  box(0,4.2,.667,.105,.22,.043,trim)
  for(const s of [-1,1])box(.48*s,2.93,.53,.07,.55,.066,navy).rotation.z=s*.39
  oval(0,4.39,-.05,1.46,.58,1.18,pose===2?trim:coat)
  if(pose===0){
   oval(0,3.5,-.68,1.4,2.06,.79,0x283c46)
   box(0,3.14,-1.02,.93,.55,.18,0x516875)
   for(const s of [-1,1])box(.53*s,3.88,.45,.15,1.14,.16,0x25313d)
  }
  // Eyes, nose, swept hair, knit caps, and visors turn together.
  const style=deckGuests.length%5
  const woman=deckGuests.length%2===0
  const covered=officer||pose===1&&(style===1||style===3||style===4)
  const cut=['swept','bob','crop','bun','curls','pony'][deckGuests.length%6]
  for(const [u,v,w,a,b,c] of hairShape(cut,covered)){
   oval(.66*u,5.13+.66*v,.045-.65*w,1.32*a,1.32*b,1.3*c,hair,3)
  }
  if(music){
   for(const s of [-1,1]){
    oval(s*.64,5.1,0,.39,.84,.84,0x182333,3)
    oval(s*.81,5.1,0,.1,.55,.55,0xf6ad44,3)
   }
   for(let i=-4;i<=4;i++){
    const a=i*.35
    oval(.68*sin(a),5.13+.91*cos(a),0,.36,.17,.29,0x182333,3).rotation.z=-a
   }
  }
  if(officer){
   oval(0,5.76,0,1.44,.48,1.38,pearl,3)
   oval(0,5.59,.33,1.37,.14,1.45,navy,3)
   panel(3,0,5.74,.68,.2,.18,.07,0xeeb34b)
   for(const s of [-1,1]){
    box(s*.71,4.47,0,.47,.16,.65,navy)
    for(let i=-1;i<=1;i++)box(s*.71,4.49,i*.16,.49,.15,.068,0xebba5c)
   }
  }
  if(woman)for(const s of [-1,1])oval(.54*s,4.98,.028,.095,.12,.102,0xf6bd67,3)
  const face=portraitSurface(skin,hair,woman||child?-1:1,24)
  face.geometry.rotateY(PI).scale(.66,.66,.65)
  face.position.set(0,5.13,.045)
  face.userData.arm=3
  boat.add(face)
  portraitEyes((u,v,w,a,b,c,color,roll=0,pitch=0,yaw=0)=>{
   oval(-.66*u,5.13+.66*v,.045-.65*w,1.32*a,1.32*b,1.3*c,color,3).rotation.set(-pitch,yaw,-roll)
  },hair,skin)
  if(pose===1&&style===1){
   oval(0,5.7,0,1.24,.83,1.2,0xdab786,3)
   roundPart(0,5.56,0,.63,.19,navy);boat.children.at(-1).userData.arm=3
   oval(0,5.47,0,1.94,.15,1.99,0xf4dfb5,3)
  }else if(pose===1&&style===3){
   oval(0,5.81,0,1.24,1.04,1.22,0x197873,3)
   roundPart(0,5.56,0,.65,.26,0x285660);boat.children.at(-1).userData.arm=3
  }else if(pose===1&&style===4){
   oval(0,5.62,-.02,1.25,.86,1.18,navy,3)
   panel(3,0,5.51,.62,1.13,.108,.69,navy)
   panel(3,0,5.71,.56,.28,.18,.04,trim)
  }
  if(pose!==2){
   panel(4,0,5.09,1.06,1.25,.74,.46,0x17212d)
   for(const [z,r,h,c] of [[1.44,.32,.49,0x283846],[1.69,.33,.08,0xa6a9a6],[1.74,.26,.04,0x498195]]){
    roundPart(0,5.08,z,r,h,c,'z');boat.children.at(-1).userData.arm=4
   }
   roundPart(0,5.08,1.7,.235,.04,0x447791,'z');boat.children.at(-1).userData.arm=4
  }
  if(!allWeather){
   rainCanopy(boat,[0xd74e3a,0x118e93,0xf4b538,0x254f82,0x8b5481][Math.round(abs(x+z))%5])
   panel(7,-.84,5.62,1.24,.083,5.23,.083,navy)
   oval(-.84,8.19,1.24,.2,.31,.2,navy,7)
  }
  for(let part of boat.children.slice(first)){
   if(part.userData.arm===3){
    const k=child?.89:h<5&&!officer?.785:.658
    part.geometry.scale(k,k,k)
    part.position.x*=k;part.position.z*=k
    part.position.y=5.024+(part.position.y-5.13)*k
   }
   if(seated){
    // Keep seated guests out of the promenade animations and interaction list.
    part.userData.lamp=3
    part.scale.setScalar(scale)
    const head=part.userData.arm===3,leg=part.userData.arm===5
    const yaw=head?(seated==="view"?Math.sign(x)*cos(heading)*.95:.32*sin(phase)):0
    const pitch=reading||phone?.4:child?-.21:.06*cos(phase)
    const axisX=new V(1,0,0),axisY=new V(0,1,0)
    const origin=new V(x,seatY,z)
    const place=v=>v.multiplyScalar(scale).applyAxisAngle(axisY,heading).add(origin)
    if(head){
     part.position.y-=5.13
     if(child){part.position.multiplyScalar(1.15);part.scale.multiplyScalar(1.15)}
     part.position.applyAxisAngle(axisX,pitch).applyAxisAngle(axisY,yaw)
     part.position.y+=5.13
     part.rotateOnWorldAxis(axisX,pitch).rotateOnWorldAxis(axisY,yaw)
     const pivot=place(new V(0,2.78,0).applyAxisAngle(axisX,lean).add(new V(0,.4,0)))
     part.userData.person=[pivot.x,pivot.y,pivot.z,0]
     part.userData.arm=officer?33:music?32:31
    }
    part.position.y-=2.35
    if(!leg){
     part.position.applyAxisAngle(axisX,lean)
     part.rotateOnWorldAxis(axisX,lean)
    }
    part.position.y+=.4
    place(part.position)
    part.rotateOnWorldAxis(axisY,heading)
    continue
   }
   // Negative scale marks passengers without camera equipment.
   part.userData.person=[x,z,heading,pose===2?-scale:scale]
   // Reserve the upper stance range for sheltered or rain-equipped guests.
   if(allWeather)part.userData.arm=(part.userData.arm||0)+16
   const shoulders=woman?.93:1.025
   part.scale.set(scale*shoulders,scale,scale)
   part.position.x*=shoulders
   part.position.multiplyScalar(scale).applyAxisAngle(new V(0,1,0),heading).add(new V(x,41,z))
   part.rotateOnWorldAxis(new V(0,1,0),heading)
  }
 }
 return {box,deck,roundPart,car,longLoad,passenger}
}
// Fit out the clear space between the outer car lane and the hull posts.
function vehiclePassage(parts,span,roof,layer=0){
 const {box,roundPart,passenger}=ferryKit(parts)
 const floor=15+layer*13
 for(const side of [-1,1]){
  const x=side*19.6
  box(x,floor+.095,0,5.4,.12,2*span,0x306064).userData.lamp=6
  for(const edge of [-1,1])box(x+edge*2.64,floor+.18,0,.19,.04,2*span,yellow)
  for(const offset of [-1,1])roundPart(x+side*offset*1.53,roof-.48,0,.22,span*2,offset>0?0xbc432d:steel,'z')
  for(let z=-16*Math.floor((span-4)/16);z<=span-4;z+=16){
   box(x,roof-.72,z,4.5,.15,.51,steel)
   for(const d of [-2,2])box(x+d,roof-.33,z,.14,.72,.32,steel)
   box(x,roof-.43,z,1.1,.45,7,navy)
   box(x,roof-.7,z,.65,.15,6.65,0xffebbb).userData.lamp=4
   for(const dir of [-1,1])box(x+dir*.52,floor+.2,z,.32,.045,1.77,pearl).rotation.y=side*dir*.68
  }
  for(const end of [-1,1]){
   const z=end*(span-5)
   box(x+side*2, floor+2.1,z,.56,4.12,2.54,0xb53828)
   box(x+side*2.31,floor+2.65,z,.09,1.16,1.77,pearl)
   for(let j=-2;j<=2;j++)box(x,floor+.2,z+j*.91,4.65,.05,.44,pearl)
  }
  if(layer)continue
  const first=parts.children.length
  passenger(x,0,0,6.34,side>0?0xff8124:0xe3e94d,0xc68864,0x382823,2,true)
  for(const y of [3.28,3.6])box(x,41+y,0,1.64,.15,1.24,pearl)
  for(const u of [-.49,.49])box(x+u,45.17,0,.14,1,1.19,pearl)
  roundPart(x,47,0,.76,.52,yellow)
  roundPart(x,46.8,.09,.83,.13,yellow)
  for(const part of parts.children.slice(first)){
   part.position.y+=floor+.18-41
   const joint=part.userData.arm===undefined?0:part.userData.arm-16
   part.userData.person=[x,floor+.18,span-13,side]
   part.userData.arm=60+joint
   part.userData.lamp=3
  }
 }
}
// Solid fittings and officers share the rigid batch. Glass shares the lounge material.
function wheelhouse(parts,panes,z,floor,ceiling,w,depth,face,staffed=true){
 const {box,passenger}=ferryKit(parts)
 const h=ceiling-floor,centre=floor+h/2,front=z+face*depth
 const dark=0x142b38,trim=0x28485b
 function pane(a,b,columns){
  const point=([x,z],y)=>[x,y,z]
  const A=point(a,floor),B=point(b,floor),C=point(b,ceiling),D=point(a,ceiling)
  panes.frames??=[]
  panes.frames.push([panes.length/3,columns])
  panes.push(...A,...B,...C,...A,...C,...D)
 }
 function lit(x,y,z,w,h,d,c,level=3){
  const item=box(x,y,z,w,h,d,c)
  item.userData.lamp=level
  return item
 }
 pane([-face*w,front],[face*w,front],7)
 box(0,centre,z-face*depth,2*w,h,.35,dark)
 box(0,floor+.34,front,2*w,.68,.32,trim)
 box(0,ceiling-.28,front,2*w,.56,.4,trim)
 // Only the corner posts need solid geometry. Filter thin dividers and
 // moving wipers at the pixel scale of each pane in fitGlazing.
 for(const side of [-1,1])box(side*w,centre,front,.4,h,.43,navy)
 for(const side of [-1,1]){
  pane([side*w,z+side*depth],[side*w,z-side*depth],4)
  box(side*w,centre,z-face*depth,.36,h,.32,navy)
  box(side*w,floor+.35,z,.33,.7,2*depth,trim)
  box(side*w,ceiling-.27,z,.36,.54,2*depth,trim)
  lit(side*w*.5,ceiling-.26,z,w*.74,.19,.69,0xffcc89,4)
  lit(side*w*.5,centre,z-face*(depth-.31),w-.2,h*.86,.14,0x695441)
 }
 const back=z-face*(depth-.85)
 // A chart table under a framed coastal chart, radio rack and companionway.
 box(.39*w,centre,back,7.2,3.36,.27,trim)
 lit(.39*w,centre,back+face*.19,6.84,3.05,.08,0xb8cfc5)
 for(let i=0;i<8;i++){
  lit(.39*w-2.71+i*.76,centre+.7*sin(i*1.51),back+face*.27,.83,.42+.44*cos(i)**2,.07,0x768962).rotation.z=.51*sin(i)
 }
 box(.39*w,floor+1,back+face*1.21,8.3,2,2.6,0x72553a)
 lit(.39*w,floor+2.1,back+face*1.21,8.5,.18,2.8,0xc6b797)
 box(-w*.61,centre,back,4.3,h*.81,.46,trim)
 for(let j=0;j<3;j++){
  const y=floor+1.35+j*1.23
  box(-w*.61,y,back+face*.31,3.92,.98,.41,dark)
  lit(-w*.61-.55,y,back+face*.56,1.64,.46,.11,j===1?0xe29c54:0x54b7aa,4)
  box(-w*.61+1.16,y,back+face*.6,.44,.45,.28,steel)
 }
 box(-1,centre,back,4.4,h,.38,0xc3bba3)
 box(-1,centre+.66,back+face*.24,2.93,1.96,.19,0x1e3642)
 box(.5,centre-.81,back+face*.32,.69,.14,.28,steel)
 const seatY=floor+(h<5.6?.94:1.12)
 for(const side of [-1,1]){
  const wing=side===1
  const x=wing?w-3.35:-w*2/7
  const station=front-face*(wing?5.6:4.4)
  const heading=wing?1.57-face*.53:face<0?PI:0
  box(x,seatY-.52,station,1.91,1.12,1.7,dark)
  box(x-sin(heading)*.81,seatY+.95,station-cos(heading)*.81,wing?.4:1.88,2.13,wing?1.88:.4,trim)
  if(staffed)passenger(x,station,heading,wing?5.13:5.48,wing?0x234261:0xe2e6d9,
   wing?0xb97d54:0xecaf84,wing?0x38221c:0x754638,2,true,'watch',seatY)
 }
 // Keep the centre sightline clear above the low console.
 const consoleZ=front-face*2.2
 box(0,floor+1,consoleZ,w*1.73,2,2.3,dark)
 box(0,floor+2.04,consoleZ,w*1.77,.19,2.52,steel)
 // Offset radar and plotter leave a clear view over the central controls.
 const panel=consoleZ-face*.37
 for(const side of [-1,1]){
  const x=side*w*.31
  box(x,floor+2.76,consoleZ,5.1,1.73,.55,navy)
  lit(x,floor+2.76,panel,4.66,1.42,.16,side<0?0x064640:0x246185,4)
  if(side<0){
   for(let j=0;j<12;j++){
    const a=j*PI/6
    lit(x+.62*cos(a),floor+2.76+.61*sin(a),panel-face*.11,.32,.085,.05,0x84d9ad,4).rotation.z=a+PI/2
   }
   lit(x+.19,floor+2.99,panel-face*.15,.6,.092,.08,0x96edab,4).rotation.z=.79
  }else for(let j=0;j<4;j++)lit(x+j-.51,floor+2.73+.31*cos(j*2),panel-face*.14,.93,.49,.09,0xa9b585,4).rotation.z=.32*j
  box(side*1.17,floor+2.42,consoleZ,.17,.78,.18,steel).rotation.x=-face*.27
  box(side*1.17,floor+2.84,consoleZ-face*.1,.44,.29,.62,side<0?0x964532:dark)
 }
 box(0,ceiling-.46,front-face*1.21,5.75,.91,1.32,trim)
 lit(0,ceiling-.47,front-face*1.94,4,.39,.19,0x7db4a9,4)
 box(w-1.29,floor+1.07,front-face*4.6,1.87,2.14,6.8,dark)
 lit(w-.32,floor+2.2,front-face*4.6,.21,.16,6.8,0x4caea7,4)
}
// Tapered ends, open vehicle deck and paired wheelhouses.
const glass=0x113145,blue=0x075892,steel=0x74949d
// Shorter aft overhang leaves the loading lanes visible from chase view.
const pearl=0xf3f7fa,rail=0xdce8ec,yellow=0xf4bc39,rubber=0x19252e
// Keep the dark hull immersed when a storm lifts one end.
ferryHullMarks(boat,28.5,30,75,true)
deck(-12,19,57,224,12,0x102535)
deck(7,1.8,60,226,12,blue)
deck(8.8,5.4,60,224,12,pearl)
deck(14.2,.8,58,222,12,0x526064)
deck(26,3.7,58,172,8,pearl,-12)
// Recess the lounge behind the window line. Solid sills and headers
// keep the sightlines inside the saloon. All outer panes share one mesh.
const loungePeople=[],loungeKit=ferryKit(boat,loungePeople),paneVertices=[]
deck(29.7,2.45,50,148,6,pearl,-12)
deck(32.15,4.7,41,140,4,0x263f4b,-12)
deck(36.85,2.15,50,148,6,pearl,-12)
// Shuffle once per load so the same passengers appear in every camera view.
const loungeSeed=Math.floor(Math.random()*60)
function loungeBay(x,z,side,endBay,j,width){
 function detail(u,y,inset,w,h,d,c){
  box(x+(endBay?u:-side*inset),y,z+(endBay?-side*inset:u),endBay?w:d,h,endBay?d:w,c)
 }
 const pane=(u,y)=>endBay?[x+u,y,z+side*.06]:[x+side*.06,y,z+u]
 const a=pane(-width/2,32.15),b=pane(width/2,32.15),c=pane(width/2,36.85),d=pane(-width/2,36.85)
 if(endBay?side>0:side<0)paneVertices.push(...a,...b,...c,...a,...c,...d)
 else paneVertices.push(...a,...c,...b,...a,...d,...c)
 detail(0,34.5,.08,.135,4.7,.24,0x385465)
 detail(0,34.5,3.78,width,4.7,.38,glass)
 detail(0,36.48,1.95,width,.21,.42,0xffe3aa)
 // Face across the tables along the sides. At either end the row looks out to sea.
 const seats=endBay?[1,0,2,1,0,2,0][(j+7+side*2+loungeSeed)%7]:
  [3,0,1,0,2,3,0,0,3,1,0,2,0][(j+26+side*3+loungeSeed)%13]
 const fabric=endBay?0x214a67:j%3?0x185166:0x995234
 if(!endBay){
  detail(0,32.55,1.48,.31,.83,.39,steel)
  detail(0,33.03,1.48,width*.29,.17,2.36,0xc39061)
 }
 for(const sign of [-1,1]){
  detail(sign*(width-.36)/2,34.5,1.84,.36,4.7,4.03,pearl)
  const u=sign*(endBay?width*.23:2.25)
  if(endBay){
   detail(u,33.29,3.06,2.06,2.24,.42,fabric)
   detail(u,34.44,3.02,1.65,.48,.51,0x698895)
   detail(u,32.26,2.04,2.06,.22,1.88,fabric)
   detail(u+sign*.99,32.92,2.12,.18,.18,1.42,steel)
  }else{
   detail(sign*3.03,32.94,2.03,.57,1.6,2.72,fabric)
   detail(u,32.24,2.03,1.7,.19,2.72,fabric)
   detail(sign*3.03,33.8,2.03,.6,.21,2.74,0xb1beb3)
  }
  if(!(seats&(sign>0?1:2)))continue
  const n=loungePeople.length+loungeSeed
  // One child opposite an adult on each side, with activities stable for the voyage.
  const family=seats===3&&(j+26+side*3+loungeSeed)%13===5
  const activity=endBay?['rest','music','view','book'][n%4]:
   family&&sign===1?'child':seats===3?'chat':['phone','music','book','view'][(j+8+loungeSeed)%4]
  const skin=[0xb67b56,0xf1bf96,0x975e44,0xe7a672][n%4]
  const coat=[0x315373,0xc2713c,0x227571,0x8c3743,0xd7ae63][n%5]
  const hair=[0x38271e,0x814f37,0x251b19,0xb79563,0x60524d][n%5]
  const height=activity==="child"?3.94:5.19+.5*cos(n*3.54)
  const heading=endBay?(side<0?PI:0):(sign>0?PI:0)-side*sign*.22
  loungeKit.passenger(endBay?x+u:side*23,endBay?z-side*2.22:z+u,heading,height,coat,skin,hair,2,true,activity)
  if(!endBay){
   const cup=side*24.12,plate=side*22.94,at=z+sign*.76
   if(activity==="child"||n%3===1){
    roundPart(cup,33.49,at,.22,.74,activity==="child"?0xe77439:0x28969a)
    roundPart(cup,33.88,at,.245,.09,pearl)
    roundPart(cup,34.07,at,.04,.38,0xe9bf63)
   }else{
    roundPart(cup,33.38,at,.22,.54,pearl)
    roundPart(cup,33.66,at,.18,.03,0x63402e)
   }
   if(family||n%3!==0){
    roundPart(plate,33.16,at,.56,.09,pearl)
    for(let layer=0;layer<3;layer++)
     box(plate,33.25+layer*.1,at,.65,.1,.47,[0xd59846,0x629441,0xffcb77][layer])
    roundPart(plate+side*.38,33.33,at+.17,.13,.24,0xcd4233)
   }
  }
 }
}
deck(39,2,54,158,6,pearl,-12)
deck(41,6,34,78,4,pearl,-10)
for(let s of [-1,1]){
 // Close the side lounges against the clipped corners of the deck above.
 // The forward row ends three units short of the bevel.
 box(s*24.61,34.5,-76.5,.74,4.7,3,pearl)
 for(const end of [-1,1]){
  const wall=end<0?-86:62
  const panel=box(s*22.66,34.5,wall-end*4,.68,4.7,Math.sqrt(80),pearl)
  panel.rotation.y=-s*end*Math.atan(.5)
  box(s*19.76,34.5,wall-end*.32,2.31,4.7,.64,pearl)
 }
 box(s*29.4,11,0,1.5,1.5,171,blue)
 box(s*28.5,17.4,0,1.4,5,168,pearl)
 box(s*28.5,20,0,1.6,.45,168,navy)
 box(s*26,28.1,-12,6.2,.85,140,blue)
 for(let j=-7;j<=5;j++){
  loungeBay(s*25,j*10,s,false,j,10)
  box(s*25.52,36.4,j*10,.13,.6,8.2,0x3e7288)
  box(s*26,22.7,j*10,3,7,2.6,pearl)
  box(s*26,42.6,j*10,.5,3.2,.5,rail)
 }
 for(let h of [42.4,44.1])box(s*26,h,-10,.53,.43,124,rail)
 // Paired hose reels with a wound line, retaining plates and a brass nozzle.
 for(const at of [-19,7]){
  box(s*17.36,43.1,at,.68,3.45,3.45,steel)
  roundPart(s*18.04,43.1,at,1.48,.85,0x9f3823,'x')
  for(let i=0;i<4;i++)roundPart(s*(18.48+i*.035),43.1,at,1.29-.282*i,.07,i%2?0xd8b982:0xb59264,'x')
  roundPart(s*18.72,43.1,at,.32,.26,navy,'x')
  roundPart(s*18.16,42.53,at+1.53,.185,1.65,0xc89654)
 }
 for(let z of [-34,19]){
  easeFerryEdges(box(s*21,42.6,z,7,3,21,pearl),0.47)
  roundPart(s*21,45,z,3,18,0xf56621,'z')
  easeFerryEdges(box(s*21,47.6,z,4,1.5,11,pearl),0.32)
  for(let r of [-6,6])box(s*21,45,z+r,6.2,6.1,.7,rail)
 }
 // Start at the deck top. The outer face at x = ±17 shares the wall line.
 easeFerryEdges(box(s*12,54.5,0,10,15,16,blue),0.56)
 easeFerryEdges(box(s*12,59,0,10.4,2,16.4,0x32b8c1),0.31)
 easeFerryEdges(box(s*12,63,0,10.5,4,16.5,navy),0.42)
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
  easeFerryEdges(box(s*29.94,9.21,j,1.08,7.8,3.11,rubber),0.22)
  box(s*30.48,9.21,j,.19,7.4,1.13,0x394853)
 }
 // Each wheelhouse faces its loading end. Keep the forward helm clear.
 let end=s<0?-65:40
 // Stop at the slab underside so only the blue floor spans the wheelhouse.
 easeFerryEdges(box(0,44.75,end,39,7.5,26,pearl),0.38)
 for(const side of [-1,1])deckDoor(box,side*19.5,41,end,side,7,'steel')
 deckDoor(box,0,41,end+s*13,s<0?'bow':'aft',7,'glass')
 easeFerryEdges(box(0,49,end,47,1,31,blue),0.22)
 easeFerryEdges(box(0,56.9,end,48,2.8,32,pearl),0.5)
 wheelhouse(boat,paneVertices,end,49.5,55.5,22,14,s,s<0)
 if(s<0)fitSidelights(boat,roundPart,23,58.3,end-14.6,1.55)
 for(let side of [-1,1]){
  easeFerryEdges(box(side*18,18,s*101,1.8,6,12,pearl),.26)
  box(side*18,21.06,s*101,1.86,.19,11.75,steel)
  box(side*16,12,s*110,3,8,3,rubber)
  box(side*17,20,s*106,1.3,2.7,1.4,yellow)
 }
 // Radar scanner, antenna pedestal and low roof hatch.
 box(0,58.62,end+s*6,12,.78,6,steel)
 box(0,59.18,end+s*6,11.44,.47,5.43,rail)
 roundPart(0,60.84,end,1.65,5,navy)
 roundPart(0,62.67,end,1.92,.58,steel)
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
  loungeBay(j*5.35,wall,s,true,j,5.35)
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
vehiclePassage(boat,78,26)
// Ramp threshold, safety chain, lane paint and rubber rubbing strips.
for(let lane of [-2,-1,0,1,2])box(lane*8,15.09,0,.26,.16,216,abs(lane)===2?yellow:rail)
for(let s of [-1,1]){
 box(0,15.2,s*110,31,.4,1.2,yellow)
 // Reflective bands break up the safety barrier across the ramp.
 for(let i=-8;i<=8;i++){
  const u=i*1.94
  box(u,16.88+.0026*u*u,s*108.8,1.96,.23,.25,i%2?0xe67419:pearl).rotation.z=.0052*u
 }
 for(const side of [-1,1]){
  box(side*16.42,16.54,s*108.8,.54,3.08,.61,yellow)
  box(side*16.42,17.54,s*108.8,.56,.36,.64,rubber)
 }
 for(let i=-3;i<=3;i++)box(0,15.045,s*(107.8+i*.48),31,.08,.16,steel)
 box(0,10.4,s*112.25,29,1.3,.7,navy)
 for(let j of [-14,14])box(j,12,s*112.6,2.3,6,1.6,rubber)
}
// Four lanes of passenger vehicles, scaled to the ferry's deck clearance.
const cars=[0xa01835,0xdde5ea,0x215894,0x383f49,0x8fa6b2,0xb96c38,0x155755,0xf6f7f5,0x617862,0x202735,0x9ea1a7]
// A long load replaces two car spaces. Keep roof equipment below y=26.
// Cache lane templates. A trailer is always followed by its tow vehicle.
const loadPatterns=[
 {3:'rv',8:'truck'},{0:'boat'},{4:'rv'},{5:'truck',10:'rv'},
 {3:'truck',7:'truck'},{8:'rv',5:'boat'},{6:'truck'},{}, {0:'boat',6:'rv'}
]
const loadedLanes=[],laneCache=new Map()
// Stamp the actual manifest into the vehicle floor channel once per loading.
// Keep the three upper decks intact and reset old footprints on a reload.
function shadeParkingSpace(map,x,z,width,depth,spread=6,strength=174){
 const {width:w,height:h,data}=map.image
 const cx=w/2+4*x,cz=h/2+4*z
 for(let j=max(0,Math.floor(cz-depth*2-spread));j<min(h,cz+depth*2+spread);j++){
  const dz=max(0,abs(j+.5-cz)-depth*2)
  for(let i=max(0,Math.floor(cx-width*2-spread));i<min(w,cx+width*2+spread);i++){
   const dx=max(0,abs(i+.5-cx)-width*2),k=4*(j*w+i)
   data[k]=max(data[k],strength*(1-smooth(0,spread*spread,dx*dx+dz*dz)))
  }
 }
}
function loadDeck(indices){
 if(deckShade){
  const data=deckShade.image.data
  for(let i=0;i<bareFloor.length;i++)data[i*4]=bareFloor[i]
  deckShade.needsUpdate=true
 }
 indices.forEach((index,lane)=>{
  const parts=laneCache.has(index)?null:new T.Group(),kit=parts&&ferryKit(parts)
  const manifest=loadPatterns[index]
  for(let row=0;row<13;row++){
   const load=manifest[row],i=row*4+index
   const u=lane*8-12,v=(load?92:99+(i%3)*.57)-row*15.6
   if(deckShade){
    shadeParkingSpace(deckShade,u,v,load?6.6:5.8,load?23:12.3)
    const axles=load==='truck'?[-9,5,8]:load==='rv'?[-8,7]:load?[4,7]:[-4.15,4.15]
    for(const d of axles)for(const side of [-1,1])
     shadeParkingSpace(deckShade,u+side*(load?2.88:2.76),v+d,load?1.18:.84,.72,3,249)
   }
   if(load){kit?.longLoad(0,v,load);row++;continue}
   kit?.car(0,v,cars[(i*5+row*2+Math.floor(i*i/17))%cars.length],i%3===1||manifest[row-2]==='boat',row+index)
  }
  if(parts)laneCache.set(index,batchFerry(parts,false,true))
  if(!loadedLanes[lane]){
   const mesh=new T.Mesh(laneCache.get(index),shipPaint)
   mesh.receiveShadow=true;mesh.position.x=lane*8-12;boat.add(mesh);loadedLanes.push(mesh)
  }
  loadedLanes[lane].geometry=laneCache.get(index)
 })
}
// Preserve the seeded scenery sequence after retiring the old duplicate helm.
for(let i=0;i<35;i++)rand()
// Small groups on the open promenade. Keep the rails clear and bake
// each pose into the existing ferry batch, including the sister ships.
passenger(-13,64,.64,6.4,0xe5552e,0xb57951,0x271e21,1,true)
passenger(-10,63,-.96,6,0x14727c,0xffcd98,0x783c22,2)
passenger(-2,60,1.43,6.3,0x334359,0x995b40,0x221f22,0,true)
passenger(1,61,-1.4,5.9,0xe1bc8e,0xc58e60,0x432723,2)
passenger(10,64,.08,6.5,0xf7ae34,0xf3bf92,0x972d28,0,true)
passenger(13,64,.32,4.6,0x469cca,0xffd3a2,0x573325,1)
passenger(24,4,1.57,6.1,0xcc4440,0xbb794f,0x201f23,2)
passenger(24,-1,1.31,6.45,0xe1d4bc,0xdbae86,0x32343a,0)
passenger(-24,-15,-1.57,6.2,0x377995,0xeab58a,0x693c27,1)
// Forward promenade between the wheelhouse and the bow rail.
passenger(-14,-83,-2.79,6.3,0xe6a632,0xab7153,0x241b17,1,true)
passenger(-10.6,-83,-2.04,6.05,0x137d85,0xeec28e,0x573425,2)
passenger(-4,-81.5,3.04,6.45,0x35527b,0xb67d50,0x261e23,0)
passenger(7,-83,2.52,6.12,0xd2402b,0xeab38a,0x5b3022,1,true)
passenger(10.4,-82.7,-2.17,5.8,0x54704b,0x995638,0x281c18,2)
// Small groups along both side rails, clear of the lifeboat cradles.
// The inner walkway beside each wheelhouse stays covered in rain.
passenger(-24,-19,-1.23,5.95,0xe69927,0x96633e,0x211919,2,true)
passenger(-22.1,-64,-1.73,6.4,0xbc392e,0xf8c48d,0x352627,1,true)
passenger(-22.2,38,-1.36,6.25,0x147675,0xad7356,0x1f1d20,0,true)
passenger(-23.7,42,-2.14,5.85,0xdd8e3b,0xeab38a,0x5a3020,2)
passenger(22.2,-59,1.84,6.1,0x156494,0xe6a86a,0x291e17,0,true)
passenger(23.7,-55,1.1,5.8,0xd05138,0xaf714d,0x241d1a,2)
passenger(22.2,44,1.39,6.25,0xf2ac28,0xc78865,0x261c15,1,true)
ferryDetails()
// Batch the rigid ferry parts into a single draw call.
function batchFerry(boat,player=false,cargo=false){
 const hull=[],normals=[],paint=[],people=[],stance=[],lamps=[],hullIndices=[],finishes=[]
 for(let part of boat.children){
  part.updateMatrix()
  // Keep indexed vertices shared, especially on sleeves and faces.
  const g=part.geometry.clone(),base=hull.length/3
  for(let i=0;i<(g.index?.count??g.attributes.position.count);i++)hullIndices.push(base+(g.index?g.index.getX(i):i))
  g.applyMatrix4(part.matrix)
  hull.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array)
  // Encode roughness and reflection strength once, before merging parts.
  if(player){
   const colour=part.material.color.getHex()
   const [rough,reflect]=part.userData.person?[.84,.01]:
    colour===rubber?[.88,.014]:colour===steel?[.33,.23]:
    colour===rail?[.38,.11]:colour===0x526064?[.79,.023]:
    colour===pearl?[.44,.057]:[.52,.033]
   for(let i=0;i<g.attributes.position.count;i++)finishes.push(Math.round(255*rough),Math.round(255*reflect))
  }
  let person=part.userData.person||[0,0,0,0]
  for(let i=0;i<g.attributes.position.count;i++){
   if(part.material.vertexColors&&g.attributes.color){
    const colors=g.attributes.color
    paint.push(colors.getX(i),colors.getY(i),colors.getZ(i))
   }else paint.push(part.material.color.r,part.material.color.g,part.material.color.b)
   lamps.push(part.userData.lamp||(cargo?6:0))
   people.push(...person);stance.push(part.userData.arm||0)
  }
 }
 boat.clear()
 let vessel=new T.BufferGeometry().setIndex(hullIndices)
 for(let [key,data] of [['position',hull],['normal',normals],['color',paint]])vessel.setAttribute(key,new T.Float32BufferAttribute(data,3))
 // Classify saloon and wheelhouse glass separately. The rigid batch and all sister vessels
 // share a material so changes in visibility affect the whole fleet.
 const saloon=new Float32Array(lamps),glassColor=new T.Color(glass)
 if(player)for(let i=0;i<saloon.length;i++){
  let j=3*i
  if(paint[j]!==glassColor.r||paint[j+1]!==glassColor.g||paint[j+2]!==glassColor.b)continue
  const h=hull[j+1]
  if(h>31&&h<38)saloon[i]=1
  else if(h>48&&h<56)saloon[i]=2
 }
 if(player)vessel.setAttribute('finishPair',new T.Uint8BufferAttribute(finishes,2,true))
 vessel.setAttribute('saloon',new T.BufferAttribute(saloon,1))
 vessel.setAttribute('person',new T.Float32BufferAttribute(people,4))
 vessel.setAttribute('stance',new T.Float32BufferAttribute(stance,1))
 return vessel
}
const deckShade=R?ferryDeckShade(boat):null
const bareFloor=deckShade?.image.data.filter((_,i)=>i%4===0)
const vessel=batchFerry(boat,true)
const photoAim={value:0},reaction={value:new V()},gesture={value:new T.Vector4()}
const greeting={value:new T.Vector3()},signal={value:new T.Vector4(0,0,-100,10)}
// The walker pauses to chat, strolls along the clear aft deck and
// turns out to sea. The same offset drives the moving touch target.
const arrivalGuests={value:0}
const stroll={value:new T.Vector4()},walker=deckGuests[2]
let walkTime=0,waveUntil=-1,braceUntil=-1
function promenade(dt){
 const path=stroll.value
 const stopped=gesture.value.x+abs(reaction.value.y)+reaction.value.z+
  (greeting.value.x===walker.x?gesture.value.y:0)
 const pace=1-smooth(.02,.72,stopped)
 walkTime=(walkTime+dt*pace)%24
 const u=walkTime
 const distance=5*(smooth(4,6.6,u)-smooth(15,17.6,u))
 path.x=-distance
 path.y=-3*(smooth(3.35,4.2,u)-smooth(6.4,7.35,u))-1.43*(smooth(6.4,7.35,u)-smooth(14.3,15.1,u))
 path.z=.92*sin(distance*PI/1.55)*pace
 path.w=max(0,1-abs(t-hornAt-.85)/.85)
}
function reactOnDeck(dt){
 signal.value.w=t-signal.value.z
 let wave=false,photo=0
 function aimAt(p){
  photo=(p.x-x)*cos(yaw)+(p.z-z)*sin(yaw)>0?1:-1
  photoAim.value=angleDiff(PI+yaw-course([x,z],[p.x,p.z]))
 }
 for(let s of traffic)if(s.kind==='Ferry'&&s.body.visible&&s.body.position.distanceTo(boat.position)<1150)wave=true
 for(let animal of pod){
  let p=animal.body.position
  if(animal.body.visible&&p.y> -7&&p.distanceTo(boat.position)<1200&&inSight(animal)){
   aimAt(p)
   break
  }
 }
 if(!photo){
  let target=glimpse?.ship||coastScenes.find(s=>s.nearby&&s.distance<800&&inSight(s)&&/otter|lion|seal|porpoise|kingfisher/i.test(s.kind))
  if(target){
   let p=target.body.position
   aimAt(p)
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
 promenade(dt)
}
// Pose in passenger coordinates so the whole promenade still draws with
// the hull. Keep sleeves attached at the elbows through every transition.
const passengerVertex=`
 attribute vec4 person;
 attribute float stance;
 uniform vec3 reaction,greeting;uniform float photoAim;
 uniform vec4 gesture,stroll,signal;
 uniform float arrivalGuests;
 uniform float weatherTime,watchTime,rainfall;
 mat2 rotateDeck(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 vec3 animateDeck(vec3 p){
  if(stance>50.){
   // Walk the centre of the marked aisle, turn at each end and inspect the cars.
   float timer=watchTime+person.w*6.1;
   float travel=2.*person.z/4.4;
   float segment=travel+3.6;
   float phase=mod(timer+segment*2.,segment*2.);
   float way=1.-2.*step(segment,phase);
   float u=mod(phase,segment);
   float distanceWalked=min(u,travel)*4.4;
   float walking=smoothstep(0.,.3,u)*(1.-smoothstep(travel-.3,travel,u));
   float stride=walking*sin(distanceWalked*1.84);
   float joint=stance-60.;
   vec3 local=p-vec3(person.xy,0.);
   if(abs(joint)==5.){
    local.yz=rotateDeck(.38*sign(joint)*stride)*(local.yz-vec2(2.67,0.))+vec2(2.67,0.);
    local.y+=.14*max(0.,sign(joint)*cos(distanceWalked*1.84))*walking;
   }else if(abs(joint)==1.||abs(joint)==2.){
    local.yz=rotateDeck(-.29*sign(joint)*stride-.11)*(local.yz-vec2(4.4,0.))+vec2(4.4,0.);
   }
   float turn=3.141593*(step(0.,-way)+smoothstep(travel+.25,travel+1.54,u));
   local.xz=rotateDeck(turn*person.w)*local.xz;
   local.y+=.058*stride*stride;
   return local+vec3(person.xy,way*(distanceWalked-person.z));
  }
  if(stance>30.){
   vec3 offset=p-person.xyz;
   if(stance>32.5){
    float shift=watchTime+person.x*.51+person.z*.27;
    float check=smoothstep(.22,.91,cos(shift*.76));
    offset.xz=rotateDeck(.58*sin(shift*.83)*(1.-check))*offset.xz;
    offset.y-=check*.085;
    offset.yz=rotateDeck(.29*check*sign(person.z))*offset.yz;
    return person.xyz+offset;
   }
   float beat=weatherTime*(stance>31.5?5.3:1.36)+person.x+person.z;
   offset.xz=rotateDeck(.125*sin(.6*beat))*offset.xz;
   offset.xy=rotateDeck((stance>31.5?.11:.036)*sin(beat))*offset.xy;
   return person.xyz+offset;
  }
  if(person.w==0.)return p;
  vec3 local=(p-vec3(person.x,41.,person.y))/abs(person.w);
  local.xz=rotateDeck(person.z)*local.xz;
  float separation=distance(modelMatrix[3].xz,gesture.zw);
  float own=1.-step(10.,separation);
  float allWeather=step(10.,stance);
  float limb=stance-16.*allWeather;
  float seed=person.x*1.31+person.y*.56;
  float clock=weatherTime*(.97+.13*sin(seed))+seed;
  float phase=clock*5.8;
  float rain=(1.-allWeather)*smoothstep(.06+.14*(1.+sin(seed)),.89,reaction.z);
  float available=own;
  float brace=gesture.x*available;
  float greet=gesture.y*available*(1.-step(.5,distance(person.xy,greeting.xy)));
  float look=abs(reaction.y)*available*(1.-greet)*(1.-brace);
  float passing=max(reaction.x*smoothstep(-.1,.7,sin(.91*clock)),stroll.w*(1.-step(.85,abs(person.w))));
  // Sister ships acknowledge the player independently of the player crew.
  vec2 toPlayer=gesture.zw-modelMatrix[3].xz;
  vec2 localBearing=vec2(dot(toPlayer,modelMatrix[0].xz),dot(toPlayer,modelMatrix[2].xz));
  float facing=smoothstep(-.18,.36,sign(person.x)*localBearing.x/max(1.,separation));
  float heard=signal.w-.52-.56*sin(seed)-distance(signal.xy,modelMatrix[3].xz)/1500.;
  float salute=smoothstep(.0,.68,heard)*(1.-smoothstep(3.4,4.65,heard));
  float reply=(1.-own)*(1.-smoothstep(550.,1170.,separation))*(1.-.42*rain)*facing
              *max(salute,smoothstep(.68,.97,sin(clock*.73+2.4)));
  float wave=max(reply,max(greet,passing*available*(1.-look))*(1.-brace));
  float cameraOwner=step(0.,person.w);
  float nearby=step(0.,person.x*reaction.y);
  float photo=(1.-rain)*look*cameraOwner*nearby*smoothstep(-.65,.08,sin(clock*1.48));
  float idle=(1.-max(wave,max(look,brace)))*(1.-.33*rain);
  // The two people by the centre doors face the view between conversations.
  float apart=smoothstep(.1,4.5,-stroll.x)*(1.-step(.1,abs(person.x-1.)));
  float chat=idle*smoothstep(.1,.82,sin(clock*.94))*(1.-apart);
  float side=sign(limb),joint=abs(limb);
  float walker=1.-step(.01,abs(person.x+2.));
  // The two exposed side aisles lead inboard to the saloon doors.
  float path=own*step(22.,abs(person.x))*step(32.,abs(person.y));
  float progress=smoothstep(.84+.64*sin(seed),4.54+.4*cos(seed),arrivalGuests)*path;
  float walk=progress*min(11.+1.5*sin(seed),abs(person.y)-30.);
  float stride=walker*stroll.z+sin(walk*2.1)*smoothstep(.0,.18,progress)*(1.-smoothstep(.82,1.,progress));
  float nod=.07*sin(clock*2.3)+.13*chat*sin(clock*4.4);
  if(joint==1.||joint==2.){
   float hand=step(0.,side);
   float hello=wave*hand;
   float talk=chat*step(0.,side*sin(seed));
   float upper=.07+.08*sin(clock*1.6+side)+talk*.32+side*stride*.44;
   float fore=.16+talk*(1.36+.35*sin(clock*3.1))+.12*sin(clock*1.5);
   upper=mix(mix(mix(upper,.54,brace),1.08,photo),1.96,hello);
   fore=mix(mix(mix(fore,1.64,brace),1.91,photo),1.03,hello);
   float grip=(1.-hand)*smoothstep(0.,.42,rain);
   upper=mix(upper,.2,grip);
   fore=mix(fore,1.4,grip);
   if(joint==2.){
    local.yz=rotateDeck(-fore)*(local.yz-vec2(3.23,0.))+vec2(3.23,0.);
    local.xy=rotateDeck(hello*.46*sin(phase))*(local.xy-vec2(.84,3.23))+vec2(.84,3.23);
   }
   local.yz=rotateDeck(-upper)*(local.yz-vec2(4.23,0.))+vec2(4.23,0.);
   local.x+=side*(.12*talk-.27*photo+.48*hello)*smoothstep(.05,1.12,length(local.yz-vec2(4.23,0.)));
  }else if(joint==3.){
   local.y-=4.51;
   local.yz=rotateDeck((nod-.1*look)*(1.-photo))*local.yz;
   local.xz=rotateDeck(.48*sin(clock*.83)*idle+.11*sin(clock*2.)*greet)*local.xz;
   local.y+=4.51;
  }else if(joint==4.){
   local=mix(vec3(0.,3.5,0.),local,photo);
  }else if(joint==5.){
   local.yz=rotateDeck(side*.44*stride)*(local.yz-vec2(2.53,0.))+vec2(2.53,0.);
  }
  if(joint>=6.){
   vec3 handle=vec3(-.84,3.46,1.24);
   local-=handle;
   float open=smoothstep(.35,1.,rain);
   if(joint==6.){
    float span=length(local.xz);
    local.xz*=mix(.08,1.,open);
    local.y-=span*.53*(1.-open);
   }
   local.xz+=vec2(.13,-.21)*local.y;
   local=handle+local*smoothstep(.08,.48,rain);
  }
  if(joint!=5.){
   float weight=smoothstep(2.4,4.3,local.y);
   local.x+=.14*sin(clock*1.16)*weight;
   local.y+=.055*sin(clock*2.)*weight;
   local.z+=(.08*cos(clock*1.63)+.14*chat)*weight;
  }
  local.y*=1.-.14*brace;
  local.z+=max(0.,local.y-2.)*brace*.28;
  float heading=mix(person.z,.15,apart)+walker*stroll.y+.24*idle*sin(.67*clock);
  float aimDelta=photoAim-heading;
  heading+=atan(sin(aimDelta),cos(aimDelta))*look;
  heading=mix(heading,greeting.z,greet);
  if(reply>.001){
   float turnToShip=atan(localBearing.x,localBearing.y)-heading;
   heading+=atan(sin(turnToShip),cos(turnToShip))*reply*.78;
  }
  float towardDoor=person.y>0.?3.14159:0.;
  heading+=atan(sin(towardDoor-heading),cos(towardDoor-heading))*smoothstep(.0,.12,progress);
  local.xz=rotateDeck(-heading)*local.xz;
  local.y+=abs(stride)*.18;
  return local*abs(person.w)+vec3(person.x+walker*stroll.x,41.,person.y-sign(person.y)*walk);
 }
`
// A shared clear coat on the batched hulls. Evaluate the sky in world
// space so the reflected horizon stays level while the vessel rolls.
function marineFinish(shader,glassMask,site,channel='pane'){
 Object.assign(shader.uniforms,{finishGrain:{value:grain},finishStrength:enhanced,finishSun:weather.lightDir,finishWet:weather.rainfall,
  finishWarm:weather.dusk,finishDark:weather.night,finishFog:weather.mistLevel,finishClock:weather.weatherTime})
 shader.fragmentShader=`uniform float finishStrength,finishWet,finishWarm,finishDark,finishFog,finishClock;
 uniform vec3 finishSun;uniform sampler2D finishGrain;
 `+shader.fragmentShader.replace('#include <opaque_fragment>',`
 if(finishStrength>.5){
  vec3 eyeDir=normalize(vViewPosition);
  vec3 L=mat3(viewMatrix)*finishSun;
  vec3 reflectedSky=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
  float paneMask=max(0.,${glassMask});
  float nv=clamp(dot(normal,eyeDir),.001,1.);
  float nl=max(0.,dot(normal,L));
  float grazing=pow(1.-nv,5.);
  float height=${site}.y;
  float waterline=1.-smoothstep(0.,4.,height);
  float wet=max(finishWet,.87*waterline);
  float up=smoothstep(-.21,.28,reflectedSky.y);
  vec3 horizon=mix(vec3(.135,.245,.32),vec3(.53,.225,.105),finishWarm);
  horizon=mix(horizon,vec3(.21,.28,.36),finishWet);
  vec3 skyLight=mix(vec3(.018,.06,.083),horizon,up);
  float clearDay=(1.-finishDark)*(1.-.72*finishFog);
  vec2 paintUV=vec2(${site}.x+.71*${site}.z,height-.12*${site}.z);
  vec2 enamel=texture2D(finishGrain,paintUV*.0032).rg;
  // Faint, hull-locked variation and a travelling sky reflection on glass.
  float grainScale=1.-smoothstep(.42,1.8,length(fwidth(paintUV)));
  outgoingLight*=1.+(enamel.r-.5)*.128*grainScale*(1.-paneMask);
  if(paneMask>.5){
   vec2 bearing=reflectedSky.xz/(1.24+abs(reflectedSky.y));
   vec2 sky=texture2D(finishGrain,bearing*.047+vec2(.00036*finishClock,0.)).rg;
   float cloud=smoothstep(.39,.76,sky.r+.21*(sky.g-.5));
   skyLight*=.71+.65*cloud;
   skyLight+=vec3(.19,.22,.24)*up*cloud;
   outgoingLight*=.74+.26*smoothstep(.03,.41,abs(reflectedSky.y));
  }
  // Separate brushed fittings, warm planking and enamel on the merged craft.
  #ifndef PLAYER_FERRY
   vec3 pigment=vColor.rgb;
   float timber=${channel}<0.?0.:smoothstep(.045,.24,pigment.r-pigment.b)*smoothstep(.05,.21,pigment.g)*(1.-smoothstep(.38,.75,pigment.b));
   float alloy=(1.-smoothstep(.05,.18,abs(pigment.r-pigment.b)))*smoothstep(.18,.46,pigment.g)*(1.-smoothstep(.68,.94,pigment.g));
   outgoingLight*=1.+timber*grainScale*.24*(enamel.g-.5);
  #endif
  float gloss=mix(.021+.04*wet,.38,paneMask);
  float paneGlint=1.;
  #ifndef PLAYER_FERRY
   gloss-=.1*paneMask;
   paneGlint-=.42*paneMask;
  #endif
  outgoingLight*=1.-.11*wet;
  outgoingLight+=skyLight*(gloss+(.22+.32*paneMask)*grazing)*(.09+.91*clearDay);
  // GGX distribution with a finite sun disc and Schlick visibility.
  float rough=mix(.52-.18*wet,.23,paneMask);
  #ifndef PLAYER_FERRY
   rough=mix(rough,.72-.19*wet,timber);
   rough=mix(rough,.32,alloy);
   outgoingLight+=skyLight*alloy*.11*clearDay;
  #endif
  #ifdef PLAYER_FERRY
   float surfaceRough=clamp(surfacePair.x-.16*wet+.064*(enamel.g-.5)*grainScale,.22,.94);
   rough=mix(surfaceRough,.23,paneMask);
   float sheen=surfacePair.y*(1.-paneMask);
   outgoingLight+=sheen*skyLight*(.23+.77*clearDay)*(.4+grazing);
  #endif
  // Restrict plating to the outer shell. In particular, do not shade
  // lettering, vehicle decks, sails or the interiors like painted steel.
  float shellCode=-${channel};
  vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
  vec2 hullUV=vec2(${site}.z+.58*${site}.x,height);
  vec2 footprint=max(fwidth(hullUV),vec2(.0001));
  #ifndef PLAYER_FERRY
  // Longitudinal boards with staggered butt joints. Filter across and
  // along the boards separately so a low viewing angle preserves seams.
  vec2 deckSite=${site}.xz;
  vec2 deckPx=max(fwidth(deckSite),vec2(.0001));
  if(shellCode>.1 && shellCode<4.){
   float board=deckSite.x/shellCode+.5;
   float row=floor(board);
   float run=deckSite.y+mod(row,5.)*6.4;
   float plankIndex=floor(run/16.);
   vec2 edge=vec2((fract(board+.5)-.5)*shellCode,(fract(run/16.+.5)-.5)*16.);
   vec2 halfGap=vec2(.039,.029)*shellCode;
   vec2 aa=deckPx*.59;
   vec2 coverage=clamp((min(edge+aa,halfGap)-max(edge-aa,-halfGap))/(2.*aa),0.,1.);
   float clarity=1.-smoothstep(.28,.95,deckPx.x/shellCode);
   float seam=max(coverage.x,coverage.y*(1.-smoothstep(.12,.65,deckPx.y)));
   float seed=fract(sin(row*13.17+plankIndex*35.41)*453.71);
   vec2 grainUV=deckSite*vec2(.053,.0026);
   vec2 grainSample=texture2D(finishGrain,grainUV).rg;
   float bevel=1.-smoothstep(.01,.057+aa.x,abs(abs(edge.x)-halfGap.x-.035));
   float glint=bevel*sign(edge.x)*(.051+.069*nl)*(1.-smoothstep(.04,.23,deckPx.x));
   vec3 shade=mix(vec3(.89,.84,.81),vec3(1.11,1.14,1.18),seed);
   shade*=1.+.31*(grainSample.g-.5)+glint;
   outgoingLight*=mix(vec3(1.),shade*(1.-.82*seam),clarity);
   rough=mix(.62,.34,finishWet)+.064*(seed-.5)*clarity;
  }
  #endif
  if(shellCode>63. && abs(worldNormal.y)<.88){
   float stock=floor(shellCode/64.);
   float freeboard=mod(shellCode,64.);
   bool yacht=stock==2.,glassHull=stock==3.,woodHull=stock==4.,naval=stock==5.;
   float polish=yacht?1.:glassHull?.74:naval?.08:woodHull?.37:.44;
   float detail=1.-smoothstep(.36,2.8,max(footprint.x,footprint.y));
   float along=hullUV.x;
   float lip=freeboard-height;
   vec2 brushUV=hullUV*vec2(.00078,.0046);
   vec3 brush=texture2D(finishGrain,brushUV).rgb;
   float damp=1.-smoothstep(.22,2.85,height+.55*(brush.g-.5));
   wet=max(wet,damp);
   rough=clamp(.64-.34*polish-.149*wet+.055*(brush.r-.5)*detail,.19,.76);
   float recess=.24*exp(-1.86*abs(lip-.31));
   float rim=1.-smoothstep(.018,.155+footprint.y,abs(lip-.12));
   if(stock==6.){
    recess+=.24*exp(-1.76*abs(height-7.));
    #ifdef PLAYER_FERRY
     float guard=abs(mod(${site}.z+81.,26.)-13.);
     recess+=.36*(1.-smoothstep(1.35,3.29,guard))*(1.-smoothstep(3.3,5.6,abs(height-9.2)))*(1.-smoothstep(69.,73.,abs(${site}.z)));
    #endif
   }
   if(!yacht&&!glassHull){
    vec2 pitch=woodHull?vec2(18.,.66):vec2(14.,3.61);
    vec2 grid=hullUV/pitch;
    grid.x+=.47*mod(floor(grid.y),2.);
    vec2 dist=(fract(grid+.5)-.5)*pitch;
    vec2 width=vec2(.054,.046)+footprint*.64;
    vec2 fade=1.-smoothstep(.025*pitch,.19*pitch,footprint);
    vec2 joint=(1.-smoothstep(vec2(0.),width,abs(dist)))*fade;
    float seam=max(joint.x,joint.y);
    float plank=woodHull?.25:naval?.081:.125;
    recess+=plank*seam;
    rim+=.47*fade.y*(1.-smoothstep(0.,width.y,abs(dist.y-.092)));
    outgoingLight*=1.+detail*((woodHull?.25:.064)*(brush.r-.5)+.024*sin(grid.x*6.283)*cos(grid.y*6.283));
   }
   outgoingLight*=1.-min(.61,recess)-.083*damp;
   float sunlit=clearDay*(1.-.84*finishWet);
   outgoingLight+=vec3(.12,.14,.15)*rim*detail*(.15+nl)*sunlit;
   // Broad, diffuse water bounce on painted hulls. The actual sea
   // surface supplies the contact edge as the boat pitches and rolls.
   vec2 flow=vec2(along*.00054,height*.0012);
   float swell=texture2D(finishGrain,flow+vec2(.00068,-.00049)*finishClock).r;
   float drift=texture2D(finishGrain,flow*1.73-vec2(.00042,.00076)*finishClock).g;
   float band=1.-smoothstep(0.,.29,abs(reflectedSky.y+.03));
   vec3 skyBand=mix(vec3(.19,.32,.43),vec3(.59,.26,.126),finishWarm);
   outgoingLight+=skyBand*band*(.012+.072*polish)*(.1+.9*clearDay);
   vec3 fill=mix(vec3(.022,.052,.062),vec3(.072,.043,.027),finishWarm);
   float wash=.34+detail*(.35*(swell-.5)+.18*(drift-.5));
   outgoingLight+=fill*wash*sunlit*(.42+.58*nl)*exp(-.21*max(height,0.));
   rough=max(rough,.53-.21*polish);
  }
  #ifndef PLAYER_FERRY
  if(shellCode==9.){
   // A narrow horizon band tracks the eye around the curved rail.
   float edge=1.-smoothstep(.03,.32,abs(reflectedSky.y-.04));
   outgoingLight=outgoingLight*.69+skyLight*(.28+.39*up+.4*edge)*(.07+.93*clearDay);
   rough=.28;
  }
  if(shellCode==8.){
   // Stitched panels, broad tension folds and transmitted sunlight.
   // The cloth is opaque in the depth buffer even when backlit.
   float course=(height-.06*abs(hullUV.x)+.19*sin(.29*hullUV.x))*.265;
   float pixel=max(.001,fwidth(course));
   float seam=(1.-smoothstep(.009,.021+pixel,abs(fract(course+.5)-.5)))*.021/(.021+pixel);
   float fold=sin(6.283*course+.55*enamel.g);
   float weave=texture2D(finishGrain,hullUV*vec2(.029,.083)).r;
   float detail=1.-smoothstep(.13,.46,pixel);
   float through=max(0.,-dot(normal,L))*(1.-finishWet)*clearDay;
   float ripple=sin(2.3*height-.51*hullUV.x+.7*fold+finishClock*.82);
   outgoingLight=outgoingLight*.94+pigment*mix(vec3(.49,.44,.35),vec3(.82,.42,.17),finishWarm)*through;
   outgoingLight*=1.+detail*(.047*fold+.019*ripple+.12*(weave-.5)-.52*seam);
   rough=.91;
  }
  #endif
  float a2=rough*rough*rough*rough;
  float nh=max(0.,dot(normal,normalize(L+eyeDir)));
  float den=1.+nh*nh*(a2-1.);
  float k=.5*rough*rough;
  float spec=a2*nl/(12.566*den*den*mix(nv,1.,k)*mix(nl,1.,k));
  vec3 tint=mix(vec3(1.,.93,.78),vec3(1.,.55,.26),finishWarm);
  outgoingLight+=tint*(1.-exp(-spec*(.18+.22*wet+.4*paneMask)))*clearDay*(1.-.83*finishWet)*paneGlint;
  // Reflected light travelling up from the water beneath the gunwales.
  float bounce=sin(.31*${site}.z+.41*${site}.x+finishClock*1.6+sin(.13*${site}.z-finishClock));
  outgoingLight+=vec3(.004,.009,.012)*(.70+.25*bounce)*smoothstep(-1.,4.,height)*(1.-smoothstep(1.,14.,height))*clearDay;
 }
 #include <opaque_fragment>`)
}
function marineWindows(geometry,material){
 lightWindows(geometry,material)
 for(const [start,count,code] of [...geometry.userData.belts||[],...geometry.userData.decks||[],...geometry.userData.finishes||[]])
  geometry.attributes.windowPane.array.fill(code,start,start+count)
 const windows=material.onBeforeCompile
 material.onBeforeCompile=shader=>{
  windows(shader)
  marineFinish(shader,'pane','room')
 }
}
const shipPaint=new T.MeshLambertMaterial({vertexColors:true})
shipPaint.onBeforeCompile=function(shader){
 Object.assign(shader.uniforms,weather,{deckShade:{value:deckShade},watchTime:clothClock,grain:{value:grain},reaction,gesture,greeting,stroll,signal,photoAim,arrivalGuests})
 shader.vertexShader=passengerVertex+'attribute float saloon; varying vec3 shipSite; varying float lamp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed=animateDeck(position);shipSite=transformed;lamp=saloon;')
 shader.fragmentShader='uniform sampler2D grain,deckShade; uniform float watchTime; varying vec3 shipSite; uniform float dusk,rainfall,mistLevel,night; varying float lamp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 // A little nonslip grain on painted decks and shade under deck lips.
 float deckNoise=texture2D(grain,(shipSite.xz+shipSite.y*.42)/210.).r;
 float lip=min(abs(shipSite.y-26.),abs(shipSite.y-39.));
 outgoingLight*=.97+.15*(deckNoise-.5)-.24*(1.-smoothstep(0.,2.4,lip));
 if(abs(shipSite.y-41.)<.05){
  float seam=abs(fract(shipSite.x/4.)-.5);
  outgoingLight*=mix(.80+.15*smoothstep(.01,.09,seam),.935,smoothstep(.7,3.,fwidth(shipSite.x)));
 }
 #ifdef PLAYER_FERRY
 if(finishStrength>.5){
  float x=abs(shipSite.x),y=shipSite.y,z=shipSite.z;
  vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
  float faceUp=max(0.,nWorld.y);
  float lights=max(night,max(.31*dusk,.42*rainfall));
  // Broad ambient occlusion remains soft inside the direct sun shadows.
  float bridgeDist=min(abs(z+65.),abs(z-40.));
  float overhang=smoothstep(41.,48.6,y)*(1.-smoothstep(48.4,48.7,y))*
   (1.-smoothstep(12.7,16.8,bridgeDist))*(1.-smoothstep(19.5,24.,x));
  float occlusion=.41*overhang;
  // Recessed window reveals, with a cool skylight gradient at the sill.
  if(y>32.15&&y<36.85&&x>20.8&&x<25.3){
   float inside=1.-smoothstep(20.68,25.28,x);
   float height=(y-32.15)/4.7;
   float bayEdge=abs(fract(z*.1+.5)-.5);
   occlusion+=inside*(.15+.29*smoothstep(.59,1.,height)+.23*smoothstep(.36,.5,bayEdge));
   float lampPool=1.-smoothstep(.06,.46,bayEdge);
   outgoingLight+=vec3(.63,.396,.205)*lights*lampPool*(.16+.75*height)*(.12+diffuseColor.rgb);
  }
  vec4 footprints=texture2D(deckShade,shipSite.xz/vec2(64.,224.)+.5);
  vec4 contact=1.-smoothstep(vec4(.02),vec4(.49),abs(vec4(y)-vec4(15.,41.,47.,58.3)));
  occlusion+=faceUp*dot(footprints,contact);
  if(y>40.9&&y<48.7){
   vec2 sill=max(vec2(x-19.5,bridgeDist-13.),0.);
   float sideWall=min(length(sill),length(max(vec2(x-17.,abs(z+10.)-39.),0.)));
   occlusion+=.39*faceUp*exp(-.68*sideWall)*(1.-smoothstep(41.1,42.4,y));
   float stack=length(max(vec2(abs(x-12.)-5.,abs(z)-8.),0.));
   occlusion+=.46*faceUp*exp(-.48*stack)*smoothstep(46.6,47.,y);
   // Warm lamps over each side entrance wash the wall and walking surface.
   vec3 offset=vec3(x-19.9,y-48.1,bridgeDist);
   float cone=exp(-.043*dot(offset,offset))*(1.-smoothstep(47.9,48.64,y));
   float pool=exp(-.092*dot(offset.xz-vec2(2.2,0.),offset.xz-vec2(2.2,0.)));
   outgoingLight+=vec3(1.,.63,.29)*lights*(.63*cone+.35*pool*faceUp)*(.21+diffuseColor.rgb);
  }
  if(y>14.9&&y<15.18&&x<16.4&&faceUp>.86){
   float track=abs(mod(x,8.)-4.);
   float rubberWear=1.-smoothstep(.24,1.19,abs(track-2.74));
   float striping=smoothstep(3.76,3.94,track);
   outgoingLight*=1.-.19*rubberWear+.23*(deckNoise-.5)-striping*.32*deckNoise;
  }
  if(y>14.96&&y<15.05&&x>16.5&&abs(z)>77.){
   float plate=abs(fract(z/6.)-.5);
   float joint=(1.-smoothstep(.005,.028,plate))*(1.-smoothstep(.25,1.5,fwidth(z)));
   outgoingLight*=.91+.35*(deckNoise-.5)-.28*joint;
  }
  if(y>14.9&&y<26.1){
   float shelter=1.-smoothstep(73.,97.,abs(z+12.));
   occlusion+=shelter*(.29+.18*smoothstep(21.,26.,y));
   float lampRun=.5+.5*cos(.392699*z);
   outgoingLight+=vec3(.83,.91,1.)*lights*shelter*(.068+.21*lampRun)*diffuseColor.rgb;
  }
  // Cool open-sky fill beneath ledges, warm bounce from sunset water.
  outgoingLight*=1.-vec3(.99,.91,.79)*min(.74,occlusion);
  float under=max(0.,-nWorld.y);
  outgoingLight+=mix(vec3(.021,.047,.051),vec3(.064,.033,.015),dusk)*under*(1.-night)*diffuseColor.rgb;
 }
 #endif
 if(lamp>8.5){
  outgoingLight+=vec3(1.,.71,.39)*max(night,max(.31*dusk,.42*rainfall))*1.75;
 }else if(lamp>5.5){
  // Pools of fluorescent light on the vehicle roofs and walking surface.
  float pool=.5+.5*cos(.392699*shipSite.z);
  outgoingLight+=diffuseColor.rgb*vec3(.92,.95,.87)*(.07+.52*night+.18*dusk)*(.27+.73*pool);
  if(lamp>6.5){
   float upper=smoothstep(18.52,20.37,shipSite.y);
   outgoingLight*=.35+.37*upper;
   float skyTint=smoothstep(.33,.95,normal.y+.19*normal.z)*.61;
   outgoingLight+=mix(vec3(.005,.011,.018),vec3(.081,.146,.19),skyTint)*(.83-.57*night);
  }
 }else if(lamp>3.5){
  float signal=lamp>4.5?.66+.34*sin(watchTime*2.7+shipSite.x*4.):1.;
  outgoingLight+=diffuseColor.rgb*signal*(.45+.91*night);
 }else if(lamp>2.5){
  outgoingLight+=diffuseColor.rgb*vec3(.72,.52,.32)*(.24+.56*dusk+.85*night);
 }else if(lamp>1.5){
  float panel=1.-smoothstep(49.7,53.6,shipSite.y);
  float ceiling=smoothstep(52.,55.5,shipSite.y);
  vec3 cabin=vec3(.19,.115,.054)+panel*vec3(.015,.185,.19)+ceiling*vec3(.25,.145,.056);
  outgoingLight+=cabin*max(.38*dusk+.86*night,.18*rainfall+.08*mistLevel);
 }else if(lamp>.5){
  float cabin=fract((abs(shipSite.x)>23.?shipSite.z*.1:shipSite.x/5.35)+.5);
  float warm=.48+.36*smoothstep(32.,36.,shipSite.y);
  if(finishStrength>.5){
   float bay=floor((abs(shipSite.x)>23.?shipSite.z*.1:shipSite.x/5.35)+.5);
   float interior=.5+.5*sin(bay*17.3+floor(shipSite.y/8.));
   float pool=1.-smoothstep(.04,.49,abs(cabin-.39-.25*interior));
   warm*=.61+.28*interior+.37*pool;
   outgoingLight+=vec3(.16,.073,.022)*pool*night;
  }
  warm*=.62+.38*smoothstep(.03,.18,min(cabin,1.-cabin));
  outgoingLight+=lamp*vec3(1.,.56,.21)*warm*max(.72*dusk+.94*night,.37*rainfall+.25*mistLevel);
 }
 if(lamp>.5){
  float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
  outgoingLight+=vec3(.08,.145,.18)*(.22+rim)*(1.-night);
 }
 #include <opaque_fragment>
 `)
 if(this.defines?.PLAYER_FERRY){
  shader.vertexShader='attribute vec2 finishPair;varying vec2 surfacePair;\n'+shader.vertexShader.replace('shipSite=transformed;','shipSite=transformed;surfacePair=finishPair;')
  shader.fragmentShader='varying vec2 surfacePair;\n'+shader.fragmentShader
 }
 marineFinish(shader,'float((lamp>.5&&lamp<2.5)||(lamp>6.5&&lamp<8.5))','shipSite','lamp')
}
// Both radar bars share one draw. Their sweep follows the flag clock
// so they keep turning when the camera is open.
const radarBars=new T.InstancedMesh(new T.BoxGeometry(14.5,.94,1.76),new T.MeshLambertMaterial({color:pearl}),2)
const radarPose=new T.Matrix4()
function sweepRadar(){
 radarBars.setMatrixAt(0,radarPose.makeRotationY(clothClock.value*2.15).setPosition(0,63.49,-65))
 radarBars.setMatrixAt(1,radarPose.makeRotationY(clothClock.value*1.89+.78).setPosition(0,63.49,40))
 radarBars.instanceMatrix.needsUpdate=true
}
sweepRadar()
boat.add(radarBars)
// Only this deck plan has the following door, funnel and floodlight positions.
const flagshipPaint=shipPaint.clone()
flagshipPaint.defines={...shipPaint.defines,PLAYER_FERRY:1}
flagshipPaint.onBeforeCompile=shipPaint.onBeforeCompile
const flagship=new T.Mesh(vessel,flagshipPaint)
// Keep the moving crew and umbrellas registered with their deck shadows.
flagship.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
flagship.customDepthMaterial.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,weather,{watchTime:clothClock,reaction,gesture,greeting,stroll,signal,photoAim,arrivalGuests})
 shader.vertexShader=passengerVertex+shader.vertexShader.replace('#include <begin_vertex>','vec3 transformed=animateDeck(position);')
}
boat.add(flagship)
// Only the ferry batch casts into this small, moving shadow map. Surrounding
// forest shadows are projected from the canopy so no island needs a depth pass.
if(R){
 R.shadowMap.type=T.PCFShadowMap
 R.shadowMap.autoUpdate=false
 sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-133,right:133,top:133,bottom:-133,near:6,far:325})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.24
 sun.shadow.bias=-.00036
 sun.shadow.radius=1.45
}
function deckShadows(){
 const on=!!enhanced.value
 R.shadowMap.enabled=sun.castShadow=on
 flagship.castShadow=flagship.receiveShadow=on
 if(!on){
  sun.target.position.set(0,0,0)
  sun.position.copy(weather.lightDir.value)
 }else{
  sun.target.position.copy(boat.position)
  sun.target.position.y+=37
  sun.position.copy(sun.target.position).addScaledVector(weather.lightDir.value,163)
  R.shadowMap.needsUpdate=true
 }
 sun.target.updateMatrixWorld()
}
paintPassage(boat,"player",29.1)
fitGlazing(boat,paneVertices)
if(R)ferryMarkings(boat)
function fitGlazing(boat,paneVertices){
 const panes=new T.BufferGeometry()
 panes.setAttribute('position',new T.Float32BufferAttribute(paneVertices,3))
 panes.computeVertexNormals()
 const frames=new Float32Array(paneVertices.length)
 for(const [index,n] of paneVertices.frames||[]){
  frames.set([0,0,n, n,0,n, n,1,n, 0,0,n, n,1,n, 0,1,n],3*index)
 }
 panes.setAttribute('frameUV',new T.BufferAttribute(frames,3))
 const glazing=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.FrontSide,
  uniforms:{night:weather.night,dusk:weather.dusk,rainfall:weather.rainfall,watchTime:clothClock,enhanced,cloudMap:{value:grain}},
  vertexShader:`
   attribute vec3 frameUV;
   varying vec3 sight,plane,panes;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    sight=-p.xyz;plane=normalMatrix*normal;panes=frameUV;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float night,dusk,rainfall,watchTime,enhanced;uniform sampler2D cloudMap;
   varying vec3 sight,plane,panes;
   float lineCover(float d,float width,float pixel){
    return clamp((width+.5*pixel-abs(d))/pixel,0.,min(1.,2.*width/pixel));
   }
   void main(){
    vec3 eye=normalize(sight);
    float grazing=pow(1.-abs(dot(eye,normalize(plane))),3.);
    vec3 ray=reflect(-eye,normalize(plane))*mat3(viewMatrix);
    float sky=smoothstep(-.13,.24,ray.y);
    vec3 tint=mix(vec3(.018,.071,.094),mix(vec3(.34,.54,.65),vec3(.76,.48,.35),dusk),sky);
    // A broad sky gradient avoids flickering specular stripes. Gently
    // mask subpixel console lights at chase-camera distances.
    float farGlass=smoothstep(85.,320.,length(sight));
    tint+=vec3(.047,.061,.072)*(1.-smoothstep(.0,.22,abs(ray.y)));
    float opacity=.29+.12*sky+.31*grazing-.1*night;
    if(enhanced>.5){
     vec2 glassUV=ray.xz/(1.21+abs(ray.y));
     float clouds=texture2D(cloudMap,.056*glassUV+vec2(watchTime*.0003,0.)).r;
     tint*=.78+.43*clouds;
     tint+=vec3(.21,.24,.27)*sky*smoothstep(.52,.79,clouds);
     opacity-=.055*(1.-grazing);
    }
    tint*=1.-night*.87;
    vec2 pixel=max(fwidth(panes.xy),vec2(.0001));
    if(panes.z>.5){
     // Projected size works in both chase view and a zoomed-in photograph.
     // Suppress undersampled cabin detail while retaining a warm interior.
     float distant=smoothstep(.016,.052,max(pixel.x,pixel.y));
     float y=panes.y;
     vec3 cabin=mix(vec3(.013,.035,.044),vec3(.098,.148,.165),smoothstep(.15,.89,y));
     cabin=mix(cabin,vec3(.098,.059,.029)+vec3(.055,.034,.01)*y,night);
     tint=mix(tint,cabin,.54*distant);
     opacity=mix(opacity,.995,distant);
     float x=fract(panes.x)-.5;
     float frame=lineCover(.5-abs(x),.025,pixel.x);
     if(panes.z>6.){
      float angle=.48*mix(1.,sin(watchTime*4.9),smoothstep(.04,.73,rainfall));
      float u=x*cos(angle)+(y-.95)*sin(angle);
      float v=(.95-y)*cos(angle)+x*sin(angle);
      float blade=lineCover(u,mix(.007,.012,step(.36,v)),pixel.x+abs(sin(angle))*pixel.y);
      frame=max(frame,blade*smoothstep(.02,.09,v)*(1.-smoothstep(.71,.78,v))*(1.-distant));
     }
     tint=mix(tint,vec3(.005,.016,.026),frame);
     opacity=mix(opacity,1.,frame);
    }else{
     opacity=mix(opacity,.79-night*.17,farGlass);
     // Read the warmth of the cabin even from a chase camera.
     tint+=vec3(.19,.093,.029)*enhanced*night*(.36+.64*farGlass);
    }
    gl_FragColor=vec4(tint,opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const windows=new T.Mesh(panes,glazing)
 windows.renderOrder=1
 boat.add(windows)
}
loadDeck([0,1,2,3])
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
 // Leave the central wheelhouse doors clear at every viewing angle.
 ctx.font='bold 72px Arial'
 ctx.fillText('ISLAND',222,91,344)
 ctx.fillText('PASSAGE',802,91,366)
 let ink=new T.CanvasTexture(sign)
 ink.colorSpace=T.SRGBColorSpace;ink.anisotropy=min(4,R.capabilities.getMaxAnisotropy())
 let plate=new T.Mesh(new T.PlaneGeometry(35,4.375),new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2}))
 plate.position.set(0,46.05,53.17);boat.add(plate)
}
const retriever=R?deckRetriever(boat):null
// A moving ribbon follows the hull and recent track. Its cross-section
// separates bow waves from prop wash, then widens and dissipates.
const wakeSegments=180,wakeCols=33,wakeGeometry=new T.BufferGeometry()
const vertices=new T.BufferAttribute(new Float32Array((wakeSegments+1)*wakeCols*3),3)
const profile=new T.BufferAttribute(new Float32Array((wakeSegments+1)*wakeCols*4),4)
wakeGeometry.setAttribute('position',vertices)
wakeGeometry.setAttribute('profile',profile)
let indices=[]
for(let i=0;i<wakeSegments;i++)for(let j=0;j<wakeCols-1;j++){
 const n=i*wakeCols+j
 indices.push(n,n+1,n+wakeCols,n+1,n+wakeCols+1,n+wakeCols)
}
wakeGeometry.setIndex(indices)
const foam=new T.Mesh(wakeGeometry,new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,
 uniforms:{...weather,...seaUniforms,bows,beams,bowCount,grain:{value:grain},clock:{value:0},crossCount:{value:0},
  crossPose:{value:Array.from({length:3},()=>new T.Vector4())},
  crossScale:{value:Array.from({length:3},()=>new T.Vector4())}},
 vertexShader:washGLSL+swellShader+pressureShader+`attribute vec4 profile;
 uniform float clock;
 varying vec4 flow;varying vec2 world;
 void main(){
  world=position.xz;flow=profile;
  float run=max(0.,profile.y+210.);
  float curl=smoothstep(0.,15.,run)*(1.-smoothstep(32.,140.,run));
  float edge=16.+14.*(1.-exp(-run*.045))+.207*run;
  float crest=1.-smoothstep(0.,9.,abs(abs(profile.x)-edge));
  float lift=profile.w*curl*crest*(3.1+.72*sin(run*.17-clock*4.+sign(profile.x)));
  // Follow the displaced sea behind the stern, including the spreading
  // pressure wave. Otherwise its crest cuts a dark arc through the foam.
  lift+=enhanced*profile.w*crest*curl*(.78+.49*sin(run*.32-clock*4.7+sign(profile.x)*1.4));
  float swell=hullSurface(world).z;
  float wash=distance(world,seaCentre)<1230.?passingWash(world):0.;
  gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(0.,swell+1.44*wash+lift,0.),1.);
  // The coarse sea and fine foam meshes sample different parts of each
  // crest. Bias only depth behind the transom, leaving the foam on the sea.
  float clearance=min(.035,3.5/max(1.,cameraPosition.y));
  gl_Position.z-=abs(projectionMatrix[3][2])*clearance*smoothstep(-12.,24.,profile.y);
 }`,
 fragmentShader:`uniform sampler2D grain;uniform float clock,dusk,rainfall,mistLevel,night,bloom,enhanced;
 uniform int crossCount;
 uniform vec4 crossPose[3],crossScale[3];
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
  float run=max(0.,aft+210.);
  float edge=16.+14.*(1.-exp(-run*.045))+.207*run;
  float width=5.+(aft+208.)*.024;
  float crest=exp(-pow(abs(lateral-edge)/width,2.));
  float secondary=exp(-pow(abs(lateral-edge*.78)/(width*.49),2.));
  float wash=exp(-pow(abs(lateral-14.)/(18.+dist*.094),2.))*smoothstep(-28.,26.,aft);
  float turbulence=1.-smoothstep(.0,edge+width,lateral);
  float bubbles=smoothstep(.32,.76,churn+.21*eddy.y+.17*(mid.b-.5));
  float lace=smoothstep(.36,.77,churn+.22*(fine.g-.5));
  float strength=(crest*(.39+bubbles)+secondary*.49*lace+wash*(.21+bubbles)+turbulence*.24*lace);
  for(int i=0;i<3;i++){
   if(i>=crossCount)break;
   vec4 pose=crossPose[i],scale=crossScale[i];
   vec2 local=world-pose.xy;
   float z=dot(local,vec2(-pose.w,pose.z))*scale.y+(scale.z<0.?166.:29.);
   float beam=scale.z<0.?16.:9.;
   float offset=abs(dot(local,pose.zw)*scale.x+eddy.x*6.)-beam-.25*z;
   float ridge=1.-smoothstep(.5,5.+.051*max(z,0.),abs(offset));
   float crossing=ridge*smoothstep(0.,26.,z)*(1.-smoothstep(56.,199.,z))*abs(scale.z);
   strength+=crossing*(.16+.7*lace)*min(1.,strength*2.5);
  }
  float bow=1.-smoothstep(47.,156.,run);
  float roll=sin(run*.22-clock*4.2+eddy.y*4.+sign(flow.x));
  float lip=1.-smoothstep(.35,3.85,abs(lateral-edge-2.*roll));
  float spill=1.-smoothstep(0.,8.+run*.076,abs(lateral-edge+6.+roll*2.));
  strength+=bow*(lip*(.53+.76*lace)+spill*bubbles*.84);
  float fade=(1.-smoothstep(.25,5.6,age))*smoothstep(-210.,-196.,aft)*flow.w;
  vec3 waterTint=mix(vec3(.22,.46,.49),vec3(.39,.34,.38),dusk);
  vec3 foamTint=mix(vec3(.77,.85,.85),vec3(.86,.69,.58),dusk);
  waterTint*=1.-.67*night;
  foamTint*=1.-.52*night-.24*rainfall-.11*mistLevel;
  vec3 color=mix(waterTint,foamTint,clamp(.28+lace*.58+crest*.13+wash*.13,0.,1.));
  if(enhanced>.5){
   float swirl=sin(dist*.128-clock*3.6+eddy.x*6.+sign(flow.x));
   float jet=abs(lateral-12.-dist*.055-swirl*(1.7+.034*dist));
   float boil=exp(-jet/(6.+dist*.063))*smoothstep(-6.,24.,aft)*(1.-smoothstep(60.,245.,dist));
   strength+=boil*(.14+.54*bubbles+.28*lace);
   color=mix(color,foamTint,boil*(.27+.51*lace));
   color*=1.+bow*(.12*lip-.18*spill*(1.-lip));
  }
  color=mix(color,foamTint,bow*lip*.64);
  float glimmers=smoothstep(.61,.82,.58*fine.b+.42*mid.g);
  float colony=smoothstep(-.8,.54,sin(world.x*.007+world.y*.003)+.64*cos(world.y*.009-clock*.13));
  float plankton=bloom*colony*night*min(1.,strength);
  color+=vec3(.005,.84,1.22)*plankton*(.45+1.84*glimmers+.42*lace);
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
 sampleWash()
 let i=0,dist=0,previous=stern
 function row(p,d){
  let width=65+(d+210)*.26
  for(let j=0;j<wakeCols;j++){
   let offset=(2*j/(wakeCols-1)-1)*width
   vertices.setXYZ(i,p.x-p.dz*offset,.68,p.z+p.dx*offset)
   profile.setXYZW(i,offset,d,t-p.t,p.intensity)
   i++
  }
 }
 for(let j=0;j<=30;j++){
  let d=210-j*7
  row({...stern,x:stern.x+d*stern.dx,z:stern.z+d*stern.dz},-d)
 }
 for(let p of track){
  dist+=Math.hypot(p.x-previous.x,p.z-previous.z)
  row({...p,intensity:p.intensity*smooth(0,.42,p.t-track[track.length-1].t)},dist);previous=p
 }
 wakeGeometry.setDrawRange(0,(i/wakeCols-1)*(wakeCols-1)*6)
 vertices.needsUpdate=profile.needsUpdate=true
 foam.material.uniforms.clock.value=t+ambientOffset
}
let x,z,yaw,speed,power,turn,mode=0,t=0,ambientOffset=0,pause=false,keys={},notice=0,brake=false
let sailing=sailings[0],route=sailing.points,goal=route.length-1,arrival=course(route[goal-1],route[goal])
const routeScreen=$('departures'),/* weatherScreen=$('weatherMenu'), */settingsScreen=$('settingsMenu')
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
function menuOpen(){return $('intermission').open||opening||$('collection').open||$('postcard').open||settingsScreen.open||$('print').open||routeScreen.open||$('journal').open}
function chooseTrip(trip){
 if(!opening)leaveVoyage()
 const chosen=routeScreen.querySelector('[data-scene][aria-pressed=true]').dataset.scene
 if(chosen!==sceneKey)applyScene(chosen)
 if(opening){opening=false;resize()}
 harbour.classList.remove("harbour")
 sailing=trip;mission=trip!==roam
 inbound=mission&&pendingInbound
 if(mission)route=inbound?trip.points.slice().reverse():trip.points
 else{
  roamOrigin=fromIndex??0
  route=roamOrigin?sailings[roamOrigin-1].points.slice(-2).reverse():[swartz,channel]
 }
 goal=mission?route.length-1:Infinity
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
  fromIndex=toIndex=null
  if(!opening){
   selectSceneTile(routeScreen,sceneKey)
  }
 }
 releaseControls();menu.showModal();syncSound()
 if(menu===routeScreen)showTimetable()
}
for(let menu of [routeScreen,settingsScreen,$('journal')])menu.onclose=()=>{releaseControls();syncSound()}
$('welcomeSettings').onclick=()=>{
 $('endVoyage').hidden=true
 tipsButton.hidden=false
 showMenu(settingsScreen)
}
$('settings').onclick=()=>{
 $('endVoyage').hidden=false
 tipsButton.hidden=true
 if(shutterBusy||failed||secured||!$('panel').hidden)return
 showMenu(settingsScreen)
}
$('closeSettings').onclick=()=>settingsScreen.close()
const endPrompt=$('endPrompt')
let endSaveFailed=false
$('endVoyage').onclick=()=>{
 if(opening)return
 $('endMessage').textContent=logbook.usedThrottle||logbook.photos.length
  ?'Your voyage and photos will be saved in Travel Log. You’ll keep your discoveries.'
  :'Return to the welcome screen?'
 endSaveFailed=false
 $('confirmEnd').textContent='End Voyage'
 endPrompt.showModal()
}
$('keepSailing').onclick=()=>{endPrompt.close();settingsScreen.close()}
endPrompt.oncancel=e=>{if($('confirmEnd').disabled)e.preventDefault()}
// $('forecast').onclick=()=>{
//  sceneHintTime=0
//  $('sceneHint').hidden=true
//  showMenu(weatherScreen)
// }
$('backTrip').onclick=()=>routeScreen.close()
// $('backWeather').onclick=()=>weatherScreen.close()
const roam={name:'Roam Around',points:[swartz],fast:true}
const choices=[...sailings,roam]
let selectedTrip=sailing,inbound=false,pendingInbound=false
let roamOrigin=0
const originName=()=>!mission?ports[roamOrigin].name:inbound?sailing.name:'Swartz Bay'
const destinationName=()=>inbound?'Swartz Bay':sailing.name
/* Original list selector, retained with its HTML in index.html.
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
  const length=trip.points.reduce((sum,[a,b],i,p)=>i?sum+Math.hypot(a-p[i-1][0],b-p[i-1][1]):0,0)
  row.innerHTML='<span>'+trip.name+'<small>'+trip.island+'</small></span><em>'+distanceText(length)+'<small></small></em>'
 }
 row.dataset.port=trip===roam?'':sailings.indexOf(trip)+1
 row.onclick=()=>selectDestination(trip)
 $('options').append(row)
}
selectDestination(sailing)
function showTimetable(){
 let level=activeLevel
 $('options').querySelectorAll('button').forEach((button,i)=>{
  const stamp=button.querySelector('em small')
  if(!stamp)return
  stamp.hidden=level==='relaxed'
  stamp.textContent=stamp.hidden?'':'Target '+shortClock(crossingTarget(choices[i].schedule,level))
 })
}
*/
// Keep navigation forgiving and untimed, independently of encounter pacing.
const activeLevel='relaxed',encounterLevel='standard'
// The six terminals share the same projected coordinates as the sailing chart.
// 0 is Swartz Bay, 1–5 are the other terminals and -1 is free roaming.
const ports=[{name:'Swartz Bay',point:swartz},...sailings.map(trip=>({name:trip.name,point:trip.points.at(-1)}))]
const labelSites=[[60,91],[14,60],[80,55],[22,46],[74,36],[48,11]]
const portView=voyageAtlas.fit([[-17400,-27000],[25600,16000]],900,43000,1)
let fromIndex=null,toIndex=null,portBase=null
function selectDestination(trip,origin){
 selectedTrip=trip
 if(trip===roam){
  pendingInbound=false
  fromIndex=Math.max(0,ports.findIndex(port=>port.name===origin))
  toIndex=-1
 }else{
  const index=sailings.indexOf(trip)+1
  fromIndex=pendingInbound?index:0
  toIndex=pendingInbound?0:index
 }
}
function pickPort(i){
 if(fromIndex===null||fromIndex===i){
  fromIndex=fromIndex===i?null:i
  toIndex=null
 }else if(!fromIndex||!i||i===-1)toIndex=i
 showTimetable()
}
const portButtons=ports.map(({name},i)=>{
 const button=document.createElement('button')
 button.style.left=labelSites[i][0]+'%';button.style.top=labelSites[i][1]+'%'
 button.append(document.createElement('span'))
 button.firstChild.textContent=name
 button.onclick=()=>pickPort(i)
 $('portMap').append(button)
 return button
})
$('portChart').onclick=e=>{
 const r=e.currentTarget.getBoundingClientRect()
 const u=(e.clientX-r.left)*900/r.width,v=(e.clientY-r.top)*900/r.height
 const distances=ports.map(({point})=>{const [a,b]=portView.xy(point);return Math.hypot(a-u,b-v)})
 const nearest=Math.min(...distances),i=distances.indexOf(nearest)
 if(nearest<48&&!portButtons[i].disabled)pickPort(i)
}
$('pickFrom').onclick=()=>{fromIndex=toIndex=null;showTimetable()}
$('pickTo').onclick=()=>{toIndex=null;showTimetable()}
$('freePort').onclick=()=>pickPort(-1)
$('swapPorts').onclick=()=>{[fromIndex,toIndex]=[toIndex,fromIndex];showTimetable()}
$('startJourney').onclick=()=>chooseTrip(selectedTrip)
function drawPortChart(){
 if(!portBase){
  portBase=document.createElement('canvas')
  portBase.width=portBase.height=900
  const base=portBase.getContext('2d')
  voyageAtlas.base(base,portView,true)
  voyageAtlas.departureIslands(base,portView)
 }
 const g=$('portChart').getContext('2d')
 g.drawImage(portBase,0,0)
 if(toIndex!==null&&toIndex!==-1)voyageAtlas.trace(g,portView,selectedTrip.points,'#ffcf70',7)
 ports.forEach(({point},i)=>{
  const [u,v]=portView.xy(point),[a,b]=labelSites[i]
  const active=i===fromIndex||i===toIndex
  g.globalAlpha=portButtons[i].disabled?.45:1
  g.beginPath();g.moveTo(u,v);g.lineTo(a*9,b*9)
  g.strokeStyle='#092c38';g.lineWidth=5;g.stroke()
  g.strokeStyle=active?'#ffe2a4':'#ddf6eb';g.lineWidth=2.5;g.stroke()
  voyageAtlas.disk(g,u,v,active?15:12,active?'#ffcf70':'#b7f3e2','#072d3b',5)
  g.globalAlpha=1
 })
}
function showTimetable(){
 if(!routeScreen.open)return
 const first=fromIndex===null,complete=toIndex!==null,free=toIndex===-1
 $('fromPort').textContent=ports[fromIndex]?.name||'Choose port'
 $('toPort').textContent=free?roam.name:ports[toIndex]?.name||'Choose port'
 $('pickFrom').classList.toggle('current',first)
 $('pickTo').classList.toggle('current',!first&&!complete)
 $('pickTo').disabled=$('freePort').disabled=first
 $('freePort').setAttribute('aria-pressed',String(free))
 $('swapPorts').disabled=!complete||free
 $('startJourney').disabled=!complete
 portButtons.forEach((button,i)=>{
  button.disabled=!!fromIndex&&i!==0&&i!==fromIndex
  button.setAttribute('aria-pressed',String(i===fromIndex||i===toIndex))
 })
 const info=$('portInfo')
 info.textContent=first?'Select your departure':'Select your arrival'
 if(complete){
  pendingInbound=!free&&fromIndex!==0
  selectedTrip=free?roam:sailings[(fromIndex||toIndex)-1]
  if(free)info.textContent='Explore freely'
  else{
   const {points,island}=selectedTrip
   const length=points.reduce((sum,[a,b],i,p)=>i?sum+Math.hypot(a-p[i-1][0],b-p[i-1][1]):0,0)
   info.textContent=distanceText(length)+' · '+island
  }
 }
 drawPortChart()
}
const difficultyKey='island-passage.difficulty'
showTimetable()
function selectSceneTile(container,key){
 for(const item of container.querySelectorAll('[data-scene]'))item.setAttribute('aria-pressed',String(item.dataset.scene===key))
}
function applyScene(key){
 if(sceneKey!==key&&key==='night')resetSky()
 sceneKey=key
 if((key==='night'||key==='sunset')&&incident&&!incident.ship)incident.end=min(incident.end,t+6)
 selectSceneTile(document,key)
//  if(weatherScreen.open)weatherScreen.close()
 beginTransition()
 if(routeScreen.open)transitionAge=transitionSeconds
 changeWeather(0)
 renderScene()
}
for(const btn of document.querySelectorAll('[data-scene]')){
 btn.onclick=()=>{
  // Restart is a proposal until Start the Voyage. Cancelling keeps the current scene.
  if(routeScreen.open&&!opening)selectSceneTile(routeScreen,btn.dataset.scene)
  else applyScene(btn.dataset.scene)
 }
}
function distanceText(metres){return (Math.round(metres/100)/10).toFixed(1)+'km'}
function berthPosition(offset){
 const d=abs(offset),side=offset>0?'right':'left'
 if(d<1)return 'Centred'
 if(d<50)return (d<=24?'Slightly ':'Too far ')+side
 return distanceText(d)+' '+side
}
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
let stormMotion=0,heel=0
// let sceneHintTime=0
let intro=0,rudder=0,throttle=0
let collision=null
let arrivalView=null,dockStaff=null
// Ease down from the overhead berth view, then round the beam to look
// past the bow toward the channel astern. Keep the ship centred on phones.
function arrivalOrbit(start){
 const portrait=1-smooth(.5,1.5,C.aspect)
 const settle=smooth(0,2.15,start.elapsed),sweep=smooth(.45,4.45,start.elapsed)
 const arc=(inbound||sailing.fast?-1:1)*(.86+1.64*sweep)
 const radius=312
 const reach=radius*(1.1-.1*sweep)
 const height=49+reach*(.26-.154*sweep)+(inbound||sailing.fast?53:0)
 const fov=2*Math.atan(max(.345,137/(radius*C.aspect)))/rad
 const a=arrival+arc
 C.position.set(x-reach*sin(a),height,z+reach*cos(a)).lerp(start.position,1-settle)
 C.lookAt(x,settle*(42+25*portrait),z)
 C.fov=start.fov+(fov-start.fov)*settle
 C.updateProjectionMatrix()
}
const tipsKey='island-passage.controlTips',tipsButton=$('controlTips')
let controlTips=true
try{controlTips=localStorage.getItem(tipsKey)!=='off'}catch{}
const lessonKey='island-passage.lessons'
let departuresMade=0
const lessons=new Set()
try{
 for(const name of JSON.parse(localStorage.getItem(lessonKey)||'[]'))lessons.add(name)
}catch{}
function resetGuidedSteps(){
 for(const step of ['returning','power','steer','orbit','zoom','buoys','photo','shutter','landscape','selfie','slow','stop'])lessons.delete(step)
}
// Older builds marked anyone with a voyage as returning, even without
// a lesson. Actual completion and explicit opt-outs also stored tips=off.
// Discard incidental actions from those unguided trips, keeping welcome,
// discovery history and genuine in-progress tutorials independent.
if(controlTips&&(!lessons.has('guidedControls')||lessons.has('returning'))){
 resetGuidedSteps()
 lessons.delete('guidedControls') // Persist the fresh start on the next sailing.
}
function completeLesson(name){
 if(lessons.has(name))return
 lessons.add(name)
 try{localStorage.setItem(lessonKey,JSON.stringify([...lessons]))}catch{}
}
tipsButton.onclick=()=>{
 if(!opening)return
 controlTips=true
 resetGuidedSteps()
 lessons.add('guidedControls')
 try{
  localStorage.setItem(lessonKey,JSON.stringify([...lessons]))
  localStorage.setItem(tipsKey,'on')
 }catch{}
 settingsScreen.close()
 showMenu(routeScreen)
}
let coaching=null,softTip=null
const coach=$('coach')
function hideCoach(){
 if(coaching?.name==='buoyView'){
  $('coachOK').hidden=true;$('coachNote').style.opacity=''
 }
 if(coaching?.name==='photo')coaching.target.classList.remove('lessonSubject')
 coach.hidden=true
 coaching=null
}
function clearSoftTip(){
 if(!softTip)return
 $('photoHint').hidden=true
 if(softTip.name==='buoys')pointer.classList.remove('teachBuoy')
 softTip=null
}
let brakeHeld=false,mission=true,leg=1,secured=false,holdTime=0,failed=false
function reset(approach=false){
 stormMotion=heel=0
 $('trim').hidden=true
 leeway=0;intro=approach?0:1;rudder=0
 if(R)mode=0
//  sceneHintTime=approach?0:6
//  $('sceneHint').hidden=true
 hideCoach();clearSoftTip()
 $('photoHint').hidden=$('stopHint').hidden=true
 $('orbitHint').hidden=true
 $('helmHint').hidden=true
 $('helm').removeAttribute('aria-describedby')
 arrivalView=null;secured=false;holdTime=0;failed=false;leg=approach?goal:1
 ;[x,z]=route[approach?goal-1:0]
 yaw=approach?arrival:course(route[0],route[1])
 speed=power=turn=0;trail=[];track=[];washCount.value=0;brake=brakeHeld=false;keys={}
 $('loss').hidden=true;$('dockTip').hidden=true;$('lever').classList.remove('ready');$('success').hidden=true
}
reset()
// The crossing clock advances only while the player has control.
const species=['Gull','Bald eagle','Sea lions','Black bears','Dolphins','Pod of orcas','Whale','Bigfoot','Harbour porpoises','Sea otter','Belted kingfisher','Harbour seals','Canada geese','Great blue heron']
function newTrip(previous=null){
 let budget=crossingTarget(sailing.schedule,activeLevel)
 // A docking retry starts a fresh scoring attempt within the same journey.
 const path=previous?previous.path.slice():[route[0]]
 if(previous)path.push([...route[goal-1],true])
 return {saveId:previous?.saveId,written:previous?.written,departure:previous?.departure??sceneKey,voyage:previous?.voyage??newVoyageMetrics(),metres:previous?.metres??0,path,practice:!!previous,budget,delay:0,credit:0,started:false,usedThrottle:false,closeCalls:0,pass:null,incidents:[],
  photos:previous?.photos??[],unlocks:previous?.unlocks??[],sightings:previous?.sightings??new Map(),elapsed:previous?.elapsed??0,
  nextScan:0,events:0,helped:0,requests:0,entry:null}
}
let logbook=newTrip()
function voyageEvent(name,details={}){
 if(opening||!logbook.voyage.active)return
 const v=logbook.voyage
 trackPassage(name,{
  voyageId:v.id,sequence:++v.sequence,route:sailing.name,
  direction:mission?(inbound?'inbound':'outbound'):'roam',
  scene:sceneKey,difficulty:activeLevel,practice:logbook.practice,
  seconds:Math.round(logbook.elapsed),checkpoint:v.cleared,checkpoints:mission?goal-1:0,
  attempts:v.attempts,photoSeconds:Math.round(v.cameraMs/100)/10,...details
 })
 if(['collision','docked','roam-finish','voyage-exit'].includes(name))v.finished=true
}
function leaveVoyage(){
 const v=logbook.voyage
 if(v.active&&!v.finished)voyageEvent('voyage-exit',{reason:'restart'})
}
// Backgrounding can mean a phone call or a switch to the share sheet.
// It is a last-known position, never a confirmed abandonment.
function voyageVisibility(hidden){
 const v=logbook.voyage
 if(!v.active||v.finished||hidden===v.hidden)return
 v.hidden=hidden
 if(photoOrbit?.ready&&!photoOrbit.reviewing)v.camera(!hidden)
 voyageEvent(hidden?'voyage-hidden':'voyage-resumed')
}
document.addEventListener('visibilitychange',()=>voyageVisibility(document.hidden))
window.addEventListener('pagehide',()=>voyageVisibility(true))
window.addEventListener('pageshow',()=>voyageVisibility(document.hidden))
showSchedule()
function trackTrip(dt){
 if(secured||failed)return
 let l=logbook
 if(throttle||abs(speed)>.1)l.started=true
 if(!l.started||!dt)return
 l.elapsed+=dt
 const metrics=l.voyage
 if(metrics.active&&!metrics.finished&&l.elapsed>=metrics.nextProgress){
  metrics.nextProgress=l.elapsed+60
  voyageEvent('voyage-progress')
 }
 if(highlight?.danger)l.yieldUntil=t+12
 const [u,v]=l.path.at(-1)
 if(Math.hypot(x-u,z-v)>90)l.path.push([x,z])
 if(!mission)return
 // Rescue detours suspend punctuality. Ordinary delays use the route allowance first.
 if(rescuing())l.credit+=dt
 else if((highlight?.danger||incident||t<l.yieldUntil)&&(!throttle||abs(speed)<5)){
  l.delay+=dt
  l.credit+=min(dt,max(0,l.delay-sailing.schedule.traffic))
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
function scoredSeconds(l){return Math.floor(max(0,l.elapsed-l.credit))}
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
function reportRow(name,value,caption){
 const line=document.createElement('div'),title=document.createElement('span')
 const text=document.createElement('small'),score=document.createElement('b')
 text.textContent=caption;score.textContent=value
 title.append(name,text);line.append(title,score)
 $('scores').append(line)
}
function dockingPrecision(offset,error,entry){
 return Math.max(0,10-Math.max(0,Math.abs(offset)-1)*.145-Math.max(0,Math.abs(error)-1)*.2-Math.max(0,entry-3)*.7)
}
function dockingQuality(offset,error,entry){
 if(Math.abs(offset)>24||Math.abs(error)>12)return 'Align'
 const score=Math.round(dockingPrecision(offset,error,entry))
 return score===10?'Excellent':score>=8?'Good':'Acceptable'
}
function captainReport(offset,error){
 let l=logbook,scores=$('scores'),late=l.budget?max(0,scoredSeconds(l)-l.budget):0
 let safety=max(0,10-contacts*3.5-l.closeCalls*.5)
 let precision=dockingPrecision(offset,error,l.entry||0)
 let onTime=l.budget?max(0,10-15*late/l.budget):0
 let sailingScore=safety*.5+precision*.35
 let grade=l.practice?precision:l.budget?sailingScore+onTime*.15:sailingScore/.85
 const mark=value=>Math.round(value)+' / 10'
 $('stamp').textContent=mark(grade)
 $('success').querySelector('h2').textContent=destinationName()
 const scene=document.querySelector('#departures [data-scene="'+sceneKey+'"]').textContent.trim()
 $('success').querySelector('p').textContent=l.practice?'Docking practice · Lines secured':
  'From '+originName()+' · '+distanceText(l.metres)+' · '+clockText(l.elapsed)+' · '+scene
 scores.replaceChildren()
 l.report={total:Math.round(grade),docking:Math.round(precision),perfect:precision===10,
  safety:l.practice?null:Math.round(safety),punctuality:!l.practice&&l.budget?Math.round(onTime):null,
  flawless:!l.practice&&safety===10&&precision===10&&!late,incidents:l.incidents,entry:l.entry,offset,error}
 if(!l.practice){
  reportRow('Safety',mark(safety),contacts+(contacts===1?' wildlife contact · ':' wildlife contacts · ')+l.closeCalls+(l.closeCalls===1?' close call':' close calls'))
  if(l.budget){
   const early=l.budget-scoredSeconds(l)
   reportRow('Punctuality',mark(onTime),late?clockText(late)+' late':early?clockText(early)+' early':'On time')
  }
 }
 l.docking=mark(precision)
 reportRow('Docking',l.docking,berthPosition(offset)+' · '+abs(error).toFixed(1)+'° · '+(l.entry||0).toFixed(1)+' kn entry')
 $('notes').textContent=l.practice?'Practice scores count docking only.':l.sightings.size+(l.sightings.size===1?' sighting · ':' sightings · ')+l.photos.length+(l.photos.length===1?' photo':' photos')+(l.requests?' · '+l.helped+' of '+l.requests+' rescues':'')
}
function revealReport(){
 globalThis.voyageHighlights?.prepare()
 voyageShelf.updateAward?.()
 $('landfall').hidden=true
 $('success').hidden=false
 $('success').scrollTop=0
 if(arrivalView)arrivalView.elapsed=5
 $('success').focus({preventScroll:true})
}
$('landfall').onclick=revealReport
function beginArrival(){
 finishTutorial()
 const title=$('landfall')
 $('msg').hidden=true
 if(!R||reduceMotion.matches||logbook.practice){revealReport();return}
 title.querySelector('strong').textContent=destinationName()
 title.querySelector('em').textContent=inbound?'Vancouver Island':sailing.fast?'Lower Mainland':sailing.island
 title.querySelector('b').textContent=distanceText(logbook.metres)+' · '+clockText(logbook.elapsed)
 title.hidden=false;title.focus({preventScroll:true})
}
function record(name){
 let l=logbook
 if(l.sightings.has(name))return
 l.sightings.set(name,l.elapsed)
 voyageEvent('wildlife-sighted',{species:name})
 if(logbook.usedThrottle)logbook.saveAt=min(logbook.saveAt??Infinity,logbook.elapsed+.5)
}
// Camera-only footprints. Store the broad faces, never people, branches or rails.
function cameraBlock(x,z,axis,w,d,top){
 const c=cos(axis),s=sin(axis),u=w/2+7,v=d/2+7
 const block={x,z,c,s,top:top+8,box:new T.Box3(new V(-u,-100,-v),new V(u,top+8,v))}
 const dx=abs(c)*u+abs(s)*v,dz=abs(s)*u+abs(c)*v
 for(let a=Math.floor((x-dx)/256);a<=Math.floor((x+dx)/256);a++)
 for(let b=Math.floor((z-dz)/256);b<=Math.floor((z+dz)/256);b++){
  const key=a+b*65536
  if(!cameraBlocks.has(key))cameraBlocks.set(key,[])
  cameraBlocks.get(key).push(block)
 }
}
function localBlock(root,u,v,w,d,top){
 const {x,y,z}=root.position,a=-root.rotation.y
 cameraBlock(x+u*cos(a)-v*sin(a),z+u*sin(a)+v*cos(a),a,w,d,y+top)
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
 const local=new T.Ray()
 return (eye,aim,travel=false)=>{
  let nearest=Infinity
  ray.origin.copy(eye);ray.direction.subVectors(aim,eye)
  const distance=ray.direction.length()
  if(distance<.1)return travel?Infinity:true
  ray.direction.divideScalar(distance)
  const dx=aim.x-eye.x,dz=aim.z-eye.z,low=min(eye.y,aim.y)
  // Step along the segment, covering both cells at grid crossings.
  const steps=max(1,Math.ceil(max(abs(dx),abs(dz))/step))
  let x0=cell(eye.x),z0=cell(eye.z)
  for(let j=1;j<=steps;j++){
   const x1=cell(eye.x+dx*j/steps),z1=cell(eye.z+dz*j/steps)
   for(let u=min(x0,x1);u<=max(x0,x1);u++)for(let v=min(z0,z1);v<=max(z0,z1);v++){
    if(j>1&&u===x0&&v===z0)continue
    const id=key(u,v)
    if(travel&&travel!=='ground'){
     const blocks=cameraBlocks.get(id)
     if(blocks)for(const {x,z,c,s,box,top} of blocks){
      if(top<low)continue
      const ox=eye.x-x,oz=eye.z-z,r=ray.direction
      local.origin.set(ox*c+oz*s,eye.y,oz*c-ox*s)
      local.direction.set(r.x*c+r.z*s,r.y,r.z*c-r.x*s)
      if(box.containsPoint(local.origin))return 0
      if(local.intersectBox(box,hit))nearest=min(nearest,local.origin.distanceTo(hit))
     }
    }
    const faces=cells.get(id)
    if(!faces)continue
    for(const i of faces){
     if(positions[i+1]<low&&positions[i+4]<low&&positions[i+7]<low)continue
     a.fromArray(positions,i);b.fromArray(positions,i+3);c.fromArray(positions,i+6)
     if(!ray.intersectTriangle(a,b,c,false,hit))continue
     if(travel)nearest=min(nearest,eye.distanceTo(hit))
     else if(eye.distanceToSquared(hit)<(distance-.05)**2)return false
    }
   }
   x0=x1;z0=z1
  }
  return travel?nearest:true
 }
}
// Probe below the lens and on both sides so a grazing orbit doesn't put
// the near plane through a cliff. Photo visibility still uses a single ray.
const probeStart=new V(),probeEnd=new V(),cameraPivot=new V(),cameraAim=new V()
function cameraReach(start,end){
 const dx=end.x-start.x,dz=end.z-start.z
 const side=6/max(.01,Math.hypot(dx,dz))
 let hit=Infinity
 for(const edge of [0,-1,1]){
  probeStart.set(start.x+edge*dz*side,start.y-7,start.z-edge*dx*side)
  probeEnd.set(end.x+edge*dz*side,end.y-7,end.z-edge*dx*side)
  hit=min(hit,clearTerrain(probeStart,probeEnd,true))
 }
 return max(0,hit-14)
}
const orbitGuard={fraction:1}
function protectCamera(eye,state,dt,photoBlend=0){
 const pivot=cameraPivot.set(x,66+boat.position.y,z)
 const distance=max(.01,pivot.distanceTo(eye))
 const safe=min(1,cameraReach(pivot,eye)/distance)
 // Retract immediately. Recover only the blocked fraction, leaving manual
 // zoom and heading free to change while the player moves past the obstacle.
 const recovery=reduceMotion.matches?1:max(1-Math.exp(-dt*5),smooth(.5,1,photoBlend))
 state.fraction=min(safe,state.fraction+(1-state.fraction)*recovery)
 if(state.fraction>.9999&&safe===1)state.fraction=1
 if(state.fraction<1)eye.lerp(pivot,1-state.fraction)
 // If there isn't enough room between the hull and the obstacle, rise
 // over the wheelhouse. Use ship coordinates, including at bow and stern.
 const dx=eye.x-x,dz=eye.z-z,c=cos(yaw),s=sin(yaw)
 const outside=max(abs(dx*c+dz*s)-halfBeam,abs(dz*c-dx*s)-halfLength)
 const lift=(1-smooth(20,62,outside))*(1-smooth(.53,1,photoBlend))
 const floor=max(12,seaLevel(eye.x,eye.z,t)+4)
 const y=max(eye.y,floor,floor+lift*(pivot.y+76-floor))
 const changed=state.fraction<1||y>eye.y
 eye.y=y
 return changed
}
const sightPoint=new V(),railPoint=new V(),subjectPoint=new V()
function railEye(aim,out){
 const a=Math.atan2(aim.x-x,z-aim.z),offset=a-yaw
 const reach=min(26/max(.01,abs(sin(offset))),82/max(.01,abs(cos(offset))))
 return out.set(x+sin(a)*reach,47+boat.position.y,z-cos(a)*reach)
}
function visibleFromFerry(aim){
 return clearTerrain(railEye(aim,railPoint),aim)&&clearTerrain(C.position,aim)
}
const subjectHeights={'Sailing regatta':28,'Cruise ship':46.5,'Container ship':38,Catamaran:31,Ferry:32,Sailboat:28,Paddleboarders:5,Kayak:5,Motorboat:9,Superyacht:18,'Fishing boat':15,'Vintage schooner':39,'Tug and log boom':16,Swimmers:2}
function subjectHeight(actor,p){
 if(actor.eye!==undefined)return p.y+actor.eye
 if(actor===patrolShip)return p.y+32
 if(actor.kind==='Ferry')return p.y+actor.body.userData.ferry.bridgeY*.55
 if(actor.big!==undefined)return p.y+(actor.big?19:11)
 if(actor===flight)return p.y
 if(actor===timber)return 3
 if(actor===frenzy)return 18
 return subjectHeights[actor.kind]??max(4,p.y+4)
}
function inSight(actor){
 const root=actor.anchor||actor.body,p=root.position
 return root.visible&&inPhotoRange(p,actor===flight)&&visibleFromFerry(subjectPoint.set(p.x,subjectHeight(actor,p),p.z))
}
// Limit the field camera from the hull, independent of chase distance,
// orbit, zoom or the chart camera. Fog banks use the same visibility rule.
function inPhotoRange(p,airborne=false){
 let mist=weather.mistLevel.value
 if(mist<=.01)return true
 if(conditions[2]>0){
  const mid=fogBank((x+p.x)*.5,(z+p.z)*.5,t)
  const bank=fogBank(p.x,p.z,t)
  mist+=conditions[2]*.69*(.45*mid+.26*bank-.71*fogBank(x,z,t))
  mist=max(.51,mist)
 }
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
 for(const s of coastScenes)if(s.nearby){
  const name=s.species|| (s.kind==='Fishing bear'?'Black bears':s.kind==='Perched gulls'?'Gull':s.kind)
  if(species.includes(name))spot(name,s.body.position,s.body.position.y+s.eye,s.range)
 }
 for(let p of haulouts)spot(p.kind,p,12,600)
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
 'M1 22L12 14Q10 10 22 7L17 2L29 4Q35 3 35 8L48 10L34 11Q29 21 18 18Z',
 'M1 10L8 13Q17 6 29 9Q33 4 39 6L43 9L47 10Q47 15 39 15Q31 21 21 18L16 21L17 17L7 16L1 18L4 14Z M35 9a1 1 0 1 0 2 0a1 1 0 1 0-2 0 M23 12a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0 M18 14a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
 'M2 14L11 12Q13 7 7 1Q19 4 22 10L27 12Q32 13 37 7Q41 2 46 6L49 8L42 8Q37 16 29 18Q17 21 2 14Z',
 'M3 18L11 13Q20 8 27 14Q33 17 28 10Q23 2 34 2L47 5L33 6Q28 5 32 11Q37 17 26 19H20L19 24H17V19H13L10 24H8L11 18Z'
]
// Keep native summary keyboard controls. Measure the current visible height
// before reversing an unfinished animation, including on a second quick tap.
for(const section of $('journal').querySelectorAll('details')){
 const summary=section.querySelector('summary')
 let motion,opening
 summary.addEventListener('click',e=>{
  if(reduceMotion.matches||!section.animate)return
  e.preventDefault()
  const start=section.getBoundingClientRect().height
  opening=motion?!opening:!section.open
  motion?.cancel()
  section.open=true
  const end=(opening?section:summary).getBoundingClientRect().height
  motion=section.animate([{height:start+'px'},{height:end+'px'}],
   {duration:260,easing:'cubic-bezier(.25,.7,.25,1)'})
  motion.onfinish=()=>{section.open=opening;motion=null}
 })
 $('journal').addEventListener('close',()=>{motion?.cancel();motion=null})
}
function showJournal(book=logbook){
 const saved=book!==logbook
 $('savedActions').hidden=!saved
 const map=$('journalMap')
 map.open=false
 map.ontoggle=()=>{
  if(map.open)voyageAtlas.full($('tripMap'),saved?book:{...book,path:[...book.path,[x,z]],mission,
   origin:originName(),destination:destinationName(),state:secured?'Docked':''})
 }
 photoRoll(book.photos)
 const list=$('records')
 list.replaceChildren()
 let n=book.sightings.size
 const label=saved?book.label:!mission?'Roam Around · '+originName():(inbound?sailing.name+' → Swartz Bay':sailing.name)
 $('logSummary').textContent=label+' · '+(n===1?'1 sighting':n+' sightings')
 $('sightings').open=false
 $('sightingCount').textContent='Sightings · '+n
 for(let [k,time] of book.sightings){
  row(list,k,'',shortClock(time),'new')
  let cut=cuts[species.indexOf(k)]
  list.lastChild.previousSibling.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 48 24" aria-hidden="true"><path fill-rule="evenodd" d="'+cut+'"/></svg>')
 }
 $('logHint').textContent=saved?book.date+' · '+book.weather+' · '+clockText(book.elapsed):book.saveStatus||'Tap a sighting in the scene to take a photo.'
 showMenu($('journal'))
}
$('viewLog').onclick=()=>showJournal()
// $('photoJournal').onclick=()=>{if(controlsLive())showJournal()}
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
function obstacle(point,axis,width,depth,top=24){
 obstacles.push({point,axis,w:width/2,h:depth/2})
 cameraBlock(point[0],point[1],axis,width,depth,top)
}
for(const berth of terminals){
 let {point:[x,z],axis,occupied,number}=berth
 let length=number?336:196
 let centre=124+length/2
 obstacle([x-sin(axis)*centre,z+cos(axis)*centre],axis,94,length,18)
 cameraBlock(x-sin(axis)*171,z+cos(axis)*171,axis,86,100,44)
 if(occupied){
  const main=berth.name==='TSAWWASSEN'
  berth.model=main?(number===1?'spirit':'salish'):(number===2?'classic':'spirit')
  const spec=ferryTypes[berth.model],offset=112-spec.length
  obstacle([x-sin(axis)*offset,z+cos(axis)*offset],axis,spec.width*2+2,spec.length*2+2,spec.bridgeY+14)
 }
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
function hullGap(dx,dz,A,heading,w,h,exact=false,beam=halfBeam,length=halfLength){
 let ca=cos(A),sa=sin(A),cb=cos(heading),sb=sin(heading)
 let u=dx*ca+dz*sa,v=dz*ca-dx*sa
 let p=dx*cb+dz*sb,q=dz*cb-dx*sb
 let c=ca*cb+sa*sb,s=sa*cb-ca*sb
 let gap=max(abs(u)-beam-w*abs(c)-h*abs(s),
             abs(v)-length-h*abs(c)-w*abs(s),
             abs(p)-w-beam*abs(c)-length*abs(s),
             abs(q)-h-length*abs(c)-beam*abs(s))
 if(!exact||gap<=0)return gap
 // The closest pair on disjoint rectangles includes at least one vertex.
 let best=Infinity
 for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
  best=min(best,pointGap2(u+i*w*c+j*h*s,v-i*w*s+j*h*c,beam,length),
   pointGap2(p+i*beam*c-j*length*s,q+i*beam*s+j*length*c,w,h))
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
// Share the ferry's coachwork across terminals. Each row type uses one
// instanced draw, including lights, tyres and the separately tinted paint.
const parkingModels=new Map(),parkingBatches=[]
const motorPaint=new T.MeshLambertMaterial({vertexColors:true})
motorPaint.onBeforeCompile=shader=>{
 shader.uniforms.night=weather.night
 shader.vertexShader='attribute float saloon;varying float sheen;\n'+shader.vertexShader.replace('#include <color_vertex>',`
  vColor = saloon==8. ? instanceColor : color;
  sheen = saloon==7. ? smoothstep(17.9,21.,position.y) : 0.;`)
 shader.fragmentShader='uniform float night;varying float sheen;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
  outgoingLight+=sheen*vec3(.062,.118,.151)*(1.-.94*night);
  #include <opaque_fragment>`)
}
function parkingGeometry(style,close){
 const key=style*2+Number(close)
 if(parkingModels.has(key))return parkingModels.get(key)
 const model=new T.Group(),kit=ferryKit(model),tint=0xff00ff
 if(style>=4){
  kit.longLoad(0,0,style===4?'truck':'rv')
  for(const part of model.children)if(part.material.color.getHex()===0xc3452c)part.material.color.setHex(tint)
 }else if(close){
  // The deck builder reserves the full trim package for end-of-lane cars.
  kit.car(0,90,tint,style!==0,[3,1,2,4][style])
  for(const part of model.children)part.position.z-=90
 }else{
  const h=style?3.38:2.82
  kit.box(0,15.64,0,6,1,11,0x17202b)
  kit.box(0,15.5+h/2,0,6.12,h-.7,13,tint)
  kit.box(0,16.1+h,style===3?-1:.45,5.35,2,style===3?5:8,0x20384b)
  kit.box(0,17.16+h,style===3?-.94:.64,5,.28,style===3?4:6,tint)
  for(const side of [-1,1])kit.box(side*2.25,17.28,-6.54,1.34,.51,.16,0xffecc6)
 }
 // Reuse the kit's material channel to separate paint from glass and trim.
 for(const part of model.children)if(part.material.color.getHex()===tint)part.userData.lamp=8
 const geometry=batchFerry(model,false,true)
 for(const name of ['stance','person'])geometry.deleteAttribute(name)
 geometry.computeBoundingSphere()
 parkingModels.set(key,geometry)
 return geometry
}
function parkingLot(parent){
 const rows=new Map()
 return {
  add(x,y,z,style,color,reverse=false){
   const key=style+':'+Math.floor(z/185)
   if(!rows.has(key))rows.set(key,{style,spots:[]})
   rows.get(key).spots.push([x,y,z,color,reverse])
  },
  finish(){
   parent.updateMatrixWorld(true)
   for(const {style,spots} of rows.values()){
    const near=parkingGeometry(style,true),far=style>=4?near:parkingGeometry(style,false)
    const cars=new T.InstancedMesh(near,motorPaint,spots.length)
    cars.name='Terminal vehicles'
    spots.forEach(([x,y,z,color,reverse],i)=>{
     cars.setMatrixAt(i,new T.Matrix4().makeRotationY(reverse?PI:0).setPosition(x,y-15.15,z))
     cars.setColorAt(i,new T.Color(color))
    })
    cars.computeBoundingSphere()
    parent.add(cars)
    if(near!==far)parkingBatches.push({cars,near,far,bounds:cars.boundingSphere.clone().applyMatrix4(parent.matrixWorld)})
   }
  }
 }
}
function updateParking(){
 const reach=315*max(1,binoculars?binoculars.zoom:C.projectionMatrix.elements[5]*.49)
 for(const {cars,near,far,bounds} of parkingBatches){
  const limit=reach*(cars.geometry===near?1.12:1)+bounds.radius
  cars.geometry=C.position.distanceToSquared(bounds.center)<limit*limit?near:far
 }
}
// A broken sheen in the wheel tracks, with dry aggregate between.
function quayFinish(shader){
 Object.assign(shader.uniforms,{quayGrain:{value:grain},quayRain:weather.rainfall,quayNight:weather.night,quayDetail:enhanced})
 shader.vertexShader='varying vec3 quaySite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  #ifdef USE_INSTANCING
   quaySite=(instanceMatrix*vec4(position,1.)).xyz;
  #else
   quaySite=position;
  #endif`)
 shader.fragmentShader='uniform sampler2D quayGrain;uniform float quayRain,quayNight,quayDetail;varying vec3 quaySite;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
  if(quayDetail>.5){
   vec3 eye=normalize(vViewPosition);
   float up=dot(normal,viewMatrix[1].xyz);
   vec2 uv=quaySite.xz+quaySite.y*vec2(.62,.8);
   float detail=1.-smoothstep(1.,5.,length(fwidth(uv)));
   vec2 grit=texture2D(quayGrain,uv*.006).rg;
   if(up>.91&&quaySite.y<18.){
    vec2 pools=texture2D(quayGrain,uv*vec2(.00084,.00043)).gb;
    float wet=smoothstep(.35,.69,pools.x+.18*(pools.y-.5)+.14*(grit.y-.5))*quayRain;
    float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
    outgoingLight*=1.-.26*wet+detail*.28*(grit.x-.5);
    outgoingLight+=vec3(.15,.22,.28)*wet*(.18+1.14*fresnel)*(1.-.84*quayNight);
   }else if(quaySite.y<24.){
    float salt=smoothstep(2.,7.,quaySite.y+grit.x*1.7);
    outgoingLight*=(.57+.43*salt)*(1.+detail*(grit.y-.5)*.31);
   }
  }
  #include <opaque_fragment>`)
}
function terminal({point:[a,b],axis,name,number,occupied,model},index){
 let dock=new T.Group();dock.position.set(a,0,b);dock.rotation.y=-axis;S.add(dock);pierLights.push({dock,number})
 if(!number){
  landingVillage(dock,index-1)
  const footprints=[
   [[-109,168,124,62]],
   [[-128,211,32,108],[-154,210,16,86],[-92,216,40,108],[-60,211,24,24]],
   [[-114,231,30,134],[-72,290,49,48]],
   [[-128,191,32,69],[-154,197,16,44],[-80,191,65,23],[-102,217,10,26]]
  ]
  for(const [u,v,w,d] of footprints[index-1])
   obstacle([a+u*cos(axis)-v*sin(axis),b+u*sin(axis)+v*cos(axis)],axis,w,d)
 }
 // Fixed ramp hardware shares one vertex-colour mesh per berth.
 quayGear(dock)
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
   const moored=buildFerry(model,model==='spirit'?(name==='TSAWWASSEN'?'Spirit of Sechelt':'Spirit of Saanich'):
    model==='classic'?'Queen of Piers':'Salish Mist')
   mooredFerries.push(moored)
   moored.position.set(0,0,112-ferryTypes[model].length);moored.rotation.set(0,0,0);dock.add(moored)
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
 const landing=truss.mesh()
 landing.material.onBeforeCompile=quayFinish
 dock.add(landing)
 const board=document.createElement('canvas')
 board.width=number?192:640;board.height=160
 const g=board.getContext('2d')
 g.fillStyle='#ffefd4';g.font=number?'bold 128px Arial':'bold 70px Arial'
 g.textAlign='center';g.textBaseline='middle';g.fillText(number||name,board.width/2,83,board.width-26)
 const texture=new T.CanvasTexture(board);texture.colorSpace=T.SRGBColorSpace
 const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2}))
 sign.rotation.y=PI;sign.position.set(u,35,188);dock.add(sign)
}
if(R)terminals.forEach(terminal)
// Docked ships are children of a rotated berth. Photo selection needs
// their world position without changing the local transform of the hull.
const dockedSubjects=mooredFerries.map(body=>({
 body,kind:'Ferry',anchor:{visible:true,position:body.getWorldPosition(new V())},
 length:body.userData.ferry.length
}))
// Group the repeated markings and vehicles by geometry. The whole site
// uses only a few instanced draws even with a full sailing's worth of cars.
function ferryPort(main=false){
 const site=new T.Group();S.add(site)
 if(main){site.position.set(mainland.a,0,mainland.b);site.rotation.y=-mainland.angle}
 else{site.position.set(swartz[0],0,swartz[1]);site.rotation.y=-departure}
 const parts=[],concrete=0xc6c4b9,paint=0xf2eee0,asphalt=0x505659,
 dark=0x233846,windows=0x244f62,trim=0x196596,amber=0xf4b933
 const block=(u,y,v,w,h,d,color,angle=0,tilt=0)=>{
  if(w>=16&&d>=16&&h>=8)localBlock(site,u,v,w,d,y+h/2)
  parts.push([u,y,v,w,h,d,color,angle,tilt])
 }
 let state=main?752:242
 const random=()=> (state=state*16807%2147483647)/2147483647
 function label(text,u,y,v,w,h,rotation=PI,depth=0){
  let canvas=document.createElement('canvas');canvas.width=1024;canvas.height=160
  let g=canvas.getContext('2d')
  g.fillStyle='#113f5b';g.fillRect(0,0,1024,160)
  g.fillStyle='white';g.textAlign='center';g.font='bold 116px Arial';g.fillText(text,512,120,978)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  // A freestanding sign has one printable face. Sample plain blue on
  // the edges and back, keeping the lettering off the supporting gantry.
  const panel=depth?new T.BoxGeometry(w,h,depth):new T.PlaneGeometry(w,h)
  if(depth){
   const {normal,uv}=panel.attributes
   for(let i=0;i<normal.count;i++)if(normal.getZ(i)<.5)uv.setXY(i,.01,.01)
   panel.clearGroups()
  }
  const m=new T.Mesh(panel,new T.MeshBasicMaterial({map,polygonOffset:!depth,polygonOffsetUnits:-2}))
  m.position.set(u,y,v);m.rotation.y=rotation;site.add(m)
 }
 // Ticketed traffic, a trailer staging area and short-stay parking.
 const palette=[0xe7e9e4,0xbd4240,0x334556,0x95a1a6,0xfdfcf4,0x252f39,0x457697,0xc8c7c0,0x61716b]
 const lot=parkingLot(site)
 function parked(u,v,truck=false,parking=false){
  const color=palette[Math.floor(random()*palette.length)],choice=random()
  const style=truck?(choice<.82?4:5):v<470?Math.abs(Math.round(u/11)+2)%4:
   choice<.42?0:choice<.72?1:choice<.84?2:3
  lot.add(u,15.15,v,style,color,parking&&Math.sin(u*17+v)>0)
  block(u+.29,15.075,v+.31,7,.11,truck?25:13.8,0x30373b)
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
    parked(u+w*.5+random()-.5,front+step*(j+.5),truck,parking)
   }
  }
  block(start+count*w/2,15.18,front,count*w,.2,1.5,paint)
 }
 function kiosk(u,v,closed){
  // Glazed toll office, curb guards, protective bollards and lane signal.
  block(u,16,v,6.8,2,43,concrete)
  block(u,21.9,v,6,10.4,12,paint)
  block(u,23.7,v,6.22,4.5,12.3,windows)
  block(u,21.3,v,6.8,.53,12.8,trim)
  block(u,27.4,v,8,.86,14,trim)
  block(u,26.65,v,7,.55,13,concrete)
  block(u,33,v,1.7,12,2.1,dark)
  for(const side of [-1,1]){
   for(const end of [-1,0,1])block(u+3.09*side,23.7,v+5.95*end,.33,4.8,.49,paint)
   block(u+1.93*side,18.5,v-10,.79,4.4,.79,amber)
   block(u+1.93*side,19.75,v-10,.84,.6,.84,dark)
   block(u+1.8*side,23.7,v-6.22,.22,4.52,.27,paint)
  }
  block(u,18.4,v-6.1,5.9,1.4,.26,trim)
  block(u,17.5,v-17,5,.41,6,amber)
  const y=main?33.8:36.5
  u+=9
  block(u,y,944,8.2,5.5,1.3,dark)
  block(u,y+2.7,943.5,8.4,.54,3,dark)
  for(const sign of [-1,1]){
   if(closed)block(u,y,943.22,.85,5.3,.23,0xff4536,0,sign*.78)
   else block(u+sign*1.14,y-.31,943.23,.83,3.9,.23,0x52ffac,0,-sign*.78)
  }
  if(!closed)block(u,y+.52,943.21,.86,3.31,.31,0x52ffac)
 }
 function bus(u,v,w,d){
  block(u,16,v,w-.8,1.5,d-1,dark)
  block(u,21.5,v,w,10,d,paint)
  block(u,23,v,w+.23,4.9,d+.24,windows)
  block(u,18.2,v,w+.27,1.88,d+.28,trim)
  block(u,26.65,v-1,w-2,1.2,d*.41,concrete)
  block(u,24.65,v-d/2-.2,w-.74,1.24,.4,dark)
  block(u,22.7,v-d/2-.18,.25,4.6,.35,dark)
  block(u,17,v-d/2-.24,w-.58,.73,.51,steel)
  for(const side of [-1,1]){
   block(u+side*(w/2-.99),18.63,v-d/2-.27,1.36,.79,.32,white)
   block(u+side*(w/2+.38),22.6,v-d*.46,.68,1.62,.84,dark)
   for(let i=1;i<8;i++)block(u+side*w/2,23,v+d*(i/8-.5),.53,5,.31,dark)
   for(const end of [-1,1]){
    block(u+side*(w/2-.4),16.65,v+d*.32*end,1.3,3.4,3.45,0x151e27)
    block(u+side*(w/2+.29),16.66,v+d*.32*end,.17,1.8,1.8,steel)
   }
  }
 }
 function hall(u,v,w,d,h){
  block(u,15+h/2,v,w,h,d,concrete)
  block(u,12+h,v,w+1,8,d+1,windows)
  block(u,16+h,v,w+6,2,d+6,trim)
  block(u,18+h,v,w-2,2,d-2,paint)
  for(let i=-1;i<=1;i++){
   block(u+i*w*.22,21+h,v,13,5,10,0x939c9e)
   for(let j=-1;j<=1;j++)block(u+i*w*.22,21+h+j,v-5.12,11,.5,.4,dark)
  }
  for(const side of [-1,1]){
   const front=v+side*(d/2+.85)
   for(let j=-Math.floor(w/17);j<=Math.floor(w/17);j++)
    block(u+j*8.4,12+h,front,.54,8.2,.56,steel)
   for(let j=-1;j<=1;j++){
    block(u+j*w*.29,21.1,front,15,12,1.1,windows)
    for(const k of [-1,0,1])block(u+j*w*.29+k*7,21.1,front+side*.64,.65,12,.5,paint)
    block(u+j*w*.29,28,front+side*3,19,1,8,trim)
    block(u+j*w*.29,20,front+side*.69,14,.39,.32,steel)
   }
  }
 }
 if(main){
  tsawwassen({block,lanes,label,hall,parked,kiosk,bus})
 }else{
  // Apron and divided access road, with a bank of ticket booths.
  block(-40,9,705,1000,12,600,asphalt)
  // The service hall screens the bend beyond the toll canopy.
  block(-226,9,1043,138,12,88,concrete)
  hall(-226,1043,118,68,33)
  for(let i=-3;i<=3;i++)kiosk(-45+i*18,965,i===3)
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
    block(u,18,v,2.33,4.5,2.33,steel)
    block(u,20.45,v,1.53,.69,1.53,amber)
    block(u,55,v,14,1,1.2,dark)
    for(let s of [-1,1])block(u+6*s,55,v,4,1.6,4,paint)
   }
  }
  // Passenger halls, drop-off and buses flank the open loading lanes.
  hall(-366,479,194,91,32)
  hall(301,466,151,64,23)
  label('ARRIVALS   /   DEPARTURES',-366,34,432,155,14)
  for(let i=0;i<4;i++)bus(-518+14*i,477,10,43)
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
  // Stack the shaft and projecting head at y=69.5. Overlapping boxes
  // used to leave two competing wall faces behind the station name.
  block(tx,42.25,tz,39,54.5,43,paint)
  block(tx,56,tz,40,4,44,trim)
  for(let i=0;i<6;i++)block(tx-20,31+i*13,tz,1,6,15,windows)
  block(tx+18,87.5,tz,75,36,43,concrete)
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
  label('SWARTZ BAY',tx+18,88,tz-22,56,10)
  label('SWARTZ BAY',tx+18,88,tz+22,56,10,0)
 }
 const approach=shipyard()
 if(main){
  // Exposed timber trusses and two glazed bays facing the ferry.
  for(const x of [66,106]){
   block(x,33,416,37,35,2,0x295364)
   for(let j=-2;j<=2;j++){
    block(x+j*9,34,414,1.4,36,1.4,0xaa6f43)
    block(x+j*9,59-abs(j)*4,409,1.1,13-abs(j)*4,1,0xe8ba76)
   }
   for(const y of [22,45,51])block(x,y,413,38,1.3,2,0xe9d4a3)
   for(const side of [-1,1]){
    // Continuous standing-seam metal slopes over the two market bays.
    const edge=x+side*20
    const a=[x,68,408],b=[edge,56,408],c=[edge,56,513],d=[x,68,513]
    approach.triangle(a,b,c,trim);approach.triangle(a,c,d,trim)
    approach.triangle([x,68,412.5],[edge,56,412.5],[x,56,412.5],windows)
    approach.triangle([x,68,507],[edge,56,507],[x,56,507],concrete)
    approach.tube(a,b,.81,trim)
    if(side===1)approach.tube(a,d,.65,steel)
    for(let j=414;j<=512;j+=8)approach.tube([x,68,j],[edge,56,j],.19,0x4b8097)
    approach.tube([x,66,409],[x+side*19,54,409],1.3,0xd49b61)
    approach.tube([x,52,409],[x+side*10,60,409],.85,0xae7544)
   }
  }
 }else{
  // Boatbuilding sheds at the eastern end of the Swartz Bay apron.
  block(425,6,452,96,18.4,94,concrete)
  for(const [x,c] of [[403,0x406d74],[449,0x99563e]]){
   block(x,25,454,43,40,72,c)
   for(const sign of [-1,1]){
    const e=x+sign*24
    approach.triangle([x,58,414],[e,44,414],[x,44,414],c)
    approach.triangle([x,58,414],[e,44,414],[x,58,494],dark)
    approach.triangle([e,44,494],[e,44,414],[x,58,494],dark)
    approach.tube([x,58,414],[e,44,414],1.35,paint)
   }
   block(x,28,417,32,26,3,dark)
   block(x,35,415,32,7,2,windows)
   for(let i=-3;i<=3;i++)block(x+5*i,35,413,1,7,1,paint)
   for(let i=-1;i<=1;i++)block(x+i*10,17,411,2,5,11,0x825338)
   approach.tier(19,6,17,407,415,paint,-2,x)
   block(x,26,411,38,2,12,x===403?trim:0xb4452a)
   block(x+2,30,411,16,6,9,paint)
   block(x+2,31,406,13,3,1,windows)
  }
  label('BOATWORKS',403,48,413,38,6)
 }
 const road=accessRoads[main?4:5]
 paveApproach(approach,road)
 // Outbound highway signs frame the last visible stretch of pavement.
 // At Swartz Bay, span the straight section before the road turns
 // behind the tower and keep the lettering above the apron lights.
 const station=main?2980:1120,mid=road.axis(station),deck=main?37:16
 const height=main?38:54
 for(const side of [-1,1]){
  block(mid+side*75,deck+(height-14)/2,station,3,height+23,3,concrete)
  block(mid+side*75,deck+2,station,6,16,6,asphalt)
 }
 block(mid,deck+height+2,station,155,4,4,concrete)
 label(main?'VANCOUVER    ↑':'VICTORIA    ↑',mid,deck+height,station-3,main?130:110,main?21:18,PI,2)
 site.add(approach.mesh())
 lot.finish()
 // Bundle the thousands of static boxes without creating per-car meshes.
 // Give the apron a fine aggregate, darker patches of pavement, and
 // weather-dependent light on glass without a texture per building.
 const finishes=new Float32Array(parts.length)
 const portPaint=new T.MeshLambertMaterial()
 portPaint.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{surfaceGrain:{value:grain},night:weather.night,rainfall:weather.rainfall})
  shader.vertexShader='attribute float finish; varying vec4 surfaceSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   surfaceSite=vec4((instanceMatrix*vec4(position,1.)).xyz,finish);`)
  shader.fragmentShader='uniform sampler2D surfaceGrain;uniform float night,rainfall;varying vec4 surfaceSite;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 site=surfaceSite.xyz;
   float kind=surfaceSite.w;
   if(kind>.5&&kind<1.5){
    vec2 p=site.xz;
    float grit=texture2D(surfaceGrain,p*.017).r-.5;
    float patchiness=texture2D(surfaceGrain,p*.00016).g-.5;
    float wear=texture2D(surfaceGrain,p*vec2(.0013,.000064)).b-.5;
    outgoingLight*=1.+grit*.17+patchiness*.133+wear*.09-.22*rainfall;
   }else if(kind>1.5&&kind<2.5){
    float bay=floor((site.x+site.z)/8.);
    float lamp=smoothstep(.25,.65,fract(sin(bay*42.38)*37.31));
    outgoingLight+=vec3(.033,.066,.081)*(.56+.4*cos(site.y*.76))*(1.-night);
    outgoingLight+=vec3(.59,.32,.125)*night*lamp*.64;
   }else if(kind>2.5)outgoingLight+=vColor.rgb*(.73+.61*night);
   #include <opaque_fragment>`)
  quayFinish(shader)
 }
 const batch=new T.InstancedMesh(new T.BoxGeometry(),portPaint,parts.length)
 batch.geometry.setAttribute('finish',new T.InstancedBufferAttribute(finishes,1))
 parts.forEach(([u,y,v,w,h,d,color,angle,tilt],i)=>{
  finishes[i]=color===asphalt||color===0x535a5d?1:color===windows||color===0x214659?2:
   color===0x52ffac||color===0xff4536||y>50&&h<2&&w>=4&&color===paint?3:0
  const matrix=new T.Matrix4().makeRotationY(angle)
  if(tilt)matrix.multiply(new T.Matrix4().makeRotationZ(tilt))
  batch.setMatrixAt(i,matrix.scale(new V(w,h,d)).setPosition(u,y,v))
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
function updateWaterGuides(visible){
 navTrail.set(0,0,0,reduceMotion.matches?0:t+ambientOffset)
 riskRing.z=clearedRing.w=0
 if(!visible||intro||failed||rescuing())return
 const age=t-clearedAt
 if(age<1.55&&!reduceMotion.matches){
  clearedRing.z=checkpointRadius+age*64;clearedRing.w=.72*(1-smooth(0,1.55,age))
 }
 const threat=impactTarget?.body
 if(threat?.visible&&!$('impactWarning').hidden)
  riskRing.set(threat.position.x,threat.position.z,max(42,impactTarget.length+16))
 if(throttle<0||speed<-.3){
  navTrail.y=1;navTrail.z=rudder
  return
 }
 if(!mission||leg>=goal||!$('impactWarning').hidden)return
 const [bx,bz]=route[leg],distance=Math.hypot(bx-x,bz-z)
 if(abs(angleDiff(course([x,z],route[leg])-yaw))>.47)offCourseAt??=t
 else offCourseAt=null
 if(!(teaching()&&leg<=3)&&!(offCourseAt!==null&&t-offCourseAt>3))return
 // Do not paint a shortcut through an island when returning to the route.
 if(t>=trailCheck||leg!==trailLeg){
  trailCheck=t+.2;trailLeg=leg;trailEnd=min(930,distance-checkpointRadius)
  for(let j=110;j<trailEnd;j+=32){
   const u=x+(bx-x)*j/distance,v=z+(bz-z)*j/distance
   if(dry(u,v)||hitsPier(u,v,yaw)){trailEnd=j-35;break}
  }
 }
 navTrail.x=max(0,min(trailEnd,distance-checkpointRadius))
}
function updateBuoys(){
 checkpoint.z=0
 markers.forEach((marker,index)=>{
  let {buoy,halo}=marker
  let i=index+1,active=i===leg,phase=t*1.7+i
  const age=marker.dipAt===undefined?Infinity:t-marker.dipAt
  buoy.visible=mission&&!rescuing()&&i<goal&&(active||(i<leg&&age<.48))
  if(!buoy.visible)return
  if(active)checkpoint.set(buoy.position.x,buoy.position.z,checkpointRadius)
  const offset=active?0:-45*smooth(0,.48,age)
  buoy.position.y=offset+seaLevel(buoy.position.x,buoy.position.z)+.24*sin(phase)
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
 const rescue=rescuing()
 pointer.hidden=(!rescue&&(!mission||leg>=goal))||failed||secured||intro>.12
 if(pointer.hidden)return
 pointer.classList.toggle('rescue',rescue)
 // Project in camera space first so a buoy behind the camera never flips sides.
 if(rescue)targetPoint.copy(trouble.body.position).y+=70
 else markers[leg-1].halo.getWorldPosition(targetPoint)
 targetPoint.applyMatrix4(C.matrixWorldInverse)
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
  if(py<295)for(let id of ['voyage','impactWarning','discoveries','settings','chart']){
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
 const badge=rescue?'SOS':String(leg)
 if($('buoyNumber').textContent!==badge)$('buoyNumber').textContent=badge
 pointer.style.transform='translate3d('+px+'px,'+py+'px,0) translate(-50%,-50%)'
}
// Simulate neutral with the live engine and rudder response. The stop
// zone tests the centre of the hull, while the stripe marks the bow.
function neutralStop(X,Z,A,kn,helm,command,drift,guided=false){
 const step=1/30
 for(let i=0;i<300&&kn>.001;i++){
  kn=engineStep(kn,0,0,22,22,step,guided).speed
  helm+=(command-helm)*(1-Math.exp(-step*3))
  A+=.48*helm*min(1,max(0,kn-.08)/12)*step
  const push=travelRate*windKnots*.28*sin(windAngle-A)*smooth(1,10,kn)*smooth(110,590,berthFrame(X,Z).distance)
  drift+=(push-drift)*(1-Math.exp(-step*1.75))
  const d=kn*metresPerKnotSecond*step,slip=drift*step*smooth(.1,2,kn)
  X+=sin(A)*d+cos(A)*slip;Z+=-cos(A)*d+sin(A)*slip
 }
 const {gap,offset}=berthFrame(X,Z)
 const aligned=abs(offset)<=24&&abs(angleDiff(arrival-A))<=12*rad
 return {X,Z,A,aligned,inside:aligned&&gap<=38&&gap>=-12,over:gap< -12}
}
const berthGuide=new T.Group(),stopPaint=new T.MeshBasicMaterial({fog:false})
for(let j=-5;j<=5;j++)stripe(berthGuide,9*j,0,5.8,3.2,0,stopPaint)
berthGuide.visible=false;S.add(berthGuide)
let dockCue=null
function stableCue(text,urgent,dt){
 if(!text||urgent||!dockCue)dockCue={shown:text,pending:text,age:0}
 if(text!==dockCue.pending){dockCue.pending=text;dockCue.age=0}
 if((dockCue.age+=dt)>=.32)dockCue.shown=text
 return dockCue.shown
}
function guidance(dt,command=0,guided=false){
 berthGuide.visible=false
 // Buoys guide the route. Entering the berth approach from any course
 // transfers control to docking without recording unvisited buoys.
 const approach=mission?berthFrame(x,z):null
 const atBuoy=mission&&leg<goal&&Math.hypot(route[leg][0]-x,route[leg][1]-z)<=checkpointRadius
 if(approach&&approach.distance<515&&!atBuoy)leg=goal
 const progress=!mission?distanceText(logbook.metres)+' sailed':'Checkpoint '+(leg===goal?logbook.voyage.cleared:leg)+' / '+(goal-1)
 if($('phase').textContent!==progress)$('phase').textContent=progress
 if(leg!==goal&&rescuing()&&guideRescue(dt)){berth.visible=false;return}
 $('incident').classList.remove('rescue')
 berth.visible=mission&&!secured
 if(!mission)return
 let {gap,offset,distance}=approach
 if(atBuoy){
  if(R){
   markers[leg-1].dipAt=t
   clearedAt=t;clearedRing.set(route[leg][0],route[leg][1],checkpointRadius,0)
   if(!muted)sound?.checkpointBell()
  }
  tell('✓ Checkpoint '+leg+' cleared',1.8)
  $('msg').classList.add('cleared')
  logbook.voyage.cleared=leg
  voyageEvent('checkpoint-reached')
  leg++;voyageShelf.save();return guidance(dt,command,guided)
 }
 let target=route[leg]
 let error=angleDiff(arrival-yaw)/rad
 let delta=angleDiff(course([x,z],target)-yaw)/rad
 let instruction='',prompt=distance<700?'Align with berth':''
 const metrics=logbook.voyage
 if(leg===goal&&metrics.active&&!metrics.finished&&!secured&&!failed){
  if(distance>500)metrics.approaching=false
  if(distance<420&&!metrics.approaching){
   metrics.approaching=true;metrics.attempts++
   voyageEvent('docking-attempt')
  }
 }
 if(distance<420&&leg===goal){
  let lined=abs(offset)<=24&&abs(error)<=12
  let inside=gap<=38&&gap>=-12&&lined
  let stopped=abs(speed)<=1&&throttle===0
  if(!inside||!stopped)holdTime=0
  const stop=R&&speed>0&&!secured?neutralStop(x,z,yaw,speed,rudder,command,leeway,guided):null
  if(stop&&speed>.35&&abs(error)<60&&gap>0){
   berthGuide.visible=true
   berthGuide.position.set(stop.X+halfLength*sin(stop.A),3.5,stop.Z-halfLength*cos(stop.A))
   berthGuide.rotation.y=-stop.A
   stopPaint.color.setHex(stop.over?0xffad56:stop.inside?0x67f5c4:0xe7edf0)
  }
  if(lined&&gap<135)delta=error
  if(gap<70&&!lined||gap< -12){
   instruction='Back out to align'
   prompt='Slide below Neutral to back up and realign'
  }else if(inside){
   instruction='Select neutral'
   prompt='Tap Neutral'
   if(!throttle&&abs(speed)>1&&brake){
    instruction='Slowing down'
    prompt='Hold neutral'
   }
   if(stopped){
    holdTime+=dt;instruction='Securing lines'
    prompt='Securing lines'
    if(holdTime>=1.5&&!secured){
     secured=true;speed=power=turn=0;releaseControls();setThrottle(0)
     voyageEvent('docked',{seconds:Math.round(logbook.elapsed)})
     mooringSound()
     captainReport(offset,error)
     voyageShelf.save()
     berthGuide.visible=false;beginArrival()
    }
   }
  }else if(stop?.inside||stop?.over){
   instruction=throttle?'Select neutral':'Hold neutral'
   prompt=throttle?'Tap Neutral':'Hold neutral'
  }else if(speed<0||abs(speed)<.25&&abs(power)<.001){
   instruction='Ease ahead'
   prompt='Slide toward Forward · Steer as you move'
  }else{
   if(abs(error)>12&&gap<125&&abs(offset)<=24)delta=error
   prompt=gap<150&&speed>3?'Slow to 3 kn':speed>6.2?'Reduce power':
    lined?'Hold course':abs(delta)<3?'Align with berth':delta<0?'Steer left':'Steer right'
  }
 }else holdTime=0
 prompt=stableCue(prompt,!prompt||instruction==='Select neutral'||instruction==='Hold neutral'||instruction==='Slowing down'||instruction==='Securing lines'||instruction==='Back out to align',dt)
 $('dockAction').textContent=prompt
 $('dockTip').hidden=!prompt||secured
 $('lever').classList.toggle('ready',instruction==='Select neutral'&&!secured)
 if(leg===goal&&distance<420&&!secured){
  let side=berthPosition(offset)
  let heading=abs(error)<1?'Aligned':Math.round(abs(error))+'° '+(error<0?'left':'right')
  // Forecast with current speed until the bow crosses the entry line.
  const entry=gap<=38&&logbook.entry!=null?logbook.entry:abs(speed)
  const quality=dockingQuality(offset,error,entry)
  const details=side+' · '+heading
  const trim=quality==='Align'?details:quality+' · '+details
  const row=$('trim')
  if(row.textContent!==trim){
   row.textContent=trim
   row.dataset.quality=quality
  }
 }
 $('trim').hidden=leg!==goal||distance>=420||secured
 if(secured){$('schedule').hidden=true;$('incident').hidden=true;speed=power=turn=0}
}
let bounds=coast.map(p=>{let X=p.map(a=>a[0]),Z=p.map(a=>a[1]);return [min(...X),min(...Z),max(...X),max(...Z)]})
// Index the original edges by northing. A horizontal ray only needs edges
// spanning its row. Keep rings separate so overlapping land stays solid.
const coastRows=new Map()
for(const ring of coast){
 const strips=new Map()
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,h]=ring[i],[c,d]=ring[j]
  if(h===d)continue
  for(let row=Math.floor(min(h,d)/80);row<=Math.floor(max(h,d)/80);row++){
   if(!coastRows.has(row))coastRows.set(row,[])
   if(!strips.has(row)){
    const edges=[]
    strips.set(row,edges)
    coastRows.get(row).push(edges)
   }
   strips.get(row).push(a,h,c,d)
  }
 }
}
function dry(X,Z){
 if(X<-21500||X>26700||Z<-26700||Z>25600)return true
 const rings=coastRows.get(Math.floor(Z/80))
 if(!rings)return false
 for(const edges of rings){
  let inside=false
  for(let i=0;i<edges.length;i+=4){
   const a=edges[i],h=edges[i+1],c=edges[i+2],d=edges[i+3]
   if((h>Z)!=(d>Z)&&X<a+(Z-h)*(c-a)/(d-h))inside=!inside
  }
  if(inside)return true
 }
 return false
}
function blocked(X,Z,A){
 if(hitsPier(X,Z,A))return true
 return hitsShore(X,Z,A)
}
function hitsShore(X,Z,A){
 for(let u of [-115,-60,0,60,115])for(let v of [-33,0,33])if(dry(X+sin(A)*u+cos(A)*v,Z-cos(A)*u+sin(A)*v))return true
 return false
}
// Batch each architectural variant, including trim and decks, as a single mesh.
// Mark the glass once, including the split-level houses and large estates.
// Vary the glow by building and room, without changing daytime paint.
const homeLights=[]
// Shade the exterior before adding light from inside the rooms.
function facadeLight(shader){
 const u=shader.uniforms
 u.skyTick=weather.weatherTime;u.skyWet=weather.rainfall
 u.skyDim=weather.night;u.skyVeil=weather.mistLevel;u.skyWarm=weather.dusk
 shader.vertexShader=cloudField+'uniform float skyTick,skyWet,skyDim,skyVeil,skyWarm;varying vec3 facadeGain;\n'+shader.vertexShader.replace('#include <project_vertex>',`
  #include <project_vertex>
  vec4 propertyPoint=vec4(transformed,1.);
  #ifdef USE_INSTANCING
   propertyPoint=instanceMatrix*propertyPoint;
  #endif
  float cover=cloudCover((modelMatrix*propertyPoint).xz,skyTick);
  facadeGain=patchLight(cover,skyDim,skyWet,skyVeil,skyWarm);`)
 shader.fragmentShader='varying vec3 facadeGain;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=facadeGain;')
}
// Reflections follow the camera, but board joints, knots and roof
// seams stay in building coordinates. Shared by the waterfront batches.
function waterfrontFinish(shader,pane){
 Object.assign(shader.uniforms,{wallGrain:{value:grain},wallDay:weather.lightDir,wallWet:weather.rainfall,
  wallDusk:weather.dusk,wallNight:weather.night,wallDetail:enhanced})
 shader.vertexShader='varying vec3 facadeSite;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n facadeSite=position;')
 shader.fragmentShader='uniform sampler2D wallGrain;uniform vec3 wallDay;uniform float wallWet,wallNight,wallDusk,wallDetail;varying vec3 facadeSite;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
  if(wallDetail>.5){
   vec3 sight=normalize(vViewPosition);
   vec3 vistaDir=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
   float gloss=pow(1.-clamp(dot(sight,normal),0.,1.),4.);
   float light=(1.-wallNight)*(1.-.72*wallWet);
   float upFace=abs(dot(normal,viewMatrix[1].xyz));
   vec2 plane=vec2(facadeSite.x+facadeSite.z,facadeSite.y);
   float clarity=1.-smoothstep(.44,2.6,length(fwidth(plane)));
   vec2 woodSample=texture2D(wallGrain,plane*vec2(.002,.031)).rg;
   float groove=facadeSite.z*.59;
   float width=fwidth(groove);
   if(${pane}>0.){
    vec2 skyUV=vistaDir.xz*.058/(1.+abs(vistaDir.y));
    float overcast=texture2D(wallGrain,skyUV).g;
    float skyline=smoothstep(-.035,.14,vistaDir.y+.18*(overcast-.5));
    vec3 colour=mix(vec3(.105,.207,.295),vec3(.42,.215,.123),wallDusk);
    vec3 reflected=mix(vec3(.022,.065,.076),colour*(.5+.92*overcast),skyline);
    float sparkle=pow(max(dot(vistaDir,wallDay),0.),96.);
    outgoingLight+=reflected*(.35+.6*gloss)*(.095+.905*(1.-wallNight))+light*sparkle*vec3(.46,.36,.22);
   }else if(upFace>.23&&upFace<.96&&facadeSite.y>11.){
    float seam=1.-smoothstep(.025,.052+width,abs(fract(groove+.5)-.5));
    outgoingLight*=1.+(1.-smoothstep(.09,.51,width))*(.18*(woodSample.r-.5)-.34*seam);
    outgoingLight+=vec3(.038,.065,.095)*(.09+.91*light)*(.15+gloss+wallWet*.73);
   }else if(upFace<.18){
    outgoingLight*=1.+clarity*(.29*(woodSample.g-.5)+.095*(woodSample.r-.5));
    outgoingLight*=.79+.21*smoothstep(3.,8.,facadeSite.y);
   }
  }
  #include <opaque_fragment>`)
}
function lightWindows(g,material,home=false,building=home){
 const glass=new Set([0x203e4a,0x6093a1,0x304a57,0x53818a,0xeab46e,0x1d4455,0xdba95e])
 const colors=g.attributes.color,lit=new Float32Array(colors.count),c=new T.Color()
 if(building)material.customProgramCacheKey=()=> 'waterfrontWindows'
 for(let i=0;i<lit.length;i++){
  if(glass.has(c.fromBufferAttribute(colors,i).getHex()))lit[i]=home?.76:1
 }
 g.setAttribute('windowPane',new T.BufferAttribute(lit,1))
 material.onBeforeCompile=shader=>{
  shader.uniforms.night=weather.night
  facadeLight(shader)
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
    outgoingLight+=night*warm*(.45+roomLight*.98)*pane*pane;
   }
   #include <opaque_fragment>`)
  if(building)waterfrontFinish(shader,'pane')
 }
}
// Survey the ground below each step and bed once. A steep site gets
// descending timber steps, a level garden gets a winding flagstone path.
function fitCottageGarden(pose,scale,style){
 const plot=[],point=new V(),below=new V(),level=pose.elements[13]
 function height(x,z){
  point.set(x,0,z).applyMatrix4(pose)
  point.y=level+50
  below.copy(point);below.y=0
  const hit=clearTerrain(point,below,'ground')
  return (50-hit)/scale
 }

 function add(kind,x,y,z,angle=0,stretch=1){
  const local=new T.Matrix4().makeRotationY(angle).scale(new V(1,stretch,1)).setPosition(x,y,z)
  plot.push([kind,local.premultiply(pose)])
 }
 const bend=style%2?1:-1,seed=sin(pose.elements[12]*.217+pose.elements[14])
 let prev=3.7,landing=0
 for(let j=0;j<16;j++){
  const z=18.65+1.37*j,x=bend*3*smooth(1,9,landing),ground=height(x,z)
  if(!Number.isFinite(ground)||level+ground*scale<2||ground>prev+1.2)break
  if(landing&&abs(prev-ground)>.75)break
  const top=max(ground+.19,prev-.83)
  if(!landing&&top-ground>.36){
   if(j>=6)break
   add(10,x,top,z)
   // Carry the stringers down to the bank even on a cross slope.
   if(j%3===0||top-ground<1.35){
    const footing=min(ground,height(x-2.08,z),height(x+2.08,z))
    add(11,x,top,z,0,top-(Number.isFinite(footing)?footing:ground)+.52)
   }
  }else{
   add(5,x,top,z,.1*sin(2.34*j)+bend*.13,max(.63,top-ground+.36))
   if(landing%3===1){
    const bx=x+4.6*(landing%2?1:-1),by=height(bx,z)
    if(abs(by-ground)<2)add(13,bx,by,z,j)
   }
   landing++
  }
  prev=top
 }
 // Do not hang a staircase in mid-air when the bank drops away.
 if(!landing){
  plot.length=0
  add(12,0,0,0)
 }
 for(const side of [-1,1]){
  const x=side*(11+seed),z=24+style%3+2*side*seed,y=height(x,z)
  const samples=[y,height(x-5,z-2),height(x+5,z-2),height(x-5,z+2),height(x+5,z+2)]
  const lo=min(...samples),hi=max(...samples)
  if(level+lo*scale<3||hi>3)continue
  if(hi-lo<3.15&&(side===bend||seed>.63))add(6+(style+(side>0?1:0))%3,x,hi,z)
  for(let j=0;j<3;j++){
   const px=x+side*(j-1)*4,pz=z+4.2+sin(j*3.7+seed),py=height(px,pz)
   if(level+py*scale>3&&abs(py-y)<3.5)add(13,px,py,pz,j+seed)
  }
  const u=side*(17+3*seed),v=26+style,h=height(u,v)
  if(side*seed>=0&&level+h*scale>5&&abs(h-y)<5){
   add(9,u,h,v,style)
   add(14,u,h,v,style)
  }
 }
 return plot
}
// Each chimney emitter is anchored to its cabin's actual roof transform.
const hearths=[],porches=[]
// One instanced draw per porch style near the camera, shared across islands.
function porchLife(){
 const wash=shipyard(),angler=shipyard(),reading=shipyard(),woodshed=shipyard(),paddler=shipyard()
 deckChair(reading,-5.8,3.7,15.3,0x327978)
 porchCoffee(reading,-11,3.7,15)
 garden(reading,11.5,3.7,15.2,3)
 logStack(woodshed,-10.6,3.7,14.5)
 deckChair(woodshed,5.65,3.7,15.35,0xb74933)
 garden(woodshed,12.2,3.7,14.6,2.7)
 kayakRack(paddler,0,3.7,14.17,0xe69129)
 garden(paddler,-13.38,3.7,14.77,2)
 garden(wash,-13.53,3.7,14.76,2)
 const shirts=[0xe6cc8c,0xcc603c,0xe8eade,0x388482]
 for(const x of [-11,11])wash.tube([x,3,16],[x,12,16],.17,0x765635)
 for(let i=0;i<4;i++){
  const x=-8.25+i*5.5,y=11.5-.19*(i%2)
  wash.tube([x-2.75,11.82,16],[x+2.75,11.82,16],.08,0xdecdb7)
  wash.tier(y-3.65,4.17,1.53,15.9,16.1,shirts[i],0,x)
  wash.tier(y-.76,1.16,2.17,15.89,16.11,shirts[i],0,x)
 }
 for(const s of [-1,1]){
  angler.tube([s*.62,3.6,16.4],[s*.42,6.6,16],.45,navy)
  angler.tube([s*.78,8.4,16],[s*.2,7.4,18.4],.39,0xe7a441)
 }
 angler.tube([0,6.1,16],[0,8.8,16],1.08,0xe7a441,9)
 angler.tube([0,8.8,16],[0,10.25,16],.73,0xbf8260,9)
 angler.tube([0,10,16],[0,10.55,16],.91,navy,9)
 angler.tier(9.98,.13,.81,16,17.27,navy)
 angler.tube([-.64,9.56,16.54],[.64,9.56,16.54],.17,0x252c33)
 for(const side of [-1,1]){
  angler.tube([.61*side,3.78,16],[.61*side,3.78,17],.44,0x262930)
  angler.tube([side*.22,7.41,18.4],[0,7.62,18.53],.26,0xc1865e)
 }
 angler.tube([-.41,7.29,18.33],[.41,7.29,18.33],.45,0x354749)
 angler.tube([0,7,17],[1,15,30],.11,navy)
 angler.tube([1,15,30],[1,-1,34],.04,0xcddbd7)
 return [wash,angler,reading,woodshed,paddler,...cottageGrounds()].map((yard,i)=>{
  const capacity=i===5||i===10?1024:i===11||i===13?512:128
  const shape=yard.mesh(),batch=new T.InstancedMesh(shape.geometry,shape.material,capacity)
  batch.material.onBeforeCompile=facadeLight
  if(!i){
   // Let hems ripple while the line, posts and pegs stay fixed.
   batch.material.onBeforeCompile=shader=>{
    facadeLight(shader)
    shader.uniforms.clothesTime=weather.weatherTime
    shader.uniforms.clothesWind=weather.breeze
    shader.vertexShader='uniform float clothesTime,clothesWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     if(abs(position.x)<10.7&&position.y>7.5&&position.y<11.74){
      float freeEdge=1.-smoothstep(7.6,11.7,position.y);
      float a=position.x*.53+instanceMatrix[3].x*.16+clothesTime*2.6;
      transformed.z+=freeEdge*(.36+clothesWind)*(sin(a)+.28*sin(2.7*a));
     }
    `)
   }
  }
  batch.frustumCulled=false;batch.count=0;S.add(batch);return batch
 })
}
const porchEye=new V()
let porchBatches,porchCheck=-1,porchLens=0
function updatePorches(){
 if(!porchBatches)return
 if(t<porchCheck&&t>porchCheck-.71&&porchEye.distanceToSquared(C.position)<200**2&&abs(porchLens-C.fov)<5)return
 porchEye.copy(C.position);porchLens=C.fov;porchCheck=t+.7
 const fair=weather.rainfall.value<.2&&weather.night.value<.55
 const range=1150*min(2,max(1,C.projectionMatrix.elements[5]/2.1))
 for(const batch of porchBatches)batch.count=0
 for(const {pose,base,key,dock,reverse,style,plot} of porches){
  if(base.distanceToSquared(C.position)>range*range)continue
  const choice=(key+skyPlan.z+1)%1
  if(dock){
   if(fair&&choice<.49)place(1,pose)
   continue
  }
  // Keep nearby stairs intact and reserve the smaller plantings
  // for views close enough to resolve the leaves.
  const gardenDetail=base.distanceToSquared(C.position)<(.64*range)**2
  for(const [i,matrix] of plot)if(i!==13||gardenDetail)place(i,matrix)
  // Keep the side addition clear. Put the firewood by the sheltered wall.
  place(style===2||style===5?3:2,pose)
  place(fair&&choice<.24?0:key<.52?4:2,reverse)
 }
 for(const mesh of porchBatches){
  mesh.visible=mesh.count>0
  if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
 }
 function place(i,pose){
  const batch=porchBatches[i]
  if(batch.count<batch.instanceMatrix.count)batch.setMatrixAt(batch.count++,pose)
 }
}
function chimneySmoke(){
 const points=[]
 for(const p of hearths)for(let j=0;j<9;j++)points.push(p.x,p.y,p.z,j/9)
 const g=new T.BufferGeometry()
 const data=new T.InterleavedBuffer(new Float32Array(points),4)
 g.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
 g.setAttribute('life',new T.InterleavedBufferAttribute(data,1,3))
 const mat=new T.ShaderMaterial({
  uniforms:{...weather},transparent:true,depthWrite:false,
  vertexShader:`attribute float life; uniform float weatherTime,breeze,night,rainfall;
   uniform vec2 gustDir;uniform vec4 skyPlan;varying float alpha;
   void main(){
    float key=fract(position.x*.137+position.z*.519+skyPlan.z);
    float f=fract(life+weatherTime*.16+key);
    vec3 p=position;
    p.y+=f*(32.-13.*breeze);
    p.xz+=gustDir*f*f*(16.+42.*breeze)+vec2(2.,1.)*sin(5.*f+weatherTime)*f;
    vec4 eye=viewMatrix*vec4(p,1.);
    alpha=step(.58,key)*smoothstep(0.,.13,f)*(1.-smoothstep(.32,1.,f));
    alpha*=.14*(1.-smoothstep(470.,1400.,-eye.z))*(1.-.43*night-.28*rainfall);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp((6.+20.*f)*560./max(-eye.z,1.),1.,64.);
    if(alpha<.001)gl_Position=vec4(2.,2.,2.,1.);
   }`,
  fragmentShader:`varying float alpha;
   void main(){gl_FragColor=vec4(.82,.84,.86,alpha*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));}`
 })
 const smoke=new T.Points(g,mat);smoke.frustumCulled=false;S.add(smoke)
}
function cottages(){
 const siding=[0xffce70,0xab422b,0x508da6,0xfff2db,0x8fa5a2,0x69987b]
 const roofing=[0x374647,0x343637,0x6a4839,0x8c402e,0x38434b,0x414342]
 for(let style=0;style<siding.length;style++){
  let points=[],colors=[],finish=[],rooms=[],wall=siding[style],roof=roofing[style],trim=0xf3e7cd,window=0x203e4a
  function part(x,y,z,w,h,d,color,tilt=0){
   let g=new T.BoxGeometry(w,h,d).toNonIndexed().rotateX(tilt).translate(x,y,z)
   points.push(...g.attributes.position.array)
   let c=new T.Color(color)
   const surface=color===wall||color===0x975c38?1:color===roof?2:0
   // Keep room lighting uniform within each pane, including on sloped sites.
   for(let i=0;i<36;i++){colors.push(c.r,c.g,c.b);finish.push(surface);rooms.push(x,y,z)}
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
    for(let i=0;i<3;i++){colors.push(paint.r,paint.g,paint.b);finish.push(1);rooms.push(end,h,z)}
   }
   for(let side of [-1,1]){
    let slope=Math.atan2(2*rise,d)
    part(x,h+rise/2,z+side*d/4,w+4,1.6,(d/2+3)/cos(slope),roof,slope*side)
    part(x,h-1,z+side*(d/2+1),w+3,.85,1,trim)
    part(x,h-1.46,z+side*(d/2+1.34),w+3,.42,.67,0x394443)
    part(x+side*(w/2-.6),h*.5+1,z+side*(d/2+.83),.49,h-4,.53,0x596462)
    for(let j of [-1,1]){
     let u=x+j*w*.28,v=z+side*(d/2+.25)
     part(u,h-6,v,6.7,7,.6,trim)
     part(u,h-6,v+side*.4,5.6,5.9,.45,window)
     part(u,h-6,v+side*.7,.4,6,.3,trim)
     part(u,h-5.13,v+side*.69,5.92,.29,.27,trim)
     part(u,h-2.47,v+side*.5,7.15,.49,1.28,trim)
     if(style!==1)for(const edge of [-1,1])
      part(u+edge*2.34,h-6,v+side*.66,.76,5.7,.14,style===3?0xb89d79:0xd5c7a2)
    }
    part(x+side*(w/2+.2),h-5,z,.6,7,8,trim)
    part(x+side*(w/2+.6),h-5,z,.4,6,7,window)
    // A side wing has no porch of its own.
    if(w<=20)continue
    // Set the entry on the veranda, with a transom and a brass handle.
    const face=z+side*(d/2+.44),doorH=min(9,h-4.9)
    part(x,3.7+doorH/2,face,4.6,doorH,1,trim)
    part(x,3.64+doorH/2,face+side*.39,3.89,doorH-.42,.41,0x674331)
    part(x,2+doorH,face+side*.65,2.86,2.06,.21,window)
    part(x+1.42,7,face+side*.79,.39,.44,.41,0xc99b52)
    for(const s of [-1,1]){
     part(x+s*(w*.5-.46),h*.5+1,face-side*.31,.93,h-2,.63,trim)
     part(x+s*w*.28,h-9.55,face+side*.61,7.51,.47,1.16,trim)
    }
    part(x-3.25,10.8,face+side*.62,1.31,2.18,1.42,0x293537)
    part(x-3.25,10.84,face+side*.73,1.35,1.3,1.55,0xdba95e)
    if(style===1||style===5){
     const gable=x+side*(w/2+1)
     part(gable,h+rise*.35,z,.5,4.9,4.7,trim)
     part(gable+.3*side,h+rise*.35,z,.26,4.01,3.81,window)
     part(gable+.48*side,h+rise*.35,z,.22,4.1,.32,trim)
    }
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
   for(const edge of [-1,1]){
    part(edge*10,7,18*s,14,.6,.65,trim)
    part(edge*10,4.43,18*s,14,.32,.49,trim)
   }
   for(let u of [-16,-8,-3,3,8,16]){
    part(u,5.56,18*s,.62,3.83,.66,trim)
    if(u%16===0){
     part(u,-10,17.35*s,1.29,25,1.29,0x684932)
     part(u,2.38,s*14,1.23,1,8,0x664930)
    }
   }
   if(s<0)for(const y of [4.43,7])part(0,y,-18,6,.45,.49,trim)
   for(let u of [-12,-4,4,12])part(u,5.64,18*s,.28,2.55,.32,trim)
  }
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  let sites=lots.filter(([a,,c],i)=>i%siding.length===style&&!siteClear(a,c))
  let walls=new T.MeshLambertMaterial({vertexColors:true})
  lightWindows(g,walls,true)
  g.setAttribute('roomCentre',new T.Float32BufferAttribute(rooms,3))
  g.setAttribute('finish',new T.Float32BufferAttribute(finish,1))
  const windows=walls.onBeforeCompile
  walls.customProgramCacheKey=()=> 'cedarCabin'
  walls.onBeforeCompile=shader=>{
   windows(shader)
   shader.uniforms.cedarNoise={value:grain}
   shader.vertexShader='attribute vec3 roomCentre;attribute float finish;varying vec4 sidingPoint;\n'+shader.vertexShader.replace('room=position;', 'room=roomCentre;').replace('#include <begin_vertex>','#include <begin_vertex>\n sidingPoint=vec4(position,finish);')
   shader.fragmentShader='uniform sampler2D cedarNoise;varying vec4 sidingPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    // Butt joints under the clapboards, raised seams on the metal roofs.
    vec3 local=sidingPoint.xyz;
    float course=sidingPoint.w>1.5?local.x*.47:local.y*.81;
    float aa=max(.025,fwidth(course));
    float seam=1.-smoothstep(.035,.075+aa,abs(fract(course)-.5));
    float detail=1.-smoothstep(.16,.74,aa);
    if(pane>.5){
     vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normalize(vNormal)),viewMatrix);
     float sky=smoothstep(-.16,.42,reflected.y);
     diffuseColor.rgb+=vec3(.08,.14,.17)*sky*(1.-night);
    }
    if(sidingPoint.w>.5){
     float fibre=texture2D(cedarNoise,vec2(local.x+local.z,local.y*8.)*.0037).g;
     diffuseColor.rgb*=1.+detail*(fibre-.5)*.25;
     float tint=sin(floor(course)*19.21+floor(room.x*.001));
     diffuseColor.rgb*=1.+detail*(.055*tint-.36*seam+.085*(fract(course)-.5));
    }
   `)
  }
  // Give the camera a local bounding sphere instead of submitting every
  // island's windows and walls to both the main and reflection passes.
  const blocks=new Map()
  sites.forEach(lot=>{
   const [a,b,c,added]=lot
   let scale=added?.8+forestRand()*.21:.75+rand()*.46
   const turn=(added?forestRand():rand())*PI
   if(lot.unbuilt)return
   const angle=lot.heading+(turn-PI*.5)*.19
   let pose=new T.Matrix4().makeRotationY(angle).scale(new V(scale,scale,scale)).setPosition(a,b,c)
   cameraBlock(a,c,-angle,43*scale,40*scale,b+(h+12)*scale)
   shadeGround(a,c,0,1.85*scale)
   const plot=fitCottageGarden(pose,scale,style)
   let key=Math.floor(a/3500)+','+Math.floor(c/3500)
   if(!blocks.has(key))blocks.set(key,[])
   blocks.get(key).push(pose)
   hearths.push(new V(-8,h+11.6,-4).applyMatrix4(pose))
   porches.push({pose,style,plot,reverse:pose.clone().multiply(new T.Matrix4().makeRotationY(PI)),base:new V(a,b,c),key:abs(a*.73+c*.11)%1})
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
if(R){
 cottages();chimneySmoke();porchBatches=porchLife()
}
const sphere=new T.SphereGeometry(1,12,8)
// Small haul-outs on low shoreline shelves. Cull each haul-out independently.
const haulouts=[]
function placeHaulouts(){
 function colony(a,b,spacing){
  let dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
  let nx=dz/len,nz=-dx/len
  let x=(a[0]+b[0])/2+nx*9,z=(a[2]+b[2])/2+nz*9
  if(dry(x,z)||apronDistance(x,z)<500||artSites.some(([u,v])=>(u-x)**2+(v-z)**2<90**2))return
  if(haulouts.some(p=>Math.hypot(x-p.x,z-p.z)<spacing))return
  let colonySite={x,z,kind:haulouts.length%2?'Harbour seals':'Sea lions',heads:[],axis:-Math.atan2(dz,dx)}
  haulouts.push(colonySite)
  for(let i=-2;i<=2;i++){
   let phase=x*.07+z*.13+i*13.7
   if(abs(i)===2&&cos(phase)<-.25)continue
   let u=i*12+1.7*sin(phase),k=i===0?1.18:.81+.21*sin(i*3+x),shift=3.6*sin(phase*3)
   const seal=colonySite.kind==="Harbour seals"
   let skin=seal?[0x786f62,0x90897f,0x696768,0xaea698,0x686361][i+2]:[0x69452e,0x98714c,0x492f23,0xb18656,0x644535][i+2]
   let tall=!seal&&(i===0||sin(phase*2)>.16)
   colonySite.heads.push({u,k,shift,yaw:.63*cos(phase),tall,skin})
  }
 }
 for(let [a,b] of shores){
  if(a[1]+b[1]>53||a[3]+b[3]>.85||Math.hypot(a[0]-b[0],a[2]-b[2])<78)continue
  const nearRoute=sailings.some(trip=>trip.points.some(([x,z])=>Math.hypot(a[0]-x,a[2]-z)<1550))
  colony(a,b,nearRoute?1600:4500)
 }
 haulouts.forEach(colonyModels())
}
if(R)placeHaulouts()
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
  // Reserve the beach approach for the campers. Cull the entire
  // driftwood group together, including all branch and end pieces.
  let clearLog=true
  function stem(start,end,r,color){
   if(!clearLog)return
   let line=end.clone().sub(start),mid=start.clone().lerp(end,.5)
   let scale=new V(r,line.length(),r)
   if(waterfronts.some(([x,z])=>(x-mid.x)**2+(z-mid.z)**2<80**2)||deltaPort.contains(mid.x,mid.z)||artSites.some(([a,b])=>(a-mid.x)**2+(b-mid.z)**2<86**2))return
   wood.push([new T.Matrix4().compose(mid,new T.Quaternion().setFromUnitVectors(up,line.normalize()),scale),color])
  }
  if(h<26&&(channel||random()<.65)){
   for(let j=0;j<(a[3]+b[3]>1.1?4:2)+random()*2;j++){
    let offset=(random()-.5)*len*.51,width=min(len*.45,17+random()*21)
    let n=5+j*4,r=1.7+random()*1.7
    let start=point(offset-width,r*.48,n-4),end=point(offset+width,r*.65,n+random()*7)
    clearLog=!campSites.some(([cx,cz])=>Math.hypot(cx-(start.x+end.x)*.5,cz-(start.z+end.z)*.5)<60+width)
    stem(start,end,r*.78,[0xb29a78,0x806046,0xb9ad95,0x907859][j%4])
    stem(end,end.clone().lerp(start,-.014),r*.58,0xceaf87)
    for(let k=0;k<3;k++){
     let root=start.clone().lerp(end,.04+random()*.45)
     const tip=root.clone().add(new V(random()*14-7,1+random()*4,random()*14-7))
     const fork=root.clone().lerp(tip,.56).add(new V(1.3*sin(offset+k),.81,.84*cos(offset)))
     stem(root,fork,r*.21,0x796351)
     stem(fork,tip,r*.119,0xa48c73)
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
   blade(p.x,p.z,.76,.65,1.46,angle,0x8c7732)
   for(let k=-1;k<=1;k++){
    let yaw=angle+.28*k,l=4+random()*8
    blade(p.x+sin(yaw)*l,p.z+cos(yaw)*l,.93,.21,l,yaw,[0x525c28,0x716026,0x444b22][k+1])
   }
  }
 }
 // Strand bleached timber on actual beach triangles, following the
 // contour rather than floating it parallel to the chart outline.
 const points=geo.attributes.position,types=geo.attributes.shoreType
 for(let i=0;i<wallStart;i+=3){
  if(types.getX(i)+types.getX(i+1)+types.getX(i+2)<1.96)continue
  const level=5.5+1.7*sin(points.getX(i)*.084+points.getZ(i)*.078)
  const hits=[]
  for(let j=0;j<3;j++){
   const a=i+j,b=i+(j+1)%3,y=points.getY(a),h=points.getY(b)
   if((y<level)===(h<level))continue
   hits.push(new V().fromBufferAttribute(points,a).lerp(new V().fromBufferAttribute(points,b),(level-y)/(h-y)))
  }
  if(hits.length!==2)continue
  const [a,b]=hits,span=a.distanceTo(b)
  if(span<22)continue
  const axis=b.clone().sub(a).normalize()
  for(let d=11;d<span-10;d+=47){
   const mid=a.clone().addScaledVector(axis,d)
   const {x,z}=mid
   if(sin(x*.13+z*.057)<-.23||siteClear(x,z)||apronDistance(x,z)<180||landingDistance(x,z)<95||deltaPort.contains(x,z))continue
   const key=Math.floor(x/1200)+','+Math.floor(z/1200)
   if(!tiles.has(key))tiles.set(key,[[],[]])
   const pile=tiles.get(key)[0]
   const radius=.72+.35*cos(z*.32)
   const rot=new T.Quaternion().setFromUnitVectors(up,axis)
   mid.y+=radius*.27
   pile.push([new T.Matrix4().compose(mid,rot,new V(radius,13+6*cos(x*.49),radius)),0xbaa88d])
   const stub=mid.clone().addScaledVector(axis,2.7*sin(z))
   stub.y+=radius*.68
   const twig=axis.clone().multiplyScalar(.77).addScaledVector(up,.49).normalize()
   pile.push([new T.Matrix4().compose(stub,new T.Quaternion().setFromUnitVectors(up,twig),new V(radius*.26,3.2,radius*.26)),0x8e795f])
  }
 }
 // Local coordinates keep the grain aligned with each trunk and branch.
 const shapes=[new T.CylinderGeometry(.79,1,1,12,3),new T.SphereGeometry(1,6,8).rotateX(PI/2)]
 const materials=shapes.map((_,plant)=>{
  const mat=new T.MeshLambertMaterial()
  mat.customProgramCacheKey=()=>plant?'kelpBlade':'tidalCedar'
  mat.onBeforeCompile=shader=>{
   shader.uniforms.grain={value:grain}
   shader.uniforms.surgeClock=weather.weatherTime
   Object.assign(shader.uniforms,washUniforms)
   shader.vertexShader=washGLSL+'uniform float surgeClock;varying vec3 localPoint;varying float waterline;varying float edgeFace;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    localPoint=position;
    edgeFace=abs(normal.y);
    ${plant?`
     float wake=passingWash(instanceMatrix[3].xz);
     transformed.y+=wake*1.44/max(.1,length(instanceMatrix[1].xyz));
     if(length(instanceMatrix[2].xyz)>3.){
      float f=position.z*.5+.5;
      float phase=instanceMatrix[3].x*.32+instanceMatrix[3].z*.22;
      float roll=phase+position.z*8.-surgeClock*1.22;
      transformed.y+=.89*sin(roll)+position.x*sin(roll*1.47);
      transformed.x*=.72+.17*sin(roll)+.1*cos(11.*position.z);
      transformed.x+=f*2.6*wake+f*1.74*sin(position.z*3.+phase-surgeClock*.81);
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
     diffuseColor.rgb*=.43+.63*fibres+.32*vein+.17*p.z;
     diffuseColor.rgb*=.63+.37*smoothstep(.04,.46,waterline);
    `:`
     float a=atan(p.z,p.x+.0001);
     float drift=.05*sin(p.y*7.+a*3.)+.017*sin(p.y*13.-a*6.);
     vec2 knot=vec2(sin(a*2.5+.7),sin(p.y*9.+.26*cos(a*3.)));
     float ring=length(knot);
     drift+=.155*knot.x*exp(-ring*ring*3.);
     vec2 st=vec2((a+drift)*.075,p.y*.048);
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
     float soaked=1.-smoothstep(.18,1.54,waterline+.21*strip.b);
     float moss=smoothstep(.56,.88,strip.g+.18*(fleck-.5))*soaked*(1.-edgeFace);
     diffuseColor.rgb=mix(wood,vec3(.086,.121,.034),.52*moss)*(1.-.66*soaked);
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
// Small shoreline features inherit the actual triangle edge, facing
// offshore along local +Z. Keep them clear of the terminal approaches.
const shoreExtras=[]
function coastalDetails(){
 const occupied=new Set()
 const streamPaint=new T.ShaderMaterial({uniforms:{...weather,grain:{value:grain}},
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 st;uniform sampler2D grain;uniform float rainfall,weatherTime,night,mistLevel;
   void main(){
    float flow=.045+rainfall*.87+mistLevel*.28;
    float down=1.-st.y;
    vec2 noise=texture2D(grain,st*vec2(.061,.023)+vec2(.0,weatherTime*.031)).rg;
    float strand=texture2D(grain,vec2(st.x*.12+.002*noise.y,st.y*.012+weatherTime*.021)).g;
    float bend=.04*sin(down*8.)+.13*(noise.g-.5);
    float width=.034+(.055+.087*down)*flow;
    float core=1.-smoothstep(.0,width,abs(st.x-.41+bend));
    float split=1.-smoothstep(.0,width*.71,abs(st.x-.53-.18*down+bend));
    float spray=exp(-12.*st.y)*(1.-smoothstep(.08,.48,abs(st.x-.5)));
    float alpha=(core+.68*split+.76*spray)*smoothstep(.16,.75,strand+.21*noise.x);
    alpha*=smoothstep(0.,.055,st.y)*(1.-smoothstep(.92,1.,st.y));
    gl_FragColor=vec4(vec3(.62,.78,.81)*(1.-.83*night),alpha*(.19+.49*flow)*(.38+.84*noise.x));
    #include <colorspace_fragment>
   }`})
 for(const [a,b] of shores){
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
  if(len<49)continue
  const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,h=(a[1]+b[1])/2
  const key=Math.floor(x/1350)+','+Math.floor(z/1350)
  if(occupied.has(key)||siteClear(x,z)||apronDistance(x,z)<260)continue
  if(haulouts.some(site=>(site.x-x)**2+(site.z-z)**2<115**2))continue
  const angle=Math.atan2(dz,-dx),sn=sin(angle),cs=cos(angle)
  const stream=h>20&&a[3]+b[3]<.8&&sin(x*.018+z*.012)>.966
  const pier=!stream&&h<17&&h>3&&porches.some(({base})=>(base.x-x)**2+(base.z-z)**2<145**2)
  if(!stream&&!pier&&!(h>13&&sin(x*.037+z*.046)>.66))continue
  if(dry(x+sn*31,z+cs*31)||dry(x+sn*12,z+cs*12))continue
  occupied.add(key)
  const yard=shipyard(),{tube,tier}=yard
  const place=(m,name)=>{
   m.position.set(x,0,z);m.rotation.y=angle;m.name=name
   m.userData.worldBounds=new T.Sphere(new V(x,h/2,z),h+70)
   m.userData.range=1550;sceneryTiles.push(m);shoreExtras.push(m);S.add(m)
  }
  if(stream){
   const ribbon=new T.PlaneGeometry(12,1,4,12),pts=ribbon.attributes.position
   for(let j=0;j<pts.count;j++){
    const f=pts.getY(j)+.5
    pts.setXYZ(j,pts.getX(j)+1.9*sin(f*5),f*(h+2),1.4+10*Math.sqrt(1-f)-4*f**14)
   }
   ribbon.computeBoundingSphere()
   place(new T.Mesh(ribbon,streamPaint),'Seasonal cascade')
  }else if(pier){
   for(let j=-6;j<21;j++){
    const f=j/21,y=(h+1.4)*(1-f)+2.4*f
    tier(y,.46,3.1,j*1.57-2,j*1.57-.47,j%3?0x92765a:0xa58c71)
    if(j%5===0)for(const side of [-1,1])tube([side*3,-1,j*1.57],[side*3,y+1.9,j*1.57],.52,0x594634)
   }
   tier(1.6,1.17,10,30,38,0x987c60)
   for(const s of [-1,1])tube([s*9,-2,36],[s*9,5,36],.62,0x594634)
   const ring=(y,k)=>[[-6,40],[-4,39],[4,39],[7,41],[4,43],[-6,43]].map(([u,v])=>[u*k,y,41+(v-41)*k])
   yard.bridge(ring(.05,.72),ring(1.7,1),0xe4dac3);yard.cap(ring(.38,.84),0x5f847d)
   for(const u of [-3,2])tier(1,.32,.51,39,43,0xb79868,0,u)
   tube([7,1.7,41],[9,3,36],.09,0xd3c6a8)
   place(yard.mesh(),'Cottage landing')
   obstacle([x+sn*16,z+cs*16],-angle,7,32)
   obstacle([x+sn*37,z+cs*37],-angle,21,14)
  }else{
   // A wind-thrown trunk, with an exposed root plate and broken limbs.
   for(let j=0;j<8;j++){
    const f=j*2.4
    tube([0,h,-1],[5*cos(f),h+4*sin(f),-3],.46,0x5d4b34)
   }
   for(let j=0;j<6;j++){
    const y=h-.5*j
    tube([j*2,y,j*4-1],[j*2+2,y-.5,j*4+3],1.45-.19*j,0x78624c)
    tube([j*2,y,j*4-1],[j*2+6*cos(j*3),y+4,j*4+1],.32,0x665140)
   }
   place(yard.mesh(),'Windfall')
  }
 }
}
if(R){tideLine();coastalDetails();coastalPlants()}

function oval(parent,color,x,y,z,w,h,d){
 let m=new T.Mesh(sphere,new T.MeshLambertMaterial({color}))
 m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}
// The first row matches the paint on the model. Index only the designated
// hull or canvas batch, never the crew, windows, navigation lamps or wake.
// Each triangle built by shipyard has three unshared vertices of one colour.
function bindLivery(body,mesh,palettes,panels=[]){
 const colors=mesh.geometry.attributes.color,probe=new T.Color()
 const groups=palettes[0].map(()=>[])
 for(let i=0;i<colors.count;i+=3){
  const slot=palettes[0].indexOf(probe.fromBufferAttribute(colors,i).getHex())
  if(slot>=0)groups[slot].push(i)
 }
 body.userData.repaint=()=>{
  const last=lastLivery.get(palettes)
  const options=palettes.filter(row=>row!==last&&row!==body.userData.livery)
  const row=options[Math.floor(Math.random()*options.length)]
  lastLivery.set(palettes,row)
  body.userData.livery=row
  groups.forEach((indices,k)=>{
   const {r,g,b}=probe.setHex(row[k])
   for(const i of indices)for(let j=i;j<i+3;j++)colors.setXYZ(j,r,g,b)
  })
  colors.needsUpdate=true
  for(const panel of panels)panel.material.color.setHex(row[0])
 }
 body.userData.repaint()
}
const lastLivery=new Map()
const liveries={
 plane:[[0xef5620],[0x1762a1],[0xc72d30],[0x087a74],[0xf0ad22],[0x763c46]],
 kayak:[[0xfa7921],[0xe4382e],[0xf5c02a],[0x21acca],[0x95bf38],[0xc93872]],
 // Paired reef stripes on an ivory sail, matched to the coachroof.
 sail:[[0x24757a,0xffbe57],[0xa83735,0xed9850],[0x224c86,0x79bbc6],[0x256449,0xe2be75],[0x763854,0xdb8c84]],
 motor:[[0x075892,0xe35629],[0x263c53,0xd2ad68],[0x2b787a,0xf0d4a3],[0x993f35,0xefe0bb],[0x89b6c4,0x214868]],
 fishing:[[0x13726b],[0x934033],[0x205185],[0x29483b],[0xb87723]],
 schooner:[[0xffefca,0xf4deb6,0xbe5533,0x122d39],[0xf5edda,0xe2d5bb,0x9e4c34,0x20483d],
  [0xc47650,0xb36243,0xf1d1a2,0x1e3345],[0xfff6dc,0xf4e7c7,0xcb9159,0x642f33]]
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
 // Pontoon steps, mooring eyes, chines, flap gaps and cockpit seals.
 for(const s of [-1,1]){
  const x=1.43*s
  for(const z of [-2.42,1.43])deckHardware(fittings,x,-1.91,z,.115)
  fittings.tube([x,-2.56,-3.31],[x,-2.64,1.58],.049,steel)
  for(const z of [-1.57,1])fittings.tube([x,-1.92,z],[s*1.88,-1.46,z],.042,steel)
  fittings.tube([s*1.88,-1.46,-1.57],[s*1.88,-1.46,1],.06,navy)
  fittings.tube([s*2,1.038,.14],[s*6.62,1.038,.14],.021,steel,4)
  for(let j=0;j<9;j++)fittings.tube([s*1.03,-.18,-1.72+j*.29],[s*1.06,-.18,-1.72+j*.29],.026,steel,4)
  fittings.tube([s*.07,.21,-2.19],[s*.07,.99,-1.94],.036,white)
 }
 const stripes=fittings.mesh()
 body.add(stripes)
 bindLivery(body,stripes,liveries.plane,body.children.filter(child=>child.material.color.getHex()===orange))
 const prop=part(0,0,-4.61,.14,3.5,.1,navy)
 oval(body,white,0,0,-4.64,.28,.28,.34)
 body.scale.setScalar(5.6);body.visible=false;S.add(body)
 const blur=airframe(body)
 // The floatplane crosses above the densest part of the fog.
 body.children.forEach(m=>{
  m.material.transparent=true
  m.material.onBeforeCompile=shader=>{
   shader.uniforms.mistLevel=weather.mistLevel
   shader.fragmentShader='uniform float mistLevel;\n'+shader.fragmentShader.replace('#include <fog_fragment>',
    T.ShaderChunk.fog_fragment.replaceAll('vFogDepth','(vFogDepth*(1.-.69*mistLevel))'))
  }
 })
 return {body,prop,blur,side:1,kind:'Seaplane'}
}
const plane=R?floatplane():null,guard=R?rescueFlight():null
let flight=plane
function flyBy(start=false){
 let f=flight
 if(secured&&!f.body.visible)return
 if(!f.body.visible){
  if(!start||intro)return
  // Keep the crossing point in front of the ferry through acceleration.
  let range=640+Math.random()*180+max(12,speed)*metresPerKnotSecond*5.8
  let u=x+sin(yaw)*range,v=z-cos(yaw)*range
  f.altitude=145
  for(let offset=-520;offset<=520;offset+=65){
   if(dry(u+offset*cos(yaw),v+offset*sin(yaw))){f.altitude=258;break}
  }
  if(f===plane)f.body.userData.repaint()
  f.side*=-1
  f.heading=yaw+f.side*PI/2
  f.x=u;f.z=v;f.mid=t+6;f.body.visible=true
 }
 let dt=t-f.mid,d=dt*128
 if(dt>10){f.body.visible=false;return}
 let rise=max(0,abs(d)-360)
 f.body.position.set(f.x+d*sin(f.heading),f.altitude+rise*rise*.00032,f.z-d*cos(f.heading))
 f.body.rotation.set(Math.atan(.00064*rise*Math.sign(d)),-f.heading,(f.blur?.24:.07)*sin(dt*.8),'YXZ')
 let opacity=smooth(-6,-4.6,dt)*(1-smooth(8,10,dt))
 for(let m of f.body.children)m.material.opacity=opacity*(f.blur&&m===f.prop?.22:1)
 if(f.blur)f.blur.rotation.z=t*19
 f.prop.rotation.z=t*29
 if(f.tail)f.tail.rotation.z=t*37
}
// Four gulls, one eagle over water and one inland.
const birds=R?Array.from({length:6},(_,i)=>({
 ...seabird(i===2||i===5),inland:i===5
})):[]
if(R)eagleCatch(birds[2])
// Three gulls circle above the breakwater during the welcome screen.
// Use the existing gulls. Starting a voyage resets their normal routes.
function harbourGulls(){
 const portrait=1-smooth(.43,1.4,C.aspect)
 const [a,b]=bayPoint(545+portrait*235,-490-portrait*185),[u,v]=bayPoint(-35,100)
 const range=Math.hypot(u-a,v-b),dx=(u-a)/range,dz=(v-b)/range
 const time=t*(reduceMotion.matches?.42:1)
 for(const b of birds)b.body.visible=false
 for(let j=0;j<3;j++){
  const gull=birds[j===2?3:j],{body,wings}=gull
  const phase=time*(j===2?-.214:.255-.023*j)+[.28,-.39,2.32][j]
  const side=sin(phase)*(127+14*j)-25+22*j
  const along=range*(.34+.049*j)+64*cos(phase)
  const cross=cos(phase)*(127+14*j),forward=-64*sin(phase)
  const turn=Math.atan2(dx*forward-dz*cross,-dz*forward-dx*cross)+(j===2?PI:0)
  const height=69+13*j+15*sin(phase*2+j)+.012*range
  body.position.set(a+dx*along-dz*side,height,b+dz*along+dx*side)
  body.rotation.set(.09*cos(phase*2+j),-turn,(j===2?-1:1)*(.17+.23*sin(phase)**2),'YXZ')
  const effort=smooth(-.16,.57,sin(time*1.19+j*2.6))
  wings[1].rotation.z=-(wings[0].rotation.z=.086+.49*effort*sin(time*8.6+3*j))
  body.visible=true
  gull.born=-2;gull.a=body.position.x;gull.c=body.position.z
 }
}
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
  Object.assign(b,{a,c,radius,height,born:t,escape:null,gather:null,retry:0})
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
    float sizeRatio=length(modelMatrix[0].xyz)/2.35;
    vec3 center=source+sizeRatio*vec3(flow.y*width,height,flow.z*width);
    center.xz+=drift*a*a/(1.+a)*mix(1.,.23,drop);
    vec4 eye=viewMatrix*vec4(center,1.);
    depth=length(eye.xyz);
    float size=mix((.77+shape.z*1.82)*(1.+a*3.75),.075+shape.z*.24,drop);
    eye.xy+=position.xy*size*sizeRatio*vec2(1.,mix(1.31,1.7,drop));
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
function animal(kind,smaller=false,pale=false){
 if(kind==='orca')return killerWhale(smaller,pale)
 const body=marineMammal(kind)
 S.add(body);return body
}
// Drive both views from the same stroke. Phase zero is the top of a
// dolphin leap. The smaller swimming stroke continues between breaches.
function swimStroke(entry,phase,age,breaching,fluke=0){
 const flex=entry.body.userData.flex
 if(entry.kind==='dolphin'){
  const arch=cos(phase)
  flex.set(.30*arch,.40*cos(phase-.63),.46*cos(phase-1.48))
  return
 }
 const whale=entry.kind==='whale'
 const skin=entry.body.userData,roll=sin(entry.body.rotation.z)
 const a=phase+skin.rakeSeed*PI*2
 if(whale){
  const inhale=max(0,cos(phase))**5
  skin.gesture.set(0,.13*sin(a)-.08*roll,-.1*sin(a-.91)+.06*roll,.19*inhale)
 }else{
  skin.gesture.set(.061*roll+.018*sin(a),0,0,0)
  skin.curl.set(.055*sin(a-.83),.062*roll+.044*cos(a))
 }
 const stroke=whale?.085:.13
 flex.set(stroke*.44*cos(phase),stroke*cos(phase-.76),stroke*1.56*cos(phase-1.7))
 if(breaching){
  const power=whale?.78:1
  // Push down at launch, arch at the crest, then lift the trailing tail.
  const bend=lag=>smooth(3.73+lag,4.94+lag,age)-1.86*smooth(5.06+lag,6.17+lag,age)+.86*smooth(6.17+lag,7.1+lag,age)
  flex.x+=.28*power*bend(0)
  flex.y+=.40*power*bend(.18)
  flex.z+=.49*power*bend(.36)
 }
 if(whale){
  const lift=breaching?smooth(3.85,4.93,age)-smooth(5.36,6.82,age):0
  // The tips trail the stock, then cup and twist as the whale rolls.
  entry.body.userData.curl.set(.06*sin(phase-2)+lift*.49+.2*fluke,lift*.29*cos((age-4.8)*2.2))
  flex.z+=lift*.27
 }
 flex.z-=.24*fluke
}
// Share launch, rotation and first water contact between sailing and
// the viewfinder. The whale falls on its flank, the orca dives nose first.
const breachLaunch=4.03,breachImpact=6.15
function breachPose(entry,age,portrait=false){
 if(age<3.2||age>(entry.kind==='orca'?9:8))return
 const {body,kind,heading}=entry,whale=kind==='whale'
 const style=body.userData.rakeSeed??.5
 const rollSide=style<.5?-1:1
 const partial=whale&&style<.29
 const lift=smooth(3.76,4.42,age),fall=smooth(5.89,6.76,age)
 const flight=lift*(1-fall)
 const parabola=max(0,1-((age-5.22)/1.39)**2)
 const dip=smooth(3.2,3.94,age)*(1-lift)
 // Let the orca right itself below the surface before the next breath.
 const plunge=smooth(6.12,6.79,age)*(1-(whale?smooth(6.79,8,age):smooth(7.68,8.96,age)))
 body.position.y+=((entry.energy??1)*parabola*flight*(partial?20:whale?29:18)-dip*5-plunge*(whale?14:16))*(entry.calf?.58:1)
 const pitch=smooth(3.63,4.48,age)*(1-smooth(6.38,whale?7.39:7.29,age))
 body.rotation.x+=pitch*((whale?1.23:1.07)-(whale?1.53:1.99)*smooth(4.69,6.31,age))
 const roll=smooth(4.33,6.1,age)*(1-smooth(6.34,whale?7.86:7.18,age))
 body.rotation.z+=rollSide*roll*(partial?.84:whale?1.18+.68*style:.49+.48*style)*(entry.energy??1)
 if(portrait){
  // Travel through the jump while the camera holds the surrounding pod.
  const along=whale?24*(smooth(3.42,6.85,age)-.46*smooth(3.2,4.3,age)-.54*smooth(6.85,8,age)):
    14*(smooth(3.88,6.94,age)-smooth(7.06,7.85,age))
  body.position.x+=sin(heading)*along
  body.position.z-=cos(heading)*along
 }
}
// A curious whale hangs upright, turns its head and sinks tail first.
function spyPose(body,amount,age){
 if(!amount)return
 body.rotation.x+=amount*1.34
 body.rotation.y+=amount*.42*sin(age*2.13)
 body.rotation.z+=amount*.16*sin(age*1.58)
 body.position.y+=amount*2.6
}
function dolphinBank(body,height){
 const seed=body.userData.rakeSeed
 body.rotation.z+=(seed<.5?-1:1)*(.18+.8*abs(seed-.5))*height*height
}
let pod=[],wildlifeShoulder=0,bubbleNet
// Ease the portrait chase camera sideways to keep a surfacing pod in
// frame. The helm, course, manual views and docking remain independent.
function framePod(dt){
 let target=0
 if(mode===0&&!customView()&&C.aspect<.85&&leg<goal&&!highlight?.danger&&pod.length){
  let p=pod[Math.floor(pod.length/2)],dx=p.body.position.x-x,dz=p.body.position.z-z
  let forward=dx*sin(yaw)-dz*cos(yaw),across=dx*cos(yaw)+dz*sin(yaw)
  if(forward>110&&!p.dove&&t-p.start<(p.running?runSeconds-2:11)&&abs(across)<450)
   target=max(-98,min(67,-across*.54-15))*smooth(110,320,forward)
 }
 wildlifeShoulder+=(target-wildlifeShoulder)*(1-Math.exp(-dt*(target?1.7:.95)))
}
// Spread the wash along each animal's flank. The foam remains on the
// surface after the last droplets have fallen. A negative age is the
// quiet waterline while the whale is breathing between breaches.
function surfaceWash(age){
 const geo=new T.PlaneGeometry(110,126,10,12).rotateX(-PI/2)
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{...weather,...seaUniforms,grain:{value:grain},age,strength:{value:1}},
  vertexShader:swellShader+`varying vec2 local;
   void main(){
    local=position.xz;
    vec4 world=modelMatrix*vec4(position,1.);
    world.y+=surfaceAt(world.xz).z;
    gl_Position=projectionMatrix*viewMatrix*world;
   }`,
  fragmentShader:`uniform sampler2D grain;
   uniform float age,strength,weatherTime,night,dusk,rainfall,density;
   varying vec2 local;
   void main(){
    if(cameraPosition.y<0.)discard;
    float f=max(0.,age),front=1.-(1.-f)*(1.-f);
    vec2 p=local;
    vec2 uv=p/(1.+.76*front);
    vec2 swirl=texture2D(grain,uv/1240.+weatherTime*vec2(.0007,-.0012)).rg-.5;
    vec3 mid=texture2D(grain,(uv+swirl*3.)/410.+weatherTime*.0018).rgb;
    vec2 froth=texture2D(grain,(uv+mid.rg*.92)/114.-weatherTime*.003).gb;
    p+=swirl*(4.+8.*front)+(mid.rg-.5)*1.85;
    float lace=smoothstep(.21,.78,.49*mid.g+.36*froth.x+.15*froth.y+.27*swirl.x);
    vec2 patchNoise=texture2D(grain,uv/2450.-weatherTime*.00042).bg;
    p+=vec2(6.,11.)*(patchNoise-.5)*front;
    float edge=length(p/vec2(9.+21.*front,26.+16.*front));
    float weight;
    if(age<0.){
     // Two low spreading ripples at the flank, offset in time.
     float phase=fract(weatherTime*.58-edge*.48+.08*swirl.y);
     float wave=smoothstep(.69,.88,phase)*(1.-smoothstep(.88,1.,phase));
     float side=abs(p.x)-8.*sqrt(max(0.,1.-p.y*p.y/990.));
     weight=(1.-smoothstep(.2,3.8,abs(side)))*(1.-smoothstep(20.,34.,abs(p.y)));
     weight*=.53*smoothstep(.12,.71,mid.b+swirl.g);
     // A narrow bow curl sweeps back into two broken, widening shoulders.
     float along=clamp((p.y+22.)/47.,0.,1.);
     float curl=abs(p.x)-sqrt(along)*(8.+6.*along);
     float crest=1.-smoothstep(.16,1.35+along,abs(curl));
     weight+=crest*.34*smoothstep(0.,.18,along)*(1.-smoothstep(.48,1.,along))*smoothstep(.19,.66,mid.b);
     weight+=wave*.29*smoothstep(.76,1.1,edge)*(1.-smoothstep(1.1,1.92,edge));
    }else{
     float rim=1.-smoothstep(.05,.41,abs(edge-1.));
     float churn=1.-smoothstep(.38,1.22,edge);
     float gaps=smoothstep(.23,.72,.45*patchNoise.x+.33*mid.g+.22*patchNoise.y);
     weight=(.53*rim+.69*churn)*(.14+gaps)*smoothstep(0.,.085,f)*(1.-smoothstep(.16,1.,f));
    }
    vec3 tint=mix(vec3(.69,.83,.84),vec3(.92,.81,.72),dusk);
    tint*=1.-.62*night-.17*rainfall;
    float fog=gl_FragCoord.z/gl_FragCoord.w*density;
    gl_FragColor=vec4(tint*(.76+.24*froth.y),strength*weight*(.12+.78*lace)*exp(-fog*fog));
   }`
 })
 const wash=new T.Mesh(geo,mat)
 wash.renderOrder=-1
 return wash
}
function breachSpray(kind){
 const points=[],motion=[]
 let seed=kind==='whale'?381:kind==='orca'?728:153
 const noise=()=> (seed=seed*16807%2147483647)/2147483647
 // Uneven fans of spray break away in sequence on both sides.
 const fans=kind==='impact'?38:kind==='whale'?32:kind==='orca'?22:12
 for(let i=0;i<fans;i++){
  const side=i%2?1:-1,z=(noise()-.5)*45
  const height=(3+noise()**2*19)*(1-abs(z)/50),drift=6+noise()*15
  const delay=(noise()*.115+.003*(z+23))*(kind==='whale' ? .52 : kind==='Bald eagle' ? .32 : 1)
  for(let j=0;j<72;j++){
   const lift=height*(.21+noise()**2)*(kind==='whale' ? 1.26 : 1)
   // Vent along the contact edge and out past both bow shoulders.
   const origin=kind==='impact'?8+noise()*8:5+noise()*4
   points.push(side*origin,z+noise()*6-3,delay+noise()*.08)
   motion.push(lift,side*drift*(.54+.67*noise()),noise()*10-5)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('motion',new T.Float32BufferAttribute(motion,3))
 const age={value:0}
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{...weather,...seaUniforms,age,spraySize:{value:1},plume:{value:kind==='whale'?1.55:kind==='Bald eagle'?2.45:1}},
  vertexShader:swellShader+`attribute vec3 motion;uniform float age,spraySize,night,density,plume;
   varying float alpha;
   void main(){
    float flight=(age-position.z)/(.105+.086*sqrt(motion.x));
    float f=clamp(flight,0.,1.);
    vec3 p=vec3(position.x+motion.y*f,4.*f*(1.-f)*motion.x,position.y+motion.z*f);
    vec4 world=modelMatrix*vec4(p,1.);
    world.y+=surfaceAt(world.xz).z;
    vec4 eye=viewMatrix*world;
    alpha=smoothstep(0.,.12,f)*(1.-smoothstep(.56,1.,f))*(1.-.7*night);
    alpha*=exp(-density*density*dot(eye.xyz,eye.xyz));
    // Broad, translucent spindrift between the sharper drops.
    float mist=step(.70,fract(motion.z*17.3));
    alpha*=mix(.74,.081*plume,mist);
    float size=mix(.44+1.1*(1.-f),4.+4.*f,mist);
    gl_PointSize=clamp(plume*spraySize*size*355./max(1.,-eye.z),1.,34.);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`varying float alpha;uniform float dusk;
   void main(){
    if(cameraPosition.y<0.)discard;
    vec2 q=(gl_PointCoord-.5)*vec2(1.24,1.);
    float soft=1.-smoothstep(.0,.5,length(q));
    float glimmer=pow(max(0.,1.-length(q-vec2(-.09,.12))*4.),3.);
    gl_FragColor=vec4(mix(vec3(.8,.92,.96),vec3(1.,.86,.64),dusk)+glimmer*.51,(.63*soft+.28*glimmer)*alpha);
   }`
 })
 const spray=new T.Points(geo,mat)
 spray.add(surfaceWash(kind==='impact'?{value:0}:age))
 spray.frustumCulled=false;spray.visible=false;S.add(spray)
 return spray
}
function disposeSpray(spray){
 S.remove(spray)
 spray.traverse(o=>{o.geometry.dispose();o.material.dispose()})
}
// Keep contact ripples level even if a swimmer rolls or pitches. Drive
// the effect from actual immersion, including during a viewfinder pose.
function waterline(entry,object,kind,angle,phase){
 if(!object.visible||!object.parent?.visible){
  if(entry.wash)entry.wash.visible=false
  return
 }
 if(!entry.wash){
  entry.wash=surfaceWash({value:-1})
  const span=kind==='whale' ? (entry.calf?.58:1) : kind==='orca' ? .66 : kind==='dolphin' ? .48 : kind==='Sea otter' ? .32 : .4
  entry.wash.scale.set(span,1,span)
  S.add(entry.wash)
 }
 const wash=entry.wash
 object.getWorldPosition(wash.position)
 const otter=kind==='Sea otter',h=wash.position.y/wash.scale.x
 const strength=otter ? .76+.14*sin(phase*2) : smooth(-15,-5,h)*(1-smooth(1,7,h))
 wash.visible=strength>.001
 wash.position.y=.34
 wash.rotation.y=angle+(otter?PI/2:0)
 wash.material.uniforms.strength.value=strength
}
// A hunt stays inside a 100 m radius. Use the same path for the helm,
 // collision forecast and live photo, including the tangent on each dive.
function huntPose(entry,age){
 const angle=entry.orbit+.52*age,cycle=1.24*age+entry.orbit
 const dip=(.5+.5*cos(cycle))**3
 const radius=entry.radius-19*dip,dr=35.34*(.5+.5*cos(cycle))**2*sin(cycle)
 const sn=sin(angle),cs=cos(angle)
 return {x:entry.u+radius*sn,z:entry.v+radius*cs,
  heading:Math.atan2(dr*sn+.52*radius*cs,.52*radius*sn-dr*cs),
  y:-1.8+1.75*sin(cycle)-14*dip,pitch:.34*sin(cycle),bank:.14+.17*dip}
}
// A run is a fixed pass across the bow. Test every shoreline segment
// against the full formation corridor once, before creating any meshes.
const runSeconds=31
function clearRun(u,v,vx,vz){
 const dx=vx*runSeconds,dz=vz*runSeconds,length=Math.hypot(dx,dz)
 const sn=dx/length,cs=dz/length,margin=115
 if(dry(u,v)||dry(u+dx,v+dz))return false
 const left=min(u,u+dx)-margin,right=max(u,u+dx)+margin
 const top=min(v,v+dz)-margin,bottom=max(v,v+dz)+margin
 for(let k=0;k<coast.length;k++){
  const [l,a,r,b]=bounds[k]
  if(l>right||r<left||a>bottom||b<top)continue
  const poly=coast[k]
  let last=poly.at(-1),x0=last[0]-u,z0=last[1]-v
  let along=x0*sn+z0*cs,across=x0*cs-z0*sn
  for(const pt of poly){
   const x1=pt[0]-u,z1=pt[1]-v,d=x1*sn+z1*cs,w=x1*cs-z1*sn
   if(max(along,d)>=-margin&&min(along,d)<=length+margin&&
      max(across,w)>=-margin&&min(across,w)<=margin)return false
   along=d;across=w
  }
 }
 for(const {point:[a,b],w,h} of obstacles){
  const f=max(0,min(length,(a-u)*sn+(b-v)*cs))
  if(Math.hypot(a-u-sn*f,b-v-cs*f)<margin+Math.hypot(w,h))return false
 }
 for(const ship of traffic){
  for(let s=0;s<=runSeconds;s+=.75){
   const p=courseAt(ship,ship.waiting?0:s*(ship.rate??1))
   if(Math.hypot(p.x-u-vx*s,p.z-v-vz*s)<ship.length+180)return false
  }
 }
 return true
}
function startOrcaRun(){
 if(speed<10)return false
 const side=Math.random()<.5?1:-1,sn=sin(yaw),cs=cos(yaw)
 for(let i=0;i<6;i++){
  const sign=i%2?side:-side,span=430-55*Math.floor(i/2)
  const ahead=920+Math.random()*170
  const u=x+ahead*sn-sign*span*cs,v=z-ahead*cs-sign*span*sn
  const forward=min(147,speed*metresPerKnotSecond-12),across=sign*2*span/runSeconds
  const vx=sn*forward+cs*across,vz=-cs*forward+sn*across
  if(!clearRun(u,v,vx,vz))continue
  const heading=Math.atan2(vx,-vz),count=Math.random()<.5?4:5
  for(let j=0;j<count;j++){
   const offset=sign*(j-(count-1)*.5)*34,lag=abs(offset)*.82+rand()*12
   const body=animal('orca',j!==Math.floor(count/2))
   pod.push({body,kind:'orca',running:true,heading,start:t,orbit:2*PI*j/count,
    u:u+offset*cos(heading)-lag*sin(heading),v:v+offset*sin(heading)+lag*cos(heading),
    vx,vz,length:24,width:9,splash:breachSpray('orca')})
  }
  rememberSpot('orca',u+vx*15,v+vz*15)
  return true
 }
 return false
}
function rememberSpot(kind,u,v){
 if(!plan||plan.spots.length>=24)return
 plan.spots.push([kind,Math.round(u),Math.round(v)])
 rememberPassage()
}
// Stagger the rolls so dorsal fins remain visible throughout the pass.
function runStroke(entry,age){
 const phase=age*2.18+entry.orbit
 const body=entry.body
 body.position.y=-3.7+5.1*sin(phase)
 body.rotation.set(.32*cos(phase),-entry.heading,.09*sin(phase-.6),'YXZ')
 swimStroke(entry,phase,age,false)
 return (phase+2*PI-2.33)%(2*PI)/2.18
}
function feedingGround(u,v){
 return awayFromTerminals(u,v,1800)
}
function surface(kind,crossing=false,featured=false){
 const dolphins=kind==='dolphin',whale=kind==='whale'
 const roll=Math.random()
 // Large groups and calves never form a scheduled obstacle.
 const special=!crossing&&!plan?.used?plan?.special:null
 const lesson=whale&&special==='lesson',twins=kind==='orca'&&special==='twins'
 // Try the outer bow wave before falling back to an ordinary pass.
 let ride=!featured&&dolphins&&plan?.bow&&speed>=8&&speed<=23&&abs(turn)<.11&&weather.rainfall.value<.5
 const pair=whale&&!crossing&&(lesson||roll<.43)
 const hunt=!featured&&kind==='orca'&&!twins&&!crossing&&!!frenzy&&Math.random()<.42
 let count=ride||twins?2:whale?(pair?2:1):dolphins?(roll<.32?8+Math.floor(Math.random()*5):3+Math.floor(Math.random()*3)):
  crossing?2:roll<.34?5+Math.floor(Math.random()*3):roll<.63||hunt?4:2
 if(featured)count=whale?(pair?2:1):dolphins?4:twins?2:3
 const large=count>4,margin=ride?135:hunt?238:large?212:pair||count===4?183:dolphins?174:136
 const firstSide=Math.random()<.5?-1:1
 for(let n=0;n<18;n++){
  if(n===8)ride=false
  // Most pods travel parallel to the ferry, outside its projected lane.
  // Only an intentional crossing should call for an evasive manoeuvre.
  let side=n%2?firstSide:-firstSide
  let a=crossing?yaw+(rand()-.5)*.1:yaw
  let forward=max(0,speed)
  let d=crossing?max(510+forward*33,forward*forward*1.04+forward*23):(n<10?610+forward*48:520+forward*30)+Math.random()*160
  // Keep the group in portrait chase view while leaving a clear lane.
  // A compact pod travelling alongside is visible even at low power.
  // In fog keep the first surfacing within photographic range.
  if(featured)d=(weather.mistLevel.value>.5?470:620)+forward*(n<10?46:36)+rand()*95
  if(ride)d=halfLength+95+forward*metresPerKnotSecond*6
  let offset=ride?side*167:crossing?0:side*(margin+10+rand()*108)
  let u=x+sin(a)*d+cos(a)*offset,v=z-cos(a)*d+sin(a)*offset
  if(hunt&&!feedingGround(u,v))continue
  let heading=crossing?a+side*PI/2:a
  if(!crossing&&!ride){
   // Discard placements that would be on the inside of an upcoming bend.
   let conflict=false
   if(mission)for(let i=leg;i<=min(goal,leg+2);i++){
    let [ax,az]=i===leg?[x,z]:route[i-1],[bx,bz]=route[i]
    let dx=bx-ax,dz=bz-az
    for(let j of [-240,0,320]){
     let px=u+j*sin(a)-ax,pz=v-j*cos(a)-az
     let f=max(0,min(1,(dx*px+dz*pz)/(dx*dx+dz*dz||1)))
     if(Math.hypot(px-f*dx,pz-f*dz)<margin)conflict=true
    }
   }
   if(conflict)continue
  }
  const swimSpeed=ride?forward*metresPerKnotSecond:dolphins?30+Math.random()*5:35+Math.random()*6
  let clear=true
  for(let j=ride?-6*swimSpeed:hunt?-108:-360;j<=(ride?8*swimSpeed:hunt?108:408)&&clear;j+=24)for(let k of [-100,-50,0,50,100]){
   let px=u+j*sin(heading)+k*cos(heading),pz=v-j*cos(heading)+k*sin(heading)
   if(dry(px,pz)||hitsPier(px,pz,heading))clear=false
  }
  if(ride&&clear){
   for(let j=-6*swimSpeed;j<=8*swimSpeed&&clear;j+=32){
    const reach=d+j
    for(const lane of [40,80,270]){
     const px=x+reach*sin(a)+side*lane*cos(a),pz=z-reach*cos(a)+side*lane*sin(a)
     if(dry(px,pz)||hitsPier(px,pz,a)){clear=false;break}
    }
   }
  }
  if(!clear||traffic.some(s=>Math.hypot(s.body.position.x-u,s.body.position.z-v)<(dolphins?200:330)))continue
  // Prefer a fresh stretch of water, but retain the last few safe
  // placements in narrow channels where the choices are limited.
  if(n<13&&recent.some(p=>p.spots.some(([k,a,b])=>k===kind&&(a-u)**2+(b-v)**2<720**2)))continue
  if(n>=13&&t<pacing.due+4&&recent[0]?.spots.some(([k,a,b])=>k===kind&&(a-u)**2+(b-v)**2<560**2))continue
  rememberSpot(kind,u,v)
  if(hunt){
   frenzy.start=t;frenzy.body.position.set(u,0,v)
  }
  if(ride)plan.bow=false
  if(twins||lesson)plan.used=true
  const pale=kind==='orca'&&plan?.pale&&!hunt
  if(pale)plan.pale=false
  const feeding=!featured&&whale&&!pair&&!crossing&&feedingGround(u,v)&&Math.random()<.29
  if(feeding){
   bubbleNet??=makeBubbleNet()
   bubbleNet.group.position.set(u,0,v)
  }
  const columns=large?Math.ceil(count/Math.ceil(count/(dolphins?4:3))):count
  for(let i=0;i<count;i++){
   const body=animal(kind,i>0,pale&&i===0),calf=pair&&i===1
   const energy=.79+.24*Math.random(),echo=i===1&&(twins||lesson)
   if(dolphins)body.scale.multiplyScalar(i&&Math.random()<.25 ? .8 : .94+.06*Math.random())
   const row=Math.floor(i/columns),width=min(columns,count-row*columns)
   const index=i%columns-(width-1)/2
   const pace=feeding?0:swimSpeed
   // Offset rows along the direction of travel. Compensate for staggered
   // surfacing so a late swimmer stays alongside its neighbours.
   const replyLag=twins&&i===1?1.55+.86*Math.random():0
   const delay=hunt?0:twins?replyLag:lesson?i*1.5:pair?i*.82:large?i*.37%1.57:i*(dolphins?.29:.11)
   let across=index*(dolphins?44:36),along=dolphins?-side*index*31:0
   if(large){
    // Stagger the lanes so following dolphins stay visible from astern.
    across+=(row%2?1:-1)*(dolphins?11:6)
    along=((Math.ceil(count/columns)-1)*.5-row)*(dolphins?102:72)-side*index*(dolphins?21:12)+rand()*8
   }
   if(dolphins&&!ride){
    across+=(rand()-.5)*8
    along+=(rand()-.5)*18
   }
   if(pair){
    across=(calf?-1:1)*side*23
    along=calf?-18:18
    if(calf)body.scale.multiplyScalar(.58)
   }
   if(hunt)across=along=0
   along+=pace*delay
   const length=whale?(calf?24:42):kind==='orca'?24:23
   pod.push({body,kind,featured,heading,start:t+delay,u:u+across*cos(heading)+along*sin(heading),v:v+across*sin(heading)-along*cos(heading),
    vx:pace*sin(heading),vz:-pace*cos(heading),length,width:length*.36,
    pair,calf,energy,echo,replyLag,ride,side,net:feeding?bubbleNet:null,circling:hunt,orbit:2*PI*i/count,radius:62+9*(i%2),lead:i===0,
    breach:feeding||echo||!hunt&&!crossing&&!dolphins&&i===0&&(featured||twins||lesson||Math.random()<.7),
    splash:dolphins||echo||(!hunt&&!crossing&&i===0)?breachSpray(kind):null})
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
 build((x,y,z,w,h,d,color,roll=0,pitch=0,yaw=0)=>{
  let m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll))
  parts.push([m.scale(new V(w,h,d)).setPosition(x,y,z),new T.Color(color)])
 },()=>parts.length)
 let mesh=new T.InstancedMesh(detailShape,detailPaint,parts.length)
 parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
 return mesh
}
function paddleStroke(paddle,clock,i){
 const phase=clock*3+i*.4
 paddle.rotation.set(0,.31*cos(phase),.55*sin(phase))
}
// Standing paddler. The paddle, hands and elbows share the same moving
// grip positions so the blade stays connected through the recovery.
// Rounded flotation panels, with a cutaway at each shoulder,
 // reuse the kayak hull batch or the boarder's moving torso.
function flotationVest(kit,y,z,k,colour){
 const width=k*.88,thickness=k*.74
 for(const side of [-1,1]){
  let prev
  for(const [h,w,depth] of [[-1.21,1.03,.81],[-1.07,1.18,1],[.22,1.25,1.035],[.74,1.16,.896],[1.34,.89,.66]]){
   const edge=max(.067,(h-.63)*.535)
   const ring=[[edge,-depth+.13],[edge+.11,-depth],[w-.217,-depth+.045],[w,-depth+.32],[w,.52],[w-.2,.85],[edge,.87]].map(([u,v])=>[side*width*u,y+k*h,z+thickness*v])
   if(prev)kit.bridge(prev,ring,colour)
   else kit.cap(ring,colour)
   prev=ring
  }
  kit.cap(prev,colour)
  kit.tube([side*width*.35,y+k*.515,z-thickness*.968],[side*width*.946,y+k*.515,z-thickness*.92],.072*k,white,5)
  kit.tube([side*width*.059,y-k*.923,z-thickness*.934],[side*width*.059,y+k*.692,z-thickness*.813],.046*k,navy,5)
 }
}
function paddlerHead(parent,skin,hair,y,z,k,style){
 fittedHead(parent,skin,hair,style===0?1:-1,0,y,z,k,add=>{
  add(0,.161,.34,.877,.936,.82,hair)
  if(style===0){
   add(0,.671,.04,.968,.59,1.093,navy)
   add(0,.582,-.85,.82,.074,.698,navy)
   add(0,.786,-.94,.156,.124,.042,white)
  }else if(style===1){
   add(0,.63,.07,.84,.58,.928,hair)
   add(0,.624,.976,.48,.49,.534,hair)
  }else{
   add(0,.78,0,.924,.617,1.01,0xf7dfb4)
   add(0,.586,0,.946,.146,1.03,navy)
   add(0,.49,0,1.439,.082,1.49,0xf7dfb4)
  }
 })
}
function paddleboard(style=0){
 const body=new T.Group(),{triangle,tube,mesh}=shipyard()
 let last
 for(const [z,w,y] of [[-12,.05,1],[-10,1.46,.52],[-7,2.33,.33],[-2,2.62,.29],[4,2.52,.29],[9,2.05,.37],[11,1.58,.49],[11.1,.04,.5]]){
  const ring=[[-w,y-.51,z],[0,y-.85,z],[w,y-.51,z],[w,y+.29,z],[w*.8,y+.49,z],[-w*.8,y+.49,z],[-w,y+.29,z]]
  if(last){
   for(let j=0;j<7;j++){
    const k=(j+1)%7,color=j===4?(z<=-7||z>9?white:0x205065):j<2?white:0xfa7921
    triangle(last[j],ring[j],last[k],color);triangle(last[k],ring[j],ring[k],color)
   }
  }
  last=ring
 }
 for(const side of [-1,1]){
  tube([side*1.62,.85,-6],[-side*1.4,.96,-3.5],.071,white)
  tube([side*1.65,.88,6.7],[side*1.46,.95,9.5],.13,0xffbc55)
 }
 tube([.85,1.42,.6],[1.62,.88,4],.085,rubber)
 tube([1.62,.88,4],[0,.97,9.8],.085,rubber)
 for(const s of [-1,1]){
  for(const z of [-6,-3.5,6.7,9.5])tube([s*1.52,.78,z],[s*1.52,1,z],.21,rubber)
  for(let i=0;i<8;i++)tube([s*.22,.81,1.5+i*.36],[s*1.54,.81,1.72+i*.36],.049,0x629499,4)
 }
 const board=mesh()
 bindLivery(body,board,liveries.kayak);body.add(board)
 const skin=0xc88657,vest=0xff682a,shirt=0x167d86
 const legs=figure(add=>{
  for(const s of [-1,1]){
   add(s*.84,1,s*.56-.23,.47,.26,.86,rubber)
   add(s*.84,.83,s*.56-.23,.491,.11,.89,0x213739)
   add(s*.81,1.34,s*.56-.11,.41,.16,.42,shirt)
   add(s*.81,2.24,s*.56-.23,.42,1.25,.45,navy,0,-.18)
   add(s*.69,4,s*.48-.18,.56,1.17,.6,navy,s*.1,.22)
  }
  add(0,4.7,0,1.14,.88,.9,navy)
  add(0,1.43,-4.76,1.19,.68,1.04,0xffb328)
  add(0,1.91,-4.76,1,.27,.8,rubber)
 })
 const torso=figure(add=>{
  add(0,1.55,0,1,1.705,.59,shirt)
  for(const side of [-1,1]){

   add(side*.55,1.36,-.731,.302,.32,.048,0xc74c19)
   add(side*.55,1.58,-.761,.302,.045,.032,navy)
   add(side*.71,2.77,-.41,.2,.32,.18,vest)
  }
  add(0,1,0,1.16,.18,.785,navy)
  add(0,3.24,0,.387,.78,.383,skin)
  add(0,1.87,-.65,.069,1.24,.066,navy)
  add(0,2.59,-.686,.083,.14,.057,white)
 })
 const jacket=shipyard()
 flotationVest(jacket,1.74,0,1,vest)
 torso.add(jacket.mesh())
 paddlerHead(torso,skin,0x3b2826,4.18,-.13,.691,style)
 torso.position.y=4.68
 const paddle=figure(add=>{
  add(0,-1,0,.113,5.74,.113,rubber)
  add(0,4.71,0,.49,.14,.15,rubber)
  add(0,-6.17,0,.72,1.57,.13,0xffb327)
  add(0,-6.42,-.13,.12,.94,.03,white)
 })
 const arms=figure(add=>{
  for(let i=0;i<2;i++){
   for(const color of [shirt,skin,skin,shirt,skin,skin,skin,skin])add(0,0,0,1,1,1,color)
  }
 })
 body.add(legs,torso,paddle,arms)
 const up=new V(0,1,0),part=new T.Object3D(),axis=new V(),hand=new V(),shoulder=new V(),elbow=new V()
 const phase=Math.random()*PI*2
 function limb(i,a,b,r){
  axis.subVectors(b,a);part.scale.set(r,axis.length()/2+.18,r)
  part.quaternion.setFromUnitVectors(up,axis.normalize())
  part.position.lerpVectors(a,b,.5);part.updateMatrix();arms.setMatrixAt(i,part.matrix)
 }
 body.userData.stroke=clock=>{
  const q=clock*3.25+phase,lift=max(0,-cos(q))
  torso.rotation.set(-.14+.16*sin(q),.24*cos(q),-.13+.06*sin(q))
  paddle.position.set(2.85+.85*lift,5.98+1.25*lift,-1.75)
  paddle.rotation.set(-.46*sin(q),.4*lift,.23+.09*lift)
  for(let i=0;i<2;i++){
   hand.set(0,i?.65:4.7,0).applyQuaternion(paddle.quaternion).add(paddle.position)
   shoulder.set(i?1.16:-1.16,2.58,0).applyQuaternion(torso.quaternion).add(torso.position)
   elbow.lerpVectors(shoulder,hand,.5)
   elbow.x+=i?.58:-.63;elbow.y+=i?-.9:.5;elbow.z+=i?.15:-.65
   const j=i*8
   limb(j,shoulder,elbow,.4);limb(j+1,elbow,hand,.31)
   part.position.copy(hand);part.scale.set(.316,.326,.298)
   part.quaternion.copy(paddle.quaternion);part.updateMatrix();arms.setMatrixAt(j+2,part.matrix)
   limb(j+3,elbow,elbow,.34)
   for(let f=0;f<4;f++){
    axis.set(f===3?-.19:.205,f===3?.136:(f-1)*.16,f===3?.12:-.096)
    axis.applyQuaternion(paddle.quaternion).add(hand)
    part.position.copy(axis);part.quaternion.copy(paddle.quaternion)
    part.scale.set(.134,.091,.212);part.updateMatrix();arms.setMatrixAt(j+4+f,part.matrix)
   }
  }
  arms.instanceMatrix.needsUpdate=true
 }
 body.userData.stroke(0)
 return body
}
function kayak(){
 const body=new T.Group(),{tube,bridge,cap:kitCap,mesh}=shipyard()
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
 // Grab loops, deck lines, hatch rims and a dry bag behind the rear seat.
 for(let s of [-1,1]){
  tube([s*1.96,2.02,-10],[s*2.84,1.83,-6],.086,navy)
  tube([s*2.84,1.83,-6],[s*2.89,1.85,6],.086,navy)
  tube([s*2.89,1.85,6],[s*1.43,2.18,13],.086,navy)
  tube([0,2.44,s*16],[s*.8,2.78,s*17.3],.16,rubber)
  tube([s*.8,2.78,s*17.3],[0,2.86,s*18],.16,rubber)
  tube([0,2.24,s*10],[0,2.53,s*10],1.44,navy,12)
  tube([0,2.53,s*10],[0,2.61,s*10],1.16,0x465462,12)
  tube([s*1.95,1.95,7.6],[s*.74,3.77,7.6],.14,rubber)
 }
 for(const s of [-1,1]){
  tube([s*.83,2.61,10],[s*.83,2.76,10],.17,0xc5d2d2)
  tube([s*1.14,2.73,6.7],[s*1.14,3.93,7.69],.122,rubber)
  tube([s*1.14,3.93,7.69],[s*1.14,2.69,8.72],.122,rubber)
 }
 tube([-1.8,2.83,7.72],[1.8,2.83,7.72],1,0x35a199,10)
 for(const z of [-4,4])flotationVest({bridge,cap:kitCap,tube},4.56,z-.224,1.399,z<0?0xffb624:0xe74624)
 const hull=mesh()
 bindLivery(body,hull,liveries.kayak)
 body.add(hull)
 for(const z of [-4,4]){
  const paddle=figure(add=>{
   add(0,0,0,10,.19,.19,rubber)
   for(let s of [-1,1]){
    add(s*9.48,0,0,2.64,.29,1.02,0xffd160,0,s*.63)
    add(s*6.74,0,0,.29,.35,.35,white)
    const hand=z<0?0xbb805a:0xd49b6a
    add(s*2.72,0,0,.415,.41,.48,hand)
    for(let f=-1;f<=1;f++)add(s*2.72+f*.207,.016,-.36,.111,.275,.156,hand)
    add(s*2.36,.21,-.13,.155,.144,.31,hand)
    add(s*2.36,-.06,1.04,.52,.51,1.28,navy)
   }
  })
  paddle.position.set(0,5.19,z-2.36);body.add(paddle)
 }
 body.add(figure(add=>{
  for(const z of [-4,4]){
   add(0,2.17,z,2.62,.61,3.44,rubber)
   add(0,4.21,z-.21,1.43,2.15,.858,navy)
   for(const side of [-1,1]){
    add(side*1.7,5.24,z-.29,.59,1.09,.65,navy)
   }
   for(let s of [-1,1]){
    add(s*.79,4.87,z+.678,.22,1.31,.09,rubber)
    add(s*.79,5.45,z+.755,.26,.33,.11,white)
    add(s*.81,4.74,z-1.263,.58,.079,.08,navy)
    add(s*1.69,4.76,z-.29,.609,.17,.674,0x20657a)
   }
   const skin=z<0?0xbb805a:0xd49b6a
   add(0,6.26,z-.06,.655,.86,.64,skin)
   add(0,6.07,z,.98,.357,.89,navy)
   add(0,4.01,z-.212,1.59,.18,1.105,rubber)
   add(0,5.11,z-1.225,.087,1.1,.096,rubber)
   add(0,4.01,z-1.34,.43,.268,.136,0x545d5b)
  }
  for(const z of [-13,12])add(0,2.51,z,1.4,.26,1.63,rubber)
 }))
 for(const z of [-4,4])paddlerHead(body,z<0?0xbb805a:0xd49b6a,0x503728,7.48,z-.31,1.038,z<0?0:1)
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
    let k=i?.60:1,a=i?-18:7
    const torso=count()
    // Long back, high rump and a narrower, sloping neck. Keep the
    // youngster rounder through the belly and forehead.
    add(a,3+12.05*k,0,10.54*k,(i?6.44:5.53)*k,4.94*k,fur,-.085)
    add(a-6.3*k,3+12.56*k,0,5.84*k,6.42*k,5.09*k,fur,.08)
    add(a+5.74*k,3+11.26*k,0,5.03*k,5.81*k,4.83*k,fur,-.17)
    add(a+9.47*k,3+12.15*k,.35*k,5.48*k,4.04*k,3.82*k,fur,-.08)
    add(a-11.39*k,3+11.31*k,0,.96*k,.94*k,.95*k,fur)
    const head=count()
    const skull=(i?.95:.813)*k,headY=3+12.72*k
    const length=Math.hypot(6.35,3.3),fx=6.35/length,fz=3.3/length
    function feature(forward,side,y,w,h,d,color,roll=0){
     add(a+13.24*k+(forward*fx-side*fz)*skull,headY+(y-.17*forward)*skull,k+(forward*fz+side*fx)*skull,w*skull,h*skull,d*skull,color,roll-.12)
    }
    feature(0,0,0,4.45,i?4.28:3.88,4.04,fur)
    feature(3.62,0,-.74,2.73,1.94,2.19,0x705343,-.26)
    feature(4.95,0,-2.03,1.92,.73,1.48,0x291c17,-.06)
    feature(5.25,0,-.99,2.01,1.26,1.67,0x956f50,-.13)
    feature(7,0,-.68,1.02,.77,1.11,0x1d1919)
    feature(2.46,0,.16,2.32,1.68,2.08,fur,-.35)
    for(const side of [-1,1]){
     feature(2.68,side*2.05,1.54,1.31,.68,1.23,fur,-.19)
     feature(7.8,side*.45,-.69,.27,.25,.31,0x060508)
     feature(7.54,side*.29,-.17,.15,.055,.21,0x554943)
     feature(5.2,side*1.22,-1.19,1.32,.74,.73,0x846044,-.13)
     for(let j=0;j<4;j++)feature(4.61+j*.34,side*(1.92-.08*j),-1.15+.18*sin(j*4),.079,.068,.08,0x432f25)
    }
    const eyes=count()
    for(const side of [-1,1]){
     feature(3.71,side*2.33,1.03,.612,.461,.534,0x452e21)
     feature(3.93,side*2.45,1.03,.433,.346,.395,0x130f0e)
     feature(4.27,side*2.61,1.15,.078,.068,.076,0xfff5dd)
    }
    for(const side of [-1,1]){
     feature(-.86,side*2.68,3.83,1.12,1.95,1.16,fur)
     feature(.08,side*2.68,4.12,.52,1.22,.7,0x41302b)
    }
    joints.push({torso,head,eyes,end:count(),pivot:new V(a+9*k,headY,0),k})
    for(let s of [-1,1]){
     for(let j of [-1,1]){
      const step=j*s*1.44,hip=a+s*6.88*k
      add(hip+.24*step*k,3+8.04*k,j*2.74*k,(s<0?3.39:2.68)*k,6.75*k,2.35*k,fur,-s*.09)
      add(hip+step*.79*k,2.55+3.72*k,j*2.88*k,1.74*k,4.64*k,1.53*k,fur,-step*.1)
      add(hip+(step+.69)*k,1.32+1.45*k,j*2.88*k,2.36*k,1.36*k,1.66*k,0x1e1c1c)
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
const bearCoats=[0x292427,0x302726,0x282528,0x382b24]
const bears=R?[lookoutSite(false,-4262,10965,1,sailings[0]),lookoutSite(false,2626,-6918,15,sailings[4])]:[]
// Remote ledges face the crossing, in either direction. The three northern
// routes share the Otter Bay channel and the leg north of it.
const legends=R?[lookoutSite(true,-5894,7702,3,sailings[0]),
 lookoutSite(true,-2389,4596,5,sailings[1]),lookoutSite(true,-362,-2423,8,sailings[2])]:[]
function awayFromTerminals(x,z,clearance){
 return terminals.every(({point:[u,v]})=>(x-u)**2+(z-v)**2>=clearance**2)&&
  (x-deltaPort.x)**2+(z-deltaPort.z)**2>=clearance**2
}
function chooseLegend(routeIndex,roll=Math.random()){
 if(roll>=.1)return null
 const sites=routeIndex<0?legends:routeIndex===0?[legends[0]]:routeIndex===1?[legends[1]]:legends.slice(1)
 const remote=sites.filter(({origin:p})=>awayFromTerminals(p.x,p.z,3200))
 return remote[Math.floor(Math.random()*remote.length)]??null
}
// Use surveyed ledges on both sides of the narrower Fulford crossing.
const alternateBear=R?lookoutSite(false,-5606,7539,3,sailings[0]):null
if(R)bears.push(alternateBear,lookoutSite(false,-2845,8950,3,sailings[1]))
let activeLegend,glimpse=null
function shoreWatch(){
 glimpse=null
 for(let animal of [...bears,...legends]){
  let {body,big}=animal
  if(animal.skipped||big&&(animal!==activeLegend||!logbook.started||!awayFromTerminals(x,z,2000))){body.visible=false;continue}
  let dx=body.position.x-x,dz=body.position.z-z,d=Math.hypot(dx,dz)
  let ahead=dx*sin(yaw)-dz*cos(yaw)
  // Pick a three-quarter profile before the family is visible, never
  // rotate the ledge or change where the cub stands when the camera opens.
  if(!big&&!body.visible&&d<2600)body.rotation.y=Math.atan2(-dx,-dz)-.51
  body.visible=d<2600&&(!big||!animal.seen||t<animal.until)
  if(d>1430||intro||secured||failed||mission&&leg===goal&&berthFrame(x,z).distance<540)continue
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
function ferryLane(cruise,points,model='island'){
 const curve=new T.CatmullRomCurve3(points.map(([u,v])=>new V(u,0,v)),true)
 curve.arcLengthDivisions=points.length*120
 const length=curve.getLength(),count=Math.ceil(length/12)
 const path=curve.getSpacedPoints(count)
 path.waypoints=points
 for(let i=0;i<count;i++){
  const a=path[(i+count-1)%count],b=path[i+1]
  path[i].heading=Math.atan2(b.x-a.x,a.z-b.z)
 }
 path[count]=path[0]
 return ['Ferry',path[0].x,path[0].z,0,cruise,0,length,path,model]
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
 ['Vintage schooner',-1150,5800,PI,31,-1800,860],
 ['Vintage schooner',11600,-17400,PI,36,-2100,2100],
 ...Array.from({length:4},(_,i)=>raceLane(i,false)),
 ['Container ship',9600,-15700,PI/4,68,-2910,2910],
 ['Cruise ship',13700,-19500,PI*1.25,73,-2910,2910],
 ['Catamaran',-4900,8300,PI,34,-780,700],
 ['Paddleboarders',-4800,9880,PI,8,-190,190],
 ['Paddleboarders',1640,-6340,0,8,-190,190],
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
  [-1990,-5460],[-3620,-6340],[-4520,-6000],[-4870,-4590],[-4300,-2890],[-3010,-1270]],'salish'),
 ferryLane(108,[[5800,-12700],[7400,-15500],[10200,-18300],[13000,-19800],
  [13700,-19000],[11400,-16000],[9000,-13800],[7100,-12300]],'spirit'),
 ['Motorboat',-880,-4410,0,61,-860,1820],
 ferryLane(73,[[-1650,5420],[-710,4690],[-75,3500],[900,2040],[1760,1950],[1520,3180],
  [560,4540],[-820,5480]],'classic')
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
// Shared by the live boats and the telephoto camera.
// Deck coordinates, facing, clothing and activity for each crew member.
function deckCrew(sail,role='',surface){
 if(role==='dj')return crewRig([[0,0,0,PI,0x252336,0x282336,0xcc875b,0x201927,'mix']])
 if(role==='tug')return crewRig([
  [-12,10,-102,2.56,navy,0xf57520,0xbe8257,0xffbc2e,'watch'],
  [13.6,10,-119,-.6,0xe4a627,0xff6821,0x955839,white,'strap']
 ])
 if(role==='fishing')return crewRig([
  [-6,8,6,.92,0xe4aa26,0xf47419,0xba7952,navy,'strap'],
  [5,8,30,-2.67,navy,0xe7661f,0xebac79,0xfbb935,'haul'],
  [-4.6,8,28,2.71,0xe19428,0xe19428,0xb68161,0x193548,'watch']
 ],surface,true)
 if(role==='yacht')return crewRig([
  [8,11,62,-2.2,white,0x41789b,0x985635,white,'watch'],
  [-7,21.626,43,2.16,white,0xad4739,0xf0af82,navy,'strap'],
  [10,21.626,38,-1.62,0x28787c,white,0xbd774e,white,'watch']
 ])
 const people=[
  [-3,6.2,-10,.55,0x29496a,0xef662b,0xb77a50,0xffe4b3,'watch'],
  [3,6.2,14,-2.24,0xe5e3cc,sail?0x167f85:0xe8462e,0xe4aa74,0xb93428,'strap']
 ]
 if(sail)people.push([4,6.38,-13,-.37,0x1b6773,0xffbc37,0x905738,navy,'cap'])
 return crewRig(people,surface)
}
// Bake the hull, deckhouses and rigging into one vertex-colour mesh.
// Coordinates are local to the vessel. The bow faces negative Z.
// Fixed deck fittings. Faces ±1 run along the sides, bow and aft across the beam.
// Both ferry boxes and the shipyard triangle batch use the same dimensions.
function deckDoor(box,x,y,z,face,h,style){
 const glass=style==='glass',wood=style==='wood',side=typeof face==='number'
 const sign=side?face:face==='bow'?-1:1
 const w=h*(glass?1.08:wood?.63:.51),frame=wood?0x693b26:0x203649
 const trim=wood?0xdda65c:0xe6ece6,metal=wood?0xffce70:0xc2d0d2
 function part(u,v,width,height,depth,paint){
  const a=u*w,b=depth*h
  box(x+(side?sign*b:a),y+v*h,z+(side?a:sign*b),side?2*b:w*width,h*height,side?w*width:2*b,paint)
 }
 part(0,.5,1,1,.018,frame)
 part(0,.5,.91,.95,.026,wood?0xad6535:trim)
 for(const s of glass?[-1,1]:[0]){
  const u=s*.224
  part(u,glass?.51:.686,glass?.414:.67,glass?.86:.34,.033,frame)
  part(u,glass?.51:.686,glass?.367:.57,glass?.81:.29,.037,glass?0x386579:0x29515b)
  if(glass)part(s*.064,.484,.025,.235,.055,metal)
 }
 if(!glass){
  part(.26,.426,.24,.042,.055,frame)
  part(.26,.435,.2,.022,.061,metal)
  if(wood)for(let j=1;j<=3;j++)part(0,j*.103,.82,.017,.029,frame)
  else for(let j=0;j<3;j++)part(0,.14+j*.045,.57,.019,.029,0x576970)
 }
 part(0,.025,1.06,.05,.07,metal)
}
// Fit the lens and its dark housing into the vessel's existing batch.
// The same local centre drives the night glow and its water reflection.
function fitSidelights(body,cylinder,beam,base,z,k=1){
 const y=base+.71*k,r=.41*k
 body.userData.sidelights={beam,y,z,r}
 for(const side of [-1,1]){
  const x=side*beam
  cylinder(x,base+.13*k,z,.53*k,.38*k,0x16242b)
  cylinder(x,base+.36*k,z,.45*k,.14*k,0x9ba6a3)
  cylinder(x,y,z,r,.56*k,side<0?0xb52219:0x087948)
  cylinder(x,base+1.08*k,z,.47*k,.18*k,0x172631)
 }
}
function railLights(body,tube,...mount){
 fitSidelights(body,(x,y,z,r,h,c)=>tube([x,y-h/2,z],[x,y+h/2,z],r,c,10),...mount)
}
function shipyard(timber=false){
 const cuts=timber?[]:null,belts=[],decks=[]
 const points=[],colors=[]
 const color=new T.Color()
 function triangle(a,b,c,tint,second=tint,third=tint){
  points.push(...a,...b,...c)
  for(let j=0;j<3;j++){
   if(!j||second!==tint||third!==tint)color.set(j===0?tint:j===1?second:third)
   colors.push(color.r,color.g,color.b)
  }
 }
 // Reuse the finish channel for canvas and polished rails. Only join
 // normals within the canvas, leaving the spars and painted stripes sharp.
 const sailVertices=[],finishes=[]
 function canvasPanel(a,b,c,tint){
  sailVertices.push(points.length/3)
  triangle(a,b,c,tint)
 }
 function bridge(a,b,tint,finish){
  if(finish){
   a=hullCurve(a);b=hullCurve(b)
   belts.push([points.length/3,a.length*6,finish])
  }
  for(let i=0;i<a.length;i++){
   let j=(i+1)%a.length
   triangle(a[i],b[i],a[j],tint);triangle(a[j],b[i],b[j],tint)
  }
 }
 // Mark only the walking surface. Hull bands, seats and rails can use
 // the same paint colour without inheriting caulking or end joints.
 function cap(a,tint,boardWidth=0){
  if(boardWidth)decks.push([points.length/3,(a.length-2)*3,-boardWidth])
  for(let i=2;i<a.length;i++)triangle(a[0],a[i-1],a[i],tint)
 }
 function tier(y,h,width,bow,stern,tint,inset=0,x=0,boardWidth=0){
  let ring=(y,w,a,b)=>[[x-w,y,b],[x-w,y,a],[x+w,y,a],[x+w,y,b]]
  let bottom=ring(y,width,bow,stern),top=ring(y+h,width-inset,bow+inset,stern-inset)
  bridge(bottom,top,tint);cap(bottom,tint);cap(top,tint,boardWidth)
 }
 function tube(a,b,r,tint,segments=6){
  let axis=new V(...b).sub(new V(...a)).normalize()
  let u=axis.clone().cross(abs(axis.y)>.95?new V(1,0,0):new V(0,1,0)).normalize()
  let v=axis.clone().cross(u)
  let ring=p=>Array.from({length:segments},(_,i)=>{
   let q=2*PI*i/segments
   return new V(...p).addScaledVector(u,r*cos(q)).addScaledVector(v,r*sin(q)).toArray()
  })
  const start=points.length
  let A=ring(a),B=ring(b);bridge(A,B,tint)
  const ends=points.length
  if(r<=.52&&(tint===0xdce8ec||tint===0x74949d||tint===0xdfe8e3||tint===0xb6c6cc))
   finishes.push([start/3,(ends-start)/3,-9])
  cap(A,tint);cap(B,tint)
  if(cuts)cuts.push({start,ends,stop:points.length,a,axis,u,v,r})
 }
 function mesh(){
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  // Average adjacent facets around the girth only. Keep the chines and
  // the edge of the deck crisp, and leave fittings and sails untouched.
  if(sailVertices.length){
   const joined=new Map(),norm=g.attributes.normal,tmp=new V()
   for(const start of sailVertices){
    finishes.push([start,3,-8])
    for(let j=start;j<start+3;j++){
     const key=points.slice(j*3,j*3+3).join(',')
     if(!joined.has(key))joined.set(key,[])
     joined.get(key).push(j)
    }
   }
   for(const group of joined.values()){
    const sum=new V()
    for(const j of group)sum.add(tmp.fromBufferAttribute(norm,j))
    if(sum.lengthSq()<1e-8)continue
    sum.normalize()
    for(const j of group)norm.setXYZ(j,sum.x,sum.y,sum.z)
   }
  }
  if(finishes.length)g.userData.finishes=finishes
  if(decks.length)g.userData.decks=decks
  if(belts.length){
   g.userData.belts=belts
   const normals=g.attributes.normal,n=new V(),m=new V()
   for(const [start,count] of belts)for(let j=0;j<count;j+=6){
    const a=start+j,b=start+(j+count-6)%count
    n.fromBufferAttribute(normals,a).add(m.fromBufferAttribute(normals,b+5)).normalize()
    for(const i of [a,a+1,a+4,b+2,b+3,b+5])normals.setXYZ(i,n.x,n.y,n.z)
   }
  }
  if(cuts){
   const fibres=new Float32Array(points.length/3*4),delta=new V()
   for(const {start,ends,stop,a,axis,u,v,r} of cuts){
    const origin=new V(...a)
    for(let i=start;i<stop;i+=3){
     delta.fromArray(points,i).sub(origin)
     const j=i/3*4
     fibres[j]=delta.dot(axis)+a[0]*.47
     fibres[j+1]=delta.dot(u)/r
     fibres[j+2]=delta.dot(v)/r
     fibres[j+3]=i<ends?1:2
    }
   }
   g.setAttribute('cut',new T.BufferAttribute(fibres,4))
  }
  return new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 }
 function door(...args){
  deckDoor((x,y,z,w,h,d,c)=>tier(y-h/2,h,w/2,z-d/2,z+d/2,c,0,x),...args)
 }
 return {tier,tube,bridge,cap,triangle,canvasPanel,mesh,door}
}
// Raised lip and dark recessed throat. Build both sides with outward
// winding since the ferry's batched paint culls back faces.
function insetPort(kit,side,x,y,z,w,h,tint){
 const rim=(depth,k)=>Array.from({length:16},(_,i)=>{
  const a=-side*i*PI/8
  return [side*(x+depth),y+h*k*cos(a),z+w*k*sin(a)]
 })
 const outer=rim(.34,1),inner=rim(.34,.75),base=rim(.08,.7)
 kit.bridge(rim(-.25,1.06),outer,tint)
 kit.bridge(outer,inner,tint)
 kit.bridge(inner,base,0x0a1723)
 kit.cap(base.slice().reverse(),0x152936)
}
function ferryHullMarks(parent,waterBeam,upperBeam,limit,hasDecals=false){
 const kit=shipyard(),ivory=0xe4e8de
 for(const side of [-1,1]){
  const x=(waterBeam+.056)*side
  // Painted strokes are flat strips, two triangles each.
  function line(z,y,u,v,r=.069){
   const k=r*side/Math.hypot(u-z,v-y),dy=(u-z)*k,dz=(y-v)*k
   const a=[x,y+dy,z+dz],b=[x,y-dy,z-dz],c=[x,v-dy,u-dz],d=[x,v+dy,u+dz]
   kit.triangle(a,c,b,ivory);kit.triangle(a,d,c,ivory)
  }
  for(const end of [-1,1]){
   const z=end*limit
   insetPort(kit,side,upperBeam,11.45,z,1.96,.94,0x556470)
   // Draught graduations and even numerals, readable from either quay.
   if(!hasDecals)for(let i=0;i<10;i++)line(z,.8+i*.52,z+side*(i%2?.48:.88),.8+i*.52)
   if(!hasDecals)for(const [n,segments] of ['abdeg','bcfg','acdefg'].entries()){
    const y=1.29+n*1.56
    for(const letter of segments){
     const [a,b,c,d]=({a:[0,2,1,2],b:[1,1,1,2],c:[1,0,1,1],d:[0,0,1,0],e:[0,0,0,1],f:[0,1,0,2],g:[0,1,1,1]})[letter]
     line(z-side*(.32+.5*a),y+.53*b,z-side*(.32+.5*c),y+.53*d)
    }
   }
   const at=i=>[z-end*3.45+cos(i*PI/8),3.55+sin(i*PI/8)]
   for(let i=0;i<16;i++)line(...at(i),...at(i+1))
   for(let j=0;j<3;j++){
    const a=j*2*PI/3
    line(z-end*3.45,3.55,z-end*3.45+.68*cos(a),3.55+.68*sin(a),.113)
   }
  }
  if(hasDecals)continue
  for(let i=0;i<16;i++)line(.88*cos(i*PI/8),3+.88*sin(i*PI/8),.88*cos((i+1)*PI/8),3+.88*sin((i+1)*PI/8))
  line(-1.55,3,1.55,3)
 }
 parent.add(kit.mesh())
}
// Ease the turn between stations without moving the stem tip or
// changing the collision envelope. The deck cap uses the same perimeter.
function hullCurve(ring){
 const out=[]
 ring.forEach((p,i)=>{
  const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length]
  const k=p[2]<a[2]&&p[2]<b[2]?.025:.115
  for(let j=0;j<=4;j++){
   const t=j/4
   out.push(p.map((v,d)=>v+k*((1-t)**2*(a[d]-v)+t*t*(b[d]-v))))
  }
 })
 return out
}
// Negative light codes identify topsides and freeboard without adding
// an attribute to every merged passenger, railing and cabin.
function hullCode(finish,height){
 return -(64*({steel:1,yacht:2,glass:3,wood:4,naval:5,ferry:6})[finish]+height)
}
// Four guests share one dynamic mesh. Local +Z is aft, facing the DJ
// means looking towards -Z. Keep the weight-bearing foot on the deck.
function danceFloor(stage){
 const guests=[
  [-7.1,7.6,-.64,.96,0x36e0de,0x252341,0x965033,0x211831],
  [-2.6,10.2,-.32,1.03,0xff676e,0x363260,0xeab28a,0x6e341e],
  [2.1,6.9,.36,.91,0xffcd45,0x3d2362,0xb57550,0x23171b],
  [7.1,10,.73,1,0xe0d1ff,0x254572,0xffc99b,0xc68643]
 ]
 const crowd=new T.InstancedMesh(detailShape,new T.MeshLambertMaterial(),guests.length*56)
 crowd.instanceMatrix.setUsage(T.DynamicDrawUsage)
 crowd.name='Dance floor'
 const faces=faceBatch(crowd,guests.map(p=>p[6]))
 const headMatrix=new T.Matrix4()
 const features=guests.map(p=>{
  const items=[]
  portraitEyes((...part)=>items.push(part),p[7],p[6])
  return items
 })
 stage.add(crowd)
 contactPads(stage,guests.map(([x,z,angle,k])=>[x,.045,z,2*k,1.39*k,.44,angle]))
 const m=new T.Matrix4(),base=new T.Matrix4(),scale=new V(),rotation=new T.Euler()
 const up=new V(0,1,0),dir=new V(),mid=new V(),q=new T.Quaternion()
 const skinTint=new T.Color(),hip=new V(),knee=new V(),foot=new V(),shoulder=new V(),elbow=new V(),hand=new V()
 let index,initial=true
 function part(color){
  crowd.setMatrixAt(index,m.premultiply(base))
  if(initial)crowd.setColorAt(index,skinTint.setHex(color))
  index++
 }
 function oval(x,y,z,w,h,d,color,roll=0){
  m.makeRotationFromEuler(rotation.set(0,0,roll)).scale(scale.set(w,h,d)).setPosition(x,y,z)
  part(color)
 }
 function link(a,b,r,color){
  dir.subVectors(b,a)
  const length=dir.length()
  q.setFromUnitVectors(up,dir.normalize())
  m.compose(mid.addVectors(a,b).multiplyScalar(.5),q,scale.set(r,length*.5+.12,r))
  part(color)
 }
 function dance(time){
  index=0
  const beat=time*PI*2
  for(let i=0;i<guests.length;i++){
   const [x,z,angle,k,shirt,pants,skin,hair]=guests[i]
   const phase=beat+.16*i+(i%2)*PI,step=sin(phase),bounce=.5+.5*cos(phase*2)
   const turn=angle+.29*sin(phase*.5+i)
   base.makeRotationY(turn).scale(scale.setScalar(k)).setPosition(x,0,z)
   const u=.52*step,h=3.17-.34*bounce,lean=.16*sin(phase+.6)
   const chest=u-.95*lean,neck=u-2.22*lean
   oval(u,h,0,.89,.57,.61,pants)
   oval(chest,h+1.22,0,1.03,1.47,.65,shirt,lean)
   oval(neck,h+2.62,0,.35,.48,.35,skin)
   headMatrix.makeScale(.57,.57,.57).setPosition(neck,h+3.34,-.08).premultiply(base)
   faces.setMatrixAt(i,headMatrix)
   for(const [u,v,w,a,b,c,tint,roll=0,pitch=0,yaw=0] of features[i]){
    m.makeRotationFromEuler(rotation.set(pitch,yaw,roll)).scale(scale.set(a,b,c)).setPosition(u,v,w)
    crowd.setMatrixAt(index,m.premultiply(headMatrix))
    if(initial)crowd.setColorAt(index,skinTint.setHex(tint))
    index++
   }
   oval(neck,h+2.31,0,.55,.148,.492,0x24253b,lean)
   oval(u,h+.34,0,.94,.115,.68,0x222036,lean)
   if(i===1)oval(neck,h+3.68,.51,.29,.288,.33,hair)
   oval(neck,h+3.69,.04,.528,.396,.515,hair,lean)
   oval(neck,h+3.37,.25,.499,i%2?.662:.36,.348,hair)
   for(const side of [-1,1]){
    const lift=Math.max(0,-step*side)**3
    hip.set(u+.42*side,h,0)
    foot.set(side*(.86+.26*lift),.38+.38*lift,.23*side-.36*lift)
    knee.lerpVectors(hip,foot,.5);knee.z-=.51+.44*bounce+.32*lift
    link(hip,knee,.41,pants);link(knee,foot,.32,pants)
    oval(foot.x,foot.y-.09,foot.z-.22,.39,.29,.62,0xfff4dd)
    const raised=i===2||i===0&&side===1||i===3&&side===-1
    const swing=raised?2.12+.47*sin(phase*2+side):.43+.47*sin(phase+side)
    shoulder.set(neck+side*.83,h+2.09+lean*side,0)
    elbow.set(shoulder.x+side*(.37+.76*sin(swing)),shoulder.y-1.23*cos(swing),-.38)
    hand.set(elbow.x+side*(raised?.38*step:-.48),elbow.y+(raised?1.22:.44+.53*bounce),elbow.z-(raised?.24:1.04))
    link(shoulder,elbow,.34,shirt);link(elbow,hand,.26,skin)
    oval(hand.x,hand.y,hand.z,.31,.37,.32,skin)
    oval(hand.x-side*.235,hand.y,hand.z-.104,.127,.192,.146,skin)
    oval(elbow.x,elbow.y,elbow.z,.3,.3,.3,shirt)
    oval(knee.x,knee.y,knee.z,.36,.355,.36,pants)
    oval(foot.x,foot.y-.274,foot.z-.22,.399,.103,.638,0x23243a)
   }
  }
  faces.instanceMatrix.needsUpdate=true
  crowd.count=index;crowd.instanceMatrix.needsUpdate=true
  crowd.material.emissive.setRGB(.105+.065*sin(beat),.045,.096+.04*cos(beat))
  initial=false
 }
 dance(0)
 crowd.boundingSphere=new T.Sphere(new V(0,4,8),13)
 faces.boundingSphere=crowd.boundingSphere.clone()
 return dance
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
  led.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false})
  stage.add(led)
  beams.push({side,beam,halo,led})
 }
 stage.add(rig.mesh())
 const dance=danceFloor(stage)
 body.userData.party=time=>{
  const night=weather.night.value
  stage.visible=night>.45
  if(!stage.visible)return
  const fade=smooth(.45,1,night)
  const clock=audio?.state==='running'&&!muted?audio.currentTime:time
  dance(clock)
  dj.userData.pose(clock)
  dj.rotation.z=.095*sin(2*PI*clock);dj.rotation.x=.07*cos(4*PI*clock)
  for(const {side,beam,halo,led} of beams){
   const pulse=.5+.5*cos(clock*4*PI+side*.34)
   direction.set(side*(.22+.72*cos(time*1.12)),1,.46+.42*sin(time*.8+side))
   beam.quaternion.setFromUnitVectors(upAxis,direction.normalize())
   beam.material.uniforms.strength.value=fade*(.43+.13*pulse)
   led.material.opacity=fade*(.78+.22*pulse)
   halo.material.opacity=fade;halo.scale.setScalar(14+5*pulse)
  }
 }
}
// Sling from the top rail, over the gunwale and through the moulded eye.
function fishingFender({tube,bridge,cap},side,z){
 const x=side*13.55,rope=0x22313a
 const ring=(y,r)=>Array.from({length:14},(_,i)=>[x+r*cos(i*PI/7),y,z+r*sin(i*PI/7)])
 let previous=ring(3.06,.26)
 cap(previous,0xdb421b)
 for(const [y,r,c] of [[3.29,.89,0xe34d19],[3.92,1.36,0xf85c19],[4.94,1.53,0xf9661e],[5.94,1.48,0xff7025],[6.84,1.14,0xff7025],[7.46,.56,0xff7929],[7.67,.46,0x253445],[8.06,.32,rope]]){
  const next=ring(y,r)
  bridge(previous,next,c);previous=next
 }
 cap(previous,rope)
 tube([side*11.4,11,z],[x,8.37,z],.115,rope)
 tube([x,8.37,z],[x,8,z],.12,rope)
 tube([side*11.4,11,z-.28],[side*11.4,11,z+.28],.235,rope)
}
function coastalVessel(yacht,role='fishing'){
 const body=new T.Group(),yard=shipyard(),{tier,tube,bridge,cap,mesh,door}=yard
 const L=yacht?81:41,W=yacht?16:12,H=yacht?11:8,steel=0xb6c6cc,teak=0xbb8856,ink=0x132939
 const hull=(y,k,l)=>[[-.86,.89],[-1,.56],[-1,-.38],[-.81,-.66],[-.4,-.9],[0,-1],[.4,-.9],[.81,-.66],[1,-.38],[1,.56],[.86,.89]].map(([x,z])=>[x*k*W,y+max(0,-z-.56)*y*.68,z*L*l])
 let last=hull(-5,.73,.89)
 for(let [y,k,l,c] of [[1,.92,.94,0x8e392c],[2,.94,.95,white],[H-1,1,1,yacht?0x193149:0x13726b],[H,1,1,yacht?white:ink]]){
  let next=hull(y,k,l);bridge(last,next,c,hullCode(yacht?"yacht":"steel",H));last=next
 }
 cap(hullCurve(last),teak,yacht?.87:1.24)
 function cabin(y,w,a,b,h){
  tier(y,2,w,a,b,white)
  tier(y+2,h-3,w,a,b,0x203e4a,1.5)
  tier(y+h-1,1.4,w+.85,a-.7,b+.7,white)
  for(let s of [-1,1])for(let z=a+2;z<b;z+=8)
   tube([s*(w+.09),y+2,z],[s*(w-1.41),y+h-1,z+.8],.29,yacht?ink:steel)
  for(let x=-w+3;x<w-1;x+=5){
   tube([x,y+2,a-.07],[x,y+h-1,a+1.43],.27,ink)
   tube([x,y+2,b+.07],[x,y+h-1,b-1.43],.27,ink)
  }
 }
 for(let s of [-1,1]){
  for(const f of [-.28,.45])deckHardware({tube,tier},s*(W-1.45),H,f*L,yacht?1.4:1)
  let X=s*(W-.6)
  for(let z=-.35*L;z<.7*L;z+=8){
   tube([X,H,z],[X,H+3,z],.14,steel)
   if(z<.6*L)tube([X,H+3,z],[X,H+3,z+8],.16,steel)
  }
 }
 if(yacht){
  // Follow the rising sheer around the bow, joining the side lifelines.
  const surface=deckSurface(last)
  for(const s of [-1,1]){
   let previous
   for(const [w,z] of [[15.4,-28.35],[15.36,-30.78],[14,-41],[12.37,-53.46],[9.29,-63],[5.88,-72.9],[0,-79.8]]){
    const x=w*s,y=surface(x,z,11),p=[x,y+3,z]
    if(w!==15.4&&(w||s===1))tube([x,y-.12,z],p,.136,steel)
    if(previous){
     tube(previous,p,.17,steel)
     tube([previous[0],previous[1]-1.45,previous[2]],[x,y+1.55,z],.084,steel)
    }
    previous=p
   }
   deckHardware({tier,tube},s*3.46,surface(s*3.46,-67,12)-.1,-67,1.17)
  }
  tier(2,1.6,12,66,82,teak,0,0,.87)
  for(let i=0;i<6;i++)tier(3.6+i*1.24,i===5?1.16:1.3,5,70-i,80-i*1.42,white)
  door(0,H,45.12,"aft",8.3,"glass");door(0,21.6,30.12,"aft",7,"glass")
  cabin(H,13,-39,45,10);cabin(21,10,-25,30,9)
  tier(20,1.6,14,-36,59,white);tier(29,1.6,11,-23,42,white)
  railLights(body,tube,10.28,30.6,-21.9,1.2)
  for(let s of [-1,1]){
   tube([s*11,11,56],[s*11,21,47],.8,white)
   tube([s*8,30,23],[s*8,37,19],.6,steel)
   oval(body,white,s*5,39,5,3,3,3)
   for(let z of [-54,49])tier(11,2.5,3,z,z+7,0xefe4cc,0,s*5)
   for(let z of [32,38,44])tube([s*12,21,z],[s*12,24,z],.13,steel)
   tube([s*12,24,30],[s*12,24,53],.14,steel)
  }
  // Laminated teak swim platform and the two stepped aft terraces.
  tier(21.6,.026,13.55,30.18,58.75,teak,0,0,.87)
  for(let s of [-1,1]){
   for(let z=-38;z<=56;z+=6){
    tube([s*13.8,21.6,z],[s*13.8,24.8,z],.12,steel)
   }
   tube([s*13.8,24.8,-38],[s*13.8,24.8,57],.19,teak)
   tube([s*13.8,23.1,-38],[s*13.8,23.1,57],.078,steel)
   tube([s*13.6,12,62],[s*13.6,16,62],.32,steel)
   tube([s*13.6,16,62],[s*14.9,16,57],.21,steel)
   tube([s*14.9,16,57],[s*15,15.1,48],.21,steel)
   tier(21.6,1.94,2.5,46,55,0xeae0c7,.2,7*s)
   tier(23.54,1.6,2.36,46.3,48.4,0x29707b,.46,7*s)
   tier(12,2.7,3.91,-52,-48,0xe3c59c,.3,s*5)
   for(let z of [-30,-12,6,24,42]){
    tier(5.6,2.45,.32,z,z+7.3,0x6093a1,0,s*15.88)
    tier(5.6,2.45,.4,z+3.5,z+3.85,ink,0,s*15.99)
   }
   tube([s*8,36,-8],[s*8,45,-5],.13,ink)
   tube([s*8,36,-8],[s*8,37.2,-8],.43,white)
   tube([s*7,30.6,8],[s*7,36,11],.41,white)
   tube([s*10,1,81],[s*10,6,81],.22,steel)
  }
  for(let j=0;j<5;j++)tube([8,.6+j,81],[10,.6+j,81],.18,steel)
  tube([8,.3,81],[8,6,81],.22,steel)
  tube([0,21.6,50],[0,23.7,50],.56,steel)
  tube([0,23.7,50],[0,24,50],2.35,teak,16)
  tier(36,1,9,-11,26,white)
  tube([0,30.6,41.7],[0,35,41.7],.12,steel)
  tube([0,30,-6],[0,44,2],1.3,white);tube([0,42,2],[0,50,2],.25,steel)
  tube([-5,43,2],[5,43,2],.58,white)
 }else{
  cabin(H,10,-24,-3,11)
  door(0,H,-2.88,"aft",8,"steel")
  tier(19,1,11,-25,-1,0xd64223)
  railLights(body,tube,10.36,20,-23.9,1.15)
  tube([0,20,-9],[0,35,-9],.69,white)
  tube([-6,30,-9],[6,30,-9],.48,white)
  tube([-3,34,-9],[3,34,-9],.6,ink)
  for(let s of [-1,1]){
   tube([s*10,8,25],[s*9,29,29],.64,0xe49526)
   tube([s*9,29,29],[0,33,-9],.14,steel)
   tube([s*9,29,29],[s*6,13,20],.15,ink)
   tube([s*6,13,20],[s*7,13,20],5.7,0x923d21,18)
   for(const z of [-13,2,14,25])fishingFender(yard,s,z)
  }
  for(let s of [-1,1]){
   // Spoked cable drum, gallows blocks and a flood lamp over the catch.
   tube([s*7,13,20],[s*7.24,13,20],4.85,0x492c25,18)
   for(let j=0;j<8;j++){
    const a=j*PI/4
    tube([s*7.3,13,20],[s*7.3,13+4.86*cos(a),20+4.86*sin(a)],.24,0xcd6035)
   }
   tube([s*7.3,13,20],[s*7.9,13,20],1.3,0xffb72b,10)
   tube([s*8.7,29,29],[s*9.63,29,29],1.35,ink,10)
   tube([s*9.63,29,29],[s*9.86,29,29],.61,steel)
   tube([s*8,20,-5],[s*8,22,-5],.24,steel)
   tier(22,1.17,1.06,-5.5,-4.42,ink,0,8*s)
   tier(22.1,.94,.87,-4.41,-4.3,0xffe7a8,0,8*s)
   tube([s*9,20,-17],[s*9.64,33,-15],.12,steel)
   tier(11,1.05,.31,-20,-8,ink,0,10.22*s)
   for(let j=0;j<3;j++){
    tier(10+j*2.4,.32,3.16,4.84,12.16,0xf6d280,0,6)
    tier(9.16+j*2.4,.48,.16,7.56,9.58,ink,0,6+s*3)
   }
  }
  tube([-9,29,29],[9,29,29],.64,0xffb72b)
  for(let i=-6;i<6;i++)tube([i,13,20],[i+1,13,20],4.6+.35*cos(i*2),i%2?0x326967:0x254744,14)
  for(let i=0;i<3;i++)tier(8+i*2.4,2.25,3,5,12,i%2?0x357eae:0xedad43,0,6)
 }
 const vessel=mesh()
 marineWindows(vessel.geometry,vessel.material)
 fleetFittings(body,yacht?"Superyacht":"Fishing boat")
 if(yacht)partyDeck(body)
 else bindLivery(body,vessel,liveries.fishing)
 body.add(vessel,deckCrew(false,yacht?'yacht':role,deckSurface(hullCurve(last))))
 return body
}
function smallCraft(sail,race=-1,distress=false){
 const craft=new T.Group(),yard=shipyard(),{tier,tube,triangle,bridge,cap,mesh,door}=yard
 const teak=0x976444,trim=sail?0x24757a:0xe35629
 const rim=(h,k)=>[[-7,24],[-9,16],[-9.5,1],[-8,-12],[-5,-22],[0,-30],
  [5,-22],[8,-12],[9.5,1],[9,16],[7,24]].map(([x,z])=>[x*k,h+.0022*z*z,z*k])
 let last=rim(-3,.67)
 for(const [h,k,c] of [[.64,.85,navy],[1.23,.89,trim],[4.64,1,sail?white:blue],[5.21,1.015,navy],[5.74,1,white]]){
  const next=rim(h,k);bridge(last,next,c,hullCode("glass",5.74));last=next
 }
 cap(hullCurve(last),teak,.91)
 for(let i=0;i<last.length;i++){
  const [x,y,z]=last[i],next=last[(i+1)%last.length]
  tube([x,y,z],[x,y+2.75,z],.15,rail)
  tube([x,y+2.75,z],[next[0],next[1]+2.75,next[2]],.16,rail)
 }
 // Window seals and paired wipers follow the slope of the cabin glass.
 for(const side of [-1,1]){
  tube([side*2,11.9,-4.96],[side*3,9.6,-5.51],.086,navy)
  tube([side*3.16,8.88,-5.69],[side*2.67,10.91,-5.22],.091,navy)
  tube([side*5.6,8.4,-5.6],[side*5.6,8.4,9.61],.119,navy)
  for(let j=0;j<4;j++)tube([side*5.83,7.29,5.7+j*.63],[side*5.66,8.12,5.7+j*.63],.128,navy)
 }
 door(0,6,10,"aft",5.96,sail?"wood":"steel")
 tier(5.74,2.66,6,-6,10,white,.44)
 tier(8.4,3.62,5.56,-5.56,9.56,0x203e4a,.84)
 tier(12.02,.74,5.85,-5.82,10,white)
 tier(12.76,.29,5.21,-5,9,trim)
 for(let side of [-1,1]){
  for(let z of [-5.5,0,5,9.5])tube([side*5.6,8.4,z],[side*4.77,12,z-Math.sign(z)*.83],.24,white)
  // Leave the midships lettering clear on both sides, even at oblique angles.
  for(const z of [-5,10]){
   const beam=z<0?8.36:8.78
   insetPort(yard,side,beam,3.16,z,.736,.704,steel)
  }
  if(sail)for(const [z,edge,beam] of [[-9,8.35,9.26],[14,9.07,9.94]]){
   tube([side*edge,z<0?8.73:8.99,z],[side*beam,6.47,z],.093,navy)
   tube([side*beam,2.5,z],[side*beam,6.47,z],.69,rail)
  }
  tier(6.12,1.3,1.55,16,21,white,0,side*5)
 }
 tube([0,8.4,-5.6],[0,12,-4.77],.22,white)
 // Bow cleats, secondary lifelines and cabin handrails.
 for(const s of [-1,1]){
  deckHardware({tube,tier},s*4.3,deckSurface(last)(s*4.3,-18,6.6)-.05,-18,.88)
  for(const z of [-4,8])tube([s*4.6,12.6,z],[s*4.6,13.5,z],.13,rail)
  tube([s*4.6,13.5,-4],[s*4.6,13.5,8],.13,rail)
  const post=j=>[s*Math.abs(last[j][0]),last[j][1]+1.36,last[j][2]]
  for(let i=0;i<5;i++)tube(post(i),post(i+1),.065,steel,4)
  if(sail){
   tube([s*5,7.41,18],[s*5,8.19,18],.53,navy,8)
   tube([s*5,8.1,18],[s*5,8.36,18],.65,steel,8)
   tube([s*5,8.05,18],[s*8.75,6.14,1],.085,0xe9cf93,4)
  }
 }
 const team=[0xdd4637,0x068ea1,0xf7a724,0x3059b4][race]
 if(sail){
  railLights(craft,tube,8,last[6][1]+2.84,-12,.91)
  tube([0,12,0],[0,60,0],.56,rail)
  tube([-6,41,0],[6,41,0],.25,steel)
  for(const side of [-1,1]){
   tube([side*8.8,6,0],[side*6,41,0],.11,steel)
   tube([side*6,41,0],[0,58,0],.11,steel)
   tube([0,58,0],[0,7,side*23],.13,steel)
   if(distress){
    // The jib is down and the reefed main hangs slack above the boom.
    if(side>0){
     for(let j=0;j<8;j++){
      const a=j/8,b=(j+1)/8
      tube([6*a,16+1.5*a,.7+23*a],[6*b,16+1.5*b,.7+23*b],1.18+.24*sin(j*2),white,8)
     }
     for(let f of [.15,.47,.81])tube([6*f,16+1.5*f,.7+23*f],[6*f+.08,16.02+1.5*f,1.08+23*f],1.5,trim)
     const flag=[[0,40,0],[0,51,0],[2,50,17],[2,39,17]]
     triangle(flag[0],flag[1],flag[2],0xff5016);triangle(flag[2],flag[3],flag[0],0xff5016)
     for(const face of [-1,1]){
      const point=(z,y)=>[2*z/17+.1*face,y-z/17,z]
      const corners=[point(2,43),point(2,48),point(7,48),point(7,43)]
      triangle(corners[0],corners[1],corners[2],0x18181a);triangle(corners[0],corners[2],corners[3],0x18181a)
      for(let k=0;k<14;k++){
       const rim=i=>point(12+2.54*cos(PI*i/7),45.5+2.54*sin(PI*i/7))
       triangle(point(12,45.5),rim(k),rim(k+1),0x18181a)
      }
     }
    }
    continue
   }
   // Two different cuts, an overlapping jib and a battened mainsail.
   const panel=(u,f)=>[f*(u*6+3.5*sin(u*PI)),(side>0?58:51)*(1-f)+f*(15+u*1.5),side*(.7+f*23*u)]
   for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const a=i/8,b=(i+1)/8,c=j/8,d=(j+1)/8
    const A=panel(a,c),B=panel(b,c),D=panel(a,d),E=panel(b,d)
    const color=race>=0&&side<0?(i===0||j===6?white:j===4?navy:team):j===6?trim:j===5?0xffbe57:j===7?navy:i%2?0xf9f4e2:0xfffcf1
    if(j)yard.canvasPanel(A,B,E,color)
    yard.canvasPanel(A,E,D,color)
    if(j===7)tube(D,E,.24,rail)
    if(j===2||j===4)tube(D,E,.063,0xc8baa1,4)
    if(i===7)tube(B,E,.092,navy,4)
   }
  }
  tube([0,15,.7],[6,16.5,23.7],.42,0xac7945)
  tube([6,16.5,23.7],[0,7,21],.16,teak)
  for(let side of [-1,1]){
   tube([side*6.7,6.3,15],[side*6.7,7.67,15],.82,steel,9)
   tube([side*6.7,7.67,15],[side*6.7,7.91,15],1,rail,9)
   tube([side*6.7,7.77,15],[side*8.28,8,-7],.105,trim)
   tube([side*8.28,8,-7],[6,16.5,-23.7],.11,trim)
   tube([side*4,13,6],[0,24,0],.11,teak)
  }
  tier(6.2,5.5,2.13,9,10.06,teak)
  for(let j=0;j<4;j++)tier(7+.83*j,.29,1.65,10.07,10.27,navy)
  triangle([0,60,0],[0,57,0],[0,59,8],red)
 }else{
  // Pilothouse cruiser. Extend the visor and fit a raised spinning radar.
  tier(12.18,.52,6.33,-7.03,10.8,white)
  tier(12.7,.29,6.35,-7.04,10.82,trim)
  railLights(craft,tube,5.8,12.99,-6.34,.92)
  tier(13,.37,2.25,-4,-.6,navy)
  tier(13.37,.16,2,-3.77,-.8,0x52848a)
  tube([0,13,4],[0,17,4],.42,rail)
  tube([0,16,4],[0,17.2,4],1.17,white,12)
  tube([0,13,7],[0,20.5,7.9],.21,white)
  tube([0,20.5,7.9],[0,21.3,8],.39,0xffedbb)
  tier(7.35,.55,2.62,-19,-13,white,.17)
  tier(7.9,.18,2.32,-18.7,-13.3,0x34566b)
  // Swim step, stainless grab handles, fenders and paired outboard cowls.
  tier(6.17,.55,7.2,23,25.2,white)
  for(let side of [-1,1]){
   const x=side*3
   tube([side*5,13,6],[side*5.9,21.7,8],.092,steel)
   tube([side*5.8,11.75,-4.4],[side*5.8,11.75,8.9],.14,rail)
   tube([side*6.05,8.48,-5.55],[side*6.05,8.48,9.6],.18,navy)
   tube([side*4.3,8.5,-5.68],[side*1.2,11.24,-5.07],.093,rubber)
   tube([side*9,4.48,16],[side*9.53,4.48,1],.16,white)
   tube([side*9.52,4.48,1],[side*8.09,4.76,-12],.16,white)
   tier(7.42,.45,1.56,16,21,0xc59560,0,side*5)
   for(let z of [-3,12]){
    tube([side*(z<0?9.04:9.13),z<0?8.57:8.9,z],[side*10,6.7,z+.33],.095,teak)
    tube([side*10,6.7,z+.33],[side*10.24,3.8,z+.9],.56,white,10)
    tube([side*10.24,3.8,z+.9],[side*10.26,3.52,z+.95],.48,navy)
   }
   tier(-1.6,5.6,1.05,25,28,rubber,0,x)
   tier(2.38,1.3,1.2,23,26.9,steel,0,x)
   tier(3.64,3.24,2.13,24.5,29.9,0x263544,.14,x)
   tier(6.88,.42,2,24.65,29.77,trim,0,x)
   tier(7.3,.85,2,24.65,29.77,0x354c5b,.55,x)
   for(let j=0;j<3;j++)tier(5.27+.37*j,.15,1.26,29.82-j*.017,29.95-j*.017,rubber,0,x)
   tube([x,6.1,24.55],[x*.8,7.1,23],.2,rubber)
  }
 }
 const hull=mesh();marineWindows(hull.geometry,hull.material)
 bindLivery(craft,hull,sail?liveries.sail:liveries.motor)
 if(sail)windMotion(hull.material,distress?"signal":"mainsail")
 const deckHeight=deckSurface(hullCurve(last))
 const crew=distress?crewRig([
  [-1.14,6,20.5,1.87,0x245170,0xff6420,0xac7049,white,'sos'],
  [-4.83,6,13.45,-1.33,0xb93a24,0xffb823,0xf1b98a,navy,'sos'],
  [3.95,6,13.38,.21,0x153f48,0xff5821,0xcd955e,0xffdb48,'sos']
 ],deckHeight,true):race>=0?raceCrew(race,deckHeight,team):deckCrew(sail,'',deckHeight)
 craft.add(hull,crew)
 const pads=[[0,0,2,7.28,9.41,.46,0,.81]]
 for(const side of [-1,1])pads.push([side*5,0,18.5,2.3,3.4,.46,0,.71],[side*4.3,0,-18,1.26,2,.46])
 contactPads(hull,pads,deckHeight)
 {
  const detail=shipyard()
  for(const s of [-1,1]){
   const x=s*6.6
   // Coiled line in the stern, with a loose end leading to the winch.
   for(let j=0;j<3;j++){
    const point=i=>{
     const a=i*PI/6,r=.99-.21*j,u=x+r*cos(a),v=12+1.47*r*sin(a)
     return [u,deckHeight(u,v,6)+.11,v]
    }
    for(let i=0;i<12;i++)detail.tube(point(i),point(i+1),.103,0xddbb82,4)
   }
   detail.tube([x,deckHeight(x,13,6)+.17,13],[s*6.7,sail?7.7:6.99,15],.1,0xd4ac78,4)
  }
  detail.tier(13.05,.2,2,-4.3,-1.43,navy)
  detail.tier(13.25,.13,1.73,-4.06,-1.69,0x649ba7)
  for(const s of [-1,1]){
   detail.tube([s*1.77,13.39,-4.24],[s*1.77,13.39,-1.56],.088,steel)
   detail.tube([s*.5,13.39,-1.58],[s*1.57,13.39,-1.58],.13,steel)
  }
  inspectFittings(hull,detail,680)
 }
 if(!sail){
  const scanner=shipyard()
  scanner.tier(0,.67,3.46,-.6,.6,white,.14)
  const radar=craft.userData.scanner=scanner.mesh()
  radar.position.set(0,17.2,4);craft.add(radar)
 }
 return craft
}
// Sheltered swimming area alongside the anchored yacht. Keep the swimmers
// at water height independently of the hull's roll and pitch.
// Inflatable faces local +Z. Reuse the mould across anchored yachts.
let flamingoMould
function flamingoFloat(){
 if(flamingoMould)return flamingoMould.clone()
 const float=flamingoMould=new T.Group()
 float.name='Flamingo float'
 const pink=0xff5087,rose=0xdd2866,blush=0xff91af,black=0x191c31
 const vinyl=new T.MeshPhongMaterial({color:pink,shininess:48,specular:0x694153})
 const ring=new T.Mesh(new T.TorusGeometry(2.31,.837,12,44),vinyl)
 ring.rotation.x=-PI/2;ring.scale.y=1.12;ring.scale.z=.91
 const neck=new T.CatmullRomCurve3([
  new V(0,0,2.47),new V(0,.93,2.96),new V(0,1.84,2.98),
  new V(0,2.97,2.42),new V(0,3.78,2.61),new V(0,4.02,3.23)
 ])
 float.add(ring,new T.Mesh(new T.TubeGeometry(neck,28,.43,10,false),vinyl))
 float.add(figure(add=>{
  add(0,.4,2.69,.69,.83,.68,pink)
  add(0,4,3.23,.73,.72,.86,pink)
  add(0,3.9,3.96,.54,.42,.58,0xffebcb,0,.21)
  add(0,3.47,4.38,.4,.58,.321,black,0,-.37)
  add(0,.59,-2.74,.83,.56,1.02,pink,0,.45)
  add(0,1.01,-3.37,.43,.41,.83,rose,0,.52)
  for(const side of [-1,1]){
   add(side*.653,4.12,3.45,.094,.193,.184,0xfff3de)
   add(side*.731,4.124,3.483,.054,.124,.117,black)
   add(side*.774,4.17,3.521,.018,.034,.031,white)
   add(side*2.84,.16,-.4,.426,.561,1.47,rose,0,.11)
   for(let j=0;j<3;j++)add(side*3.13,.41-j*.234,-.61+j*.33,.163,.158,.93-j*.093,j===1?pink:blush,0,.18)
  }
 }))
 return float
}
function swimParty(){
 const flat=new T.Quaternion().setFromAxisAngle(new V(1,0,0),-PI/2)
 const group=new T.Group(),people=[]
 S.add(group)
 for(let i=0;i<3;i++){
  let body=new T.Group(),skin=[0xd69363,0xffc499,0x955636][i],cap=[0xff502b,0xffd545,0x38e1ce][i]
  group.add(body)
  const riding=i===1,person=new T.Group()
  body.add(person)
  if(riding){
   body.add(flamingoFloat())
   person.position.set(0,.72,-.35)
   person.rotation.x=-.22
  }
  const torso=shipyard()
  let prev
  for(const [y,w,d] of [[-1.55,.79,.5],[-.67,.87,.61],[.14,1.08,.73],[.46,1.17,.66],[.63,.91,.54],[.83,.36,.34]]){
   const ring=Array.from({length:12},(_,j)=>[w*cos(j*PI/6),y,d*sin(j*PI/6)])
   if(prev)torso.bridge(prev,ring,y>.45?skin:i===2?0x154067:cap)
   prev=ring
  }
  torso.cap(prev,skin)
  person.add(torso.mesh())
  oval(person,skin,0,.825,.074,.315,.594,.32)
  const swimmer=fittedHead(person,skin,0x32231e,-1,0,1.49,.15,.643,add=>{
   add(0,.603,.12,.941,.69,.938,cap)
   add(0,.471,.111,.947,.089,.941,white)
   for(const s of [-1,1]){
    add(s*.34,.11,-.81,.345,.219,.17,0x152637)
    add(s*.34,.12,-.875,.282,.165,.14,0x377e92)
    add(s*.28,.18,-1,.12,.025,.02,0xcde7eb)
    add(s*.77,.09,-.28,.059,.076,.47,0x182534)
   }
  })
  swimmer.rotation.y=PI
  const arms=[-1,1].map(side=>{
   const arm=new T.Group(),elbow=new T.Group(),hand=new T.Group()
   person.add(arm);arm.add(elbow);elbow.add(hand)
   arm.position.set(side*1.01,.43,0)
   elbow.position.x=side*1.18;hand.position.x=side*1.04
   arm.add(figure(add=>{
    add(0,0,0,.368,.35,.37,skin)
    add(side*.57,0,0,.763,.289,.309,skin)
   }))
   elbow.add(figure(add=>{
    add(0,0,0,.239,.247,.247,skin)
    add(side*.47,0,0,.637,.215,.229,skin)
   }))
   hand.add(figure(add=>{
    add(side*.19,0,0,.352,.115,.212,skin)
    add(side*.114,0,.183,.184,.081,.096,skin)
   }))
   return {side,arm,elbow,hand}
  })
  let ripple=new T.Mesh(new T.RingGeometry(.92,1,32),new T.MeshBasicMaterial({
   transparent:true,depthWrite:false,opacity:.37,color:0xb9eeee,side:T.DoubleSide}))
  ripple.rotation.x=-PI/2;body.add(ripple)
  people.push({body,person,swimmer,arms,ripple})
 }
 function pose(clock){
  people.forEach(({body,person,swimmer,arms,ripple},i)=>{
   const riding=i===1,phase=clock*(2.19+i*.18)+i*2,cycle=(phase*.21)%1
   const turn=sin(phase*.51),breath=sin(phase+.3)
   body.position.set((i-1)*16+4*sin(.22*phase),(riding?.56:.28)+(riding?.14:.19)*breath,6*cos(.29*phase+i))
   body.rotation.set(riding?.047*cos(phase*.89):0,i===0?1.04:i===2?-1.16:.6*sin(.32*phase),riding?.053*sin(phase*.67):0)
   person.rotation.set(riding?-.22+.04*breath:.19+.1*breath,(riding?.083:.29)*turn,(riding?.04:.129)*cos(phase))
   swimmer.rotation.set(.09*sin(phase*.72)+person.rotation.x,PI+.39*sin(.41*phase+i),-.069*turn,'YXZ')
   for(const {side,arm,elbow,hand} of arms){
    const stroke=phase+side*.78
    arm.rotation.set(0,-side*(riding?.18:.58+.41*cos(stroke)),side*(riding?-.21:-.53+.26*sin(stroke)),'YXZ')
    elbow.rotation.set(0,-side*(riding?.88+.11*turn:.98+.59*sin(stroke)),side*(riding?.12:.23+.21*cos(stroke)),'YXZ')
    hand.rotation.set(.29*sin(stroke),-side*.27,-side*(riding?.49:.14+.25*cos(stroke)))
   }
   ripple.quaternion.copy(body.quaternion).invert().multiply(flat)
   ripple.position.set(0,0,.52-body.position.y).applyQuaternion(ripple.quaternion)
   ripple.scale.setScalar((riding?3.46:2.5)+cycle*4);ripple.material.opacity=.32*(1-cycle)*smooth(0,.12,cycle)
  })
 }
 return {body:group,kind:'Swimmers',pose,update(ship){
  let p=ship.body.position
  group.position.set(p.x,0,p.z+36)
  group.visible=ship.body.visible&&Math.hypot(p.x-x,p.z-z)<1800&&weather.rainfall.value<.55&&weather.night.value<.6
  if(group.visible)pose(t)
 }}
}
// Local wake coordinates run aft from the bow. The clock also advances
// while the voyage is held for a photograph. Powered bows also throw spray.
function craftWake(kind,tug,length,width){
 const twin=kind==='Catamaran'
 const passive=kind==='Sailing regatta'||kind==='Catamaran'||kind==='Paddleboarders'||kind==='Kayak'||kind==='Sailboat'||kind==='Vintage schooner'
 const scale=tug?1:length/30
 const span=tug?460:204
 const geo=new T.PlaneGeometry(tug?232:128,span,28,42)
 geo.rotateX(-PI/2);geo.translate(0,.42,span/2-(tug?168:31))
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  defines:tug?{TOW:1}:kind==="Ferry"?{FERRY:1}:twin?{TWIN:1}:{},
  uniforms:{...weather,...seaUniforms,grain:{value:grain},power:{value:0},flowRate:{value:0},drive:{value:passive?0:1}},
  vertexShader:swellShader+`uniform float power,weatherTime;
   varying vec2 local;
   void main(){
    local=position.xz;
    vec3 p=position;
    #ifdef TOW
     float z=p.z+166.,beam=16.;
    #else
     float z=p.z+29.,beam=9.;
    #endif
    #ifdef FERRY
     float edge=beam*(1.-.31*exp(-max(z,0.)*.33))+.25*z;
    #else
     float edge=beam*smoothstep(-3.,beam*1.9,z)+.25*z;
    #endif
    float ridge=1.-smoothstep(0.,beam*.7,abs(abs(p.x)-edge));
    #ifdef TWIN
     // The two narrow bows cut the surface independently.
     ridge=.52*(1.-smoothstep(0.,3.6,abs(abs(p.x)-11.-.27*z)));
    #endif
    p.y+=power*ridge*(1.-smoothstep(0.,beam*5.,z))*(1.8+.6*sin(z*.64-weatherTime*6.));
    vec4 world=modelMatrix*vec4(p,1.);
    world.y+=surfaceAt(world.xz).z;
    gl_Position=projectionMatrix*viewMatrix*world;
   }`,
  fragmentShader:`uniform sampler2D grain;
   uniform float weatherTime,power,dusk,night,rainfall,mistLevel,flowRate,drive;
   varying vec2 local;
   float band(float x,float w){return 1.-smoothstep(0.,w,abs(x));}
   void main(){
    if(!gl_FrontFacing)discard;
    #ifdef TOW
     float z=local.y+166.,beam=16.,hull=75.,end=282.;
    #else
     float z=local.y+29.,beam=9.,hull=56.,end=199.;
    #endif
    vec2 flow=vec2(local.x,local.y-weatherTime*flowRate);
    vec2 swell=texture2D(grain,flow/vec2(3400.,6200.)).rg-.5;
    vec2 curl=texture2D(grain,flow/vec2(1536.,2650.)).rg-.5;
    vec2 eddy=flow+curl*vec2(4.,9.);
    vec3 foam=texture2D(grain,eddy/vec2(476.,905.)).rgb;
    float fleck=texture2D(grain,eddy/135.).r;
    float bubbles=smoothstep(.24,.81,.44*foam.r+.34*fleck+.22*foam.g);
    float age=smoothstep(12.,end,z);
    float x=abs(local.x+curl.x*(2.+age*7.)+foam.b-.5+swell.r*(1.6+age*17.));
    #ifdef FERRY
     float edge=beam*(1.-.31*exp(-max(z,0.)*.33))+.25*z;
    #else
     float edge=beam*smoothstep(-3.,beam*1.9,z)+.25*z;
    #endif
    float width=2.8+.045*z;
    float wave=sin(.34*z-.91*x+weatherTime*3.1+curl.g*1.4);
    float v=band(x-edge,width)+(.39+.32*wave)*band(x-edge+width*1.46,width*.69);
    float shoulder=band(x-beam*smoothstep(-1.,beam*1.8,z),3.7)*(1.-smoothstep(hull*.8,hull+14.,z));
    float aft=max(0.,z-hull);
    float jets=band(x-3.,4.3+.122*aft)*smoothstep(hull-5.,hull+6.,z);
    float breaker=(.88*v+shoulder*.87+jets*drive*(.71+.38*foam.g));
    float fade=smoothstep(0.,9.,z)*(1.-smoothstep(hull*.98,end,z));
    float churn=band(x,beam+aft*.19)*smoothstep(0.,27.,aft);
    #ifdef FERRY
     fade=smoothstep(-1.,3.,z)*(1.-smoothstep(hull*.98,end,z));
     breaker+=(1.-smoothstep(10.,38.,z))*(.48+bubbles)*band(x-edge-wave*.84,2.1);
    #endif
    float wash=(breaker+(.12+.24*drive)*churn)*fade;
    #ifdef TWIN
     // Local X is in hull metres. Each transom sheds a narrow ribbon
     // of aerated water, with smaller waves crossing between the hulls.
     float lateral=x-11.;
     float crest=3.65*smoothstep(0.,12.,z)+.29*z;
     float lip=band(abs(lateral)-crest,2.4+.042*z);
     float cut=band(abs(lateral)-3.65*smoothstep(0.,12.,z),2.1);
     float spread=3.6+.073*aft;
     float track=band(lateral-.033*aft-wave*.63,spread);
     float ripple=band(lateral+.146*aft,2.3+.038*aft);
     float trail=(track*(.85+.31*bubbles)+.34*ripple)*smoothstep(52.,61.,z);
     wash=fade*(.83*lip+.58*cut*(1.-smoothstep(48.,62.,z))+trail);
    #endif
    #ifdef TOW
     // The bridle splits the prop wash, then each bundle trails small eddies.
     float along=local.y+23.;
     float row=mod(along,62.);
     float sides=band(x-24.-row*.11,3.+row*.04);
     float corners=band(x-23.,6.)*(1.-smoothstep(1.,24.,row));
     float tail=band(x,31.)*smoothstep(183.,194.,along);
     wash+=smoothstep(-5.,3.,along)*(1.-smoothstep(182.,258.,along))*
       (.48*sides+.81*corners+.36*tail+.4*band(x,28.)*(1.-smoothstep(0.,9.,along)));
    #endif
    float patches=smoothstep(-.34,.32,swell.g+.69*curl.g+.32*foam.r-.16);
    float breakup=mix(.87,.16+.98*patches,smoothstep(5.,hull*1.6,z));
    float alpha=min(.78,wash*(.16+.89*bubbles+.39*curl.y)*breakup)*power;
    alpha*=1.-smoothstep(.6,1.,abs(local.x)/(beam*7.1));
    vec3 tint=mix(vec3(.77,.91,.90),vec3(.99,.84,.72),dusk);
    tint*=1.-.25*rainfall-.18*mistLevel;
    tint=mix(tint,vec3(.23,.54,.68),night);
    float fireflies=smoothstep(.52,.84,bubbles*.58+fleck*.42);
    tint+=night*vec3(.015,.63,.76)*(.11+.83*fireflies)*smoothstep(24.,79.,z);
    gl_FragColor=vec4(tint*(.77+.23*fleck),alpha);
   }`
 })
 const wake=new T.Mesh(geo,mat)
 if(!tug)wake.scale.set(width/10,min(1.55,scale),scale)
 if(twin)wake.scale.x=1
 wake.userData.strength=kind==='Paddleboarders' ? .52 : kind==='Kayak' ? .32 : twin ? .79 : passive ? .55 : kind==='Motorboat' ? 1 : .84
 if(passive)return wake
 // Small ballistic fans at the two bow shoulders. Each particle has a
 // fixed launch seed; a camera zoom changes apparent size, not its path.
 const drops=new T.BufferGeometry(),seeds=[]
 let seed=817
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<320;i++)seeds.push(i%2?1:-1,random(),random())
 drops.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
 drops.boundingSphere=new T.Sphere(new V(0,1,tug?-149:-17),46)
 const spray=new T.Points(drops,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:mat.uniforms,defines:mat.defines,
  vertexShader:swellShader+`uniform float weatherTime,power;
   varying float alpha;
   void main(){
    float k=position.y,h=fract(position.z*53.7);
    float age=fract(weatherTime*(1.45+.88*h)+k);
    #ifdef TOW
     vec3 p=vec3(11.+7.*k,0.,-161.+14.*k);
    #else
     vec3 p=vec3(4.+6.*k,0.,-26.+12.*k);
    #endif
    p.x=(p.x+age*(2.+7.*h))*position.x;
    p.z+=age*(10.+h*6.);
    p.y=.66+power*age*(1.-age)*(3.+10.*h*h);
    vec4 world=modelMatrix*vec4(p,1.);
    world.y+=surfaceAt(world.xz).z;
    vec4 eye=viewMatrix*world;
    gl_Position=projectionMatrix*eye;
    float size=185.*projectionMatrix[1][1]/max(1.,-eye.z);
    gl_PointSize=clamp(size*(1.3-h),1.,6.);
    alpha=power*(1.-age)*min(1.,size)*step(0.,cameraPosition.y);
   }`,
  fragmentShader:`varying float alpha;
   uniform float night,dusk;
   void main(){
    float soft=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(vec3(.99,.98-.11*dusk,.96-.14*dusk)*(1.-night*.61),.77*alpha*soft);
   }`
 }))
 wake.add(spray)
 return wake
}
// Repaint the same small pair of name boards each sailing. The label
// belongs to the hull and follows it even when it changes lanes.
const nameBoards={
 'Cruise ship':[32,12,-75,45,7],'Container ship':[34,12,-70,44,7],
 'Sailboat':[9.64,3.04,2.5,11.6,2.18],'Motorboat':[9.64,3.04,2.5,11.6,2.18],
 'Superyacht':[16.01,3.85,-10,26,2.95],'Fishing boat':[12.1,4.65,-5.5,11.25,2.5],
 'Tug and log boom':[12.14,15,-131,21,3.5],'Vintage schooner':[0,0,0,14,3.5]
}
const namePool=['Silver Kelp','Juniper','Wild Rose','First Light','Otter Bay','Wren','Sea Glass','Mistral','Sea Finch','Blue Heron','Madrona','Osprey','Westerly','Spruce','Drift Tide','Copper Sky','Salal','Ripple','Solstice','Sundog','Calypso','Wayfarer','North Wind','Sea Pearl']
let availableNames=[]
function nameCraft(ship){
 const spec=nameBoards[ship.kind]
 if(!spec)return
 if(!availableNames.length)availableNames=shuffled(namePool.filter(name=>!traffic.some(s=>s.title===name)))
 ship.title=availableNames.pop()
 if(!ship.plates){
  const [w,y,z,width,height]=spec
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=64
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const mat=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2})
  const small=ship.kind==='Sailboat'||ship.kind==='Motorboat'
  const geometry=new T.PlaneGeometry(width,height,small?14:1)
  ship.plates=ship.kind==='Vintage schooner'?[0]:[-1,1]
  ship.plates=ship.plates.map(side=>{
   const face=small&&side<0?geometry.clone():geometry
   if(small){
    // Wrap the paint over the flared topsides defined by smallCraft.rim.
    const p=face.attributes.position
    for(let i=0;i<p.count;i++){
     const along=z-side*p.getX(i),h=y+p.getY(i)
     const scale=.89+.11*(h-1.23-.0022*along*along)/3.41
     const inset=along<scale?(scale-along)*1.5/13:(along-scale)*.5/15
     p.setZ(i,9.5*scale-inset+.12-w)
    }
    face.computeVertexNormals()
   }
   const plate=new T.Mesh(face,mat)
   plate.position.set(side*w,y,z);plate.rotation.y=side*PI/2
   if(ship.kind==='Vintage schooner'){
    const [[,low,base],[,high,top]]=ship.body.userData.transom
    plate.position.set(0,(low+high)/2,(base+top)/2)
    plate.rotation.x=Math.atan2(top-base,high-low)
    plate.translateZ(.065)
   }
   if(ship.kind==='Container ship'){
    const slope=w*.08/(26*.84-.5)
    plate.position.x=side*(w*.92+(y-.5)*slope+.16)
    plate.rotateX(Math.atan(slope))
   }
   ship.body.add(plate);return plate
  })
 }
 const map=ship.plates[0].material.map,c=map.image.getContext('2d')
 c.clearRect(0,0,384,64)
 c.fillStyle=['Container ship','Cruise ship','Vintage schooner','Superyacht','Motorboat','Fishing boat'].includes(ship.kind)?'#fff1c8':'#102d49'
 c.font='bold 46px Georgia';c.textAlign='center'
 c.fillText(ship.title.toUpperCase(),192,48,358);map.needsUpdate=true
}
function createCraft([kind,u,v,bearing,cruise,start,end,path,model]){
 let ferry=kind==='Ferry',yacht=kind==='Superyacht',fishing=kind==='Fishing boat'
 const tug=kind==='Tug and log boom',schooner=kind==='Vintage schooner'
 const patrol=kind==='Navy frigate'
 const special={'Cruise ship':[224,36],'Container ship':[206,34],Catamaran:[42,15]}[kind]
 const racer=kind==='Sailing regatta'?cruise-32:-1
 let body
 if(racer>=0)body=smallCraft(true,racer)
 else if(special)body=passageShip(kind)
 else body=patrol?patrolFrigate():tug?tugAndBoom():schooner?tallShip():ferry?buildFerry(model):kind==='Paddleboarders'?boardGroup():kind==='Kayak'?kayak():yacht||fishing?coastalVessel(yacht):smallCraft(kind==='Sailboat')
 if(fishing)fishingGear(body)
 let length=special?special[0]:patrol?118:tug?167:schooner?85:ferry?ferryTypes[model].length:yacht?82:fishing?41:kind==='Paddleboarders'?19:kind==='Kayak'?18:30
 let width=special?special[1]:patrol?18:tug?25:schooner?16:ferry?ferryTypes[model].width:yacht?16:fishing?13:kind==='Paddleboarders'?14:kind==='Kayak'?4:10
 S.add(body)
 const wake=craftWake(kind,tug,length,width)
 if(kind==='Paddleboarders'){
  // Keep one wave-conforming trail centred behind each board.
  // Scale each mesh in world space, preserving shader-local wave coordinates.
  wake.scale.set(.214,.4,.32)
  for(let i=1;i<3;i++)wake.add(new T.Mesh(wake.geometry,wake.material))
 }
 S.add(wake)
 const crew=body.children.find(child=>child.name==='Crew')
 return {kind,body,crew,path,racer,swimmers:yacht?swimParty():null,wake,u,v,bearing,cruise,start,end,started:false,pace:0,q:start,heading:0,length,width}
}
const traffic=R?lanes.map(createCraft):[]
// The patrol follows an inner circuit in the Strait, independent of the
// passenger ferry. Only insert it into the active traffic on selected trips.
const patrolLane=ferryLane(124,[[7290,-13700],[8450,-15600],[10300,-17400],[11800,-18300],
 [12250,-17950],[11200,-16400],[9440,-14800],[8050,-13520]],'patrol')
patrolLane[0]='Navy frigate'
const patrolShip=R?createCraft(patrolLane):null
if(patrolShip)patrolShip.body.visible=patrolShip.wake.visible=false
// Roaming craft keep the same straight-course prediction as scheduled boats.
// Only recycle a hull when it is well outside photo and collision range.
const spareCraft=[]
const sightingMode='balanced'
let nextLocalBoat=0
function resetLocalBoats(){
 for(const ship of traffic.splice(lanes.length)){
  ship.body.visible=ship.wake.visible=false
  spareCraft.push(ship)
 }
 nextLocalBoat=t+4
}
function daytimeCraft(kind){
 return kind==='Kayak'||kind==='Paddleboarders'||kind==='Sailing regatta'
}
function localBoats(){
 if(t<nextLocalBoat||speed<1||intro||secured)return
 nextLocalBoat=t+2
 // Resting lanes are absent even in free roam after dark. Only
 // recycle the temporary craft appended after the scheduled fleet.
 const scheduled=lanes.length-restingLanes.length
 for(let i=traffic.length-1;i>=scheduled;i--){
  const ship=traffic[i]
  if(Math.hypot(ship.body.position.x-x,ship.body.position.z-z)<4300)continue
  ship.body.visible=ship.wake.visible=false
  spareCraft.push(traffic.splice(i,1)[0])
 }
 if(traffic.length>=scheduled+(sightingMode==="quiet"?3:sightingMode==="lively"?6:5)||incident||highlight?.danger||
    traffic.filter(s=>s.body.visible&&Math.hypot(s.body.position.x-x,s.body.position.z-z)<1450).length>=2)return
 for(let attempt=0;attempt<6;attempt++){
  const side=Math.random()<.5?-1:1,offset=side*(510+Math.random()*280)
  const reach=attempt<3?2300:1650
  const u=x+sin(yaw)*reach+cos(yaw)*offset,v=z-cos(yaw)*reach+sin(yaw)*offset
  const bearing=yaw+(side>0?PI:0)+side*(Math.random()*.26-.13)
  const end=attempt<3?2100:1120
  let clear=true
  for(let j=0;j<=end&&clear;j+=40){
   const a=u+j*cos(bearing),b=v+j*sin(bearing)
   if(hitsPier(a,b,bearing+PI/2)||dry(a,b)||dry(a+70*sin(bearing),b-70*cos(bearing))||dry(a-70*sin(bearing),b+70*cos(bearing)))clear=false
  }
  if(!clear||traffic.some(s=>Math.hypot(s.body.position.x-u,s.body.position.z-v)<850))continue
  if(inFerryLane(u,v,65)||inFerryLane(u+end*cos(bearing),v+end*sin(bearing),65))continue
  if(trouble.body.visible&&trouble.body.position.distanceTo(new V(u,0,v))<350)continue
  const kind=attempt<3&&Math.random()<.22?'Catamaran':attempt>=3||Math.random()<.24?(Math.random()<.5?'Paddleboarders':'Kayak'):smallBoats[Math.floor(Math.random()*smallBoats.length)]
  if(sceneKey==='night'&&daytimeCraft(kind))continue
  if(kind==='Paddleboarders'&&[0,end/2,end].some(d=>{
   const a=u+d*cos(bearing),b=v+d*sin(bearing)
   return ![0,PI/2,PI,PI*1.5].some(angle=>dry(a+240*cos(angle),b+240*sin(angle)))
  }))continue
  const index=spareCraft.findIndex(s=>s.kind===kind)
  const ship=index<0?createCraft([kind]):spareCraft.splice(index,1)[0]
  if(index>=0)ship.body.userData.repaint?.()
  nameCraft(ship)
  const cruise=ship.kind==='Paddleboarders'?8:ship.kind==='Kayak'?14:ship.kind==='Sailboat'||ship.kind==='Catamaran'?30:45
  Object.assign(ship,{u,v,bearing,cruise,start:0,q:0,end,started:true,pace:cruise,waiting:false,rate:1,yielding:false})
  paceCrossing(ship)
  traffic.push(ship)
  nextLocalBoat=t+8*sightingGap()
  break
 }
}
// One additive sprite batch for running lights, reflected in the same sea pass.
// A single tapered mesh approximates light scattered in sea air. Fade
// the edges and the far end, including when looking across the beam.
function lightShaft(length,width,tint=0xffe8b0,sections=1){
 const g=new T.CylinderGeometry(width,1.6,length,sections>1?64:24,sections,true).translate(0,length/2,0)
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
 const spot=new T.SpotLight(0xfff5da,0,365,.26,.68,0)
 const shaft=lightShaft(235,51),aim=new V()
 S.add(spot,spot.target,shaft)
 return ()=>{
  let night=weather.night.value
  spot.intensity=night*2.65
  shaft.visible=boat.visible&&night>.005
  if(!night)return
  let a=-boat.rotation.y
  spot.position.set(0,61,-82).applyQuaternion(boat.quaternion).add(boat.position)
  // Keep the beam and the pool on the sea aimed at the same patch.
  spot.target.position.set(boat.position.x+sin(a)*232,0,boat.position.z-cos(a)*232)
  aim.subVectors(spot.target.position,spot.position).normalize()
  shaft.position.copy(spot.position)
  shaft.quaternion.setFromUnitVectors(upAxis,aim)
  shaft.material.uniforms.strength.value=night*.33
 }
}
const lightBow=R?bowLight():null
// A single instanced strip per visible sidelight, following the same sea surface
// as the hull. The reflected lamp lies between the eye and the vessel.
function sideGlints(){
 const patch=new T.PlaneGeometry(2,2,3,16)
 const g=new T.InstancedBufferGeometry()
 g.setIndex(patch.index);g.setAttribute('position',patch.attributes.position)
 const lamps=new T.InstancedBufferAttribute(new Float32Array(128*4),4)
 g.setAttribute('lamp',lamps)
 const mesh=new T.Mesh(g,new T.ShaderMaterial({
  uniforms:{...weather,...seaUniforms,grain:{value:grain}},
  transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  vertexShader:swellShader+`
   attribute vec4 lamp;
   varying vec2 local,site;
   varying vec3 lightTint;
   uniform float density,night;
   void main(){
    vec2 offset=cameraPosition.xz-lamp.xz;
    float d=max(1.,length(offset));
    vec2 along=offset/d;
    float reach=d*lamp.y/max(1.,lamp.y+cameraPosition.y);
    float lengthScale=min(58.,min(reach*.79,d*.27));
    float width=clamp(lamp.y*.22,3.,11.);
    site=lamp.xz+along*(reach+position.y*lengthScale)+vec2(-along.y,along.x)*position.x*width;
    local=position.xy;
    lightTint=abs(lamp.w)*(lamp.w>0.?vec3(.02,.88,.27):vec3(1.,.031,.012))*night*exp(-d*d*density*density)*(1.-smoothstep(700.,1750.,d));
    vec3 surface=vec3(site.x,surfaceAt(site).z+.37,site.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
   }`,
  fragmentShader:`
   uniform float seaTime;
   uniform sampler2D grain;
   varying vec2 local,site;
   varying vec3 lightTint;
   void main(){
    vec2 chop=texture2D(grain,site/420.+seaTime*vec2(.018,-.029)).rg-.5;
    float band=sin(local.y*68.+chop.x*9.+seaTime*3.7);
    float streak=smoothstep(-.13,.72,band*.56+chop.y);
    float crosswise=local.x+chop.x*.68;
    float fade=(1.-smoothstep(.52,1.,abs(local.x)))*(1.-smoothstep(.05,1.,abs(local.y)));
    gl_FragColor=vec4(lightTint,fade*exp(-6.*crosswise*crosswise)*(.017+.22*streak));
   }`
 }))
 mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=2;S.add(mesh)
 return {mesh,lamps}
}
// A small overlap at the bow lets both lenses read head-on. Fade the
// far lens through the turn and blend into the stern sector separately.
function sideVisibility(angle){
 return smooth(-30,-5,angle)*(1-smooth(104,121,angle))
}
function navigationLights(){
 const reflections=sideGlints()
 reflections.mesh.layers.set(1);C.layers.enable(1)
 const geometry=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(768*3),3)
 const tint=new T.BufferAttribute(new Float32Array(pos.array.length),3)
 const gain=new T.BufferAttribute(new Float32Array(pos.count),1)
 geometry.setAttribute('gain',gain)
 geometry.setAttribute('position',pos);geometry.setAttribute('tint',tint)
 const lamps=new T.Points(geometry,new T.ShaderMaterial({
  uniforms:{...weather,lampHeight:{value:0},reflectedLamp:{value:false}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute float gain;attribute vec3 tint;varying vec3 glow;varying float sidelight;uniform float night,density,lampHeight;uniform bool reflectedLamp;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    float d=length(p.xyz);
    bool windowLight=tint.b<0.;
    glow=gain*abs(tint)*night*exp(-d*d*density*density);
    gl_Position=projectionMatrix*p;
    sidelight=step(.65,abs(tint.r-tint.g));
    float pixels=lampHeight*projectionMatrix[1][1]*.5/max(1.,-p.z);
    float halo=clamp(8650./max(d,1.),10.,32.);
    if(windowLight){
     gl_PointSize=clamp(15.*pixels,1.,96.);
     glow*=reflectedLamp?0.:smoothstep(.3,1.8,pixels);
     sidelight=-1.;
     return;
    }
    if(reflectedLamp)glow*=mix(.72,.16,sidelight);
    gl_PointSize=mix(clamp(7600./max(d,1.),7.,34.),max(halo,min(96.,pixels*4.2)),sidelight);
   }`,
  fragmentShader:`varying vec3 glow;varying float sidelight;uniform float enhanced;
   void main(){
    float r=length(gl_PointCoord-.5);
    if(sidelight<0.){
     gl_FragColor=vec4(glow,.098*exp(-19.*r*r));
     return;
    }
    float beam=1.-smoothstep(.025,.115,r)+.38*exp(-8.*r);
    float side=.96*exp(-134.*r*r)+.27*exp(-13.*r);
    float halo=enhanced*mix(.104,.046,sidelight)*exp(-19.*r*r);
    gl_FragColor=vec4(glow,(halo+mix(beam,side,sidelight))*(1.-smoothstep(.39,.5,r)));
   }`
 }))
 // Resolve the lamp core at the focal length of each pass, including prints.
 lamps.onBeforeRender=(renderer,scene,camera)=>{
  const u=lamps.material.uniforms
  u.reflectedLamp.value=camera===mirror
  u.lampHeight.value=camera===mirror?0:(renderer.getRenderTarget()?.height||renderer.domElement.height)
 }
 lamps.name="Navigation lights";lamps.frustumCulled=false;S.add(lamps)
 const p=new V(),warm=[1,.79,.43],white=[.84,.95,1],red=[1,.08,.025],green=[.035,1,.29]
 let n,glints
 function lamp(body,a,h,b,color,brightness=1){
  if(brightness<=0)return
  gain.setX(n,brightness)
  p.set(a,h,b).applyMatrix4(body.matrixWorld)
  pos.setXYZ(n,p.x,p.y,p.z);tint.setXYZ(n++,...color)
  if((color===red||color===green)&&body!==plane.body&&glints<reflections.lamps.count&&
     p.distanceToSquared(C.position)<1750**2)
   reflections.lamps.setXYZW(glints++,p.x,p.y,p.z,color===green?brightness:-brightness)
 }
 // Read the observer bearing in deck coordinates, ignoring the small
 // vertical component from waves. The bow points along local -Z.
 const eye=new V(),cabinLight=[1,.52,-.18]
 function running(body,stern,sternHeight,mast=0,mastZ=0){
  const {beam,y,z,r}=body.userData.sidelights
  body.updateWorldMatrix(true,false)
  eye.copy(C.position).sub(body.position)
  const m=body.matrixWorld.elements
  const side=eye.x*m[0]+eye.z*m[2],ahead=-eye.x*m[8]-eye.z*m[10]
  const angle=Math.atan2(side,ahead)/rad
  // Put the point just outside the visible lens surface, including
  // bow-on views where a fixed outboard offset sinks behind the rim.
  const offset=1.05*r/max(.001,Math.hypot(side,ahead))
  lamp(body,-beam+side*offset,y,z-ahead*offset,red,sideVisibility(-angle))
  lamp(body,beam+side*offset,y,z-ahead*offset,green,sideVisibility(angle))
  const aft=smooth(104,121,abs(angle))
  if(mast)lamp(body,0,mast,mastZ,white,1-aft)
  lamp(body,0,sternHeight,stern,white,aft)
 }
 return ()=>{
  reflections.mesh.visible=false;glints=0
  lamps.visible=weather.night.value>.005
  if(!lamps.visible)return
  n=0
  if(boat.visible){
   if(secured){boat.updateWorldMatrix(true,false);lamp(boat,0,80,-56,warm)}
   else running(boat,112,34,80,-56)
   if(enhanced.value&&C.position.distanceToSquared(boat.position)<1350**2){
    for(const side of [-1,1])for(let j=-7;j<=5;j++)lamp(boat,side*25.2,34.5,j*10,cabinLight)
   }
  }
  if(plane.body.visible&&plane.body.children[0].material.opacity>.35){
   plane.body.updateWorldMatrix(true,false)
   lamp(plane.body,-7.42,1.18,-1.12,red);lamp(plane.body,7.42,1.18,-1.12,green)
   lamp(plane.body,0,1,5.55,white)
  }
  for(const body of mooredFerries)if(body.visible){
   body.updateWorldMatrix(true,false)
   lamp(body,0,body.userData.ferry?.mastY||80,body.userData.ferry?.bridgeZ??-56,warm)
  }
  for(const s of traffic){
   const body=s.body
   if(!body.visible)continue
   if(s.kind==='Superyacht'){
    // At anchor the yacht shows white lights, clear of the party rig.
    body.updateWorldMatrix(true,false)
    lamp(body,0,50.5,2,white);lamp(body,0,35.3,41.7,white)
   }else if(body.userData.ferry){
    const {bridgeZ,mastY,length}=body.userData.ferry
    running(body,length,18,mastY,bridgeZ)
   }else if(s===patrolShip)running(body,109,14,81,-33)
   else if(s.kind==='Catamaran')running(body,39,8,71,0)
   else if(s.kind==='Cruise ship')running(body,211,28,88,-122)
   else if(s.kind==='Container ship')running(body,197,27,91,115)
   else if(s.kind==='Vintage schooner')running(body,48,14)
   else if(s.kind==='Tug and log boom')running(body,161,3,48,-135)
   else if(s.kind==='Sailboat'||s.kind==='Sailing regatta')running(body,24,8)
   else if(s.kind==='Motorboat')running(body,25,7,18,4)
   else if(s.kind==='Fishing boat')running(body,37,11,35.4,-9)
   else if(s.kind==='Paddleboarders'){
    for(const board of body.children)if(board.visible){board.updateWorldMatrix(true,false);lamp(board,0,2,-5,white)}
   }else if(s.kind==='Kayak'){
    body.updateWorldMatrix(true,false)
    lamp(body,0,4.2,12,white)
   }
  }
  if(trouble.body.visible)running(trouble.body,24,8)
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
  reflections.mesh.geometry.instanceCount=glints
  reflections.mesh.visible=glints>0
  if(glints)reflections.lamps.needsUpdate=true
  geometry.setDrawRange(0,n);pos.needsUpdate=tint.needsUpdate=gain.needsUpdate=true
 }
}
const fleetModels=[...mooredFerries,...traffic.filter(s=>s.kind==='Ferry').map(s=>s.body)]
const lightShips=R?navigationLights():null
// World-space exhaust. Keep each puff's emission point and momentum so
// an old plume doesn't swivel with the ferry when the helm turns.
function makeExhaust(){
 const sources=[{body:boat},...mooredFerries.map(body=>({body})),...traffic.filter(s=>s.kind==='Ferry'),patrolShip]
 const stacks=[]
 const playerOutlets=[[-12,68,-4],[-12,68,4],[12,68,-4],[12,68,4]]
 for(let source of sources)for(let outlet of source===patrolShip?[[-3,41,5],[3,41,5]]:source.body.userData.ferry?.outlets||playerOutlets){
  stacks.push({source,scale:source.body.userData.ferry?.model==='island'?.58:1,outlet:new V(...outlet),tip:new V(),last:new V(),velocity:new V(),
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
  uniforms:{...weather,grain:{value:grain},heatMap:{value:patch},corner:{value:corner},shimmer:{value:0}},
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
   uniform float dusk,mistLevel,rainfall,weatherTime,density,shimmer,night;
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
    // Rotate and warp each parcel independently so overlapping layers
    // do not print the square lattice of the noise texture into the sky.
    float angle=info.w*73.+age*1.3;
    vec2 uv=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*coord;
    uv=uv*(.008+.007*age)+vec2(info.w,-.61*info.w);
    vec2 curl=texture2D(grain,uv*.71).rg-.5;
    float turbulence=texture2D(grain,uv+curl*.004).r*.77+texture2D(grain,uv*2.31).b*.23;
    falloff=1.-smoothstep(.0,.92,radius+.29*dot(coord,curl));
    // Pale vapour with a little warmth from the setting sun.
    float vapor=mix(.79,.88,mistLevel)+.055*age;
    vec3 tint=mix(vec3(vapor),vec3(.64,.66,.68),pulse*.46+load*.12);
    tint=mix(tint,vec3(1.,.89,.79),dusk*(.29+.14*age));
    float alpha=(.031+.048*load+.065*pulse+.028*mistLevel)*(1.-.32*rainfall);
    alpha*=.81*(1.-.71*night);
    alpha*=falloff*smoothstep(.16,.86,turbulence)*smoothstep(0.,.06,age)*(1.-smoothstep(.07,.91,age));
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
   if(draw&&distance<closest){nearest=stack;closest=distance}
   // The sailing trail stays in world space while the voyage is paused.
   if(!shooting){
    if(!stack.ready||tip.distanceToSquared(last)>900){
     last.copy(tip);velocity.set(0,0,0);stack.ready=true
     for(let p of trail)p.age=life
    }
    if(dt>0){
     velocity.subVectors(tip,last).multiplyScalar(1/dt)
     stack.pulse=min(1,stack.pulse*Math.exp(-dt*1.45)+max(0,load-stack.load)*3.4)
     stack.load=load
    }
    for(let p of trail)p.age+=dt
    for(let i=0;i<births;i++){
     let p=trail[(head-i+32)%32]
     p.age=clock+i*step
     p.point.copy(tip).lerp(last,p.age/dt)
     p.velocity.copy(velocity).multiplyScalar(.64)
     p.load=load;p.pulse=stack.pulse;p.seed=phase+t-p.age
    }
    last.copy(tip)
   }
   if(!draw)continue
   if(distance<740){
    puff.setXYZW(count,tip.x,tip.y+7,tip.z,16)
    state.setXYZW(count++,-1,0,0,0)
   }
   if(shooting){
    // Reconstruct a continuous plume from the actual outlets on the photo
    // clock. A shutter replay can return to the exact same instant.
    const time=t+(photoOrbit?.motion||0)
    const pace=body===boat?speed*metresPerKnotSecond:source.pace||0
    const heading=body===boat?yaw:source.heading||0
    for(let i=0;i<32;i++){
     const a=(31-i)*step+time%step,seed=time-a+phase
     const drift=a*(1-Math.exp(-a*2.6))
     const sway=a*(2+load)
     puff.setXYZW(count,
      tip.x+(wind.x*force-.34*pace*sin(heading))*drift+sway*sin(phase+time*2-a*4),
      tip.y+stack.scale*(19+7*load)*a+1.6*a*sin(seed*4),
      tip.z+(wind.y*force+.34*pace*cos(heading))*drift+sway*cos(phase+time*2.4-a*4),
      stack.scale*(6+a*(15+5*load+4*weather.breeze.value)))
     state.setXYZW(count++,a/life,load,0,seed*.037)
    }
    continue
   }
   for(let i=0;i<32;i++){
    let p=trail[(head+1+i)%32],a=p.age
    if(a>=life)continue
    let rise=stack.scale*(19+7*p.load)*a,drift=a*(1-Math.exp(-a*5))
    let sway=a*(4+2*p.load)
    puff.setXYZW(count,
     p.point.x+p.velocity.x*a+wind.x*force*drift+sway*sin(phase+t*2-a*5),
     p.point.y+rise+2*a*sin(p.seed*6),
     p.point.z+p.velocity.z*a+wind.y*force*drift+sway*cos(phase+t*3-a*4),
     stack.scale*(6+a*(15+5*p.load+4*weather.breeze.value)))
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
// Only the last three departure plans per sailing live on this device.
const passageHistory=new Map()
let passageKey='',recent=[],plan
function beginPassage(){
 passageKey='island-passage.encounters.1.'+sailings.indexOf(sailing)+(inbound?'r':'f')
 recent=passageHistory.get(passageKey)
 if(!recent){
  try{recent=JSON.parse(localStorage.getItem(passageKey))}catch{}
  if(!Array.isArray(recent))recent=[]
  recent=recent.filter(p=>p&&Array.isArray(p.spots)&&p.spots.every(Array.isArray)).slice(0,3)
 }
 // Keep the draw through placement retries and collision rewinds.
 plan={spots:[],rescue:planRescue(encounterLevel,Math.random(),departuresMade+1),rescueFraction:.30+.10*Math.random()}
 // Use an existing quiet encounter for a special behaviour. Only consume
 // it once its placement succeeds, never during a crossing or feeding hunt.
 plan.special=Math.random()<.25?varied('special',['twins','lesson']):null
 plan.bow=varied('bow',[true,false])
 bloom.value=varied('plankton',[1,0,.74])
 plan.pale=Math.random()<.025
 plan.used=false
 porchCheck=-1
 skyPlan.set(Math.random()*2-1,Math.random()*2-1,Math.random(),varied('phase',[0,.79,1.57,2.17,-1.57,-.79,-2.17]))
 const cargo=shuffled(loadPatterns.map((_,i)=>i))
 loadDeck(cargo.slice(0,4))
}
function rememberPassage(){
 if(!plan||logbook.practice||!logbook.usedThrottle)return
 const history=[plan,...recent.slice(0,2)]
 passageHistory.set(passageKey,history)
 try{localStorage.setItem(passageKey,JSON.stringify(history))}catch{}
}
// Reduce the odds of familiar choices without creating a fixed rotation.
function varied(key,choices){
 const weights=choices.map(v=>{
  const age=recent.findIndex(p=>p[key]===v)
  return age<0?1:[choices.length===2?.22:0,.38,.72][age]
 })
 let draw=Math.random()*weights.reduce((a,b)=>a+b,0)
 const i=weights.findIndex(w=>(draw-=w)<0)
 return plan[key]=choices[i<0?0:i]
}
function scheduleFerry(lane,i){
 const [,,v,,pace,,,path]=lane
 // These offsets were checked against blocked() along both full circuits.
 const scale=['island','salish'].includes(lane[8])?varied('track'+i,[.88,.94,1,1.05]):1
 const reverse=varied('reverse'+i,[true,false])
 const [cx,cz]=v>0?[-2250,8250]:[-2300,-3300]
 const points=path.waypoints.map(([x,z])=>[cx+(x-cx)*scale,cz+(z-cz)*scale])
 // Change the meeting time by shifting the ferry along its loop. It is
 // already moving when encountered and never needs a mid-channel turn.
 // Start both directions at the same waypoint so a sector means
 // the same part of the channel regardless of travel direction.
 const track=ferryLane(pace,reverse?[points[0],...points.slice(1).reverse()]:points)
 const sector=varied('sector'+i,[0,1,2,3,4,5,6,7])
 const start=(sector+.1+.8*Math.random())/8
 track[5]=track[6]*(reverse?1-start:start)
 return track
}
// Select complete lanes before departure. Never remove a boat mid-crossing
// or leave an invisible hull in the collision and avoidance lists.
const restingLanes=[]
function restLane(ship){
 ship.body.visible=ship.wake.visible=false
 const i=traffic.indexOf(ship)
 restingLanes.push([i,traffic.splice(i,1)[0]])
}
function thinChannelTraffic(){
 // Remove whole crews before spacing or collision checks. Restore the
 // original lane order on the next departure, including after free roam.
 if(sceneKey==='night')for(const ship of traffic.filter(s=>daytimeCraft(s.kind)))restLane(ship)
 if(!mission)return
 const groups=[
  traffic.filter(s=>s.v>=9500&&!s.path),
  traffic.filter(s=>s.v>=7500&&s.v<9500&&!s.path),
  traffic.filter(s=>s.v<0&&s.v>-7500&&!s.path&&!s.swimmers)
 ]
 for(const group of groups){
  // Keep the departure channel quiet. Let a second boat use the
  // mid-route lanes once it has room away from the other crossings.
  let keep=sightingMode==='quiet'?1:group.length>3?2:1
  const order=shuffled(group)
  // The catamaran has only one charted channel crossing.
  order.sort((a,b)=>Number(b.kind==='Catamaran')-Number(a.kind==='Catamaran'))
  if(sightingMode!=='quiet'&&group!==groups[0]&&order.length>keep){
   const extra=order.findIndex((ship,i)=>i>=keep&&order.slice(0,keep).every(other=>
    Math.hypot(ship.u-other.u,ship.v-other.v)>(sightingMode==='lively'?820:1050)))
   if(extra>=0){
    ;[order[keep],order[extra]]=[order[extra],order[keep]]
    keep++
   }
  }
  for(const ship of order.slice(keep))restLane(ship)
 }
}
// Short one-way lanes used to run out before the player reached them.
// Extend straight ahead only through clear water, keeping groups on their
// charted tracks. Budget the remaining distance from the actual start.
function paceCrossing(ship){
 if(ship.path||ship.swimmers)return
 if(ship.racer>=0){ship.cruise*=.42;return}
 const {bearing,u,v,length,width,cruise,q}=ship
 const dx=cos(bearing),dz=sin(bearing)
 const duration=130+30*abs(sin(q))
 const limit=min(ship.end+1600,q+cruise*duration)
 if(ship.kind!=='Paddleboarders'&&ship.kind!=='Kayak'){
  const margin=width+36
  for(let d=ship.end+20-length-40;d<=limit;d+=20){
   const a=u+dx*d,b=v+dz*d
   const bowX=a+dx*(length+40),bowZ=b+dz*(length+40)
   if(hitsPier(a,b,bearing+PI/2)||dry(bowX,bowZ)||
      dry(bowX+dz*margin,bowZ-dx*margin)||dry(bowX-dz*margin,bowZ+dx*margin))break
   ship.end=max(ship.end,d)
  }
 }
 ship.cruise=min(cruise,max(2,(ship.end-q)/duration))
}
function restoreLanes(){
 // Reverse the removals before recycling any free-roam traffic.
 while(restingLanes.length){
  const [i,ship]=restingLanes.pop()
  traffic.splice(i,0,ship)
 }
}
function arrangeTraffic(){
 restoreLanes()
 resetLocalBoats()
 if(patrolShip){
  if(lanes.at(-1)===patrolLane){lanes.pop();traffic.pop()}
  patrolShip.body.visible=patrolShip.wake.visible=false
  plan.patrol=(!mission||sailing.fast===true)&&Math.random()<(recent[0]?.patrol?.23:.58)
  if(plan.patrol){lanes.push(patrolLane);traffic.push(patrolShip)}
 }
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
   if(order[0].kind===recent[0]?.channelBoat){
    let j=order.findIndex(ship=>ship.kind!==recent[0].channelBoat)
    if(j>0)[order[0],order[j]]=[order[j],order[0]]
   }
   plan.channelBoat=order[0].kind
  }
  order.forEach((ship,i)=>assignments.set(ship,lanes[traffic.indexOf(pool[i])]))
 }
 const outer=varied('regatta',[false,true]),raceStart=Math.random()*220
 availableNames=shuffled(namePool)
 for(let [i,ship] of traffic.entries()){
  nameCraft(ship)
  if(ship.body.userData.pennants)ship.body.userData.pennants.visible=Math.random()<.085
  ship.body.userData.repaint?.()
  let lane=assignments.get(ship)??lanes[i]
  if(ship.racer>=0)lane=raceLane(ship.racer,outer)
  if(lane[7])lane=scheduleFerry(lane,i)
  let [,u,v,bearing,pace,start,end]=lane
  let cruise=min(ship.kind==='Sailboat'?36:Infinity,pace)*(.94+.12*Math.random())
  let q=lane[7]?start:start+Math.random()*min(830,(end-start)*.42)
  // Keep idle starting positions out of the Strait ferry circuit
  // and the small-boat crossing west of the Swartz Bay approach.
  if(ship.kind==='Tug and log boom'&&v<0)q=start+Math.random()*450
  if(ship.racer>=0){q=start+raceStart+Math.random()*95;cruise=pace}
  if(ship.swimmers)q=(v>0?-160:310)+Math.random()*110
  Object.assign(ship,{u,v,bearing,path:lane[7],cruise,first:start,start:q,q,end,started:false,pace:0,waiting:false,rate:1,yielding:false})
 }
 thinChannelTraffic()
 spaceDepartures()
 for(const ship of traffic)paceCrossing(ship)
}
let contacts=0,incidentUntil=0,highlight=null
// Use the same oriented rectangles as player collisions, including the tow.
function trafficGap(a,p,b,r){
 return hullGap(r.x-p.x,r.z-p.z,p.heading,r.heading,b.width,b.length,false,a.width,a.length)
}
// A stationary object in a ferry circuit would block every following lap.
function inFerryLane(x,z,radius){
 return traffic.some(ship=>ship.path&&ship.path.some(p=>{
  const dx=p.x-x,dz=p.z-z,reach=ship.length+radius+12
  return dx*dx+dz*dz<reach*reach
 }))
}
// Choose the phase of a large ship's circuit before departure. Prefer
// gaps in scheduled traffic without slowing vessels or steering around
// the player. Forecast both waiting and underway one-way passages.
function spaceCircuit(ship,placed){
 const rivals=placed.filter(s=>s.path||s.length>=80||s.racer>=0)
 const start=ship.q
 let best=start,least=Infinity
 const predictions=rivals.map(s=>{
  const moving={...s,started:true}
  return Array.from({length:31},(_,k)=>courseAt(moving,k*4))
 })
 const moving={...ship,started:true}
 for(let n=0;n<16;n++){
  moving.q=(start+n*ship.end/16)%ship.end
  let cost=0
  for(let k=0;k<=30&&cost<least;k++){
   const p=courseAt(moving,k*4)
   for(let i=0;i<rivals.length;i++){
    const s=rivals[i],r=predictions[i][k]
    const radius=ship.length+s.length+610
    let d=(p.x-r.x)**2+(p.z-r.z)**2
    if(!s.path)d=min(d,(p.x-s.pose.x)**2+(p.z-s.pose.z)**2)
    if(d<radius*radius)cost+=(1-d/(radius*radius))**2
   }
  }
  if(cost<least){least=cost;best=moving.q}
  if(!least)break
 }
 ship.q=best
}
function spaceDepartures(){
 // Place the circuits last. They can move along their existing loop to
 // avoid starting inside a randomly positioned smaller boat.
 const placed=[]
 for(const ship of traffic.slice().sort((a,b)=>Number(!!a.path)-Number(!!b.path))){
  if(ship.path)spaceCircuit(ship,placed)
  let pose=courseAt(ship)
  for(let n=0;n<40&&placed.some(other=>trafficGap(ship,pose,other,other.pose)<45);n++){
   ship.q=ship.path?(ship.q+350)%ship.end:ship.first+(ship.end-ship.first)*n/40
   pose=courseAt(ship)
  }
  ship.pose=pose;placed.push(ship)
 }
 trafficCheck=0
}
let trafficCheck=0
function planCrossings(fleet){
 for(const a of fleet)a.yielding=false
 for(let i=0;i<fleet.length;i++)for(let j=0;j<i;j++){
  const a=fleet[i],b=fleet[j],p=a.pose,r=b.pose
  const reach=a.length+b.length+80+5*((p.pace||0)+(r.pace||0))
  if(abs(p.x-r.x)>reach||abs(p.z-r.z)>reach||(!p.pace&&!r.pace))continue
  // Forecast both routes at cruising speed, even while one is yielding.
  // This keeps the same boat waiting until the crossing actually clears.
  let conflict=false,blocksA=false,blocksB=false
  for(let k=1;k<=20;k++){
   const u=p.pace?courseAt(a,k*.25):p,v=r.pace?courseAt(b,k*.25):r
   if(trafficGap(a,u,b,v)<28)conflict=true
   if(trafficGap(a,u,b,r)<18)blocksA=true
   if(trafficGap(a,p,b,v)<18)blocksB=true
  }
  if(!conflict)continue
  // A vessel already across the other's bow must clear first.
  if(blocksA&&blocksB&&cos(p.heading-r.heading)<-.9){
   a.yielding=b.yielding=true
  }else{
   const giveWay=!p.pace||!r.pace?(p.pace?a:b):
    blocksA!==blocksB?(blocksA?a:b):a.length<=b.length?a:b
   giveWay.yielding=true
  }
 }
}
function advanceFleet(dt,observing=false){
 const fleet=traffic.slice()
 for(const ship of traffic)ship.pose=courseAt(ship)
 if(trouble.body.visible){
  const {x,z}=trouble.body.position
  trouble.pose={x,z,heading:trouble.heading,pace:0}
  fleet.push(trouble)
 }
 if((trafficCheck-=dt)<=0){
  planCrossings(fleet);trafficCheck=.2
  if(typeof plan!=='undefined'&&plan?.tutorial&&!observing&&abs(speed)>2){
   // Yield before entering the player's path. A boat already in it
   // should finish crossing instead of stopping in front of the bow.
   for(const ship of traffic){
    const p=ship.pose
    if(!p.pace||Math.hypot(p.x-x,p.z-z)>1900)continue
    const cross=(p.x-x)*cos(yaw)+(p.z-z)*sin(yaw)
    if(abs(cross)<halfBeam+ship.length+55)continue
    for(let j=1;j<=6;j++){
     const next=courseAt(ship,j),travel=speed*metresPerKnotSecond*j
     if(hullGap(next.x-x-travel*sin(yaw),next.z-z+travel*cos(yaw),yaw,next.heading,ship.width,ship.length)<65){
      ship.yielding=true;break
     }
    }
   }
  }
 }
 // Reserve each proposed move against the other boats' current or
 // already accepted poses. A blocked boat cannot be pushed by the next.
 for(const ship of traffic){
  ship.rate=ship.yielding?max(0,(ship.rate??1)-dt/1.6):min(1,(ship.rate??1)+dt/2)
  let step=(intro&&!observing)||!ship.started?0:dt*ship.rate
  const next=courseAt(ship,step)
  const gapToPlayer=pose=>hullGap(pose.x-x,pose.z-z,yaw,pose.heading,ship.width,ship.length)
  const clearance=gapToPlayer(next)
  ship.waiting=clearance<0||!!(observing&&clearance<45&&clearance<gapToPlayer(ship.pose))
  if(step&&ship.pose.pace)for(const other of fleet){
   if(other===ship)continue
   const r=other.pose,reach=ship.length+other.length+50
   if(abs(next.x-r.x)>reach||abs(next.z-r.z)>reach)continue
   const gap=trafficGap(ship,next,other,r)
   if(gap<9&&gap<trafficGap(ship,ship.pose,other,r)){
    ship.waiting=true;break
   }
  }
  if(ship.waiting)step=0
  if(step){
   const advance=ship.q+step*ship.cruise
   ship.q=ship.path?advance%ship.end:min(ship.end+2*ship.cruise,advance)
   ship.pose=next
  }
  ship.pace=ship.waiting?0:ship.pose.pace*ship.rate
  if(!ship.rate)ship.waiting=true
 }
}
function moveTraffic(dt,observing=false){
 if(!mission&&dt)localBoats()
 for(const body of mooredFerries)if(Math.hypot(body.parent.position.x-x,body.parent.position.z-z)>1900)replies.delete(body)
 for(const ship of traffic){
  if(!ship.swimmers&&!opening&&(observing||!intro&&(logbook.started||throttle))&&
     (ship.path||Math.hypot(ship.u-x,ship.v-z)<3500||
      Math.hypot(ship.body.position.x-x,ship.body.position.z-z)<2200))ship.started=true
 }
 advanceFleet(dt,observing)
 for(const ship of traffic){
  const {body,wake,cruise,pose:{x:px,z:pz,heading}}=ship
  ship.heading=heading
  body.position.set(px,0,pz)
  wake.position.set(px,0,pz);wake.rotation.y=-heading
  if(ship.kind==='Paddleboarders'){
   const [lead,...others]=body.children
   wake.translateX(lead.position.x);wake.translateZ(lead.position.z)
   wake.children.forEach((trail,i)=>{
    const board=others[i]
    trail.visible=board.visible
    trail.position.subVectors(board.position,lead.position).divide(wake.scale)
   })
  }
  const distance=Math.hypot(px-x,pz-z)
  if(distance>2300)replies.delete(body)
  if(ship.resumeClear&&distance>650)ship.resumeClear=false
  body.visible=!ship.resumeClear&&distance<6200
  if(ship.plates)for(const plate of ship.plates)plate.visible=distance<1700
  if(body.visible){floatCraft(ship,t);body.userData.stroke?.(t)}
  if(ship.kind==='Cruise ship'){
   const dx=sin(heading),dz=-cos(heading)
   linerWake.set(px-dx*195,pz-dz*195,dx,dz)
   const power=2.18*smooth(0,cruise*.8,ship.pace)*smooth(0,330,ship.q-ship.start)
   linerPower.value=dt?linerPower.value+(power-linerPower.value)*(1-Math.exp(-dt*1.3)):power
  }
  ship.swimmers?.update(ship)
  if(ship.kind==='Kayak'&&body.visible){
   for(let i of [1,2])paddleStroke(body.children[i],t,i)
  }
  wake.visible=body.visible&&ship.pace>0
  if(wake.visible){
   // Roaming craft receive their lane and cruise speed after creation.
   wake.material.uniforms.flowRate.value=cruise/wake.scale.z
   wake.material.uniforms.power.value=wake.userData.strength*min(1,ship.pace/cruise)
  }
 }
 crossingTracks(foam.material.uniforms,traffic)
}
// One incident at a time. Physical hazards stay in the world
// until the ferry is well clear, even after their prompt has expired.
// The camera follows one short launch. Navigation and collision clocks
// stay at the instant of the call, even when the player is at full power.
function rescueSignal(){
 // One flight curve drives the burning head, particles and camera.
 const height=190,rise=2,age={value:0},pixels={value:1},drift={value:new T.Vector2()}
 const signal=new T.Group()
 signal.visible=false;S.add(signal)
 function plume(smoke,count){
  const geometry=new T.BufferGeometry(),points=[]
  for(let i=0;i<count;i++)points.push(i/(count-1),sin(i*73.13),cos(i*19.17))
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:smoke?T.NormalBlending:T.AdditiveBlending,
   defines:{SMOKE:smoke?1:0},uniforms:{age,pixels,drift,night:weather.night},
   vertexShader:`
    uniform float age,pixels;
    uniform vec2 drift;
    varying float opacity,head,heat;
    void main(){
     float spread=position.x;
     vec2 seed=position.yz;
     float lag=spread*.83;
     head=1.-step(.001,spread);
     #if SMOKE
      lag=spread*2.45;
     #endif
     float u=max(0.,age-lag);
     float ascent=min(1.,u/${rise.toFixed(1)});
     float fall=max(0.,u-${rise.toFixed(1)});
     vec3 point=vec3(8.*u,${height.toFixed(1)}*ascent*(2.-ascent)-fall*8.,3.*u);
     point.xz+=drift*(.11*u*u+lag);
     float radius;
     heat=exp(-lag*4.);
     #if SMOKE
      point.xz+=seed*(.4+lag*1.35)+vec2(sin(u*11.+age),cos(u*8.))*lag*1.6;
      point.y+=lag*(2.+seed.x);
      radius=(3.4+lag*5.)*(1.+.19*seed.y);
      opacity=.21*smoothstep(0.,.1,lag)*(1.-smoothstep(.42,2.45,lag))*(1.-smoothstep(1.35,2.2,u));
     #else
      float spark=step(.55,seed.x)*spread;
      point.xz+=lag*seed*2.+spark*vec2(seed.y,cos(47.*seed.x))*12.;
      point.y-=lag*lag*(13.+spark*18.);
      float flicker=1.+.048*sin(31.*age)+.04*sin(19.*age);
      radius=mix(1.45+.53*seed.y+(1.-heat)*.64,(16.+10.*ascent+6.*exp(-age*13.))*flicker,head);
      opacity=mix((.48+.32*seed.x)*(1.-smoothstep(.14,.83,lag)),1.,head);
     #endif
     opacity*=step(lag,age)*(1.-smoothstep(2.56,3.1,age));
     vec4 eye=modelViewMatrix*vec4(point,1.);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(pixels*projectionMatrix[1][1]*radius/max(1.,-eye.z),1.,170.);
    }`,
   fragmentShader:`
    uniform float night;
    varying float opacity,head,heat;
    void main(){
     vec2 q=2.*gl_PointCoord-1.;
     float r=dot(q,q);
     #if SMOKE
      vec3 smoke=mix(vec3(.76,.73,.71),vec3(.27,.23,.27),night);
      gl_FragColor=vec4(smoke+heat*vec3(.36,.04,.01),opacity*exp(-3.*r)*(1.-smoothstep(.55,1.,r)));
     #else
      vec3 glow=vec3(1.,.028,.006)*exp(-5.*r);
      glow+=vec3(1.,.37,.07)*exp(-32.*r)+vec3(1.,.94,.76)*exp(-160.*r);
      glow+=head*vec3(.63,.17,.06)*exp(-9.*r-60.*abs(q.x*q.y));
      gl_FragColor=vec4(glow,opacity*(1.-smoothstep(.6,1.,r)));
     #endif
    }`
  })
  const particles=new T.Points(geometry,material)
  particles.frustumCulled=false;particles.renderOrder=smoke?7:8;signal.add(particles)
 }
 plume(true,118);plume(false,165)
 const start=new V(),aim=new V(),eye=new V(),size=new T.Vector2()
 let elapsed=0,active=false,skipping=false
 function end(){
  if(!active)return
  signal.visible=active=skipping=false
  harbour.classList.remove('framing');harbour.inert=false
  releaseControls()
 }
 function begin(){
  if(!incident?.signal||!rescuing()||failed||secured)return
  incident.signal=false
  elapsed=0;active=true
  releaseControls()
  harbour.inert=true;harbour.classList.add('framing')
  const b=trouble.body
  floatCraft(trouble,t)
  start.set(3,13,18).applyQuaternion(b.quaternion).add(b.position)
  signal.position.copy(start)
  signal.rotation.y=-trouble.heading
  drift.value.copy(weather.gustDir.value).rotateAround(new T.Vector2(),-trouble.heading).multiplyScalar(windKnots*.35)
 }
 function view(){
  const a=elapsed-.43,u=max(0,min(1,a/rise))
  age.value=a
  signal.visible=a>=0
  pixels.value=R.getDrawingBufferSize(size).y
  const p=trouble.body.position,h=Math.atan2(x-p.x,z-p.z)
  const fixed=reduceMotion.matches
  const follow=u*(2-u),wide=smooth(0,1.27,a)
  const range=fixed?330:110+wide*194
  eye.set(p.x+range*sin(h),28+range*.096,p.z-range*cos(h))
  aim.copy(start)
  aim.y=fixed?height*.54:23+(height*.55-23)*follow
  aim.x+=cos(trouble.heading)*9*u
  aim.z+=sin(trouble.heading)*9*u
  if(fixed){aim.x=start.x;aim.z=start.z}
  const back=fixed?0:smooth(2.91,3.86,elapsed)
  // Reveal the player's own view at the end without changing orbit settings.
  eye.lerp(C.position,back)
  const look=C.getWorldDirection(new V()).multiplyScalar(300).add(C.position)
  aim.lerp(look,back)
  C.position.copy(eye);C.lookAt(aim)
  const fit=max(fixed?42:36+wide*9,2*Math.atan2(32,range*C.aspect)/rad)
  C.fov=fit+(C.fov-fit)*back
  C.near=1+back*(C.near-1);C.updateProjectionMatrix()
 }
 function step(dt){
  elapsed+=dt
  if(skipping||elapsed>=3.86){end();renderScene();return}
  renderScene(0,false,null,dt)
 }
 return {begin,step,end,view,get active(){return active},get time(){return active?elapsed:0},
  skip(){if(elapsed>.35)skipping=true}}
}
const flareCamera=R?rescueSignal():null
let incident=null
function rescuing(){return !!trouble&&incident?.ship===trouble}
function rescueGap(){
 const p=trouble.body.position
 return hullGap(p.x-x,p.z-z,yaw,trouble.heading,trouble.width,trouble.length,true)
}
function guideRescue(dt){
 const p=trouble.body.position,gap=rescueGap()
 const delta=angleDiff(course([x,z],[p.x,p.z])-yaw)/rad
 const near=gap>=0&&gap<=30
 // Contact is still a collision. Only a controlled approach can transfer the crew.
 incident.transfer=near&&abs(speed)<=3?incident.transfer+dt:0
 if(incident.transfer>0&&throttle)stop()
 if(incident.transfer>=1.5){
  trouble.body.getObjectByName('Crew').visible=false
  incident=null;logbook.helped++;pacing.rest=max(pacing.rest,t+6)
  $('incident').hidden=true
  tell('3 people rescued · '+(mission?'Route restored':'All aboard'),3.5)
  return false
 }
 $('incident').classList.add('rescue')
 $('dockTip').hidden=true
 const turn=abs(delta)<3?'Ahead':(delta<0?'Left ':'Right ')+Math.round(abs(delta))+'°'
 const bearing=near?'Alongside':turn+' · '+(gap<50?'Move closer':distanceText(gap))
 $('incident').hidden=false
 const action=incident.transfer?'Taking aboard · '+Math.floor(incident.transfer/1.5*100)+'%':
  near?'Slow to 3 kn':gap<95?'Ease closer · ≤ 3 kn':'Approach the sailboat'
 $('incident').textContent='Rescue · '+bearing+'\n'+action
 return true
}
function hazard(kind,body,length,width){
 body.visible=false;S.add(body)
 return {kind,body,length,width,heading:0,pace:0,q:0,waiting:true,wake:new T.Group()}
}
const trouble=R?hazard('Sailboat',smallCraft(true,-1,true),31,11):null
function driftLog(){
 const {tube,triangle,mesh}=shipyard()
 // A bowed, tapering trunk. Share the ragged rim with the end grain
 // so split bark and the pale timber underneath meet at the same edge.
 const n=36,wood=[0x563c2e,0x755545,0x886451,0x5c473d,0x987964]
 function skin(i,f,k=1){
  const a=i*2*PI/n
  const z=-36+71*f+(1-f)**8*(1.6*sin(7*a)+.9*cos(13*a))+f**8*(1.2*sin(9*a)+.65*cos(5*a))
  const r=(4.92-1.51*f+.38*sin(3*a+f)+.21*cos(13*a)+.14*sin(5*a+15*f))*k
  const theta=a+.09*sin(f*8)+.027*sin(5*a+f*21)
  return [.76*sin(f*6)+r*cos(theta),.9+.62*cos(f*7)+r*.92*sin(theta),z]
 }
 for(let i=0;i<n;i++){
  for(let j=0;j<22;j++){
   const f=j/22,g=(j+1)/22
   const a=skin(i,f),b=skin(i+1,f),c=skin(i+1,g),d=skin(i,g)
   const stripped=sin(i*.44+f*4)+cos(i*.74-f*7)>.96
   const colour=stripped?0xb89368:wood[(i*13+Math.floor(2+sin(j*.37+i)*1.7))%5]
   triangle(a,b,c,colour);triangle(a,c,d,colour)
   if((i*7+j*11)%19===0&&j<20)triangle(skin(i,f,1.02),skin(i+.46,g,1.035),skin(i+.16,g+.055,1.12),stripped?0xe4c28f:0x423529)
  }
  for(let f of [0,1]){
   const end=(u,r)=>{
    const v=skin(u,f,r)
    v[2]=(f?35:-36)*(1-r)+v[2]*r
    return v
   }
   for(let j=0;j<9;j++){
    const r=j/9,k=(j+1)/9
    const colour=j===8?0x4b3728:j%2?0xb48a60:0xcaa77d
    triangle(end(i,r),end(i,k),end(i+1,k),colour)
    if(j)triangle(end(i+1,k),end(i+1,r),end(i,r),colour)
   }
   if(i%9===2)triangle(end(i,.21),end(i,.91),end(i+.48,.88),0x34271d)
  }
 }
 // Broken knots, a fork and bleached splinters on the snag.
 for(const [x,y,z,r] of [[5,8,-16,1.39],[-4,6,21,.91],[-3,5,-27,1.23],[3,4,8,.84]]){
  const base=[0,1,z],mid=[x*.82,y*.88,z+1],tip=[x,y,z+3.2]
  tube(base,mid,r,0x5e4434,9)
  tube(mid,tip,r*.71,0x785b42,8)
  tube(tip,[x+.12,y+.16,z+3.43],r*.55,0xd6b382,7)
  if(y>7){
   tube(mid,[7,9,z-.4],.67,0x755545,7)
   tube([7,9,z-.4],[8,9.2,z-2],.35,0xae8967)
  }
 }
 for(let j=0;j<52;j++){
  const f=.23+.57*(j%2)+.09*sin(j*9),i=(j%2?17:1)+1.15*cos(j*2.3)
  tube(skin(i,f,.98),skin(i,f,1.06),.094+.11*abs(sin(4*j)),j%3?0xbcb198:0x938a72,5)
 }
 const body=mesh()
 body.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 logPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlogPos=position;')
  shader.fragmentShader='varying vec3 logPos;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 fibre=logPos.xy*.27+logPos.z*.015;
   float bark=texture2D(grain,fibre).r;
   float split=sin(dot(logPos.xy,vec2(9.1,6.7))+logPos.z*.16+3.*bark);
   diffuseColor.rgb*=1.-.22*smoothstep(.65,.95,split)*(1.-smoothstep(32.,36.,abs(logPos.z)));
   diffuseColor.rgb*=(.63+.75*bark)*(.56+.44*smoothstep(.4,2.6,logPos.y));
  `)
 }
 return body
}
const timber=R?hazard('Log',driftLog(),38,6):null
const hazards=R?[trouble,timber]:[]
function planRescue(level,roll,departure=Infinity){
 if(departure<=3)return false
 if(level==='standard')return roll<.25
 if(level==='challenging')return roll<.5
 return null // Leave Relaxed on its existing incident rotation.
}
function rescueReady(){
 if(!mission)return logbook.elapsed>=180
 if(leg<2||leg>=goal)return false
 // Count cleared legs and progress toward the current buoy. Circling
 // outside the terminal cannot bring the call forward on a long route.
 let length=0,progress=0
 for(let i=1;i<route.length;i++){
  const [a,b]=route[i-1],[u,v]=route[i]
  const span=Math.hypot(u-a,v-b)
  length+=span
  if(i<leg)progress+=span
  else if(i===leg)progress+=max(0,span-Math.hypot(x-u,z-v))
 }
 const wait=sailing.fast?90:min(60,length/400)
 return logbook.elapsed>=wait&&progress>=length*plan.rescueFraction
}
function startIncident(){
 let l=logbook
 if(l.practice||!l.started||mission&&l.events>=3||leg===goal||glimpse)return false
 if(l.sequence===undefined)l.sequence=Math.floor(Math.random()*3)
 let type=(l.sequence+l.events)%3
 if(type===2&&(sceneKey==='night'||sceneKey==='sunset'||weather.rainfall.value>.3||weather.mistLevel.value>.5))type=0
 if(difficulty===difficultyLevels.relaxed){
  if(plan.rescue===false)return false
  type=0
 }
 const rescueDue=plan.rescue&&!l.requests
 if(rescueDue)type=0
 else if(plan.rescue!=null&&type===0)type=1
 if(type===0&&!rescueReady())return false
 let ship=type===0?trouble:type===1?timber:null
 let range=max(1080,speed*60)
 if(mission&&berthFrame(x,z).distance<range+1600)return false
 if(ship){
  if(ship.body.visible)return false
  let side=Math.random()<.5?-1:1,placed=false
  const offsets=rescueDue?[350,-350,520,-520,740,-740,260,-260]:ship===trouble?[350,-350]:[255,-255]
  for(let distance of offsets){
   const offset=distance*side
   let a=x+sin(yaw)*range+cos(yaw)*offset,b=z-cos(yaw)*range+sin(yaw)*offset
   if(ship===trouble){
    if(inFerryLane(a,b,70))continue
    const heading=course([x,z],[a,b])
    let clear=true
    for(let j=1;j<=20;j++)if(blocked(x+(a-x)*j/20,z+(b-z)*j/20,heading)){clear=false;break}
    if(!clear||[0,PI/2,PI,1.5*PI].some(r=>dry(a+200*cos(r),b+200*sin(r))))continue
   }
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
  if(ship===trouble){
   l.requests++;ship.body.userData.repaint()
   ship.body.getObjectByName('Crew').visible=true
   if(!muted)sound?.distress()

  }
 }
 incident={ship,start:t,end:ship===trouble?Infinity:t+(ship?14:17),signal:ship===trouble,transfer:0}
 l.events++
 return true
}
function updateIncident(dt){
 for(let ship of hazards)if(ship.body.visible){
  let body=ship.body,p=body.position
  floatCraft(ship,t)
  if(ship===timber){p.x+=dt*2.4*sin(t*.45);body.rotation.y+=.05*sin(t*.75)+.058*passingWash(p.x,p.z)}
  if(Math.hypot(p.x-x,p.z-z)>2800&&incident?.ship!==ship)body.visible=false
 }
 if(rescuing())return
 let el=$('incident')
 if(incident&&(t>=incident.end||secured||leg===goal&&incident.ship)){
  incident=null;pacing.rest=max(pacing.rest,t+5)
 }
 el.hidden=!incident||!!incident.ship||!!highlight?.danger||secured||sceneKey==='night'||sceneKey==='sunset'
 if(el.hidden)return
 const label='Fog bank · Check chart'
 if(el.textContent!==label)el.textContent=label
}
function closestPass(ship,dx,dz,A){
 let drift=leeway*smooth(.1,2,abs(speed))
 let ownX=speed*metresPerKnotSecond*sin(A)+drift*cos(A),ownZ=-speed*metresPerKnotSecond*cos(A)+drift*sin(A)
 let closest=hullGap(dx,dz,A,ship.heading,ship.width,ship.length)
 for(let i=1;i<=28&&closest>0;i++){
  let heading=ship.heading
  let seconds=i*.25,px=dx-ownX*seconds,pz=dz-ownZ*seconds
  if(ship.circling){
   const pose=huntPose(ship,t-ship.start+seconds)
   px+=pose.x-ship.body.position.x;pz+=pose.z-ship.body.position.z
   heading=pose.heading
  }else if(ship.q===undefined){
   px+=ship.vx*seconds;pz+=ship.vz*seconds
  }else if(!ship.waiting){
   let future=courseAt(ship,seconds*(ship.rate??1))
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
function engineStep(speed,power,gas,cruise,limit,dt,guided=false){
 // Preserve the lever setting while the harbour speed governor limits thrust.
 let targetPower=max(-limit/cruise,min(limit/cruise,gas))
 let knots=abs(speed)
 const brake=!gas||gas*speed<0
 let stoppingRate=min(4.6,1.7+.62*knots)*(guided?1.16:1)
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
 return {speed,power,brake}
}
// Forecast hull contact independently of the wider close-pass margin. Follow
// the current helm, drift and engine response without advancing any actor.
function predictImpact(cruise,limit,guided=false){
 let X=x,Z=z,A=yaw,kn=speed,drive=power
 // Approach guidance owns the assigned slip and the active rescue target.
 // Keep forecasting other hazards, even when they are farther away.
 let checkPier=true
 const docking=mission&&berthFrame(x,z).distance<700
 const rescueTarget=rescuing()?trouble:null
 const nearby=encounters().filter(s=>s!==rescueTarget&&s.body.visible&&!s.ride&&
  Math.hypot(s.body.position.x-x,s.body.position.z-z)<4200)
 const dt=.1
 for(let i=1;i<=(guided?125:100);i++){
  const seconds=i*dt,previous=kn
  const engine=engineStep(kn,drive,throttle,cruise,limit,dt,guided)
  kn=engine.speed;drive=engine.power
  const mean=(previous+kn)*.5
  const rate=.48*rudder*Math.sign(mean)*min(1,max(0,abs(mean)-.08)/12)
  const course=A+rate*dt*.5,d=mean*metresPerKnotSecond*dt,slip=leeway*smooth(.1,2,abs(mean))*dt
  X+=sin(course)*d+cos(course)*slip
  Z+=-cos(course)*d+sin(course)*slip
  A+=rate*dt
  if(mean){
   if(checkPier&&hitsPier(X,Z,A)){
    const slip=docking&&berthFrame(X,Z)
    if(!slip||abs(slip.offset)>95||abs(slip.gap)>260)return {kind:'Pier',seconds}
    // A projected path continuing through the ramp is still the same contact.
    checkPier=false
   }
   if(hitsShore(X,Z,A))return {kind:'Shore',seconds}
  }
  for(const s of nearby){
   const p=s.body.position
   let u=p.x,v=p.z,heading=s.heading
   if(s.q===undefined){
    const age=t-s.start+seconds
    if(age>(s.running?runSeconds:14)||s.diveAt!==undefined&&t+seconds>s.diveAt+.5)continue
    if(s.circling){
     const pose=huntPose(s,age)
     u=pose.x;v=pose.z;heading=pose.heading
    }else{u+=s.vx*seconds;v+=s.vz*seconds}
   }else if(!s.waiting&&s.started){
    const pose=courseAt(s,seconds*(s.rate??1))
    u=pose.x;v=pose.z;heading=pose.heading
   }
   if(s.swimmers?.body.visible&&hullGap(u-X,v+36-Z,A,heading,10,24)<0)return {kind:'Superyacht',seconds,ship:s}
   if(hullGap(u-X,v-Z,A,heading,s.width,s.length)<0)
    return {kind:s.kind[0].toUpperCase()+s.kind.slice(1),seconds,ship:s}
  }
 }
}
let forecastAt=0,shoreSince=null,impactTarget=null
function impactWarning(cruise,limit,guided=false){
 const el=$('impactWarning')
 if(!R||intro||secured||failed||!logbook.started){
  el.hidden=true;forecastAt=0;shoreSince=null;return
 }
 if(t<forecastAt)return
 forecastAt=t+.2
 const risk=predictImpact(cruise,limit,guided)
 impactTarget=risk?.ship||null
 const urgent=risk?.seconds<=5
 // Ignore brief shoreline crossings while turning. Once urgent, keep
 // the warning visible until the course clears, even if the ETA rises.
 if(risk?.kind==='Shore'){
  shoreSince??=t
  if(urgent)shoreSince=-Infinity
  if(t-shoreSince<3){el.hidden=true;return}
 }else shoreSince=null
 el.hidden=!risk
 if(!risk)return
 const animal=risk.ship?risk.ship.q===undefined:['Orca','Whale','Dolphin'].includes(risk.kind)
 const advice=animal?'Give wildlife more room':risk.kind==='Shore'||risk.kind==='Pier'?'Slow down and turn away':'Slow down or change course'
 const label=risk.kind+' · '+Math.ceil(risk.seconds)+'s'+'\n'+advice
 if(guided&&urgent&&!lessons.has('avoid')){
  completeLesson('avoid')
  logbook.slowUntil=t+1.5
 }
 if(el.lastElementChild.textContent!==label)el.lastElementChild.textContent=label
 el.classList.toggle('urgent',urgent)
}
function overlapShip(X,Z,A,ship){
 let p=ship.body.position
 return hullGap(p.x-X,p.z-Z,A,ship.heading,ship.width,ship.length)<0
}
// Warnings predict future traffic. Score actual clearance, grouping a pod
// or a resurfacing animal until there have been five clear sailing seconds.
function scorePass(l,gap,knots,contact=false,ship=null){
 if(!l.usedThrottle||l.practice||!mission)return
 if(l.pass&&l.elapsed-l.pass.last>=5)l.pass=null
 if(gap>=80)return
 if(l.pass)l.pass.last=l.elapsed
 if(contact){
  if(l.pass?.counted){
   l.closeCalls--
   // Rewind snapshots keep their own copy of the event list.
   l.incidents.pop();l.pendingPass=null
  }
  l.pass={last:l.elapsed,counted:false}
 }else if(!l.pass&&gap<40&&abs(knots)>5){
  l.closeCalls++
  const event={time:l.elapsed,name:passName(ship),contact:false}
  l.incidents.push(event);l.pendingPass=event
  l.pass={last:l.elapsed,counted:true}
 }
}
function passName(ship){
 const kind=ship?.kind||'Vessel'
 return kind[0].toUpperCase()+kind.slice(1)
}
function checkTraffic(X,Z,A){
 let nearest=null
 let best=Infinity,clearance=Infinity
 highlight=null
 for(let ship of encounters()){
  if(!ship.body.visible)continue
  let dx=ship.body.position.x-X,dz=ship.body.position.z-Z
  if(Math.hypot(dx,dz)>max(1850,abs(speed)*70))continue
  let gap=hullGap(dx,dz,A,ship.heading,ship.width,ship.length,true)
  let closest=ship.ride?gap:closestPass(ship,dx,dz,A)
  if(ship.swimmers?.body.visible){
   let zone={...ship,width:10,length:24}
   gap=min(gap,hullGap(dx,dz+36,A,ship.heading,10,24,true))
   closest=min(closest,closestPass(zone,dx,dz+36,A))
   if(gap<0&&hullGap(dx,dz,A,ship.heading,ship.width,ship.length)>=0){
    gameOver('Entered swimming area',X,Z,A);return true
   }
  }
  // The pod initiates this approach. Actual contacts still count.
  if(!ship.ride&&gap<clearance){clearance=gap;nearest=ship}
  let d=max(0,gap)
  // Allow roughly half a second of travel for sampling and helm response.
  let margin=max(35,abs(speed)*4.6)
  let danger=!ship.ride&&!(ship===trouble&&rescuing())&&closest<margin&&d<max(1450,abs(speed)*63)&&abs(speed)>.5
  let wildlife=ship.q===undefined
  let ahead=dx*sin(A)-dz*cos(A)>0
  let weight=d-(danger?2400:0)-(wildlife?350:0)
  if(weight<best&&(danger||ahead&&d<(wildlife?1650:950))){
   best=weight;highlight={ship,danger,d}
  }
  if(gap<0){
   if(!wildlife){gameOver('Collision with a '+ship.kind.toLowerCase(),X,Z,A,ship);return true}
   scorePass(logbook,gap,speed,true)
   if(t>=incidentUntil){
    contacts++;incidentUntil=t+3
    if(!logbook.practice&&mission)logbook.incidents.push({time:logbook.elapsed,name:passName(ship),contact:true})
    voyageEvent('wildlife-contact',{species:ship.kind})
    tell('Wildlife contact · Give more room',3)
   }
   if(wildlife)ship.dove=true
   stop();speed=turn=0;rudder=0
   return true
  }
 }
 scorePass(logbook,clearance,speed,false,nearest)
 return false
}
const coastScenes=paddocks.map(buildFarm)
let cedarScene
function carvingBase(){
 const yard=shipyard()
 // A shallow stone footing disappears into the bank beneath the cedar boards.
 for(let i=0;i<8;i++){
  const y=-1.6-i*1.8
  yard.tube([0,y-1.81,0],[0,y,0],10.4+i*.25,[0x58544f,0x69635a,0x615950][i%3],12)
 }
 yard.tier(-1.65,1,11.4,-10,10,0x513d32)
 for(let i=0;i<12;i++)yard.tier(-.68,.68,12,-10.5+i*1.75,-8.82+i*1.75,[0xa37551,0x916545,0x956e4d][i%3])
 return yard.mesh()
}
function arrangeCarving(){
 const index=mission?sailings.indexOf(sailing):0
 const {u,v,y,angle}=shoreAnchor(poleSites[max(0,index)])
 const scene=cedarScene,design=varied('carving',[0,1,2])
 scene.body.children.forEach((m,i)=>m.visible=i===design||i===3)
 scene.body.rotation.y=scene.angle=angle
 // Survey the actual footprint, since the beach midpoint can be below the bluff.
 const landMesh=new T.Mesh(geo,ground),ray=new T.Raycaster(),down=new V(0,-1,0)
 const c=cos(angle),s=sin(angle)
 let level=y
 for(const dx of [-9,0,9])for(const dz of [-15,-10,-6]){
  ray.set(new V(u+dx*c+dz*s,400,v-dx*s+dz*c),down)
  level=max(level,ray.intersectObject(landMesh,false)[0]?.point.y??y)
 }
 scene.body.position.set(u-15*s,level+2.3,v-15*c)
 scene.origin.copy(scene.body.position)
 scene.eye=design===2?34:27
 scene.r=scene.eye+2
}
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
 const {body,angle}=scene,yard=shipyard(),{tier,tube,mesh,bridge,cap,triangle}=yard
 // The first site has a high rock ledge immediately behind the waterline.
 if(index===0){body.position.y+=14;scene.origin.copy(body.position)}
 const paint=0xfff6da,red=0xbf3021,iron=0x263840,stone=0x686761,glass=0x203e4a
 const sides=index%2?8:12,h=index%2?52:61
 scene.lampHeight=h+10
 localBlock(body,0,0,30,30,h+22)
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
  tier(y-.29,.49,2.42,r-.55,r+1.03,iron)
  tier(y+.55,3.81,.106,r+.56,r+.77,paint)
  tier(y+2.45,.22,1.41,r+.57,r+.78,paint)
 }
 taper(h-3,h+1,8.7,13,red)
 taper(h+1,h+2,13,13,iron)
 for(let i=0;i<16;i++){
  let p=ring(h+2,12.5,16)[i],q=ring(h+7,12.5,16)[i]
  tube(p,q,.23,iron)
  tube(q,ring(h+7,12.5,16)[(i+1)%16],.2,iron)
 }
 taper(h+2,h+6,7,7,red)
 taper(h+6,h+15,2.26,2.26,0x253c49)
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
 keeperGrounds(yard,body,side,u,h)
 // Mortared base courses, landing handrails and a glazed lantern cage.
 const extra=shipyard()
 for(const y of [h+6.5,h+10.4,h+14.5]){
  const band=ring(y,6.86,12)
  band.forEach((p,i)=>extra.tube(p,band[(i+1)%12],.14,iron,4))
 }
 for(const s of [-1,1]){
  for(const [y,z] of [[3,20],[6,15]])extra.tube([s*4.4,y,z],[s*4.4,y+3,z],.16,iron)
  extra.tube([s*4.4,6,20],[s*4.4,9,15],.19,iron)
  extra.tier(11.74,.28,2.65,1.61,1.88,paint,0,u+s*7)
  extra.tier(9,6,.17,1.61,1.88,paint,0,u+s*7)
 }
 inspectFittings(body,extra,1250)
 contactPads(body,[[0,h+2.04,0,11,11,.55],[0,3.04,0,19.8,19.8,.57]])
 const fresnel=shipyard()
 for(let j=-5;j<=5;j++){
  const y=h+10.5+j*.72,r=3.68-.04*j*j
  fresnel.tube([0,y-.28,0],[0,y+.28,0],r,j%2?0x7eaaaa:0xb2ccbf,16)
 }
 fresnel.tier(h+7,7,.51,2.3,3.95,0xe4ba61)
 const optic=fresnel.mesh()
 body.add(optic)
 const panes=new T.Mesh(new T.CylinderGeometry(6.65,6.65,8.86,12,1,true),new T.MeshPhongMaterial({
  color:0x91c2d0,specular:0xffebc1,shininess:42,transparent:true,opacity:.22,depthWrite:false}))
 panes.position.y=h+10.5;body.add(panes)
 obstacle([body.position.x+50*sin(angle),body.position.z+50*cos(angle)],-angle,19,14)
 airDrift(body,u+7,27,-12,.94)
 const station=mesh()
 lightWindows(station.geometry,station.material,false,true);body.add(station)
 const lightPaint=station.material.onBeforeCompile
 station.material.customProgramCacheKey=()=> 'lightStation'
 station.material.onBeforeCompile=shader=>{
  lightPaint(shader);shader.uniforms.grain={value:grain}
  shader.fragmentShader='uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 masonry=vec2(room.x+room.z*.56,room.y);
   float wear=texture2D(grain,masonry/vec2(312.,1130.)).g;
   float lime=texture2D(grain,masonry/102.).b;
   if(room.y<3.){
    vec2 course=vec2(atan(room.x,room.z)*5.73,room.y*.39);
    course.x+=.5*mod(floor(course.y),2.);
    vec2 edge=abs(fract(course)-.5);
    float mortar=smoothstep(.425,.49,max(edge.x,edge.y));
    diffuseColor.rgb*=1.-.38*mortar*(1.-smoothstep(.11,.5,fwidth(course.y)));
   }
   diffuseColor.rgb*=.81+.13*lime+.13*wear-.13*(1.-smoothstep(6.,16.,room.y));
  `)
 }
 const lens=new T.Sprite(new T.SpriteMaterial({map:beaconGlow,transparent:true,depthWrite:false,fog:false,color:0xffdfa0,blending:T.AdditiveBlending}))
 lens.position.set(0,h+10,0);body.add(lens)
 const ray=lightShaft(360,49,0xffe8b0,12),direction=new V()
 const pool=new T.Mesh(new T.PlaneGeometry(2,2,8,18),new T.ShaderMaterial({
  uniforms:{...seaUniforms,grain:{value:grain},strength:{value:0}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:swellShader+`
   varying vec2 local,site;
   void main(){
    local=position.xy;
    site=(modelMatrix*vec4(position,1.)).xz;
    gl_Position=projectionMatrix*viewMatrix*vec4(site.x,surfaceAt(site).z+.32,site.y,1.);
   }`,
  fragmentShader:`uniform float strength,seaTime;uniform sampler2D grain;
   varying vec2 local,site;
   void main(){
    float ripple=texture2D(grain,site*vec2(.003,.016)+vec2(.01,.023)*seaTime).g;
    float fade=1.-smoothstep(.02,1.,dot(local,local));
    gl_FragColor=vec4(1.,.82,.52,strength*fade*fade*(.18+ripple*ripple));
   }`
 }))
 pool.layers.set(1);pool.frustumCulled=false;body.add(pool)
 ray.position.copy(lens.position);body.add(ray)
 // Find a continuous seaward sector, trimming the reach in narrow channels.
 const reach=[]
 for(let i=-70;i<=70;i++){
  const heading=angle+i*rad
  let d=42
  while(d<680&&!dry(body.position.x+d*sin(heading),body.position.z+d*cos(heading)))d+=12
  reach.push(min(650,d-18))
 }
 let best=0,mid=0,span=0,length=0
 for(let i=0;i<reach.length;i++){
  let clear=650
  for(let j=i;j<reach.length;j++){
   clear=min(clear,reach[j])
   const score=clear*Math.sqrt(j-i)
   if(score>best){best=score;mid=((i+j)/2-70)*rad;span=max(0,(j-i)/2-3)*rad;length=clear}
  }
 }
 const reachWater=min(235,length*.60),drop=body.position.y+h+10
 ray.scale.y=Math.hypot(reachWater,drop)*1.55/360
 pool.scale.set(min(35,reachWater*.17),reachWater*.36,1)
 scene.animate=(time=t)=>{
  let a=mid+span*sin(time*(.44+index*.028)+index*2)
  // Both scene weights fade together, so a storm-to-night change stays lit.
  const strength=weather.night.value+weather.rainfall.value
  optic.rotation.y=a
  optic.material.emissive.setRGB(.65*strength,.46*strength,.18*strength)
  pool.visible=ray.visible=lens.visible=strength>.001
  if(!ray.visible)return
  let visibility=Math.exp(-((weather.density.value*body.position.distanceTo(boat.position))**2))
  let flash=Math.pow(max(0,cos(a+angle-Math.atan2(x-body.position.x,z-body.position.z))),110)
  // Place the halo on the visible face of the lantern, even when the
  // rotating beam is pointed away from the observer.
  const observer=Math.atan2(x-body.position.x,z-body.position.z)-angle
  lens.position.set(8*sin(observer),h+10,8*cos(observer))
  const diameter=12+flash*8
  lens.scale.set(diameter,diameter*.76,1)
  lens.material.opacity=strength*(.64+.47*flash)*visibility
  ray.material.uniforms.strength.value=.65*strength*visibility
  ray.quaternion.setFromUnitVectors(upAxis,direction.set(sin(a)*reachWater,-drop,cos(a)*reachWater).normalize())
  pool.position.set(sin(a)*reachWater,0,cos(a)*reachWater)
  pool.rotation.set(-PI/2,a,0,'YXZ')
  pool.material.uniforms.strength.value=.58*strength*visibility
 }
}
function mansion(site,index){
 const scene=shoreScene(site,index===1?'Heart of Fulford':'Waterfront estate',index===1?84:65,25,-25,1150)
 let heart
 if(index===1||index===3||index===4){
  // The garden sits above a steep cross-slope. Lift the terrace clear
  // of the natural rock and carry its footing down to the cliff.
  scene.origin.y+=index===3?14:11
  scene.body.position.copy(scene.origin)
  if(index===1){heart=heartGarden(scene.body);heart()}
 }
 const yard=shipyard(),{tier,tube,mesh,triangle}=yard
 let stone=[0x676363,0x8b7466,0x363c44][index%3],wood=0x925638,trim=index%2?0xf0e3c5:0xe5ece9
 const panes=[0x193948,0x234453,0x305364,0x375969],frame=0x233139
 const upperX=index%2?-24:17
 localBlock(scene.body,0,0,130,70,54)
 if(index===1){
  // Open lookout beside the house, with the hillside behind the bulbs.
  tier(4,2,18,19,35,wood,0,-80)
  // Leave the natural cliff exposed between the timber piles.
  // The lower ends run into the slope even at the deep end of the deck.
  for(const z of [-16,16,30]){
   const left=z<0?-57:-95
   tube([left,3,z],[60,3,z],1.26,frame,8)
   for(let x=left;x<=60;x+=19){
    tube([x,-57,z],[x,4,z],1.15,0x51443a,8)
    tube([x,-8,z],[x,3,z],1.29,0x674931,8)
    for(const side of [-1,1]){
     if(x+side*8<left||x+side*8>60)continue
     tube([x,-6,z],[x+side*8,3,z],.66,0x815b40,7)
    }
   }
  }
 }else if(index===3||index===4){
  // Recess the plinth behind the cliff and face the exposed edge in stone.
  tier(-28,33,55,-24,14,0x39383a,2)
  const rock=[0x655f59,0x81776a,0x645c55,0x706660,0x575451]
  for(let row=0;row<(index===3?9:6);row++){
   for(let x=-53,i=0;x<53;i++){
    const w=min(53-x,8+((row*5+i*7)%9))
    tier(1.44-row*3.22,3.14,w*.5-.05,13.4,15+.37*sin(i*17+row),rock[(i+3*row)%5],.12,x+w*.5)
    x+=w
   }
  }
 }else tier(-28,33,59,-25,21,stone,3)
 tier(4,2,65,-26,35,trim)
 function floor(x,z,w,y,wall){
  tier(y,14,w,z-19,z+17,wall,0,x)
  // Group adjacent panes into rooms. Keep the mullions and sills unlit.
  const bays=Math.round((2*w-4)/7),pitch=(2*w-4)/bays
  for(let i=0;i<bays;i++){
   const dx=-w+2+pitch*(i+.5)
   const room=Math.floor(i/2)*3+y+index+(x>0?1:0)
   const tint=panes[room%4]
   if(room%3===1){
    // Partly drawn linen shades, at a consistent height across paired windows.
    const drop=1.8+3.5*(room%2)
    tier(y+12.52-drop,drop,pitch*.5-.28,z+18.02,z+18.14,0x998a73,0,x+dx)
    tier(y+12.37-drop,.16,pitch*.5-.25,z+18.04,z+18.22,0x4f4339,0,x+dx)
   }
   tier(y+.7,11.8,pitch*.5-.24,z+17,z+18,tint,0,x+dx)
   if(i)tier(y,13,.27,z+17,z+18.5,frame,0,x+dx-pitch*.5)
  }
  tier(y+13,2,w+4,z-21,z+22,trim,0,x)
  for(let sign of [-1,1]){
   tier(y+1,11,.4,z-12,z+12,panes[1],0,x+sign*w)
   tier(y,13,1,z+17,z+21.8,wood,0,x+sign*(w-1))
  }
 }
 floor(-22,-4,31,6,wood);floor(30,-7,23,6,stone)
 floor(upperX,-5,38,21,trim)
 if(index===1)floor(30,-7,23,21,stone)
 if(index%3===1)floor(21,-6,21,36,wood)
 tier(6,.7,26,18,33,0x32b8be,0,-16)
 tier(5,2,26,33,34,0x1d4455,0,-16)
 const party=[0,2,4].includes(index)
 // Leave the dinner terrace and the path to the sliding doors clear.
 garden(yard,-59,6,18,4)
 garden(yard,58,6,28,4)
 // Windbreak planters on either side of the pool terrace.
 for(const side of [-1,1]){
  const x=side*58,z=side>0?19:10
  tier(6,3,3,z-3,z+3,stone,.25,x)
  tier(9,.32,3.13,z-3.1,z+3.1,trim,0,x)
  scene.body.add(fruitBoughs(orchardTree(yard,x,9.3,z,index+side)))
 }
 if(index%2){
  // Cedar soaking tub, two hoop bands and a small stepped entry.
  const x=-52,z=26
  tube([x,6,z],[x,10.2,z],6.2,0x99532d,22)
  for(const h of [6.7,9.3])tube([x,h,z],[x,h+.28,z],6.27,frame,22)
  tube([x,10.2,z],[x,10.7,z],6.46,0xc08b59,22)
  tube([x,10.7,z],[x,10.79,z],5.75,0x478485,22)
  for(let i=0;i<3;i++)tier(6,1+i,2.85,16+i*1.6,17.62+i*1.6,wood,0,x)
  airDrift(scene.body,x,10.8,z,.42)
 }else{
  contactPads(scene.body,[[-56,6.04,25,4.1,5.5],[-48,6.04,25,4.1,5.5],[-52,6.04,28,3.4,3.2]])
  deckChair(yard,-56,6,25,0xd9b574)
  deckChair(yard,-48,6,25,0x3c7677)
  porchCoffee(yard,-52,6,28)
 }
 if(!party){
  contactPads(scene.body,[[20,6.04,26,4.6,7.3],[38,6.04,26,4.6,7.3],[29,6.04,24,3,3],[29,6.04,29,4,3]])
  parasol(yard,29,6,24,0x347885)
  for(const x of [20,38]){
   tier(6,1.22,3,21,31,wood,0,x)
   tier(7.22,.6,2.88,21,30.8,0xf4e4cb,.17,x)
   tier(7.82,.92,2.54,21.28,23.4,index===1?0x388082:0xc86643,.26,x)
  }
  porchCoffee(yard,29,6,29)
 }
 // Ladder rails wrap down over the coping, leaving the water unobstructed.
 for(const x of [-37,-33]){
  tube([x,6,16.4],[x,9,16.4],.19,trim)
  tube([x,9,16.4],[x,9,20],.19,trim)
  tube([x,9,20],[x,6.6,20],.19,trim)
 }
 for(let x=-63;x<=63;x+=9)if(!party||x<=11||x>=49)tube([x,6,35],[x,10,35],.23,frame)
 tube([-63,10,35],[party?11:63,10,35],.33,frame)
 if(party)tube([49,10,35],[63,10,35],.33,frame)
 tier(12,33,3,-12,-4,stone,0,index%2?-44:42)
 if(index%3===0){
  for(let [bottom,top,r,color] of [[4,33,15,stone],[33,35,18,trim],[35,47,15,panes[1]],[47,49,18,trim]])
   tube([-44,bottom,0],[-44,top,0],r,color,32)
  for(let i=0;i<16;i++){
   let a=i*PI/8,x=-44+15*cos(a),z=15*sin(a)
   tube([x,35,z],[x,47,z],.45,wood)
  }
 }else if(index%3===1){
  // Set the pergola on the exposed roof terrace of the left wing.
  const base=index===1?36:21
  for(const x of [-49,-27]){
   for(const z of [-14,11])tube([x,base,z],[x,base+8,z],.55,wood)
   tube([x,base+8,-15],[x,base+8,12],.61,wood)
  }
  for(const z of [-14,11])tube([-51,base+8,z],[-25,base+8,z],.54,wood)
  for(let x=-51;x<=-25;x+=3.25)tier(base+8.4,.62,.66,-16,13,wood,0,x)
 }else for(let s of [-1,1]){
  // Match both roof pitches to the offset top storey.
  const a=[upperX+s*42,36,17],b=[upperX,54,17],c=[upperX,54,-26],d=[upperX+s*42,36,-26]
  triangle(a,b,c,frame);triangle(a,c,d,frame)
  for(const z of [13,-24]){
   triangle([upperX+s*38,36,z],[upperX,52.3,z],[upperX,36,z],wood)
   for(let i=1;i<=5;i++){
    const x=upperX+s*i*6
    tube([x,36,z],[x,53-i*2.57,z],.38,0x623e30)
   }
  }
  tube(a,b,.85,wood)
 }
 const house=mesh()
 // Assign a constant brightness per pane so no light bands cross the glass.
 const colors=house.geometry.attributes.color,levels=new Float32Array(colors.count),color=new T.Color()
 for(let i=0;i<levels.length;i++){
  const slot=panes.indexOf(color.fromBufferAttribute(colors,i).getHex())
  if(slot>=0)levels[i]=[0,.048,.19,.43][slot]
 }
 house.geometry.setAttribute('lamp',new T.BufferAttribute(levels,1))
 house.material.onBeforeCompile=shader=>{
  shader.uniforms.night=weather.night
  facadeLight(shader)
  shader.vertexShader='attribute float lamp;varying float lightLevel;varying vec3 suite;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n lightLevel=lamp;suite=position;')
  shader.fragmentShader='uniform float night,skyTick;varying float lightLevel;varying vec3 suite;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(lightLevel>0.){
    float level=mod(suite.y-6.,15.);
    vec3 vista=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float canopy=smoothstep(-.11,.23,vista.y+.033*sin(vista.x*58.));
    outgoingLight*=.72+.28*smoothstep(0.,2.4,14.-level);
    outgoingLight+=vec3(.055,.103,.137)*canopy*(1.-night);
    float horizon=smoothstep(3.,11.,level);
    outgoingLight+=vec3(.052,.082,.096)*horizon*(1.-night);
    // An occasional passer-by behind the ground floor glazing.
    float centre=mod(skyTick*3.3+floor(suite.z)*.8,165.)-73.;
    vec2 d=vec2(suite.x-centre,level-5.9);
    float silhouette=min(length(d)-.89,length((d+vec2(0.,3.1))*vec2(.71,.37))-1.);
    float shade=suite.y<19.?smoothstep(-.24,.24,silhouette):1.;
    outgoingLight+=night*lightLevel*vec3(1.,.53,.21)*(.18+.82*shade)*(.64+.48*horizon);
   }
   #include <opaque_fragment>`)
  waterfrontFinish(shader,'lightLevel')
 }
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
 scene.hasDinner=party
 const dinner=party?terraceDinner(scene.body,index):null
 scene.animate=(time=t)=>{
  pool.material.uniforms.time.value=time
  heart?.();dinner?.(time)
 }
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
  // A level patch of dry sand beside the fire, clear of the sloping tideline.
  const pad=(1-smooth(28,34,abs(x)))*(1-smooth(9.6,14,abs(z)))
  // Spread the taller bank's descent over the whole beach. Keep the
  // shore crossing inside the mask sampled below, even at the high camp.
  const slope=smooth(7,23+min(6,level),crest)
  const natural=apron+back-(level+5)*(slope+edge+smooth(30,42,-z))
  return natural+(2.58+.07*cos(.22*x)-natural)*pad
 }
 scene.sandHeight=height
 const edge=Array.from({length:103},(_,i)=>{
  let lo=0,hi=31
  for(let j=0;j<10;j++){
   const mid=(lo+hi)/2
   if(level+height(i-51,mid)>0)lo=mid
   else hi=mid
  }
  return lo
 })
 sandFronts.push({x:scene.body.position.x,z:scene.body.position.z,c:cos(scene.angle),s:sin(scene.angle),edge})
 const g=new T.PlaneGeometry(112,74,84,66).rotateX(-PI/2).translate(0,0,-6)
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
   vec2 beachUV=(bank.xz+bank.y*vec2(.17,-.48))/256.;
   float fleck=texture2D(grain,beachUV*9.).g;
   float dune=texture2D(grain,beachUV*.6).b;
   float ripple=sin(bank.z*6.+bank.x*.73+3.*dune);
   float sandGrain=texture2D(grain,beachUV*62.).r;
   float charred=1.-smoothstep(3.1,4.42,length(bank.xz-vec2(0.,6.))+.45*fleck);
   diffuseColor.rgb*=(.42+.47*fleck+.39*dune+.31*sandGrain+.066*ripple)*(1.-.89*charred);
  `)
 }
 const sand=new T.Mesh(g,material)
 firelight(sand,'sand');scene.body.add(sand)
}
function beachCamp(site,index){
 const scene=shoreScene(site,'Beach campers',30,6,-7,1100)
 if(index===0)scene.body.position.y+=3.6
 const kit=shipyard(),{tube,mesh}=kit,body=scene.body
 scene.origin.copy(body.position)
 campBeach(scene,index)
 beachParty(scene,index)
 const stones=hearthStones(scene,index)
 const daytime=shipyard()
 dayCampKit(daytime)
 const people=new T.Group()
 for(const side of [-1,1]){
  const x=side*8
  daytime.tube([x,3.5,2],[x,3.5,11],1.45,0x593b2c,14)
  for(let i=0;i<4;i++)daytime.tube([x,3.5,11+i*.02],[x,3.5,11.02+i*.02],1.27-i*.31,[0xc69058,0xa67142,0xb7824b,0x855335][i],14)
  for(let i=0;i<16;i++){
   const a=i*PI/8,u=x+1.41*cos(a),v=3.5+1.41*sin(a)
   daytime.tube([u,v,2.2+.78*sin(i)],[u+.07*cos(i),v,10.21+.64*cos(i)],.079,i%3?0x382721:0x906951,4)
  }
  people.add(seatedCamper(side,daytime))
 }
 daytime.tier(2,3,2.5,5,9,0x166678,0,13.5);daytime.tier(5,.6,2.7,5,9,white,0,13.5)
 for(const x of [11.84,15.16]){
  daytime.tier(4.43,.88,.182,8.95,9.14,0x26343a,0,x)
  daytime.tier(4.65,.143,.213,9.09,9.19,0xa59b84,0,x)
 }
 daytime.tier(3.67,.48,.69,8.99,9.09,0xefe4bf,0,13.5)
 for(let i=-1;i<=1;i++){
  tube([-2.38,3.14,6+i*1.26],[2.38,3.15,6+i*1.26],.542,0x362421)
  tube([i*1.34,3.88,3.99],[i*1.34+.33,3.98,8.15],.449,0x39221c)
  for(let j=0;j<4;j++)tube([i*1.34+.18,4.349,5+j*.56],[i*1.34+.21,4.32,5.34+j*.56],.048,0xfe621b)
 }
 const coals=figure(add=>{
  for(let i=0;i<54;i++){
   const a=i*2.4,r=2.19*Math.sqrt(i/54)
   add(r*cos(a),3.5+.122*sin(i),6+r*sin(a),.313,.154,.215,i%3?0xad3010:0xfd6f18,a)
  }
 })
 coals.material=new T.MeshBasicMaterial()
 body.add(coals)
 let fire=new T.Group();fire.position.set(0,3.7,6)
 fire.add(campFlames(index))
 let glow=new T.Sprite(new T.SpriteMaterial({map:beaconGlow,color:0xff7b1a,opacity:.67,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 glow.scale.set(17,16,1);glow.position.y=2;fire.add(glow)
 const gear=mesh()
 const seats=daytime.mesh()
 firelight(stones,'granite')
 firelight(seats);firelight(gear)
 body.add(people,seats,stones,gear,fire)
 airDrift(body,0,5,6,.93,true)
 scene.react=(distance,blast)=>{
  if(distance>1160)scene.reactionAt=undefined
  if(scene.reactionAt!==undefined||sceneKey==='night'||!body.visible)return
  if(blast||distance<435&&abs(speed)>2&&inSight(scene))scene.reactionAt=t+.36+distance/1250
 }
 scene.animate=(time=t)=>{
  scene.stargaze(time)
  if(!scene.blankets.visible)for(const camper of people.children)camper.userData.relax(time,time-(scene.reactionAt??-Infinity))
  people.visible=seats.visible=!scene.blankets.visible
  const clock=weather.weatherTime.value
  const pulse=.092*sin(clock*11)+.075*cos(clock*17.9)+.148*sin(clock*3.6)
  glow.material.opacity=.35+.36*pulse
  coals.material.color.setScalar(.75+.68*pulse)
  for(const camper of people.children)for(const part of camper.children)
   part.material.emissive.setRGB(.064,.019,.005).multiplyScalar(1+1.55*pulse)
 }
}
// Sample strands in unit-sphere coordinates so the coat stays attached
// when the head tips, the paws rise or the animal rolls in the swell.
function otterFur(actor){
 const paint=new T.MeshPhongMaterial({shininess:42,specular:0x514d48})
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
    float slick=1.-smoothstep(-.38,.34,p.y+.35*mottling.g);
    diffuseColor.rgb*=(.24+.49*locks.r+.58*strands+.52*mottling.b)*(1.-.23*slick);
    diffuseColor.rgb+=vec3(.024,.029,.032)*slick*smoothstep(.54,.83,strands);
    diffuseColor.rgb+=vec3(.22,.202,.173)*smoothstep(.68,.94,locks.g)*strands;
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
   add(5.85+s*1.51,5.56,3.08,.65,.545,.38,0x735442,s*.16)
   scene.eyes.push([count(),count()+4])
   add(5.85+s*1.51,5.58,3.28,.515,.431,.35,0x3b2417)
   add(5.85+s*1.49,5.61,3.43,.396,.363,.29,0x0e0c0c)
   add(5.72+s*1.49,5.78,3.67,.094,.074,.068,white)
   add(6.02+s*1.49,5.48,3.67,.062,.026,.034,0x939da3)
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
 otterFamily(scene)
 scene.animate=()=>{scene.body.position.y=.44*sin(t*2);scene.body.rotation.z=.075*sin(t*1.9);scene.cradle(t)}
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
function porpoisePhase(time,i){return time*1.29+i*.73+.22*sin(time*.81+i)}
function porpoises(x,z,angle){
 const body=new T.Group(),kind='Harbour porpoises'
 const animals=[-1,1].map(s=>{
  const p=marineMammal('porpoise')
  p.scale.multiplyScalar(1.19)
  p.position.set(s*11,0,s*16);body.add(p);return p
 })
 body.position.set(x,0,z);body.rotation.y=angle;body.visible=false;S.add(body)
 coastScenes.push({kind,body,swimmingPair:animals.map(object=>({object})),origin:body.position.clone(),r:26,eye:2,range:1270,animate(time=t){
  animals.forEach((p,i)=>{
   let a=porpoisePhase(time,i)
   // Slide forward through the surface. Recover below the waterline.
   p.position.y=-3.85+4.85*sin(a)+.32*sin(a*.5)
   p.position.z=(i?16:-16)+7*cos(a)
   p.rotation.x=.26*cos(a)-.08*sin(a);p.rotation.z=.1*sin(a+.48)
   p.userData.flex.set(.15*sin(a),.24*sin(a-.57),.31*sin(a-1.34))
  })
 }})
}
if(R){
 buildDeltaport()
 landmarkSites.forEach(waterfront)
 driftSites.forEach(driftwoodArt)
 stoneSites.forEach(stoneFigure)
 villaSites.forEach(mansion);campSites.forEach(beachCamp)
 lightSites.forEach(lighthouse)
 cedarScene=shoreScene(poleSites[0],'Cedar totem pole',29,27,-15,1490)
 for(let i=0;i<3;i++)cedarScene.body.add(cedarCarving(i))
 cedarScene.body.add(carvingBase())
 gooseFlight()
 gullRock([-5714,6957]);gullRock([1606,-781])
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
 homeHalos=halos; bakeVillageLight()
 otter([-4540,10038]);otter([1396,-6897])
 coastalFinds()
 kingfisher([-4187,10758]);kingfisher([1712,-1963])
 porpoises(-5100,8420,-.31);porpoises(-2940,7310,-.35);porpoises(1120,-2350,.42)
}
const discoveries=R?shoreDiscoveries():[]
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
  if(length<66||abs(a[1]-b[1])>20)continue
  const u=(a[0]+b[0])/2,v=(a[2]+b[2])/2,angle=Math.atan2(dz,-dx)
  if(banks.some(p=>(u-p.u)**2+(v-p.v)**2<985**2))continue
  if(sailings.some(trip=>trip.points.some(([x,z])=>(x-u)**2+(z-v)**2<880**2)))continue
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
 arrangeCarving()
 prepareBanks()
 placeDiscoveries(discoveries)
 for(const scene of coastScenes)scene.reset?.()
 let fulford=sailing===sailings[0]
 let laterBears=fulford&&varied('bears',[true,false])
 bears[3].skipped=mission&&fulford
 bears[0].skipped=laterBears
 alternateBear.skipped=!laterBears
 activeLegend=chooseLegend(mission?sailings.indexOf(sailing):-1)
 for(const bear of bears){
  const body=bear.body
  if(!body.userData.bearJoints)continue
  const colour=new T.Color(),coat=new T.Color(bearCoats[Math.floor(Math.random()*bearCoats.length)])
  const original=body.userData.baseCoat??=body.instanceColor.array.slice()
  for(let i=3;i<body.count;i++)if(colour.fromArray(original,i*3).getHex()===0x292427)body.setColorAt(i,coat)
  body.instanceColor.needsUpdate=true
  bear.tempo=.7+Math.random()*.65
 }
 const pups=Math.random()<.48
 for(const actor of coastScenes)if(actor.family)actor.family(actor.local?Math.random()<.33:actor.origin.z>9500?pups:!pups)
 const banks=[[-4187,10758],[-4540,10038],[-4356,10506]]
 const first=varied('bank',[0,1,2])
 const ledges=[[-4262,10965],banks[(first+2)%3],[-4464,10248]]
 const pick=varied('ledge',[0,1,2])
 const {u,v,y,angle}=shoreAnchor(ledges[pick])
 const family=bears[0]
 family.origin.set(u+29*sin(angle),y,v+29*cos(angle))
 family.body.position.copy(family.origin)
 const sites=[banks[first],banks[(first+1)%3]]
 // Rocky edges facing Active Pass with a clear sightline from the route.
 const passBanks=[[1396,-6897],[7,-7240],[754,-7309],[2643,-7265],[2036,-6153]]
 const passSite=passBanks[varied('passBank',[0,1,2,3,4])]
 for(let scene of coastScenes){
  const {body,origin,kind,depth,perch}=scene
  if(scene.local)continue
  if(kind==='Sea otter'||perch&&origin.z>9500){
   const site=origin.z>9500?sites.shift():passSite
   let {u,v,angle}=shoreAnchor(site)
   scene.angle=body.rotation.y=angle
   origin.set(u+depth*sin(angle),0,v+depth*cos(angle))
   body.position.copy(origin)
   if(perch){perch.position.copy(origin);perch.rotation.y=angle}
  }
  if(kind==='Harbour porpoises'){
   // Keep the entire surfacing pair clear of the bank and piers.
   body.position.copy(origin)
   for(let i=0;i<8;i++){
    const span=origin.z>0?540:360
    let u=origin.x+(Math.random()-.5)*360,v=origin.z+(Math.random()-.5)*2*span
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
  if(scene.disabled||scene.local&&!scene.bank)continue
  scene.travel?.()
  let p=scene.body.position,dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)
  // Farm meshes already follow the scenery camera and its zoom range.
  if(!scene.sceneryTile)scene.body.visible=d<(scene.discovery?1600:3400)
  if(scene.kind==='Belted kingfisher'){
   if(d<scene.range&&scene.diveStart===undefined)scene.diveStart=t-1.4
   if(d>scene.range+200)scene.diveStart=undefined
  }
  scene.distance=hullToPoint(dx,dz,yaw)
  scene.react?.(d,false)
  if(scene.body.visible)scene.animate?.()
  scene.nearby=!scene.away&&d<scene.range&&dx*sin(yaw)-dz*cos(yaw)>-80&&(!mission||leg!==goal||berthFrame(x,z).distance>540)
 }
}
const lookouts=[],photoPins=new Map(),freePins=[]
const photoGroup=a=>pod.includes(a)?'pod':a.racer>=0?'regatta':a
function photoTag(){
 const tag=document.createElement('button')
 tag.type='button';tag.className='lookout';tag.hidden=true
 tag.innerHTML='<span class="photoBadge"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#cameraMark"/></svg><span></span></span>'
 tag.badge=tag.firstElementChild
 tag.caption=tag.badge.lastElementChild
 orbitThrough(tag)
 tag.onclick=e=>{
  if(e.detail&&dragged)return
  const actor=tag.subject?.circling?frenzy:tag.subject
  expose(subjects().find(o=>o.actor===actor))
 }
 document.querySelector('main').append(tag)
 return tag
}
// Keep a single tap target through expansion, priority swaps and collapse.
function captionHeld(tag,now){
 return tag?.compact===false&&!tag.hidden&&now<tag.holdUntil
}
// Allocate after placement so clipped labels and hazards never use a compass.
// Keep incumbents while visible, and avoid duplicate hints for the same slot.
function discoveryMarkers(pins,width){
 const candidates=[]
 for(const pin of pins){
  const name=pin.hidden||!pin.eligible?null:voyageShelf.opportunity(pin.subject)
  if(name)candidates.push({pin,name,rank:pin.subject?.featured?-1:pin.targetName===name?0:pin.compact?2:1})
 }
 const selected=new Map(),names=new Set()
 for(const {pin,name} of candidates.sort((a,b)=>a.rank-b.rank)){
  if(names.has(name))continue
  selected.set(pin,name);names.add(name)
  if(selected.size>=(width>=900?2:1))break
 }
 return selected
}
function flagDiscovery(tag,target){
 if(tag.targetName===target)return
 tag.targetName=target
 tag.classList.toggle('tracked',!!target)
 const icon=tag.badge.firstElementChild
 icon.setAttribute('viewBox',target?'0 0 32 32':'0 0 24 24')
 icon.innerHTML=target?'<use href="#discoveryDial"/><use href="#discoveryRose"/>':'<use href="#cameraMark"/>'
}
function sightingTag(actor,compact){
 const key=photoGroup(actor)
 let tag=photoPins.get(key)
 const expanding=!compact&&(!tag||tag.compact||tag.hidden)
 if(!tag){
  tag=freePins.pop()||photoTag()
  tag.lastMove=0;tag.expandAfter=0;tag.holdUntil=0
  if(tag.targetName)flagDiscovery(tag,null)
  photoPins.set(key,tag)
 }else if(tag.compact!==compact&&!reduceMotion.matches&&!tag.hidden){
  tag.from=tag.badge.getBoundingClientRect()
 }
 tag.subject=actor
 if(expanding)tag.holdUntil=performance.now()+3000
 if(compact&&!tag.compact)tag.expandAfter=performance.now()+400
 if(compact)tag.style.width=''
 tag.compact=compact
 tag.classList.toggle('photoPin',compact)
 tag.hidden=false
 return tag
}
function moveTag(tag,left,top){
 // Hold each axis independently so a moving boat can slide horizontally
 // without its marker bobbing. Release the hold during a fast pan.
 const now=performance.now()
 if(tag.lastMove&&!tag.from&&!tag.classList.contains('danger')){
  const dx=left-tag.px,dy=top-tag.py
  const lag=reduceMotion.matches?0:Math.exp(-(now-tag.lastMove)/110)
  function follow(delta,hold){
   const d=abs(delta)
   if(d<=hold)return 0
   return Math.sign(delta)*(d-min(10,hold+(d-hold)*lag))
  }
  left=tag.px+follow(dx,tag.compact?3:2)
  top=tag.py+follow(dy,tag.compact?5:3)
 }
 tag.lastMove=now;tag.px=left;tag.py=top
 // Keep both axes fractional through compositing. The separate CSS
 // translate animation still handles the marker's entrance and exit.
 tag.style.transform='translate3d('+left+'px,'+top+'px,0) translate(-50%,-50%)'
 if(!tag.from)return
 const from=tag.from
 tag.from=null
 tag.motion?.cancel()
 const to=tag.badge.getBoundingClientRect()
 const dx=from.left-to.left+(from.width-to.width)/2,dy=from.top-to.top
 if(Math.hypot(dx,dy)>180)return
 tag.motion=tag.badge.animate([
  {width:from.width+'px',translate:dx+'px '+dy+'px'},
  {width:to.width+'px',translate:'0px 0px'}
 ],{duration:320,easing:'cubic-bezier(.22,.72,.22,1)'})
}
function markerClearance(actor){
 if(actor===flight)return 10
 if(actor.kind==='Ferry')return actor.body.userData.ferry.mastY-actor.body.userData.ferry.bridgeY*.55
 return actor.markerLift??actor.eye??subjectHeights[actor.kind]??10
}
// Anchor both sizes of the marker to the travelling group. Use the
// individual surfaced animal only for visibility, taps and photo framing.
function podMarker(group,out){
 let x=0,z=0,count=0
 for(const member of group){
  if(member.dove)continue
  x+=member.body.position.x;z+=member.body.position.z;count++
 }
 if(!count)return null
 const kind=group[0].kind
 return out.set(x/count,kind==='whale'?16:kind==='dolphin'?12:10,z/count)
}
// Keep the display anchor separate from the true photographic aim.
function markerHeight(actor,point){
 if(actor.paws||actor.swimmingPair)return actor.eye
 if(actor.kind==='Ferry')return actor.body.userData.ferry.bridgeY*.55
 if(actor===patrolShip)return 32
 if(actor.q!==undefined)return subjectHeights[actor.kind]??4
 return subjectHeight(actor,point)
}
function regattaMarker(ships,out){
 let count=0,x=0,z=0
 for(const ship of ships){
  if(!(ship.racer>=0)||!ship.body.visible)continue
  x+=ship.body.position.x;z+=ship.body.position.z;count++
 }
 return count?out.set(x/count,28,z/count):null
}
const podPoint=new V(),racePoint=new V(),markerPoint=new V()
function markerPosition(actor,point){
 const group=actor.racer>=0?raceAnchor:pod.includes(actor)?podAnchor:null
 if(group){
  // At the edge of the screen keep the marker on a visible member.
  const p=markerPoint.copy(group).project(C)
  if(abs(p.x)<.98&&abs(p.y)<1&&abs(p.z)<1)return group
  return markerPoint.set(point.x,group.y,point.z)
 }
 return markerPoint.set(point.x,markerHeight(actor,point),point.z)
}
let podAnchor=null,raceAnchor=null
const pinPoint=new V()
let pinRefresh=0,pinItems=[]
const tagMeasure=document.createElement('canvas').getContext('2d')
tagMeasure.font='600 12px system-ui'
function tagBounds(){
 const boxes=[]
 for(const node of [pointer,$('voyage'),$('impactWarning'),$('incident'),$('msg'),$('dockTip'),$('helm'),$('lever'),$('chart').parentElement,harbour.querySelector('header')]){
  if(node.hidden)continue
  const box=node.getBoundingClientRect()
  if(box.width&&box.height)boxes.push(box)
 }
 return boxes
}
function clearTagTop(bounds,x,y,half,pad){
 // Slide just above the obstructing item, never down across the subject.
 let top=y
 for(const b of bounds){
  if(x+half+pad>b.left&&x-half-pad<b.right&&y+20+pad>b.top&&y-20-pad<b.bottom)
   top=min(top,b.top-20-pad)
 }
 return top
}
function smallPhotoTags(bounds,quiet){
 const allowed=!quiet&&controlsLive()&&logbook.started&&intro<=.01&&t>=incidentUntil&&!highlight?.danger&&(!mission||leg!==goal)
 // Limit terrain ray checks on mobile. Reproject every frame and verify
 // visibility again on tap through the normal photo selection path.
 if(!allowed){pinItems=[];pinRefresh=0}
 else if(performance.now()>=pinRefresh){
  pinRefresh=performance.now()+140
  pinItems=subjects(true)
 }
 const shown=new Set(lookouts.map(tag=>photoGroup(tag.subject)))
 for(const {actor,name,aim} of pinItems){
  const key=photoGroup(actor)
  if(shown.has(key)||actor.body&&!actor.body.visible||actor.dove)continue
  const point=(actor.anchor||actor.body)?.position
  const p=pinPoint.copy(point?markerPosition(actor,point):aim).applyMatrix4(C.matrixWorldInverse)
  const depth=-p.z
  if(depth<C.near)continue
  p.applyMatrix4(C.projectionMatrix)
  if(abs(p.x)>1||abs(p.y)>1||abs(p.z)>1)continue
  const left=(1+p.x)*innerWidth*.5,y=(1-p.y)*innerHeight*.5
  if(left<20||left>innerWidth-20)continue
  const rise=min(108,markerClearance(actor)*C.projectionMatrix.elements[5]*innerHeight/(2*depth))
  const target=y-32-rise
  const top=clearTagTop(bounds,left,target,19,2)
  if(top<20||target-top>44||clearTagTop(bounds,left,top,19,1)<top)continue
  const pin=sightingTag(actor,true)
  shown.add(key)
  pin.eligible=true
  pin.photoName=name
  pin.disabled=false
  pin.classList.remove('noPhoto','danger')
  moveTag(pin,left,top)
  bounds.push({left:left-19,right:left+19,top:top-19,bottom:top+19})
 }
 for(const [key,pin] of photoPins)if(!shown.has(key)){
  pin.motion?.cancel()
  pin.hidden=true;pin.subject=null;photoPins.delete(key);freePins.push(pin)
 }
}
function orientationReady(done,scheduled){
 return done.has('power')&&done.has('steer')&&(!scheduled||done.has('buoys'))&&done.has('orbit')&&done.has('zoom')
}
function quietDeparture(tutorial,tips,elapsed,ready){
 return tips&&(!ready||tutorial&&elapsed<15)
}
function photoBudget(book,guided,captured){
 if(!guided)return Infinity
 if(!captured)return 1
 book.photoSince??=book.elapsed
 const age=book.elapsed-book.photoSince
 return age<28?1:age<75?2:Infinity
}
function photoStage(scheduled,cleared,count,elapsed){
 return scheduled?cleared>=Math.min(2,count):elapsed>=26
}
function waitingForOrientation(){
 if(teaching()&&!photoStage(mission,logbook.voyage.cleared,goal-1,logbook.elapsed))return true
 return quietDeparture(!!plan?.tutorial,teaching(),logbook.elapsed,
  orientationReady(lessons,mission)&&!viewLesson(coaching?.name))
}
function showLookout(){
 const risk=!$('impactWarning').hidden
 const budget=photoBudget(logbook,teaching(),lessons.has('shutter'))
 const busy=risk||abs(turn)>.155||throttle<0||mission&&(leg===goal||berthFrame(x,z).distance<740)||
  traffic.some(s=>s.body.visible&&Math.hypot(s.body.position.x-x,s.body.position.z-z)<s.length+260)
 if(busy)logbook.clearAfter=t+1.4
 const quiet=waitingForOrientation()||busy||t<(logbook.clearAfter||0)||coaching?.name==='buoyView'
 const cues=[],occupied=[]
 const now=performance.now()
 if(!failed&&!secured&&intro<=.01&&t>=incidentUntil&&$('panel').hidden){
  if(risk&&impactTarget?.body.visible){
   const p=impactTarget.body.position
   cues.push({ship:impactTarget,danger:true,d:hullToPoint(p.x-x,p.z-z,yaw)})
  }else if(highlight?.danger)cues.push(highlight)
  else if(!quiet){
   if(timber?.body.visible){
    const p=timber.body.position,d=hullToPoint(p.x-x,p.z-z,yaw)
    if(d<1100)cues.push({ship:timber,d})
   }
   let swimmer=pod[Math.floor(pod.length/2)]
   if(!swimmer?.body.visible||swimmer.dove||swimmer.body.position.y<=-9||!inSight(swimmer))
    swimmer=pod.find(a=>a.body.visible&&!a.dove&&a.body.position.y> -9&&inSight(a))
   if(swimmer?.circling)swimmer=null
   if(frenzy?.body.visible&&inSight(frenzy))swimmer=frenzy
   if(swimmer){
    let pos=swimmer.body.position,dx=pos.x-x,dz=pos.z-z
    if(dx*sin(yaw)-dz*cos(yaw)>-70)cues.push({ship:swimmer,d:hullToPoint(dx,dz,yaw)})
   }
   for(const site of haulouts){
    const dx=site.x-x,dz=site.z-z
    if(dx*dx+dz*dz>825*825||dx*sin(yaw)-dz*cos(yaw)<-65)continue
    cues.push({ship:site,d:hullToPoint(dx,dz,yaw)})
   }
   const eagle=birds[2]
   if(eagle.body.visible&&eagle.talons.visible&&t-eagle.born>1.6){
    const p=eagle.body.position,d=hullToPoint(p.x-x,p.z-z,yaw)
    if(d<990)cues.push({ship:eagle,d})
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
    if((ship.kind!=='Kayak'&&ship.kind!=='Paddleboarders')||!ship.body.visible)continue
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
   for(const ship of dockedSubjects){
    const p=ship.anchor.position,d=hullToPoint(p.x-x,p.z-z,yaw)
    if(d<1100&&(p.x-x)*sin(yaw)-(p.z-z)*cos(yaw)>0)cues.push({ship,d})
   }
   for(let ship of traffic){
    if(!['Sailing regatta','Cruise ship','Container ship','Catamaran','Fishing boat','Superyacht','Vintage schooner','Tug and log boom','Ferry','Navy frigate'].includes(ship.kind)||!ship.body.visible)continue
    let dx=ship.body.position.x-x,dz=ship.body.position.z-z,d=hullToPoint(dx,dz,yaw)
    if(d<(ship===patrolShip||ship.kind==='Ferry'?1940:ship.kind==='Catamaran'?1600:1240)&&dx*sin(yaw)-dz*cos(yaw)>0){
     cues.push({ship,d})
    }
   }
   if(highlight&&!(rescuing()&&highlight.ship===trouble)&&!pod.includes(highlight.ship)&&!cues.some(c=>c.ship===highlight.ship))cues.push(highlight)
   for(let ship of nearby)if(ship.kind==='Waterfront estate'&&ship.distance<540)cues.push({ship,d:ship.distance})
   // A turn can move a subject out of the forward invitation zone while
   // it is still in the camera frame. Keep its caption through that turn.
   for(const [key,tag] of photoPins){
    if(!captionHeld(tag,now)||tag.classList.contains('danger')||cues.some(c=>photoGroup(c.ship)===key))continue
    const ship=tag.subject
    if(ship.dove||ship.circling||!pinItems.some(item=>item.actor===ship))continue
    const p=(ship.anchor||ship.body).position
    cues.push({ship,d:hullToPoint(p.x-x,p.z-z,yaw),retained:true})
   }
  }
 }
 // Resolve the camera side before dividing by depth. A point behind
 // the eye would otherwise project onto the opposite side of the frame.
 let raceShown=false
 podAnchor=podMarker(pod,podPoint)
 raceAnchor=regattaMarker(traffic,racePoint)
 const visible=cues.filter(cue=>{
  const {ship,danger}=cue
  const point=(ship.anchor||ship.body).position
  const anchor=danger?point:markerPosition(ship,point)
  cue.screen=lookoutProjection(anchor,danger?subjectHeight(ship,point):anchor.y,C)
  if(danger)return true
  if(cue.screen.behind||abs(cue.screen.y)>1||(cue.retained&&abs(cue.screen.x)>1))return false
  if(!inSight(ship))return false
  cue.held=captionHeld(photoPins.get(photoGroup(ship)),now)
  cue.tracked=photoPins.get(photoGroup(ship))?.targetName
  if(ship.racer>=0){
   if(raceShown)return false
   raceShown=true
  }
  return true
 })
 // Leave the departure instructions readable. Direct taps still use subjects().
 // Give fleeting subjects an invitation before persistent background landmarks.
 const priority=({ship,danger,held,tracked})=>{
  if(danger)return 0
  if(ship.featured)return .25
  if(held)return .5
  if(tracked)return .75
  if(ship.big)return 1
  if(ship===cedarScene||ship.kind==='Black bears')return 2
  if(ship.kind==='Harbour porpoises'||ship.kind==='Catamaran')return 3
  return 4
 }
 // Keep existing captions when two subjects compete for the last slot.
 const expanded=cue=>Number(photoPins.get(photoGroup(cue.ship))?.compact===false)
 visible.sort((a,b)=>priority(a)-priority(b)||expanded(b)-expanded(a))
 const capacity=innerWidth>=1280?4:innerWidth>=900?3:mission?2:3
 const limit=min(budget,mission?(logbook.elapsed<8?0:incident?1:capacity):capacity)
 const bounds=visible.length||logbook.started?tagBounds():[]
 lookouts.length=0
 for(const cue of visible){
  if(lookouts.length>=limit&&!cue.danger&&(!cue.held||budget!==Infinity))break
  if(lookouts.some(tag=>photoGroup(tag.subject)===photoGroup(cue.ship)))continue
  placeLookout(cue,occupied,bounds)
 }
 smallPhotoTags(bounds,quiet||budget!==Infinity)
 const selected=discoveryMarkers(photoPins.values(),innerWidth)
 for(const pin of photoPins.values()){
  const target=selected.get(pin)||null
  flagDiscovery(pin,target)
  const name=pin.compact?pin.photoName:pin.caption.textContent
  const label=target?'Undiscovered: '+name:name
  if(pin.compact&&pin.title!==label)pin.title=label
  const accessible=pin.compact?'Photograph '+label:label
  if(pin.getAttribute('aria-label')!==accessible)pin.setAttribute('aria-label',accessible)
 }
}
function lookoutProjection(point,height,camera){
 const p=point.clone()
 p.y=height
 p.applyMatrix4(camera.matrixWorldInverse)
 if(p.z>=-camera.near)return {behind:true,x:p.x<0?-1:1,y:0}
 const depth=-p.z
 p.applyMatrix4(camera.projectionMatrix)
 return {behind:false,x:p.x,y:p.y,depth}
}
function placeLookout({ship,danger=false,d,screen:p,held},occupied,bounds){
 const unshootable=danger

 let label=ship.kind[0].toUpperCase()+ship.kind.slice(1)
 if(ship===timber)label='Floating log'
 if(ship.kind==='Kayak')label='Kayakers'
 if(ship.kind==='Ferry'&&!danger)label=ship.body.name
 if(ship===patrolShip&&!danger)label='Navy frigate'
 if(ship.kind==='dolphin')label='Dolphins'
 if(ship.kind==='orca')label='Pod of orcas'
 if(ship.circling)label='Feeding frenzy'
 if(ship.net)label='Bubble-net feeding'
 if(ship.pair)label='Whale & calf'
 const off=p.behind||abs(p.x)>1
 const side=off?(p.behind?' · Behind':'')+(p.x>0?' →':' ←'):''
 const text=label+' · '+distanceText(d)+side
 const width=Math.ceil(tagMeasure.measureText(text).width)+44
 const w=width/2+6
 const projected=(1+p.x)*innerWidth/2
 const left=max(w,min(innerWidth-w,projected))
 const lift=off?0:min(108,markerClearance(ship)*C.projectionMatrix.elements[5]*innerHeight/(2*p.depth))
 const target=(1-p.y)*innerHeight/2-lift-32
 let anchored
 if(!danger&&!off){
  const current=photoPins.get(photoGroup(ship))
  const pad=current&&!current.compact?2:8
  const top=held?max(23,min(innerHeight-23,target)):target
  anchored=clearTagTop(bounds,left,top,w,pad)
  if(held&&abs(target-current.py)<80&&(anchored<23||abs(target-anchored)>80||clearTagTop(bounds,left,anchored,w,1)<anchored))
   anchored=current.py
  if((!held&&abs(projected-left)>24)||abs(target-anchored)>(held?80:30)||anchored<23||anchored>innerHeight-23||
     clearTagTop(bounds,left,anchored,w,1)<anchored)return
 }
 const previous=photoPins.get(photoGroup(ship))
 if(!danger&&!off&&previous?.compact&&performance.now()<previous.expandAfter)return
 const lookout=sightingTag(ship,false)
 lookouts.push(lookout)
 if(lookout.caption.textContent!==text)lookout.caption.textContent=text
 lookout.style.width=width+'px'
 lookout.removeAttribute('title')
 lookout.eligible=!danger&&!unshootable&&!off&&abs(p.y)<=1
 lookout.classList.toggle('danger',danger)
 lookout.classList.toggle('noPhoto',unshootable)
 lookout.disabled=unshootable
 if(anchored!==undefined){
  bounds.push({left:left-w,right:left+w,top:anchored-20,bottom:anchored+20})
  moveTag(lookout,left,anchored)
  return
 }
 const minTop=innerHeight<500?80:innerWidth<700?202:60
 let top=max(minTop,min(innerHeight*.82,(1-p.y)*innerHeight/2-lift-12))
 if(!off){
  for(const node of [$('voyage'),$('impactWarning'),$('chart').parentElement,harbour.querySelector('header')]){
   if(node.hidden)continue
   const box=node.getBoundingClientRect()
   if(left+w>box.left&&left-w<box.right&&top-lookout.offsetHeight<box.bottom)top=box.bottom+lookout.offsetHeight+6
  }
 }
 if(!pointer.hidden){
  let bounds=pointer.getBoundingClientRect()
  if(left+w>bounds.left-16&&left-w<bounds.right+16&&top>bounds.top-18&&top-lookout.offsetHeight<bounds.bottom+18){
   top=bounds.bottom+lookout.offsetHeight+18
   if(top>innerHeight*.75)top=bounds.top-18
  }
 }
 let h=lookout.offsetHeight
 // Keep offscreen alerts above the hull when looking across the beam.
 if(off&&customView())top=min(top,max(innerHeight<500?98:innerWidth<700?202:135,innerHeight*.35))
 if((!$('msg').hidden||!$('dockTip').hidden)&&top>innerHeight*.5-27&&top-h<innerHeight*.5+27)top=innerHeight*.5-29
 if(scopeArmed){
  const hint=$('scopeHint').getBoundingClientRect()
  if(left+w>hint.left&&left-w<hint.right)top=max(top,hint.bottom+h+8)
 }
 for(let other of occupied.sort((a,b)=>a.top-b.top)){
  if(abs(left-other.left)<w+other.w&&abs(top-other.top)<h+6)top=other.top+h+6
 }
 occupied.push({left,top,w})
 bounds.push({left:left-w,right:left+w,top:top-h,bottom:top})
 moveTag(lookout,left,top-lookout.offsetHeight/2)
}
const difficultyLevels={
 relaxed:{radius:160,interval:31,recovery:10,crossing:Infinity},
 standard:{radius:135,interval:23,recovery:7,crossing:75},
 challenging:{radius:125,interval:18,recovery:5,crossing:44}
}
const difficulty=difficultyLevels[encounterLevel]
const checkpointRadius=difficultyLevels[activeLevel].radius
// Only optional encounters are paced. Traffic, alerts and collisions always run.
let previousLead
function sightingGap(){
 return sightingMode==='quiet'?1.65:sightingMode==='lively'?.72:1
}
// Each trio still contains all three species. Favour dolphins in the
// sheltered south, orcas in the passes and whales in the open strait.
function localSpecies(p){
 if(!p.remaining.length)p.remaining=shuffled(['whale','dolphin','orca'])
 const preferred=z< -9000?'whale':z<6000?'orca':'dolphin'
 const last=p.lastSpecies||recent[0]?.spots[0]?.[0]||previousLead
 let options=p.remaining.filter(k=>k!==last)
 if(!options.length)options=p.remaining
 return options.includes(preferred)&&Math.random()<.46?preferred:options[0]
}
function freshPace(){
 return {remaining:[],check:t,rest:0,flights:0,last:'',nextAnimal:0,occupied:false,breather:0}
}
// Anchor the schedule to getting underway, even after a long wait at the berth.
function beginEncounters(p){
 const lead=t+max(0,10-logbook.elapsed)
 // Keep the normal route, difficulty, scene and rescue plan. Reserve two
 // safe passes on each of the first three departures, including free roam.
 const sequence=plan.tutorial?['orca','whale']:[['orca','whale'],['whale','dolphin'],['dolphin','orca']][plan.departure-1]
 p.featured=sequence?.slice(plan.featuredDone||0)
 if(p.featured?.length){
  p.due=plan.tutorial?t+max(0,15-logbook.elapsed):lead+4+Math.random()*4
  p.flightAfter=p.due+30
  p.patrolAfter=t+120
  p.challengeAfter=t+difficulty.crossing
  return
 }
 const airFirst=sceneKey!=='night'&&Math.random()<.35
 p.due=lead+(airFirst?21:0)*sightingGap()
 p.flightAfter=lead+(airFirst?0:22)*sightingGap()
 p.patrolAfter=t+100+Math.random()*65
 p.challengeAfter=t+difficulty.crossing*.7
}
let pacing=freshPace()
function scheduleEncounter(){
 const p=pacing
 if(t<p.check)return
 p.check=t+.35
 if(!logbook.started||intro>0||speed<2&&p.due===undefined)return
 if(p.due===undefined)beginEncounters(p)
 let final=mission&&(leg===goal||berthFrame(x,z).distance<1250)
 let turnAhead=false
 if(mission&&leg<goal){
  let [a,b]=route[leg]
  let bend=abs(angleDiff(course(route[leg],route[leg+1])-yaw))
  turnAhead=bend>30*rad&&Math.hypot(a-x,b-z)<max(410,speed*metresPerKnotSecond*4)
 }
 let busy=abs(turn)>.16||turnAhead||final||intro>0||secured
 let danger=highlight?.danger||t<incidentUntil||!!(p.featured?.length&&p.impactRisk)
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
 }else if(busy||answerShip||t-hornAt<3){
  p.rest=max(p.rest,t+2.5)
 }
 // Finish the current sighting before starting another. Keep a real gap
 // even when a long orca run or an incident ran past the next due time.
 const short=sailing===sailings[0]
 if(incident||pod.length||flight.body.visible||frenzy?.body.visible||t<p.flockUntil){
  // Leave extra space after a prolonged encounter. A routine pass
  // only needs a few quiet seconds before the next sighting.
  const extended=incident||t>p.due+12
  p.breather=t+sightingGap()*(mission?(extended?max(8,difficulty.recovery):difficulty.recovery*.6):6)
  return
 }
 if(busy||danger||speed<2||glimpse)return
 // A scheduled rescue takes priority over any overdue optional encounter.
 if(plan.rescue&&!logbook.requests&&rescueReady()){
  if(logbook.elapsed<30)return
  if(t>=(p.rescueCheck??0)){
   p.rescueCheck=t+2
   if(startIncident())p.occupied=true
  }
  return
 }
 if(t<p.breather||t<p.rest)return
 const airDue=sceneKey!=='night'&&(!p.flights||(!mission||leg>=3)&&p.nextAnimal>0&&(p.flights===1||!short))
 const nextAir=min(airDue?p.flightAfter:Infinity,p.patrolAfter)
 const first=!p.flights&&!p.nextAnimal
 const featured=!!p.featured?.length
 const seaDue=(featured||first||!mission||leg>=2||logbook.elapsed>=30)&&t>=p.due
 function flyPast(aircraft){
  flight=aircraft
  flyBy(true)
  if(flight.body.visible){
   if(flight===guard)p.patrolAfter=t+155+Math.random()*60
   else{p.flights++;p.flightAfter=t+(56+Math.random()*20)*sightingGap()}
   p.due=max(p.due,t+20*sightingGap())
   p.occupied=true
  }
 }
 if(!(featured&&seaDue)&&t>=nextAir&&(!seaDue||nextAir<p.due||t>nextAir+10)){
  flyPast(nextAir===p.patrolAfter?guard:plane)
  return
 }
 if(!seaDue)return
 const quiet=!passing
 // If the player has been busy, resume with scenery rather than a hazard.
 let late=t-p.due>6,storm=weather.rainfall.value>.5
 if(featured){
  if(!p.remaining.length)p.remaining=shuffled(['whale','dolphin','orca'])
  p.pending=p.featured[0]
 }else p.pending??=localSpecies(p)
 const kind=p.pending
 let crossing=!featured&&!first&&quiet&&!late&&!storm&&kind!=='dolphin'&&t>=p.challengeAfter&&(speed<24||difficulty===difficultyLevels.challenging)&&(!mission||z>0||x>4200)
 if(!featured&&quiet&&p.last==='animal'&&p.nextAnimal>=2+2*logbook.events&&startIncident()){
  p.last='incident';p.occupied=true;p.due=t+difficulty.interval+5;return
 }
 const running=!featured&&quiet&&kind==='orca'&&plan.special!=='twins'&&!crossing&&!p.triedRun&&Math.random()<.4&&startOrcaRun()
 if(kind==='orca')p.triedRun=true
 if(running||surface(kind,crossing,featured)){
  if(featured){
   p.featured.shift()
   plan.featuredDone=(plan.featuredDone||0)+1
  }
  p.triedRun=false
  if(!p.nextAnimal)previousLead=kind
  p.remaining.splice(p.remaining.indexOf(kind),1)
  p.lastSpecies=kind;p.pending=null
  p.last='animal';p.nextAnimal++
  if(crossing)p.challengeAfter=t+difficulty.crossing
 }else{
  // Tight channels may have no clear stretch for a pod before buoy one.
  if(featured){
   // Retry outside the bend instead of spending the slot on an aircraft.
   p.check=t+1
   if(airDue&&t>=p.flightAfter)flyPast(plane)
   return
  }
  if(airDue&&(first||t>p.due+6&&p.flightAfter-t<15))flyPast(plane)
  return
 }
 p.occupied=true
 // A quiet leg can support more wildlife. Approaching traffic still
 // rules out deliberate crossings, incidents and fast orca runs.
 const gap=mission?max(20,difficulty.interval):20
 p.due=t+(gap+Math.random()*6)*sightingGap()+(storm?3:0)
 if(featured&&p.featured.length)p.due=t+62+Math.random()*12
 if(running)p.due=max(p.due,t+runSeconds+difficulty.recovery)
}
function updateLife(dt){
 updateCoastScenes()
 if(!secured)updateIncident(dt)
 shoreWatch()
 flyBy()
 birds.forEach((b,i)=>{
  if(sceneKey==='night'&&b.eagle){
   b.body.visible=false
   if(b.spray)b.spray.visible=false
   return
  }
  let range=b.a===undefined?Infinity:Math.hypot(b.a-x,b.c-z)
  if(range>3550&&t>=(b.retry||0))roost(b,i)
  if(b.a===undefined){b.body.visible=false;return}
  let q=t*(b.eagle?.28:.54)+i*2
  if(!b.eagle&&!b.escape&&t>=(b.calmAt??0)&&abs(speed)>4){
   const dx=b.body.position.x-x,dz=b.body.position.z-z,r=Math.hypot(dx,dz)
   if(r>1&&r<215&&b.body.position.y<105)b.escape={start:t,dx:dx/r,dz:dz/r}
  }
  let age=b.escape?t-b.escape.start:-1
  let lift=smooth(0,2.4,age)*(1-smooth(3,8,age))
  let away=smooth(0,4,age)*(1-smooth(4,11,age))
  let distance=away*(b.eagle?128:195)
  let p=b.body.position
  p.set(b.a+sin(q)*b.radius+(b.escape?.dx||0)*distance,
   b.height+9*sin(q*2)+lift*(b.eagle?46:91),b.c+cos(q)*b.radius+(b.escape?.dz||0)*distance)
  if(age>11){b.escape=null;b.calmAt=t+10}
  let opacity=smooth(0,1.6,t-b.born)*(1-smooth(2550,3450,Math.hypot(b.a-x,b.c-z)))
  b.body.visible=opacity>0
  for(let mat of b.materials)mat.opacity=opacity
  const dive=!b.inland&&b.height<180&&!lift?max(0,sin(q*.64+i))**10:0
  p.y-=(p.y-16)*dive*.89
  const bank=.19+.14*sin(q*2+i)+.26*dive
  b.body.rotation.set(.14*cos(2*q)+lift*.23-.65*cos(q*.64+i)*Math.sqrt(dive),q-PI/2,bank,'YXZ')
  if(!b.eagle){
   // Gulls converge on a feeding patch, not on the moving animal.
   // Keep the patch after the pod leaves so the flock disperses gradually.
   if(!b.gather&&!b.escape&&t>=(b.calmAt??0)){
    const feed=pod.find(o=>o.lead&&(o.net||o.circling)&&o.diveAt===undefined&&
      t-o.start>=0&&t-o.start<2&&Math.hypot(o.u-b.a,o.v-b.c)<650)
    if(feed)b.gather={at:t,px:feed.u,pz:feed.v}
   }
   if(b.gather){
    const flock=b.gather,elapsed=t-flock.at
    if(b.escape)flock.leave??=elapsed
    const leave=flock.leave??12
    const weight=smooth(0,6.5,min(elapsed,leave))*(1-smooth(leave,leave+7,elapsed))
    p.x+=(flock.px-b.a)*weight;p.z+=(flock.pz-b.c)*weight
    p.y+=(24+6*i+12*sin(q*2)-p.y)*weight*(1-lift)
    if(elapsed>leave+7)b.gather=null
   }
  }
  b.hunt?.(t,q,max(lift,away))
  b.scan?.(t,i,max(dive,b.effort||0))
  const effort=max(lift,b.effort||0,smooth(b.eagle?.74:-.28,.99,sin(t*.86+2*i)))
  let stroke=b.eagle?eagleStroke(t+i,effort,b.wrist):.09+effort*.57*sin(t*9+i)
  if(b.flare)stroke+=(.39-stroke)*b.flare
  b.wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*stroke)
 })
 pacing.impactRisk=!$('impactWarning').hidden
 if(!secured&&!waitingForOrientation())scheduleEncounter()
 frenzy?.animate()
 pod=pod.filter(entry=>{
  let {body,kind,heading,start,u,v,vx,vz}=entry
  let age=t-start
  if(age>(entry.running?runSeconds:14)){
   releaseSwimmer(entry)
   return false
  }
  if(entry.running){
   body.position.set(u+vx*age,0,v+vz*age)
   const elapsed=runStroke(entry,age)
   const rise=smooth(0,1.1,age)*smooth(0,1.6,runSeconds-age)
   const dive=entry.diveAt===undefined?0:smooth(0,1.6,t-entry.diveAt)
   body.position.y-=33*(1-rise)+60*dive
   if(dive>=1)entry.dove=true
   body.visible=!entry.dove
   const ripple=entry.splash
   ripple.visible=elapsed<.98&&age>elapsed+1&&age-elapsed<runSeconds-1.6&&!entry.dove&&!dive
   if(ripple.visible){
    ripple.position.set(body.position.x-vx*elapsed,.44,body.position.z-vz*elapsed)
    ripple.scale.set(.4,.22,.49);ripple.rotation.y=-heading
    ripple.material.uniforms.age.value=elapsed/.98
   }
   return true
  }
  let phase=age*PI/14
  let rise=smooth(0,1.1,age)*(1-smooth(11,14,age))
  let leap=age*2*PI/2.25
  let height=kind==='dolphin'?entry.energy*(18*(1-cos(leap))-7):kind==='orca'?-3+2.7*sin(phase*5):-2+2*sin(phase*4)
  body.position.set(u+vx*(age-6),height-33*(1-rise),v+vz*(age-6))
  if(entry.ride){
   // Approach in the outer bow wave, surf together, then split away.
   // Leave the formation underwater if the ferry stops or water runs out.
   const join=smooth(0,4.4,age),exit=smooth(9.3,13.7,age)
   const side=entry.side,stagger=entry.lead?0:1
   const reach=halfLength+32+stagger*42+63*(1-join)+68*exit+7*sin(.86*age+stagger)
   const across=side*(41+stagger*34+126*(1-join)+161*exit+7*sin(1.65*age+stagger))
   const X=x+reach*sin(yaw)+across*cos(yaw),Z=z-reach*cos(yaw)+across*sin(yaw)
   if(speed<6||speed>25||abs(turn)>.25||dry(X,Z)||hitsPier(X,Z,yaw)||
      traffic.some(s=>Math.hypot(s.pose.x-X,s.pose.z-Z)<s.length+52))entry.diveAt??=t
   heading=entry.heading=yaw+side*(.39*sin(PI*exit)-.34*sin(PI*join))
   vx=entry.vx=speed*metresPerKnotSecond*sin(heading)
   vz=entry.vz=-speed*metresPerKnotSecond*cos(heading)
   body.position.x=X;body.position.z=Z
   body.position.y=entry.energy*(8*(1-cos(leap))-6)-33*(1-rise)
  }
  if(entry.circling){
   const pose=huntPose(entry,age)
   entry.heading=pose.heading
   body.position.set(pose.x,pose.y-33*(1-rise),pose.z)
   body.rotation.set(pose.pitch,-pose.heading,pose.bank,'YXZ')
   if(entry.diveAt!==undefined){
    const dive=smooth(0,1.6,t-entry.diveAt)
    body.position.y-=dive*60
    if(dive>=1)entry.dove=true
   }
   body.visible=age>=0&&!entry.dove
   swimStroke(entry,age*1.54+entry.orbit,age,false)
   return true
  }
  if(entry.calf)body.position.y*=.58
  if(!entry.ride&&!entry.breach&&entry.diveAt===undefined&&speed>4&&
     typeof plan!=='undefined'&&plan?.tutorial){
   const lead=min(2.3,max(1,300/(speed*metresPerKnotSecond)))
   const dx=body.position.x-x+(vx-speed*metresPerKnotSecond*sin(yaw))*lead
   const dz=body.position.z-z+(vz+speed*metresPerKnotSecond*cos(yaw))*lead
   if(hullGap(dx,dz,yaw,heading,entry.width,entry.length)<38)entry.diveAt=t
  }
  let dive=entry.diveAt===undefined?0:smooth(0,1.6,t-entry.diveAt)
  body.position.y-=dive*60
  if(dive>=1)entry.dove=true
  body.visible=age>=0&&!entry.dove
  const breaching=entry.breach&&entry.diveAt===undefined
  const fluke=kind==='whale'?smooth(10.5,12.5,age)*smooth(0,1.55,14-age):0
  body.position.y-=fluke*8
  const slap=kind==='orca'&&!entry.breach&&entry.lead&&entry.diveAt===undefined?max(0,1-((age-9.25)/.82)**2)**2:0
  if(kind==='orca'&&entry.diveAt===undefined){
   const spy=!entry.breach&&(pod.length<=2||entry.orbit<2)?max(0,1-((age-5)/1.78)**2)**2:0
   body.position.y-=2*slap
   entry.spy=spy
  }
  if(kind==='whale')updateBreath(entry,age)
  if(entry.splash){
   const launch=entry.breach&&age<breachImpact
   const ripple=entry.splash,elapsed=kind==='dolphin'?(age+.32)%2.25:kind==='orca'&&!entry.breach&&age>9?age-9.69:
    entry.breach?age-(launch?breachLaunch:breachImpact):-1
   const duration=kind==='whale'?2.05:kind==='orca'?1.68:1.3
   // An existing disturbance can dissipate after the animal has dived.
   const continuing=ripple.visible&&elapsed>=ripple.userData.lastAge
   ripple.visible=elapsed>=0&&elapsed<duration&&(continuing||body.visible&&dive<.1&&rise>.65&&elapsed<.16)
   if(ripple.visible){
    // Keep the impact at water entry, even when the animal turns.
    if(!continuing)
     ripple.position.set(body.position.x-vx*elapsed,.44,body.position.z-vz*elapsed)
    if(!continuing&&kind==='orca'&&age>9){
     ripple.position.x-=sin(heading)*15;ripple.position.z+=cos(heading)*15
    }
    ripple.userData.lastAge=elapsed
    ripple.rotation.y=-heading
    if(kind==='dolphin')ripple.scale.set(.43,.34,.48)
    else if(launch){
     const width=kind==='whale' ? .76 : .51
     ripple.scale.set(width,kind==='whale' ? .54 : .37,width)
    }
    else ripple.scale.setScalar(kind==='orca' ? .74 : 1)
    if(entry.calf)ripple.scale.multiplyScalar(.58)
    ripple.material.uniforms.age.value=elapsed/duration
   }
  }
  body.rotation.set(kind==='dolphin'?.8*sin(leap):.14*cos(phase*4),-heading,0,'YXZ')
  body.rotation.x-=fluke*.99+.4*sin(PI*dive)
  body.rotation.x-=slap*.91
  if(kind==='orca')spyPose(body,(entry.spy||0)*(1-dive),age)
  if(kind==='dolphin')dolphinBank(body,.5-.5*cos(leap))
  if(entry.net){
   if(entry.diveAt===undefined){
    feedPose(entry,age)
    body.position.y-=33*smooth(11,14,age)
   }else entry.net.group.visible=false
  }else if(breaching)breachPose(entry,age)
  swimStroke(entry,kind==='dolphin'?leap-PI:phase*(kind==='whale'?4:5),age,breaching,fluke)
  // Submerge if the ferry is already stopped in the animal's path.
  if((abs(speed)<.5||binoculars)&&overlapShip(x,z,yaw,entry))entry.dove=true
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
let departureView=null
function viewLesson(name){
 return name==='orbit'||name==='zoom'
}
function canOrbit(){
 return R&&(!coaching||viewLesson(coaching.name))&&!opening&&controlsLive()&&(mode===0||mode===2)&&(intro===1||intro<.1)&&
  !(mode===0&&leg===goal&&berthFrame(x,z).distance<515)
}
function customView(){return abs(orbit)>.0001||abs(elevation)>.0001||abs(zoom-1)>.0001}
function centreView(immediate=false){
 fingers.clear();orbit=elevation=0;zoom=1
 if(immediate){angleView=pitchView=0;zoomView=1;departureView=null}
}
function zoomBy(factor){
 const before=zoom
 zoom=max(.62,min(2.4,zoom*factor))
 if(coaching?.name==='zoom'&&zoom!==before)coaching.settle=performance.now()+450
 if(abs(Math.log(zoom))>.055)completeLesson('zoom')
}
function spanBetween(){
 const [a,b]=fingers.values()
 return max(10,Math.hypot(a.x-b.x,a.y-b.y))
}
viewport.onpointerdown=e=>{
 if(!fingers.size)dragged=false
 if(!canOrbit()||e.button!==0||fingers.size>=2)return
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 e.currentTarget.setPointerCapture(e.pointerId)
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
  if(coaching?.name==='orbit')return
  let span=spanBetween()
  zoomBy(span/pinchSpan);pinchSpan=span
 }else{
  if(coaching?.name==='zoom')return
  // A thumb rarely follows an exact axis. Ignore drift on nearly
  // straight swipes but allow diagonal drags to move both axes.
  if(abs(dy)<abs(dx)*.24)dy=0
  else if(abs(dx)<abs(dy)*.24)dx=0
  orbit=angleDiff(orbit+dx*PI/min(820,innerWidth*.8))
  elevation=min(61*rad,max(-29*rad,elevation+dy*1.65/min(650,innerHeight*.72)))
  if(coaching?.name==='orbit'&&Math.hypot(angleDiff(orbit-coaching.az),elevation-coaching.tilt)>.09)completeLesson('orbit')
 }
}
viewport.onpointerup=viewport.onpointercancel=viewport.onlostpointercapture=e=>fingers.delete(e.pointerId)
// A label only consumes a tap. Share drag and pinch tracking with the sea.
function orbitThrough(tag){
 tag.style.touchAction='none'
 tag.onpointerdown=viewport.onpointerdown
 tag.onpointermove=viewport.onpointermove
 tag.onpointerup=tag.onpointercancel=tag.onlostpointercapture=viewport.onpointerup
}
function orbitWheel(e){
 if(!canOrbit())return
 e.preventDefault()
 zoomBy(Math.exp(-max(-240,min(240,e.deltaY*(e.deltaMode?16:1)))*.0017))
}
viewport.addEventListener('wheel',orbitWheel,{passive:false})
function camera(){
 if(R&&intro===1&&canOrbit()){centreView();return}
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
function restart(approach=false,rewinding=false){
 $('collectionAward').hidden=$('landfall').hidden=$('handling').hidden=$('ceilingMark').hidden=true
 berthGuide.visible=false;dockCue=null
 arrivalGuests.value=0
 orbitGuard.fraction=1
 $('impactWarning').hidden=true;forecastAt=0;shoreSince=null
 flareCamera?.end()
 for(const ship of traffic)ship.resumeClear=false
 clearTimeout(dockingTail);dockingTail=0
 sound?.coast.reset()
 centreView(true)
 resetSky()
 if(frenzy){frenzy.start=-Infinity;frenzy.body.visible=false}
 if(!approach)tidePhase=(Math.random()<.5?-1:1)*(.8+.2*Math.random())
 waveUntil=braceUntil=-1;gesture.value.set(0,0,0,0)
 walkTime=0;stroll.value.set(0,0,0,0)
 clearedAt=-10;trailCheck=0;trailLeg=-1;offCourseAt=null;impactTarget=null
 for(let marker of markers)marker.dipAt=undefined
 harbour.classList.remove('impacting')
 collision=null;if(impactSpray)impactSpray.visible=false
 answerShip=null;hornAt=-10;lastReply=-Infinity;replies=new WeakSet();signal.value.set(0,0,-100,10)
 if(!approach&&!rewinding){
  // Start Over rolls fresh encounters but retains lessons from this crossing.
  beginPassage()
  plan.tutorial=startTutorial()
  if(plan.tutorial)plan.rescue=false
  arrangeTraffic()
 }
 exhaust?.reset()
 seed=1+Math.floor(Math.random()*2147483646)
 for(let b of birds){b.a=undefined;b.retry=0;b.escape=null;b.gather=null;b.calmAt=0;b.body.visible=false;if(b.spray)b.spray.visible=false}
 if(R&&!approach&&!rewinding)arrangeWildlife()
 wildlifeShoulder=0
 for(let scene of coastScenes){scene.diveStart=undefined;scene.away=false;scene.reactionAt=undefined}
 if(flight){flight.body.visible=false;flight.side=Math.random()<.5?-1:1}
 pacing=freshPace()
 incident=null;$('incident').hidden=true
 for(let ship of hazards)ship.body.visible=false
 logbook=newTrip(approach?logbook:null);reaction.value.set(0,0,weather.rainfall.value)
 glimpse=null
 for(let animal of [...bears,...legends]){
  if(animal.big&&animal.seen&&(rewinding||approach))activeLegend=null
  animal.seen=false;animal.body.visible=false;animal.body.position.copy(animal.origin)
 }
 releaseControls();setThrottle(0);reset(approach);showSchedule();for(let entry of pod)entry.start=t-runSeconds-1
 contacts=incidentUntil=0;highlight=null
 if(R)moveTraffic(0)
 if(!$('panel').hidden)toggle()
 if(pause)freeze()
 syncSound()
 if(approach)tell('Line up with the mint berth')
 else if(!mission)tell('Explore freely · End Voyage in Settings')
 else{notice=0;$('msg').hidden=true}
 chart()
}
$('practice').onclick=()=>restart(true)
$('confirmEnd').onclick=async()=>{
 if(opening||!endPrompt.open)return
 const confirm=$('confirmEnd'),keep=$('keepSailing')
 if(confirm.disabled)return
 if(!endSaveFailed){
  keep.disabled=confirm.disabled=true
  confirm.textContent='Saving…'
  let saved=false
  try{saved=await voyageShelf.save(true)}catch{}
  keep.disabled=confirm.disabled=false
  if(saved===false){
   endSaveFailed=true
   $('endMessage').textContent='This browser couldn’t save your latest progress. Leaving now may lose new photos.'
   confirm.textContent='Leave Anyway'
   keep.focus()
   return
  }
 }
 if(!mission){
  finishTutorial()
  if(logbook.usedThrottle)voyageEvent('roam-finish',{seconds:Math.round(logbook.elapsed)})
 }else if(logbook.voyage.active&&!logbook.voyage.finished)voyageEvent('voyage-exit',{reason:'end'})
 endPrompt.close()
 settingsScreen.close()
 returnToHarbour()
}
function releaseSwimmer(entry){
 const {body}=entry
 if(entry.net)entry.net.group.visible=false
 if(entry.splash)disposeSpray(entry.splash)
 if(entry.wash)disposeSpray(entry.wash)
 S.remove(body);body.traverse(m=>{if(m.material)m.material.dispose();if(m.geometry&&m.geometry!==sphere)m.geometry.dispose()})
}
function returnToHarbour(){
 armScope(false)
 releaseControls()
 centreView(true)
 opening=true
 harbour.classList.add('harbour')
 mission=true;inbound=false;sailing=sailings[0];route=sailing.points;goal=route.length-1
 reset();setThrottle(0)
 logbook=newTrip()
 incident=highlight=null
 flareCamera?.end()
 berth.visible=berthGuide.visible=false
 for(const {buoy} of markers)buoy.visible=false
 checkpoint.z=0
 for(const entry of pod)releaseSwimmer(entry)
 if(frenzy){frenzy.start=-Infinity;frenzy.body.visible=false}
 pod.length=0
 if(flight)flight.body.visible=false
 if(trouble)trouble.body.visible=false
 for(const ship of hazards)ship.body.visible=false
 notice=0
 for(const id of ['msg','incident','impactWarning','handling','discoveryPopup'])$(id).hidden=true
 pause=false
 exhaust?.reset()
 sound?.coast.reset()
 resize()
 syncSound()
 $('newGame').focus({preventScroll:true})
}
$('sailAgain').onclick=()=>restart()

$('again').onclick=()=>showMenu(routeScreen)
// Local Web Audio. Keep the continuous beds alive and automate their levels
// against simulation time. Transient voices end on the audio clock.
let audio,sound,muted=false
function makeSound(ctx){
 const master=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
 master.gain.value=.84
 limiter.threshold.value=-13;limiter.knee.value=9;limiter.ratio.value=5
 limiter.attack.value=.005;limiter.release.value=.28
 const monitor=ctx.createGain()
 master.connect(limiter).connect(monitor).connect(ctx.destination)
 const bed=ctx.createGain()
 bed.connect(master)
 const noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
 let samples=noise.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 function voice(freq,harmonics,pan=0,bus=bed){
  const amp=ctx.createGain(),stereo=ctx.createStereoPanner()
  amp.gain.value=0;stereo.pan.value=pan
  amp.connect(stereo).connect(bus)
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
 function call(delay,pan,harmonics,volume,points,bus=master){
  const start=ctx.currentTime+delay
  const v=voice(points[0][2],harmonics,pan,bus)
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
 // Level-match short field effects once, outside the rendering loop.
 for(const el of document.querySelectorAll('script[id^="fx-"][type="audio/mpeg"]')){
  const bytes=Uint8Array.from(atob(el.textContent),c=>c.charCodeAt(0))
  ctx.decodeAudioData(bytes.buffer,buffer=>{
   const samples=buffer.getChannelData(0)
   let loudest=0
   for(let i=0;i<samples.length;i+=2048){
    let sum=0
    for(let j=i;j<min(samples.length,i+2048);j++)sum+=samples[j]*samples[j]
    loudest=max(loudest,Math.sqrt(sum/2048))
   }
   const k=min(4,.32/max(.01,loudest))
   for(let i=0;i<buffer.numberOfChannels;i++){
    const data=buffer.getChannelData(i)
    for(let j=0;j<data.length;j++)data[j]*=k
   }
   clips[el.id.slice(3)]=buffer
  },()=>{})
 }
 function play(id,gain,pan,rate=1,delay=0,bus=master){
  if(!clips[id])return false
  let src=ctx.createBufferSource(),volume=ctx.createGain(),stereo=ctx.createStereoPanner()
  src.buffer=clips[id];src.playbackRate.value=rate;stereo.pan.value=pan
  volume.gain.value=gain
  src.connect(volume).connect(stereo).connect(bus)
  src.start(ctx.currentTime+delay)
  return true
 }
 let lastHorn=-10
 function blast(){
  if(ctx.currentTime-lastHorn<.85)return
  lastHorn=ctx.currentTime
  if(play('chime',.19,0,.72)){
   call(0,0,[1,.65,.25],.089,[[0,0,79],[.12,1,91],[1.54,.9,91],[2.12,0,87]])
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
 const waterBus=ctx.createGain()
 // Keep background levels consistent on the title, voyage and reel.
 const hullBus=ctx.createGain()
 waterBus.gain.value=.48;hullBus.gain.value=.52
 waterBus.connect(bed);hullBus.connect(bed)
 const sea=voice(240,null,-.42,waterBus),wash=voice(880,null,.46,waterBus),rain=voice(3600,null),wind=voice(155,null)
 // Twin shafts beat gently under load. Upper harmonics keep the hum audible on phones.
 const shafts=[voice(90,[1,.64,.45,.22,.1,.05],-.18,hullBus),voice(91,[1,.52,.41,.21,.08],.18,hullBus)]
 let drive=0
 const diesel=voice(39,[.4,1,.39,.26,.17,.13,.07],0,hullBus),prop=voice(71,[.6,1,.75,.45,.2,.31,.14,.09,.04])
 // The higher engine harmonics carry the flyby on small speakers.
 const air=voice(420,null),radialEngine=voice(151,[.23,.67,1,.42,.29,.19,.09,.06])
 let nextGull=0,last=-1
 function mix(v,gain,hz,pan){
  const now=ctx.currentTime
  v.level.setTargetAtTime(gain,now,.09)
  v.pitch.setTargetAtTime(hz,now,.12)
  if(pan!==undefined)v.pan.setTargetAtTime(pan,now,.09)
 }
 function panAt(u,v){
  const right=C.matrixWorld.elements
  const dx=u-x,dz=v-z
  return .83*(dx*right[0]+dz*right[2])/max(Math.hypot(dx,dz),1)
 }
 function position(body){
  const p=body.position
  return [Math.hypot(p.x-x,p.z-z),panAt(p.x,p.z)]
 }
 // Continuous sources start only when in range. Fade to silence before
 // releasing a loop, and retry on the next mix if decoding is still pending.
 function ambience(id,bus){
  let source=null,level,stereo,release=0,previous=-1
  function stop(){
   clearTimeout(release);release=0
   if(source){
    level.gain.setTargetAtTime(0,ctx.currentTime,.01)
    source.stop(ctx.currentTime+.065)
   }
   source=null;previous=-1
  }
  function adjust(gain,pan){
   if(!source){
    if(!clips[id]||gain<=0)return
    source=ctx.createBufferSource();level=ctx.createGain();stereo=ctx.createStereoPanner()
    source.buffer=clips[id];source.loop=true
    level.gain.value=0;stereo.pan.value=pan
    source.connect(level).connect(stereo).connect(bus)
    source.start(0,Math.random()*source.buffer.duration)
   }
   if(previous===0&&gain===0)return
   previous=gain
   level.gain.setTargetAtTime(gain,ctx.currentTime,.19)
   stereo.pan.setTargetAtTime(pan,ctx.currentTime,.15)
   if(!gain&&!release)release=setTimeout(stop,1100)
   if(gain&&release){clearTimeout(release);release=0}
  }
  return {adjust,stop}
 }
 const coast=makeSoundscape(ctx,{voice,mix,call,play,position,panAt,bed,waterBus,gull,mixFlight,ambience})
 // A single distant air horn, only in response to the player.
 function ferryReply(d,pan,pitch=1){
  const gain=.155/(1+(d/1350)**2),rate=.46*pitch,hold=1.22
  // Reinforce the low register on small speakers and during sample decode.
  call(0,pan,[1,.72,.48,.24,.12,.08],gain*(clips.chime ? .54 : 1),[
   [0,0,106],[.09,.72,110],[.18,1,111],[hold,.88,111],
   [hold+.19,.22,109],[hold+.58,0,108]].map(([at,g,hz])=>[at,g,hz*pitch]))
  if(!clips.chime)return
  const src=ctx.createBufferSource(),amp=ctx.createGain(),stereo=ctx.createStereoPanner()
  const filter=ctx.createBiquadFilter()
  filter.type='lowpass';filter.frequency.value=1320/(1+d/2200);filter.Q.value=.55
  src.buffer=clips.chime;src.playbackRate.value=rate;stereo.pan.value=pan
  const start=ctx.currentTime
  amp.gain.setValueAtTime(0,start)
  amp.gain.linearRampToValueAtTime(gain,start+.14)
  amp.gain.linearRampToValueAtTime(gain*.91,start+hold)
  amp.gain.linearRampToValueAtTime(gain*.37,start+hold+.23)
  amp.gain.linearRampToValueAtTime(0,start+hold+.84)
  src.connect(filter).connect(amp).connect(stereo).connect(master)
  // Align each release with the recording's natural decay at 1.2 seconds.
  src.start(start,1.2-hold*rate);src.stop(start+hold+.86)
 }
 let harbourTick=-1,harbourGull=1.3,harbourHorn=8
 function harbourSound(ambientOnly=false){
  const now=ctx.currentTime
  if(now-harbourTick<.08)return
  harbourTick=now
  const swell=.5+.5*sin(now*1.14)
  mix(sea,.048+.035*swell,215+75*swell)
  mix(wash,.011+.008*swell,810+230*swell)
  mix(diesel,.018,39+.2*sin(now*3))
  if(ambientOnly)return
  if(now>=harbourGull){
   gull(Math.random()*1.4-.7,.009)
   harbourGull=now+10+Math.random()*9
  }
  if(now>=harbourHorn){
   call(0,-.55,[1,.8,.34,.13],.032,[[0,0,122],[.14,1,127],[.75,.8,127],[1.6,0,122]])
   harbourHorn=now+36+Math.random()*22
  }
 }
 function mixFlight(shot){
  if(flight?.body.visible){
   let [d,pan]=position(flight.body),h=flight.heading
   let radial=((flight.body.position.x-x)*sin(h)-(flight.body.position.z-z)*cos(h))/max(d,1)
   let amount=flight.body.children[0].material.opacity/(1+(Math.hypot(d,flight.body.position.y)/1060)**2)
   // The voyage clock stops in the viewfinder. Follow the propeller on the photo clock.
   const time=t+(shot?.motion||0)
   if(shot){
    pan=0
    radial=0
    amount=1+1.1*smooth(0,.55,shot.motion)
   }
   let pitch=(1-.17*radial)*(1+.006*sin(time*17)+.009*sin(time*4.2))
   if(flight===guard){
    const beat=.74+.26*sin(time*72)
    mix(prop,.21*amount*beat,51*pitch,pan)
    mix(radialEngine,.092*amount,112*pitch,pan)
    mix(air,(shot ? .06 : .26)*amount*beat,510*pitch,pan)
   }else{
    mix(prop,.165*amount,81*pitch,pan)
    mix(radialEngine,.088*amount*(1+.09*sin(time*13)),151*pitch,pan)
    mix(air,(shot ? .045 : .24)*amount,710*pitch,pan)
   }
  }else{mix(prop,0,80);mix(radialEngine,0,151);mix(air,0,420)}
 }
 function update(){
  if(t-last<.05)return
  let elapsed=t-last
  last=t
  if(R&&!failed&&!secured)coast.update()
  if(answerShip&&(failed||secured||!answerShip.body.visible))answerShip=null
  if(answerShip&&t>=answerAt){
   let [d,pan]=position(answerShip.berth||answerShip.body)
   let gain=.2/(1+(d/1000)**2)
   if(d<2450){
    if(answerShip.kind==='Ferry'||answerShip===patrolShip)ferryReply(d,pan,answerShip===patrolShip?.91:answerShip.body.userData.ferry?.pitch)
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
  const waterGain=.24
  mix(sea,waterGain*(.19+.19*swell+.15*gust),205+115*swell)
  mix(wash,waterGain*(.035+.074*pace+.045*gust)*(.55+.9*swell),750+420*swell+260*pace)
  mix(wind,.122*gust,140+gust*95+27*sin(.7*t))
  mix(rain,.041*weather.rainfall.value,3400+270*sin(.81*t))
  drive+=(Math.sqrt(load)-drive)*(1-Math.exp(-elapsed*(load>drive*drive?2.8:1.75)))
  let rpm=38+11*drive+6*pace+.16*sin(t*4.7)
  mix(diesel,.018+.064*drive,rpm)
  mix(shafts[0],.039*drive,2*rpm)
  mix(shafts[1],.025*drive,2*rpm+.85+.22*sin(t*1.7))
  mixFlight()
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
   if(animal.breach&&!animal.landed&&animal.diveAt===undefined&&age>=breachImpact&&age<breachImpact+.5){
    animal.landed=true
    const [range,bearing]=position(animal.body)
    coast.splash(animal.kind,bearing,1/(1+(range/950)**2))
   }
   if(dolphin){
    // Use the same water entry as the visible ripple, once per leap.
    const cycle=Math.floor((age+.32)/2.25)
    if(animal.splash?.visible&&animal.splash.material.uniforms.age.value<.2&&cycle!==animal.soundCycle){
     animal.soundCycle=cycle
     const [range,bearing]=position(animal.body)
     coast.splash('dolphin',bearing,.78*Math.sqrt(min(1,4/pod.length))/(1+(range/780)**2))
    }
    continue
   }
   if(!whale||!animal.body.userData.blow.visible||animal.body.userData.blow.material.uniforms.age.value>.4)continue
   if(animal.breathCycle===animal.soundCycle)continue
   animal.soundCycle=animal.breathCycle
   const [d,pan]=position(animal.body)
   play('blow',(animal.calf?.106:.23)/(1+(d/970)**2),pan,(animal.calf?1.27:1.05)+.08*Math.random())
  }
 }
 function strike(metal,strength,pan=0){
  let gain=.21+.56*strength
  call(0,pan,[1,.57,.35,.12],gain*.56,[[0,0,146],[.018,1,92],[.13,.68,53],[.65,0,32]])
  call(0,pan,null,gain*.72,[[0,0,1730],[.025,1,1100],[.22,.59,490],[.85,0,170]])
  call(.11,pan*.55,null,gain*.42,[[0,0,320],[.22,1,1520],[.7,.38,910],[1.56,0,360]])
  for(let i=0;i<5;i++){
   let f=metal?[193,321,566,815,1320][i]:128+Math.random()*240
   call(.03+i*(metal?.009:.085),pan*.8,metal?[1,.18]:null,gain*(metal?.048:.29),
    [[0,0,f],[.018,1,f],[.18,.4,f*.97],[metal?1.26:.39,0,f*.92]])
  }
 }
 function distress(){
  let delay=0
  for(let i=0;i<9;i++){
   const duration=i>=3&&i<6 ? .27 : .09
   call(delay,0,[1,.13],.075,[[0,0,790],[.012,1,790],[duration-.01,.85,790],[duration,0,790]])
   delay+=duration+.09
   if(i===2||i===5)delay+=.18
  }
 }
 function reelBed(style,swell,aircraft,u,fade){
  const wake=style==='chase',high=style==='summit',fly=aircraft?swell*fade:0
  const pan=u*1.6-.8,pitch=1.08-.16*u
  mix(sea,fade*(.045+.028*swell),210+75*swell)
  mix(wash,fade*(wake?.065:.013)*swell,810+210*swell)
  mix(wind,fade*(high?.09:.022)*swell,190+150*swell)
  mix(rain,fade*.047*weather.rainfall.value,3400)
  mix(diesel,fade*(wake?.07:high?.012:.027),42+4*swell)
  shafts.forEach(v=>mix(v,0,90))
  mix(prop,.16*fly,(aircraft==='Coast Guard'?51:81)*pitch,pan)
  mix(radialEngine,.092*fly,150*pitch,pan)
  mix(air,.12*fly,580*pitch,pan)
 }
 function thunder(bearing,delay){
  const pan=panAt(x+sin(bearing),z-cos(bearing)),level=.58/Math.sqrt(delay)
  // A short, muffled crack followed by overlapping rolls across the channel.
  call(0,pan,null,level*.27,[[0,0,490],[.045,1,355],[.21,.42,232],[.66,0,165]],bed)
  call(0,pan*.77,null,level,[[0,0,180],[.13,1,134],[.39,.56,95],[.68,.75,108],[1.58,.21,74],[2.4,0,62]],bed)
  call(.38,-pan*.31,null,level*.78,[[0,0,110],[.41,.68,92],[.75,.32,66],[1.19,.58,83],[2.43,.16,65],[3.96,0,54]],bed)
 }
 function discoveryChime(landed=false){
  if(landed){
   // A spring click and a pair of decaying metallic resonances as the compass settles.
   call(0,0,[.22,.55,.37,.18,.08],.027,[[0,0,1120],[.002,1,920],[.018,.22,590],[.047,0,410]])
   for(const [hz,volume,tail] of [[1318.5,.047,.84],[2731,.009,.33]]){
    call(.018,0,[1,.046],volume,[[0,0,hz],[.006,1,hz],[tail*.15,.37,hz],[tail*.54,.065,hz],[tail,0,hz]])
   }
   return
  }
  for(const [delay,hz,volume] of [[0,659.25,.045],[.19,987.77,.036]]){
   call(delay,0,[1,.17,.035],volume,[[0,0,hz],[.014,1,hz],[.12,.42,hz],[.46,.09,hz],[1.08,0,hz]])
  }
 }
 function checkpointBell(){
  call(0,0,[1,.16,.035],.042,[[0,0,880],[.015,1,880],[.12,.39,880],[.81,0,880]])
 }
 function arrivalBell(){
  for(const [hz,volume] of [[784,.047],[1591,.012],[2356,.004]])
   call(.26,0,[1,.024],volume,[[0,0,hz],[.018,1,hz],[.34,.31,hz],[1.8,0,hz]])
 }
 const motion=item=>motionSound(ctx,item,{voice,mix,call,play,master,limiter,ambience})
 return {thunder,arrivalBell,checkpointBell,master,monitor,motion,reelBed,blast,update,strike,clips,harbourSound,coast,distress,discoveryChime}
}
let motionTrack=null,dockingTail=0
function mooringSound(){
 if(!sound||muted||audio.state!=='running')return
 sound.coast.dock()
 if(!logbook.practice)sound.arrivalBell()
 dockingTail=setTimeout(()=>{dockingTail=0;syncSound()},5400)
}
function syncSound(){
 if(!audio)return
 // Playing a photo temporarily bypasses menu suspension. The master
 // mix fades out behind it. Global mute and hidden tabs take priority.
 const quietMenu=routeScreen.open||$('journal').open||$('postcard').open
 const quiet=muted||intermission.open||graphicsLost||document.hidden||!motionTrack&&(globalThis.voyageHighlights?.active?
  voyageHighlights.paused:(!opening&&quietMenu)||pause||(failed&&!collision)||(secured&&!dockingTail))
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
let hornAt=-10,answerAt=0,answerShip=null
// Track the model itself. Berth wrappers are temporary and positions change.
let replies=new WeakSet(),lastReply=-Infinity
function acknowledge(ship,distance){
 if(replies.has(ship.body)||t-lastReply<9)return false
 replies.add(ship.body)
 lastReply=t
 signal.value.set(x,z,t,0)
 if(!muted&&audio){
  answerShip=ship
  answerAt=t+2.35+distance/2200
 }
 return true
}
function horn(){
 if(!controlsLive()||t-hornAt<1.8)return
 hornAt=t
 if(!muted){unlockSound();sound?.blast()}
 $('horn').classList.add('sounding');setTimeout(()=>$('horn').classList.remove('sounding'),220)
 for(const scene of coastScenes){
  if(!scene.react||!scene.body.visible)continue
  const p=scene.body.position,d=Math.hypot(x-p.x,z-p.z)
  if(d<850&&clearTerrain(railEye(p,railPoint),subjectPoint.set(p.x,p.y+scene.eye,p.z)))scene.react(d,true)
 }
 // React once per pass, with a small delay for more distant animals.
 for(let b of birds){
  if(!b.body.visible||b.escape||t<(b.calmAt??0))continue
  let dx=b.body.position.x-x,dz=b.body.position.z-z,d=Math.hypot(dx,dz)
  if(d<950)b.escape={start:t+.1+d/2100,dx:dx/max(1,d),dz:dz/max(1,d)}
 }
 for(let entry of pod){
  let p=entry.body.position,d=Math.hypot(p.x-x,p.z-z)
  if(d<800&&!entry.dove&&entry.diveAt===undefined)entry.diveAt=t+.18+d/1600
 }
 if(!answerShip){
  // Prefer a passing ferry, then a docked ferry, then smaller craft.
  // A berth clone sits at local (0,0,0), so use its dock's world position.
  let candidate=null,nearest=Infinity,priority=Infinity
  function consider(ship,rank,range){
   if(rank>priority||!ship.body.visible||ship.berth&&!ship.berth.visible)return
   const p=(ship.berth||ship.body).position,d=Math.hypot(p.x-x,p.z-z)
   if(d>range||rank===priority&&d>=nearest)return
   nearest=d;priority=rank;candidate=ship
  }
  for(const ship of traffic){
   if(ship.kind==='Ferry'||ship===patrolShip)consider(ship,0,1900)
   else if(ship.kind!=='Kayak'&&ship.kind!=='Paddleboarders')consider(ship,2,1450)
  }
  for(const body of mooredFerries)consider({kind:'Ferry',body,berth:body.parent},1,1450)
  if(candidate)acknowledge(candidate,nearest)
 }
}

$('horn').onclick=horn
let key=e=>({w:'ArrowUp',a:'ArrowLeft',s:'ArrowDown',d:'ArrowRight'}[e.key]||e.key)
addEventListener('pointerdown',e=>{
 if(flareCamera?.active){e.stopImmediatePropagation();flareCamera.skip()}
},true)
onkeydown=e=>{
 if(intermission.open)return
 if(binoculars){
  if($('print').open)return
  if(e.key==='Escape'||e.code==='KeyB'&&!e.repeat)leaveScope()
  else if(e.key==='+'||e.key==='=')scopeMagnification(binoculars.zoom*1.4)
  else if(e.key==='-')scopeMagnification(binoculars.zoom/1.4)
  else if(e.code==='Space'){e.preventDefault();if(!e.repeat)$('scopeShot').click()}
  return
 }
 if(scopeArmed&&e.key==='Escape'&&!menuOpen()){armScope(false);return}
 if(e.code==='KeyB'&&!e.repeat&&!e.ctrlKey&&!e.metaKey){$('binoculars').click();return}
 if(secured){if(e.key==='Escape'&&!$('landfall').hidden)revealReport();return}
 if(flareCamera?.active){if(e.key==='Escape'||e.code==='Space')flareCamera.skip();return}
 if(photoOrbit){
  if(photoOrbit.reviewing)return
  if(e.key==='Escape')cancelExposure()
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)captureExposure()}
  return
 }
 if(e.repeat||menuOpen())return;keys[key(e)]=1;if(e.code=='Space'){if(e.target===$('horn')||e.target===$('discoveryPopup'))return;e.preventDefault();stop()}if(e.key=='c')camera();if(e.key=='m'||e.key=='Escape'&&!$('panel').hidden)toggle();if(e.key=='h')horn();if(e.key=='p')freeze()}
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
function controlsLive(){return !binoculars&&!flareCamera?.active&&!graphicsLost&&!shutterBusy&&!menuOpen()&&!pause&&!failed&&!secured&&$('panel').hidden}
const wheelTravel=150
let hubStart=0
const compactLandscape=matchMedia('(orientation:landscape) and (min-width:540px) and (max-height:540px)')
const touchTips=matchMedia('(pointer:coarse)')
function startTutorial(){
 completeLesson('guidedControls')
 return teaching()
}
function finishTutorial(){
 if(!plan?.tutorial||!teaching()||logbook.practice||!logbook.usedThrottle)return
 if(!mission&&!['orbit','zoom','shutter'].every(step=>lessons.has(step)))return
 completeLesson('returning')
 controlTips=false
 try{localStorage.setItem(tipsKey,'off')}catch{}
}
function teaching(){return controlTips&&!lessons.has('returning')}
// A spotlight is an input boundary as well as a visual cue. The neutral
// label lives on a pointer-transparent rail, so hit-test it on the lever.
function lessonInput(step,event){
 const {name,target}=step
 if(name==='orbit'||name==='zoom'){
  if(event.type==='keydown')return name==='orbit'?['ArrowLeft','ArrowRight'].includes(event.key):['+','=','-','_'].includes(event.key)
  return event.target===target&&(event.type==='pointerdown'||name==='zoom'&&event.type==='wheel')
 }
 if(event.type==='keydown'){
  const code=key(event)
  if(name==='steer')return code==='ArrowLeft'||code==='ArrowRight'
  if(name==='power')return code==='ArrowUp'
  if(name==='slow')return code==='ArrowDown'
  if(name==='stop')return event.code==='Space'
  return event.code==='Enter'||event.code==='Space'||(name!=='photo'&&event.code==='KeyB')
 }
 if(event.type==='wheel'||event.type==='contextmenu')return false
 if(name==='stop'){
  if(!lever.contains(event.target))return false
  const box=target.getBoundingClientRect()
  return abs(event.clientX-box.left-box.width/2)<=22&&abs(event.clientY-box.top-box.height/2)<=22
 }
 return target.contains(event.target)&&!$('horn').contains(event.target)
}
function guardLesson(event){
 if(!coaching)return
 if(coaching.name==='buoyView'){
  if(!coaching.returning&&!coaching.target.hidden){
   if(event.target===coaching.target&&event.type!=='keydown')return
   if(event.type==='keydown'&&!event.repeat&&['Enter','Space'].includes(event.code))coaching.target.click()
  }
  event.preventDefault();event.stopImmediatePropagation();return
 }
 const allowed=lessonInput(coaching,event)
 if(allowed&&event.type==='keydown'){
  if(viewLesson(coaching.name)){
   if(coaching.name==='orbit'){
    orbit=angleDiff(orbit+(event.key==='ArrowLeft'?-.36:.36))
    completeLesson('orbit')
   }else zoomBy(['-','_'].includes(event.key) ? .8 : 1.25)
   event.preventDefault()
   event.stopImmediatePropagation()
   return
  }
  if(!['photo','landscape','stop'].includes(coaching.name)){
   event.preventDefault()
   return
  }
  if(!event.repeat){
   if(coaching.name==='stop')stop()
   else coaching.target.click()
  }
 }else if(allowed&&coaching.name==='stop'){
  if(event.type==='pointerdown'||event.type==='click')stop()
 }else if(allowed)return
 event.preventDefault()
 event.stopImmediatePropagation()
}
for(const type of ['pointerdown','click','dblclick','contextmenu','wheel','keydown'])
 addEventListener(type,guardLesson,{capture:true,passive:false})
function showCoach(name,target,title,text){
 clearSoftTip()
 // Drop an in-progress pinch, wheel drag or held key without changing power.
 releaseControls()
 dragged=false
 // Keep easing toward the player's chosen camera pose between lessons.
 coaching={name,target,initial:throttle,az:orbit,tilt:elevation}
 if(name==='photo')target.classList.add('lessonSubject')
 coach.dataset.step=name
 $('coachTitle').textContent=title
 $('coachText').textContent=text
 coach.hidden=false
}
// The sweep changes only the rendered camera. The player's orbit, tilt
// and zoom remain intact, including if the viewport rotates mid-lesson.
function introduceBuoy(){
 const ok=$('coachOK')
 showCoach('buoyView',ok,'Follow the buoys','This is checkpoint '+leg+'. Steer through the glowing circle, then follow the next number.')
 coaching.progress=0
 $('coachNote').style.opacity='0'
 ok.hidden=true
}
$('coachOK').onclick=()=>{
 if(coaching?.name!=='buoyView'||coaching.progress<1)return
 completeLesson('buoyView')
 coaching.returning=true
 $('coachNote').style.opacity='0'
 $('coachOK').hidden=true
}
function buoyPan(dt){
 const step=coaching
 const duration=reduceMotion.matches?0:step.returning?.94:1.28
 step.progress=max(0,min(1,step.progress+(step.returning?-1:1)*(duration?dt/duration:1)))
 const blend=smooth(0,1,step.progress)
 const [bx,bz]=route[leg],wide=innerWidth>innerHeight
 const focus=new V(bx,0,bz)
 const distance=C.position.distanceTo(focus)
 // A modest crane lift clears the bridge without leaving the ship.
 const from=C.quaternion.clone()
 C.position.y+=blend*max(0,min(740,240+distance*.16)-C.position.y)
 C.lookAt(focus)
 const fit=2*Math.atan(2.6*checkpointRadius/(C.position.distanceTo(focus)*min(1,C.aspect)))/rad
 C.fov+=(min(C.fov,max(10,fit))-C.fov)*blend
 const tan=Math.tan(C.fov*rad*.5)
 C.rotateX(-Math.atan(tan*(wide?.16:.26)))
 if(wide)C.rotateY(Math.atan(tan*C.aspect*.42))
 C.quaternion.slerp(from,1-blend)
 C.updateProjectionMatrix()
 const note=$('coachNote')
 if(step.progress===1&&!step.returning&&step.target.hidden){
  step.target.hidden=false
  step.target.focus({preventScroll:true})
  note.style.opacity='1'
 }
 note.style.left=wide?'25%':'50%'
 note.style.top=(wide?innerHeight*.5:min(innerHeight-note.offsetHeight/2-14,innerHeight*.76))+'px'
 if(step.progress===0&&step.returning)hideCoach()
}
function positionCoach(){
 const {target,name}=coaching
 if(viewLesson(name)){
  const note=$('coachNote')
  note.style.left='50%'
  note.style.top=max(note.offsetHeight/2+12,innerHeight*.26)+'px'
  return true
 }
 // The photo button has a larger invisible touch area around the visible badge.
 const badge=name==='photo'?target.querySelector('.photoBadge'):null
 const r=(badge||target).getBoundingClientRect(),ring=$('coachRing')
 if(!r.width||!r.height){hideCoach();return false}
 const pad=badge?3:name==='stop'?10:5
 const radius=badge?'calc('+getComputedStyle(badge).borderTopLeftRadius+' + '+pad+'px)':name==='steer'?'50%':'8px'
 Object.assign(ring.style,{left:r.left-pad+'px',top:r.top-pad+'px',width:r.width+2*pad+'px',
  height:r.height+2*pad+'px',borderRadius:radius})
 const note=$('coachNote'),half=note.offsetHeight/2
 const above=r.top-2*half>22
 const middle=above?min(innerHeight*(name==='power' ? .33 : .49),r.top-half-20):max(innerHeight*.51,r.bottom+half+20)
 note.style.top=max(half+5,min(innerHeight-half-5,middle))+'px'
 if(innerHeight<460&&name!=='photo')note.style.left=name==='steer'?'62%':'45%'
 else note.style.left='50%'
 return true
}
// Measure time with a usable marker on screen, not time since departure.
function photoLessonReady(book,visible){
 if(!visible){book.markersSince=null;return false}
 book.markersSince??=book.elapsed
 return book.elapsed-book.markersSince>=3
}
function firstPhotoLesson(){
 if(lessons.has('photo')||waitingForOrientation())return null
 const pins=[]
 for(const pin of photoPins.values()){
  if(!pin.hidden&&!pin.disabled&&pin.subject&&!pin.classList.contains('danger'))pins.push(pin)
 }
 if(!photoLessonReady(logbook,pins.length>0))return null
 // Give the introductory pod first refusal before teaching on a static landmark.
 if(!pins.some(pin=>pin.subject.featured)&&logbook.elapsed-logbook.markersSince<10)return null
 const available=new Set(subjects().map(item=>item.actor))
 const rank=pin=>pin.subject.featured?0:pin.targetName?1:pin.eligible?2:3
 return pins.filter(pin=>available.has(pin.subject)).sort((a,b)=>rank(a)-rank(b))[0]
}
function updateControlHints(){
 voyageShelf.showUnlocks()
 if(coaching?.name==='buoyView')return true
 if(throttle)completeLesson('power')
 if(abs(steering)>.04)completeLesson('steer')
 if(mission&&leg>1)completeLesson('buoys')
 const neutral=lever.classList.contains('ready')
 if(neutral&&!throttle)completeLesson('stop')
 if(coaching){
  const {name,initial,target}=coaching
  if((name==='slow'&&throttle<initial-.025)||(name==='stop'&&!throttle))completeLesson(name)
  // Let fingers lift and the last wheel movement settle before changing steps.
  if(viewLesson(name)&&lessons.has(name)){
   if(!fingers.size&&performance.now()>=(coaching.settle||0)){
    hideCoach()
    if(lessons.has('orbit')&&lessons.has('zoom')){
     logbook.cameraTipAfter=max(logbook.cameraTipAfter||0,logbook.elapsed+10)
    }
   }
  }else if(lessons.has(name)||target.hidden||target.disabled||!target.isConnected)hideCoach()
 }
 if(!teaching()||!controlsLive()||scopeArmed||rescuing()||highlight?.danger||
   !$('impactWarning').hidden||!$('discoveryPopup').hidden||incident?.signal){
  logbook.markersSince=null
  hideCoach();clearSoftTip();return false
 }
 const touch=touchTips.matches,elapsed=logbook.elapsed
 if(!coaching){
  if(intro===1&&!lessons.has('power')){
   showCoach('power',lever,"Let's get underway",touch?'Slide the throttle up to start sailing.':'Hold W or the up arrow, or drag the throttle up.')
  }else if(!intro&&mission&&berthFrame(x,z).distance<700){
   clearSoftTip()
   if(neutral&&throttle>0&&!lessons.has('stop')){
    showCoach('stop',$('neutral'),'Bring her to a stop',touch?'Tap Neutral to stop.':'Press Space or click Neutral to stop.')
   }else if(!neutral&&throttle>.35&&!lessons.has('slow')&&berthFrame(x,z).distance>170){
    showCoach('slow',lever,'Almost there!',touch?'Slide the throttle down a little. Line up with the berth.':'Hold S or drag the throttle down a little. Line up with the berth.')
   }
  }else if(!intro&&R&&mission&&leg<goal&&elapsed>=1.8&&!lessons.has('buoyView')&&!lessons.has('buoys')&&!fingers.size){
   introduceBuoy()
   return true
  }else if(!intro&&elapsed>=3&&speed>1&&!lessons.has('steer')){
   showCoach('steer',helm,'Take the helm',touch?'Hold the left or right side to turn. Release to go straight.':'Hold A or D, or hold either side of the wheel. Release to go straight.')
  }else if(!intro&&R&&$('msg').hidden&&!fingers.size){
   const pin=firstPhotoLesson()
   if(pin)showCoach('photo',pin,pod.includes(pin.subject)?'Wildlife ahead':'Take a photograph','')
  }
 }
 // Introduce the free camera in a quiet stretch, outside the wildlife lesson.
 // Either first view completes this prompt. The flip button introduces the other.
 if(!coaching&&R&&!intro&&elapsed>=9&&!fingers.size&&lessons.has('steer')&&
    (!mission||lessons.has('buoys'))&&
    !pod.length&&!incident&&!flight.body.visible&&!softTip&&canOrbit()&&
    $('msg').hidden&&$('handling').hidden&&$('dockTip').hidden&&
    (!mission||berthFrame(x,z).distance>1250)){
  const action=touch?'Tap':'Click'
  const cameraDue=lessons.has('photo')&&elapsed>=38&&elapsed>=(logbook.cameraTipAfter||0)
  if(!lessons.has('orbit')){
   showCoach('orbit',viewport,'Look around',touch?'Drag one finger across the water to orbit your ferry.':'Drag across the water or use the left and right arrows to orbit your ferry.')
  }else if(!lessons.has('zoom')){
   showCoach('zoom',viewport,'Take a closer look',touch?'Spread two fingers apart or pinch together to zoom.':'Scroll over the water or press + or - to zoom.')
  }else if(cameraDue&&!lessons.has('landscape')&&!lessons.has('selfie')&&!logbook.lastCameraTip){
   showCoach('landscape',$('binoculars'),'Frame your own view',action+' the camera to take a free photo or a ferry selfie.')
  }
 }
 if(coaching){
  if(coaching.name==='photo'){
   const pin=coaching.target
   if(!pin.subject||pin!==photoPins.get(photoGroup(pin.subject))){hideCoach();return false}
   if(coaching.gold!==!!pin.targetName){
    coaching.gold=!!pin.targetName
    $('coachText').textContent=(touch?'Tap':'Click')+(coaching.gold?' the gold compass':' the highlighted camera')+(pod.includes(pin.subject)?' to photograph wildlife from here. Keep a safe distance.':' to frame a photograph.')
   }
  }
  return positionCoach()
 }
 if(intro||!$('msg').hidden||!$('dockTip').hidden||!$('handling').hidden){clearSoftTip();return false}
 if(softTip?.name==='backUp'&&throttle||softTip?.name==='reverse'&&throttle>=0)clearSoftTip()
 if(softTip){
  if(lessons.has(softTip.name)||softTip.end<=elapsed){
   completeLesson(softTip.name);clearSoftTip()
  }
  return false
 }
 function suggest(name,text){
  if(lessons.has(name))return false
  softTip={name,end:elapsed+5}
  $('photoHint').textContent=text;$('photoHint').hidden=false
  return true
 }
 if(throttle<0&&suggest('reverse','In reverse, turn the wheel toward the side you want the stern to go.'))return false
 if(!throttle&&speed<.5&&logbook.usedThrottle&&elapsed>4&&!neutral)
  suggest('backUp','To back up, move the throttle below Neutral into Reverse.')
 return false
}
let holdSide=0,pressX=0,pressY=0,heldFor=0
function steerHelm(dt){
 if(wheelId!==null){
  if(!holdSide)return
  heldFor+=dt
  if(heldFor<.13)return
  const target=holdSide*(.48+.52*smooth(.48,1.6,heldFor))
  steering+=max(-dt*1.7,min(dt*1.7,target-steering))
 }else{
  const target=(keys.ArrowRight||0)-(keys.ArrowLeft||0)
  const step=dt/(target?.48:1.08)
  steering+=max(-step,min(step,target-steering))
 }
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
  pressX=e.clientX;pressY=e.clientY;heldFor=0
  holdSide=abs(dx)>.43?Math.sign(dx):0
  centreDrag=Math.hypot(dx,dy)<.42
  hubStart=dx-steering
 }
 if(!start&&holdSide){
  if(Math.hypot(e.clientX-pressX,e.clientY-pressY)<9)return
  holdSide=0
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
function handlingFeedback(limit,cruise,distance){
 const tag=$('handling'),mark=$('ceilingMark'),l=logbook
 mark.hidden=secured||failed||limit>=cruise
 if(!mark.hidden)mark.style.top=(60-60*limit/cruise)+'%'
 const hazard=!$('impactWarning').hidden||highlight?.danger
 if(secured||failed||hazard||t>=l.noticeEnd)tag.hidden=true
 const capped=throttle>limit/cruise+.01
 if(!capped)l.limitShown=false
 if(!tag.hidden||hazard||secured||failed||!$('msg').hidden)return
 if(!$('dockTip').hidden&&distance<420)return
 if(l.pendingPass&&l.elapsed-l.pendingPass.time>15)l.pendingPass=null
 if(l.pendingPass&&(!l.pass||l.elapsed-l.pass.last>1.5)){
  tag.textContent='Close call · '+l.pendingPass.name
  l.pendingPass=null
 }else if(capped&&!l.limitShown){
  tag.textContent=distance<700?'Harbour speed limit':rescuing()?'Rescue speed limit':'Narrow passage speed limit'
  l.limitShown=true
 }else return
 tag.hidden=false;l.noticeEnd=t+2.1
}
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
 if(value===0&&throttle>0&&lever.classList.contains('ready'))completeLesson('stop')
 throttle=max(-.45,min(1,value))
 if(throttle&&logbook.waitingForPower){
  logbook.waitingForPower=false
  if(logbook.voyage.active){voyageEvent('voyage-resumed');voyageShelf.save()}
 }
 // The scoring clock can also start from motion. Count only a player's
 // first use of the throttle, never passive drift or a docking retry.
 if(throttle&&!opening&&!logbook.usedThrottle){
  logbook.usedThrottle=true
  if(!logbook.practice&&plan&&plan.departure===undefined)plan.departure=++departuresMade
  rememberPassage()
  const v=logbook.voyage
  v.active=true;v.finished=false;v.hidden=false;v.approaching=false
  voyageEvent(logbook.practice?'docking-retry':'voyage-start')
  voyageShelf.sample();voyageShelf.save()
 }
 const pct=Math.round(throttle*100)
 $('handle').style.top=(60-throttle*(throttle<0?40/.45:60))+'%'
 lever.setAttribute('aria-valuenow',String(pct))
 lever.setAttribute('aria-valuetext',pct===0?'Neutral':abs(pct)+'% '+(pct>0?'forward':'reverse'))
}
function moveLever(e){
 let box=throttleRail.getBoundingClientRect(),offset=.6-(e.clientY-box.top)/box.height
 let value=abs(offset)<.09?0:offset>0?offset/.6:offset*.45/.4
 if(coaching?.name==='power')value=max(0,value)
 if(coaching?.name==='slow')value=max(0,min(coaching.initial,value))
 setThrottle(value)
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
const intermission=$('intermission')
function interruptVoyage(){
 releaseControls()
 if(!logbook.usedThrottle||failed||secured||pause||collision||menuOpen()||photoOrbit||coaching||!$('panel').hidden)return
 $('pausedRoute').textContent=mission?originName()+' → '+destinationName():'Roam Around · '+originName()
 $('pausedStats').textContent=distanceText(logbook.metres)+' sailed · '+clockText(logbook.elapsed)+' at sea'
 intermission.showModal()
 syncSound()
}
onblur=interruptVoyage
document.addEventListener('visibilitychange',()=>{if(document.hidden)interruptVoyage()})
intermission.oncancel=e=>e.preventDefault()
$('resumeVoyage').onclick=()=>{
 if(graphicsLost)return
 last=performance.now()
 intermission.close()
 syncSound()
}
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
// Two staggered fans share the sea displacement and foam of breaking water.
const impactSpray=R?breachSpray('impact'):null
function impactWater(hit){
 const spray=impactSpray
 const {age,strength,fore,cx,cz}=hit
 spray.visible=strength>0&&age<1.95
 if(!spray.visible)return
 const end=abs(fore)>108
 const energy=Math.sqrt(strength)
 spray.position.set(cx,.45,cz)
 spray.rotation.y=-yaw+(end?0:PI/2)
 spray.scale.set(1.12+2.25*energy,(hit.ship?2.65:1.9)*energy,.34+.36*energy)
 const uniforms=spray.material.uniforms
 uniforms.age.value=age/(.71+.9*energy)
 uniforms.spraySize.value=1.35+1.65*energy
 const wash=spray.children[0]
 wash.rotation.y=PI/2
 wash.scale.set(1.6,1,.85)
 wash.material.uniforms.age.value=age/1.95
 wash.material.uniforms.strength.value=1.65*energy
}
function gameOver(reason,X=x,Z=z,A=yaw,ship=null){
 $('impactWarning').hidden=true;forecastAt=0;shoreSince=null
 let {fore,side}=contactPoint(X,Z,A,ship,reason==='Pier collision')
 let swimming=reason==='Entered swimming area'
 let strength=swimming?0:.14+.86*min(1,Math.hypot(speed*sin(A)-(ship?ship.pace*sin(ship.heading)/metresPerKnotSecond:0),
  speed*cos(A)-(ship?ship.pace*cos(ship.heading)/metresPerKnotSecond:0))/22)
 let cx=x+sin(A)*fore+cos(A)*side,cz=z-cos(A)*fore+sin(A)*side
 const weight=ship?min(1,ship.length*ship.width/(halfLength*halfBeam)):1
 strength*=.43+.57*Math.sqrt(weight)
 collision={age:0,fore,side,cx,cz,strength,ship,weight,velocity:speed,
  other:ship?.body.position.clone(),otherRotation:ship?.body.rotation.clone(),attitude:boat.rotation.clone(),
  startY:boat.position.y,eye:C.position.clone(),view:C.quaternion.clone(),fraction:1}
 harbour.classList.add('impacting')
 braceUntil=t+2.4
 failed=true;keys={};power=turn=rudder=0;highlight=null
 $('handling').hidden=true;berthGuide.visible=false
 voyageEvent('collision',{cause:ship?.kind||reason,seconds:Math.round(logbook.elapsed)})
 if(!swimming&&!muted)sound?.strike(!!ship||reason==='Pier collision',strength,
  max(-.72,min(.72,new V(cx,12,cz).project(C).x)))
 $('impact').textContent=ship?({Kayak:'Kayak collision',Log:'Struck a floating log'}[ship.kind]||ship.kind+' collision'):reason
 $('lostRoute').textContent=mission?originName()+' → '+destinationName():'Roam Around · '+originName()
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
 $('lostStatus').textContent=''
 $('rewind').hidden=!logbook.history?.length
 voyageShelf.save()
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
 const {age,fore,side,cx,cz,strength,ship,other,attitude,weight,otherRotation}=hit
 const sway=side/33,along=fore/115
 const impulse=strength*(1-Math.exp(-age*14))
 const rock=impulse*Math.exp(-age*1.86)*(reduceMotion.matches ? .28 : 1)
 const roll=rock*sin(age*7.1),pitch=rock*sin(age*8.7)
 speed=hit.velocity*(1-smooth(0,.24+.24*strength,age))
 updateInstruments(0,Infinity)
 // The hull takes the load, rebounds, then settles back into the swell.
 const recoil=impulse*(9+19*sin(age*4.7)*Math.exp(-age*1.85))
 const normal=Math.hypot(x-cx,z-cz)||1,rx=(x-cx)/normal,rz=(z-cz)/normal
 boat.position.set(x+rx*recoil,0,z+rz*recoil)
 if(R)rideSea(boat,yaw,79,23,t,reduceMotion.matches ? .28 : 1)
 const settle=smooth(0,1.1,age)
 boat.position.y=hit.startY*(1-settle)+boat.position.y*settle-4*pitch
 boat.rotation.set(attitude.x*(1-settle)+boat.rotation.x*settle-.155*along*pitch,
  attitude.y+sway*along*.062*impulse,attitude.z*(1-settle)+boat.rotation.z*settle+.21*sway*roll,'YXZ')
 if(ship){
  const push=recoil*(1.65-1.21*weight)
  const flank=rx*cos(ship.heading)+rz*sin(ship.heading)
  ship.body.position.set(other.x-rx*push,other.y+rock*3*sin(age*8),other.z-rz*push)
  ship.body.rotation.z=otherRotation.z-flank*roll*(.39-.24*weight)
  ship.body.rotation.y=otherRotation.y+impulse*(.19-.14*weight)*sin(ship.heading-yaw)
  if(ship.wake)ship.wake.visible=false
 }
 if(R){
  impactWater(hit)
  reactOnDeck(dt)
  updateWake(sin(yaw),-cos(yaw));water.material.uniforms.t.value=t
  changeWeather(dt)
  if(age>=.24+.19*strength&&!hit.captured){hit.captured=true;photographImpact(hit)}
 }
 if(sound&&!muted)sound.update()
 renderScene(dt)
 if(age>=(strength?1.75+.6*strength:1.1)){
  if(impactSpray)impactSpray.visible=false
  harbour.classList.remove('impacting')
  collision=null;speed=0;$('loss').hidden=false
  ;($('rewind').hidden?$('sailAgain'):$('rewind')).focus({preventScroll:true})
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
 if(big)voyageAtlas.full($('map'))
 else voyageAtlas.mini()
}
let last=performance.now(),tick=0,graphicsLost=false
// Keep the welcome controls out of the first paint until the GPU has
// finished a harbour frame. Poll once per frame without blocking the UI.
let harbourFence=null,shelfChecked=false,harbourLoading=true
function revealHarbour(){
 if(!shelfChecked)return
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
 harbourLoading=false
 if(opening&&!lessons.has('welcome')){
  $('welcomeGuide').showModal()
  completeLesson('welcome')
 }
 if(R)setTimeout(prepareViewfinder,0)
}
// Three uses different program keys for the canvas and offscreen passes.
// Prepare only the variants missing from the opening harbour, without
// drawing a hidden frame, moving the camera or allocating a full-size target.
function prepareViewfinder(){
 const tasks=[]
 function queue(object,screen=true){
  if(!object)return
  if(screen)tasks.push(()=>R.compile(object,C,S))
  tasks.push(()=>{
   const previous=R.getRenderTarget()
   try{R.setRenderTarget(reflection);R.compile(object,C,S)}
   finally{R.setRenderTarget(previous)}
  })
 }
 queue(water,false);queue(foam,false)
 tasks.push(()=>bearSkin(0),()=>bearSkin(1))
 tasks.push(()=>R.compile(photoPass().print,C))
 const bearPaint=portraitMaterial(3),fishingPaint=portraitMaterial(0)
 const fur=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 bearFill(bearPaint);bearFill(fishingPaint);bearFill(fur)
 const otter=coastScenes.find(scene=>scene.paws)
 const paints=[bearPaint,shelfMaterial(true),shelfMaterial(false),fishingPaint]
 if(otter)paints.push(otterFur(otter))
 for(const paint of paints){
  const sample=new T.InstancedMesh(photoSphere,paint,1)
  sample.setColorAt(0,new T.Color())
  queue(sample)
 }
 queue(new T.Mesh(photoSphere,fur))
 queue(new T.Mesh(photoSphere,new T.MeshLambertMaterial({vertexColors:true})),false)
 queue(otter?.pup)
 queue(traffic.find(s=>s.kind==='Tug and log boom')?.body)
 const ledge=new T.Group()
 portraitLedge(ledge,bears[0])
 queue(ledge)
 const colony=new Map()
 for(const site of haulouts)for(const mesh of site.mesh.children)colony.set(mesh.material,mesh)
 for(const mesh of colony.values())queue(mesh)
 for(const kind of ['Waterfront estate','Lighthouse'])queue(coastScenes.find(s=>s.kind===kind)?.body)
 function step(){
  if(graphicsLost)return
  if(photoOrbit||document.hidden||globalThis.voyageHighlights?.active){setTimeout(step,400);return}
  tasks.shift()()
  if(tasks.length)schedule()
 }
 function schedule(){
  if(window.requestIdleCallback)requestIdleCallback(step,{timeout:140})
  else setTimeout(step,45)
 }
 schedule()
}
// Android can evict the WebGL context when Chrome goes into the background.
// Hold simulation time until Three has rebuilt its GPU resources.
if(R){
 $('sea').addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  interruptVoyage()
  graphicsLost=true
  harbourFence=null
  releaseControls()
  if(!opening)tell('Restoring 3D view…',Infinity)
  syncSound()
 })
 $('sea').addEventListener('webglcontextrestored',()=>{
  resize()
  graphicsLost=false
  coastSun.invalidate()
  setTimeout(prepareViewfinder,0)
  last=performance.now()
  if(!opening)tell('3D view restored',1.5)
  syncSound()
 })
}
document.addEventListener('visibilitychange',()=>{last=performance.now()})
// Visual ripples only. These do not move the ferry.
const streams=[
 [-4000,10300,1140,.72,-.53],[-4140,9000,1120,-.63,-.75],
 [-5660,6070,1350,-.96,-.38],[-6890,4680,860,.24,-.76],
 [-2700,5920,1500,.6,-.58],[-230,3800,1680,.95,-.22],
 [710,1650,1480,.41,-.83],[730,-1200,1830,-.54,-.88],
 [410,-3730,1420,-.74,-.8],[-300,-5720,1380,-.19,-1.35],
 [510,-6850,1110,1.43,-.16],[1920,-6420,1210,1.22,.32],
 [2930,-7270,1120,.36,-1.24],[3700,-8970,940,.35,-.68]
]
const scopeView=$('scope')
function scopeMagnification(value){
 if(binoculars.selfie)binoculars.zoom=max(.62,min(2.4,value))
 else binoculars.zoom=max(.6,min(10,value))
 $('scopeZoom').textContent=+binoculars.zoom.toFixed(1)+'\u00d7'
}
function teachCameraAim(active){
 const step=coaching?.name
 const guided=active&&step==='landscape'
 const action=touchTips.matches?'Tap':'Click'
 $('scopeHint').textContent=action+' the water, shore or sky for a photo, or your ferry for a selfie.'
 if(guided){
  logbook.lastCameraTip=step
  logbook.cameraTipAfter=logbook.elapsed+30
  hideCoach()
 }
}
let scopeArmed=false
function armScope(active){
 teachCameraAim(active)
 scopeArmed=active
 document.body.classList.toggle('scopeArmed',active)
 $('binoculars').setAttribute('aria-pressed',String(active))
}
$('binoculars').onclick=()=>{
 if(!R||!controlsLive()||photoOrbit||collision)return
 armScope(!scopeArmed)
}
function leaveScope(){
 for(const detail of binoculars.details.values())for(const undo of detail.restore.reverse())undo()
 fingers.clear()
 binoculars.fade?.cancel()
 binoculars=null
 scopeView.hidden=true
 scopeView.classList.remove('selfie')
 document.body.classList.remove('observing')
 harbour.inert=false
 $('binoculars').focus({preventScroll:true})
}
$('scopeFlip').onclick=async()=>{
 const state=binoculars
 if(!state||state.pan||state.fade||$('print').open)return
 state.points.clear()
 if(!reduceMotion.matches){
  $('scopeFlip').querySelector('svg').animate([{transform:'rotate(0)'},{transform:'rotate(180deg)'}],{duration:540,easing:'ease-in-out'})
  state.fade=viewport.animate([{opacity:1},{opacity:0}],{duration:180,fill:'forwards'})
  try{await state.fade.finished}catch{return}
 }
 if(binoculars!==state)return
 if(state.selfie)state.ferryZoom=state.zoom
 else state.outwardZoom=state.zoom
 state.selfie=!state.selfie
 state.refresh=0
 setScopeLens(state.selfie?state.ferryZoom:state.outwardZoom)
 drawScope()
 if(state.fade){
  state.fade.reverse()
  try{await state.fade.finished}catch{return}
  state.fade.cancel()
  state.fade=null
 }
}
$('scopeExit').onclick=leaveScope
function nextZoom(level,steps){
 return steps.find(value=>value>level+.005)??steps[0]
}
$('scopeZoom').onclick=()=>scopeMagnification(nextZoom(binoculars.zoom,binoculars.selfie?[.62,1,1.5,2,2.4]:[.6,1,1.5,2,3,5,7,10]))
// Pick in the orbit camera, then sight the same world point from the
// bridge. Copying the orbit ray alone misses nearby boats by a ferry length.
function aimScope(px,py){
 const picker=new T.Raycaster()
 picker.setFromCamera({x:2*px/innerWidth-1,y:1-2*py/innerHeight},C)
 const {origin,direction}=picker.ray
 const ocean=direction.y<0?-origin.y/direction.y:Infinity
 picker.far=min(C.far,ocean+12)
 const objects=[terrainMesh,boat]
 for(const actor of [...traffic,...hazards,...pod,...birds,...coastScenes,flight]){
  if(actor?.body?.visible)objects.push(actor.body)
 }
 const hit=picker.intersectObjects(objects,true).find(({object,point})=>{
  if(point.y< -3||object.isSprite||!object.isMesh)return false
  for(let node=object;node;node=node.parent)if(!node.visible)return false
  return true
 })
 let selfie=false
 for(let node=hit?.object;node;node=node.parent)if(node===boat)selfie=true
 const target=selfie?picker.ray.at(1800,new V()):hit?.point??picker.ray.at(min(ocean,C.far),new V())
 const dx=target.x-x,dz=target.z-z
 armScope(false)
 releaseControls()
 const eye=C.position.clone().sub(new V(x,36,z))
 binoculars={selfie,ferryZoom:1,outwardZoom:1,az:Math.atan2(-eye.x,eye.z),tilt:Math.atan2(eye.y,Math.hypot(eye.x,eye.z)),fraction:1,
  details:new Map(),refresh:0,heading:Math.atan2(dx,-dz),pitch:max(-1.28,min(1.28,Math.atan2(target.y-56,Math.hypot(dx,dz)))),points:new Map(),again:false}
 if(!selfie&&!reduceMotion.matches){
  binoculars.pan={eye:C.position.clone(),rotation:C.quaternion.clone(),fov:C.fov,near:C.near,
   bridge:new V(x,56,z),target,age:0,fraction:1}
 }
 hideCoach();clearSoftTip()
 openScope(1)
}
function teachCameraView(selfie){
 const view=selfie?'selfie':'landscape',other=selfie?'landscape':'selfie'
 const first=teaching()&&!lessons.has(view)
 const flip=teaching()&&!lessons.has(other)
 completeLesson(view)
 logbook.cameraTipAfter=logbook.elapsed+30
 scopeView.classList.toggle('teachFlip',flip)
 scopeView.classList.toggle('teachCapture',first&&!flip)
 const action=touchTips.matches?'Tap':'Click'
 const help=$('scopeBar').querySelector('span')
 if(flip)help.textContent=action+' the shutter to save, or flip for '+(selfie?'a scenic photo.':'a ferry selfie.')
 else if(first)help.textContent=(selfie?'Drag to orbit your ferry. ':'Drag to frame the scenery. ')+action+' the shutter to save.'
 else help.textContent=selfie?'Drag to orbit and pinch or scroll to zoom':'Drag to look around '+String.fromCharCode(183)+' Pinch or scroll to zoom'
}
function setScopeLens(level){
 const selfie=!!binoculars.selfie
 scopeView.classList.toggle('selfie',selfie)
 scopeView.setAttribute('aria-label',selfie?'My Ferry':'Look around')
 const flip=$('scopeFlip')
 flip.title=selfie?'Look around':'Photograph my ferry'
 flip.setAttribute('aria-label',flip.title)
 $('scopeShot').setAttribute('aria-label',selfie?'Photograph my ferry':'Take landscape photo')
 teachCameraView(selfie)
 scopeView.classList.toggle('approaching',!!binoculars.pan)
 $('scopeShot').disabled=!!binoculars.pan
 scopeMagnification(level)
}
function openScope(level){
 setScopeLens(level)
 $('photoHint').hidden=true
 harbour.inert=true
 document.body.classList.add('observing')
 scopeView.hidden=false
 $('scopeExit').focus({preventScroll:true})
 drawScope()
}
scopeView.onwheel=e=>{
 e.preventDefault()
 scopeMagnification(binoculars.zoom*Math.exp(-e.deltaY*.0018))
}
scopeView.onpointerdown=e=>{
 if(binoculars.pan||e.target.closest('button'))return
 if(e.target.closest('#scopeBar'))return
 scopeView.setPointerCapture(e.pointerId)
 binoculars.points.set(e.pointerId,[e.clientX,e.clientY])
}
scopeView.onpointerup=scopeView.onpointercancel=scopeView.onlostpointercapture=e=>{
 binoculars?.points.delete(e.pointerId)
}
scopeView.onpointermove=e=>{
 const state=binoculars,p=state?.points.get(e.pointerId)
 if(!p)return
 const dx=e.clientX-p[0],dy=e.clientY-p[1]
 if(state.points.size===1&&state.selfie){
  state.az+=dx*PI/min(820,innerWidth*.8)
  state.tilt=max(-.045,min(1.48,state.tilt+dy*1.65/min(650,innerHeight*.72)))
 }else if(state.points.size===1){
  const scale=1.15/(innerHeight*state.zoom)
  state.heading-=dx*scale
  state.pitch=max(-1.28,min(1.28,state.pitch+dy*scale))
 }else if(state.points.size===2){
  const other=[...state.points.values()].find(q=>q!==p)
  const gap=Math.hypot(other[0]-p[0],other[1]-p[1])
  if(gap>5)scopeMagnification(state.zoom*Math.hypot(other[0]-e.clientX,other[1]-e.clientY)/gap)
 }
 p[0]=e.clientX;p[1]=e.clientY
}
// Apply the same fittings as the photo lens, but only to a few large
// subjects in view. Keep the live poses, weather and traffic simulation.
function scopeDetails(dt,capture){
 const state=binoculars
 state.refresh-=dt
 if(capture||state.refresh<=0){
  state.refresh=.24
  C.updateMatrixWorld()
  const candidates=[]
  for(const item of subjects(true)){
   const {actor,aim,r}=item
   const span=(r||20)*state.zoom/max(1,aim.distanceTo(C.position))
   const visible=state.details.has(actor)
   if(span<(visible?.034:.058))continue
   const p=aim.project(C)
   candidates.push({item,score:span*(visible?1.35:1)/(1+p.x*p.x+p.y*p.y)})
  }
  const selected=candidates.sort((a,b)=>b.score-a.score).slice(0,3)
  for(const [actor,detail] of state.details){
   if(selected.some(({item})=>item.actor===actor))continue
   for(const undo of detail.restore.reverse())undo()
   state.details.delete(actor)
  }
  for(const {item} of selected){
   if(state.details.has(item.actor))continue
   const detail={restore:[],updates:[]}
   state.details.set(item.actor,detail)
   dressSubject(item,detail.restore,detail.updates,true)
  }
 }
 for(const detail of state.details.values())for(const update of detail.updates)update(t)
}
function drawScope(capture=false,dt=0){
 if(binoculars.selfie){
  // Fit the ferry to the same 3:2 gate regardless of device orientation.
  const {az,tilt,zoom}=binoculars
  const crop=$('scopeFrame').getBoundingClientRect().height/innerHeight
  const range=360,span=198
  C.position.set(x-sin(az)*cos(tilt)*range,36+sin(tilt)*range,z+cos(az)*cos(tilt)*range)
  protectCamera(C.position,binoculars,dt)
  C.lookAt(x,36,z)
  C.fov=2*Math.atan(span/(2*C.position.distanceTo(cameraPivot.set(x,36,z))*zoom*(capture?1:crop)))/rad
  C.aspect=capture?1.5:innerWidth/innerHeight
  C.near=3
  C.updateProjectionMatrix()
  return renderScene(dt,capture)
 }
 const {heading,pitch,zoom}=binoculars
 // Preserve the angle inside the frame across rotation, including the saved crop.
 const gate=$('scopeFrame').getBoundingClientRect().height/innerHeight
 binoculars.gate??=gate
 C.fov=2*Math.atan(Math.tan(26*rad)*binoculars.gate/(capture?1:gate)/zoom)/rad
 // The player hull is hidden in free photo. Use that clearance to
 // retain depth precision on distant railings, trees and hull markings.
 C.near=8
 C.aspect=capture?1.5:innerWidth/innerHeight
 C.updateProjectionMatrix()
 const pan=binoculars.pan
 if(pan){
  pan.age+=dt
  const blend=smooth(0,.88,pan.age)
  C.position.lerpVectors(pan.eye,pan.bridge,blend)
  C.position.y+=54*sin(PI*blend)
  protectCamera(C.position,pan,dt,blend)
  C.lookAt(pan.target)
  C.quaternion.slerp(pan.rotation,1-smooth(0,.58,pan.age))
  C.near+= (pan.near-C.near)*(1-blend)
  C.fov+=(pan.fov-C.fov)*(1-blend)
  C.updateProjectionMatrix()
  if(blend<1){
   const visible=boat.visible
   boat.visible=visible&&C.position.distanceTo(pan.bridge)>118
   try{renderScene(dt)}finally{boat.visible=visible}
   return
  }
  binoculars.pan=null
  scopeView.classList.remove('approaching')
  $('scopeShot').disabled=false
 }
 C.position.set(x,56,z)
 C.lookAt(x+sin(heading)*cos(pitch),56+sin(pitch),z-cos(heading)*cos(pitch))
 scopeDetails(dt,capture)
 const visible=boat.visible
 boat.visible=false
 try{renderScene(dt,capture)}finally{boat.visible=visible}
}
// Both free photography and collision recovery hold only the helm.
function observeWorld(dt){
 t+=dt
 changeWeather(dt)
 moveTraffic(dt,true)
 if(incident){incident.start+=dt;incident.end+=dt}
 updateLife(dt)
 water.material.uniforms.t.value=t
}
function observe(dt){
 observeWorld(dt)
 // The camera holds course and position. Move the wake past the stern
 // instead of piling new samples on top of each other at the same point.
 const dx=sin(yaw),dz=-cos(yaw),travel=speed*metresPerKnotSecond*dt
 for(const sample of track){sample.x-=dx*travel;sample.z-=dz*travel}
 updateWake(dx,dz)
 const motion=reduceMotion.matches ? .28 : 1
 rideSea(boat,yaw,79,23,t,motion)
 boat.rotation.z+=heel
 if(binoculars.selfie){
  const swell=motion*(1-weather.rainfall.value*.75)
  boat.rotation.x+=.012*swell*sin(t*1.85)
  boat.rotation.z+=.022*swell*sin(t*1.41+.7)
  if(!reduceMotion.matches&&t>=(binoculars.greetAt??0)){
   const side=sin(yaw-binoculars.az)
   const guests=deckGuests.filter(g=>g!==walker&&g.x*side>=0)
   const guest=guests[Math.floor(Math.random()*guests.length)]
   if(guest){
    greeting.value.set(guest.x,guest.z,Math.atan2(side*360-guest.x,360*cos(yaw-binoculars.az)-guest.z))
    waveUntil=t+2.2
   }
   binoculars.greetAt=t+7
  }
 }
 reactOnDeck(dt)
 drawScope(false,dt)
 if(sound&&audio.state==='running'&&!muted)sound.update()
}
$('scopeShot').onclick=()=>{
 if(!binoculars||binoculars.pan||binoculars.fade||graphicsLost||$('print').open)return
 let src
 try{
  R.setDrawingBufferSize(1500,1000,1)
  drawScope(true)
  src=R.domElement.toDataURL('image/jpeg',.96)
 }finally{resize();drawScope()}
 if(!muted)sound?.coast.shutter()
 const name=binoculars.selfie?'My Ferry':'Coastal view'
 const item={id:Date.now(),src,name,moments:[],location:[x,z],
  place:inbound?sailing.name+' \u2192 Swartz Bay':sailing.name,
  scene:document.querySelector('[data-scene='+sceneKey+']').textContent.trim()}
 logbook.photos.unshift(item)
 voyageEvent('photo-taken',{subject:name})
 voyageShelf.save()
 showPrint(item,true)
}

let tidePhase=0
function tightPass(x,z,yaw){
 if(z>=-3150||z<=-10100)return false
 const a=cos(yaw),b=sin(yaw)
 const bank=side=>dry(x+130*side*a,z+130*side*b)||dry(x+245*side*a,z+245*side*b)
 return bank(-1)&&bank(1)
}
// Keep every route position, encounter lifetime and collision forecast fixed.
// Only the surface, hull attitude, passengers and local poses use wall time.
function animateLesson(dt){
 changeWeather(dt)
 const clock=t+ambientOffset
 boat.position.set(x,0,z)
 rideSea(boat,yaw,79,23,t,reduceMotion.matches ? .28 : 1)
 boat.rotation.z+=heel
 reactOnDeck(dt)
 water.material.uniforms.t.value=t
 for(const ship of traffic)if(ship.body.visible){
  floatCraft(ship,t)
  ship.body.userData.stroke?.(clock)
 }
 for(const [i,b] of birds.entries())if(b.body.visible){
  const stroke=b.eagle?eagleStroke(clock+i,.32,b.wrist):.09+.32*sin(clock*9+i)
  b.wings.forEach((wing,j)=>wing.rotation.z=(j?1:-1)*stroke)
 }
 for(const entry of pod)if(entry.body.visible&&!entry.dove){
  const age=t-entry.start
  const phase=entry.kind==='dolphin'?age*2*PI/2.25-PI:age*PI/14*(entry.kind==='whale'?4:5)
  swimStroke(entry,phase+.42*sin(clock*2+entry.orbit),age,entry.breach)
 }
}
function frame(now){
 requestAnimationFrame(frame)
 if(graphicsLost||document.hidden||intermission.open)return
 if((coaching||softTip)&&(!controlsLive()||opening||collision||photoOrbit)){
  hideCoach();clearSoftTip()
 }
 if(scopeArmed&&(secured||failed||collision||opening||routeScreen.open))armScope(false)
 if(globalThis.voyageHighlights?.active)return voyageHighlights.frame(now)
 let dt=max(0,min(.066,(now-last)/1000));last=now
 if(collision){flareCamera?.end();animateImpact(dt);return}
 if(flareCamera?.active){flareCamera.step(dt);return}
 if(opening&&!motionTrack&&audio?.state==='running'&&!muted)sound.harbourSound()
 if(opening&&R){
  if(routeScreen.open||$('savedList').open||$('collection').open)return
  t+=dt
  changeWeather(dt)
  water.material.uniforms.t.value=t
  boat.position.set(x,0,z)
  rideSea(boat,yaw,79,23,t,reduceMotion.matches ? .28 : 1)
  moveTraffic(0)
  harbourGulls()
  renderScene(dt)
  return
 }
 if(photoOrbit){if(photoOrbit.reviewing)photoOrbit.clip?.step(dt);else advancePhotoOrbit(dt);return}
 if((shutterBusy||menuOpen()||failed||pause||!$('panel').hidden)&&tick)return
 if(binoculars){if(!$('print').open)observe(dt);return}
 if(secured){
  // Hold the signed-off track and report fixed while the harbour stays alive.
  t+=dt
  if(R){
   changeWeather(dt)
   moveTraffic(dt)
   updateLife(dt)
   reactOnDeck(dt)
   water.material.uniforms.t.value=t
   renderScene(dt)
  }
  if(sound&&audio.state==='running'&&!muted){sound.update();sound.harbourSound()}
  return
 }
 if(!intro&&!coaching)adaptResolution(dt*1000)
 const guided=teaching()&&!!plan?.tutorial
 const inputDt=dt
 if(guided&&t<logbook.slowUntil&&!$('impactWarning').hidden)dt*=.4
 if(!coaching&&notice>0&&(notice-=dt)<=0)$('msg').hidden=true
 let adjustment=(keys.ArrowUp||0)-(keys.ArrowDown||0)
 if(!keys.ArrowUp&&!keys.ArrowDown)brakeHeld=false
 if(adjustment&&!brakeHeld&&!secured&&leverId===null)setThrottle(throttle+adjustment*inputDt*.58)
 if(logbook.waitingForPower){
  if(R){
   observeWorld(dt)
   rideSea(boat,yaw,79,23,t,reduceMotion.matches ? .28 : 1)
   reactOnDeck(dt)
   renderScene(dt)
   if(sound&&audio.state==='running'&&!muted)sound.update()
  }else t+=dt
  if(tick++%4===0)chart()
  return
 }
 // Let the released wheel unwind independently of the rudder.
 steerHelm(inputDt)
 // A released rim coasts home while the rudder straightens promptly.
 const released=wheelId===null&&!keys.ArrowLeft&&!keys.ArrowRight
 let steer=released?0:steering
 drawWheel(steering)
 if(updateControlHints()){
  ambientOffset+=dt
  if(intro===1)guidance(0)
  if(R)animateLesson(dt)
  renderScene(dt)
  return
 }
 t+=dt
 if(R)changeWeather(dt)
 if(R&&weather.rainfall.value>.1&&sound&&!muted&&audio.state==='running'){
  const {age,bearing,delay}=stormEvent(t,skyPlan.z)
  if(age>=delay&&age-dt<delay)sound.thunder(bearing,delay)
 }
 // Gentle corrections around centre, with full authority at the end stops.
 steer*=.58+.42*steer*steer
 if(released&&mission&&leg<goal&&speed>2&&!highlight?.danger&&$('impactWarning').hidden){
  const error=angleDiff(course([x,z],route[leg])-yaw)
  if(abs(error)<9*rad)steer=error*.94*(1-smooth(4*rad,9*rad,abs(error)))
 }
 let gas=throttle
 let rangeToDock=mission?berthFrame(x,z).distance:Infinity
 let strait=sailing.fast?smooth(10500,12800,-z)*smooth(2400,4800,inbound?Math.hypot(x-route[0][0],z-route[0][1]):rangeToDock):0
 let cruise=22+14*strait
 // Slow only inside a pinch with land close to both sides of the hull.
 let narrow=mission&&tightPass(x,z,yaw)
 let limit=rangeToDock<165?2.5:rangeToDock<700?6:narrow?11:cruise
 if(rescuing()){
  const gap=rescueGap()
  // Ease down with the same deceleration as a normal harbour approach.
  if(gap<100)limit=min(limit,2.5)
  else limit=min(limit,max(6,Math.sqrt(max(0,gap-420)*8/metresPerKnotSecond)))
 }
 if(gas&&notice<=0)$('msg').hidden=true
 ;({speed,power,brake}=engineStep(speed,power,gas,cruise,limit,dt,guided))
 // Helm response builds with water speed. Rudder angle can change at
 // rest, but a stationary hull has no yaw, even with residual helm input.
 rudder+=(steer-rudder)*(1-Math.exp(-dt*(released?6:3)))
 turn=.48*rudder*Math.sign(speed)*min(1,max(0,abs(speed)-.08)/12)
 // Hold the establishing shot until the first real throttle input.
 if(intro&&(intro<1||gas)){
  if(intro===1){
   // Start the departure sweep from the actual dockside view, even mid-drag.
   const from={angle:angleView,pitch:pitchView,zoom:zoomView}
   centreView(true)
   departureView=from
  }
  intro=max(0,intro-dt*.65)
  if(!intro)departureView=null
 }
 let a=yaw+turn*dt
 let oldYaw=yaw
 if(!blocked(x,z,a))yaw=a
 else if(abs(speed)>1&&a!==yaw){gameOver(hitsPier(x,z,a)?'Pier collision':'Ran aground',x,z,a);return}
 let dx=sin(yaw),dz=-cos(yaw),d=speed*metresPerKnotSecond*dt,X=x+d*dx,Z=z+d*dz
 if(R){
  // Crosswind drift is eased near the berth and disappears at rest.
  let push=travelRate*windKnots*.28*sin(windAngle-yaw)*smooth(1,10,abs(speed))*smooth(110,590,rangeToDock)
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
 guidance(dt,steer,guided)
 impactWarning(cruise,limit,guided)
 handlingFeedback(limit,cruise,rangeToDock)
 if(!secured&&logbook.usedThrottle)voyageShelf.sample()
 // Keep visual motion separate from navigation and collision geometry.
 const underway=smooth(0,6,abs(speed))
 const exposure=R?weather.rainfall.value*(1-intro)*smooth(100,580,rangeToDock):0
 stormMotion=exposure*(.56+.44*underway)*(reduceMotion.matches ? .28 : 1)
 boat.position.set(x,0,z)
 rideSea(boat,yaw,79,23,t,reduceMotion.matches ? .28 : 1)
 // Outward heel builds with lateral acceleration. Keep the horizon steady.
 const lean=10*rad*(turn/.48)*max(-1,min(1,speed/14))*(reduceMotion.matches ? .35 : 1)
 heel+=(lean-heel)*(1-Math.exp(-dt*(abs(lean)>abs(heel)?1.65:1.25)))
 boat.rotation.z+=heel
 if(R)updateWake(dx,dz)
 else if(abs(speed)>.3)for(let side of [-1,1]){
 let direction=Math.sign(speed),u=-68*direction,r=side*(25+rand()*12)
 trail.push([x+u*dx-r*dz,z+u*dz+r*dx,-dz*side*26-dx*43*direction,dx*side*26-dz*43*direction,t,9+rand()*15])}
 trail=trail.filter(p=>t-p[4]<3.3).slice(-380)
 water.material.uniforms.t.value=t
 updateInstruments(power,rangeToDock)
 if(sound&&audio.state==='running'&&!muted)sound.update()
 if(R&&!secured&&logbook.usedThrottle&&!logbook.practice)globalThis.voyageHighlights?.sample()
 if(secured)syncSound()
 if(tick++%4===0)chart()
 if(incident?.signal)flareCamera?.begin()
 renderScene(dt)
}
// Render just the submerged machinery through the sea surface. Project its
// apparent depth onto the water so the opaque hull still occludes it.
const drive=new T.Group(),screws=[]
const bronze=new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
 uniforms:{...weather,...seaUniforms,wash:{value:0}},
 vertexShader:swellShader+`varying float gleam,depth;
 uniform float weatherTime;
 void main(){
  vec3 w=(modelMatrix*vec4(position,1.)).xyz;
  vec3 eye=cameraPosition-w;
  depth=max(0.,-w.y);
  gleam=.38+.62*abs(dot(normalMatrix*normal,normalize(vec3(.3,.6,1.))));
  w.xz+=eye.xz*(.53*depth+.35)/max(1.,eye.y);
  w.xz+=.32*sin(w.zx*.85+weatherTime*2.);
  w.y=surfaceAt(w.xz).z+.35;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`,
 fragmentShader:`varying float gleam,depth;
 uniform float rainfall,wash,dusk,night;
 void main(){
  vec3 metal=mix(vec3(.075,.20,.23),vec3(.39,.49,.39),gleam);
  float alpha=.34*exp(-.065*depth)*(1.-.86*wash)*(1.-.32*dusk)*(1.-.54*rainfall);
  gl_FragColor=vec4(metal*(1.-.25*dusk)*mix(vec3(1.),vec3(.16,.24,.37),night),alpha*(1.-.93*night));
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

// Hold the previous dimensions until a new journal image is decoded.
let previousPrint,printResize
function settlePrint(){
 const dialog=$('print'),photo=$('exposure')
 const old=previousPrint
 previousPrint=null
 fitPrint()
 if(!old||!dialog.open||reduceMotion.matches)return
 const timing={duration:250,easing:'cubic-bezier(.25,.7,.25,1)'}
 const width=dialog.getBoundingClientRect().width,height=photo.getBoundingClientRect().height
 const frame=dialog.animate([{width:old.width+'px'},{width:width+'px'}],timing)
 const image=photo.animate([{height:old.height+'px',opacity:.55},{height:height+'px',opacity:1}],timing)
 printResize={frame,image}
 frame.onfinish=()=>{printResize=null;fitPrint()}
}
$('print').addEventListener('close',()=>{
 previousPrint=null
 printResize?.frame.cancel();printResize?.image.cancel();printResize=null
})
// Measure the actual title and localized date, including on rotation.
function fitPrint(){
 const dialog=$('print'),photo=$('exposure')
 if(!dialog.open||printResize)return
 if(photo.complete&&photo.naturalHeight){
  dialog.style.setProperty('--photo-ratio',photo.naturalWidth/photo.naturalHeight)
  const spare=dialog.scrollHeight-photo.offsetHeight+4
  dialog.style.setProperty('--notes-height',spare+'px')
 }
 for(const line of [$('printName'),$('caption')]){
  line.style.fontSize=''
  if(line.id==='caption')line.textContent=line.dataset.full
  const size=parseFloat(getComputedStyle(line).fontSize)
  const width=line.clientWidth
  if(!width)continue
  if(line.id==='caption'&&size*width/line.scrollWidth<12)
   line.textContent=line.dataset.compact
  if(line.scrollWidth>width)
   line.style.fontSize=Math.floor(10*size*(width-2)/line.scrollWidth)/10+'px'
 }
}
$('exposure').addEventListener('load',settlePrint)
new ResizeObserver(fitPrint).observe($('print'))
// Use even dimensions for video encoders, at the actual viewfinder pixel density.
function motionCrop(source,rect,width,height){
 const w=2*Math.round(rect.width*source.width/width/2)
 const h=2*Math.round(rect.height*source.height/height/2)
 return {x:Math.round((source.width-w)/2),y:Math.round((source.height-h)/2),w,h}
}
function animateLens(shot,time){
 shot.motion=time
 shot.pose(time)
 for(const update of shot.updates)update(time)
}
// Match the dominant movement in subjectMotion. Record a little beyond
// one cycle so the next pass can take over at the same phase.
function motionPeriod(actor){
 const turns=(n,rate)=>n*2*Math.PI/rate
 if(actor.kind==='whale'||actor.kind==='Great blue heron')return 13
 if(actor.kind==='Fishing bear')return 8
 if(actor.kind==='Feeding frenzy')return 14
 if(actor.circling)return turns(1,.52)
 if(actor.running&&actor.kind==='orca')return turns(2,2.18)
 if(actor.kind==='orca')return 10
 if(actor.kind==='dolphin')return turns(3,2.8)
 if(actor.kind==='Harbour porpoises')return turns(2,1.29)
 if(actor.kind==='Canada geese')return turns(10,8.3)
 if(actor.paws)return actor.shell?.visible?7:10
 if(actor.flightWings)return turns(23,23)
 if(actor.wings)return actor.hunt?14:actor.eagle?turns(5,5.4):turns(8,8)
 return 6
}
function beginMotion(shot,item){
 const period=motionPeriod(shot.item.actor),seconds=period+.45
 const book=logbook,canvas=$('liveMotion'),source=R.domElement
 const rect=motionCrop(source,crop.getBoundingClientRect(),innerWidth,innerHeight)
 canvas.width=rect.w;canvas.height=rect.h
 const ctx=canvas.getContext('2d',{alpha:false})
 const shutterTime=shot.motion
 // Store cue times only. No microphone, audio recording or extra media.
 if(shot.soundEvents){
  item.cues=[]
  for(const [kind,cycle] of shot.soundEvents){
   for(let frame=0;frame<period*30;frame++){
    const offset=frame/30,age=cycle(shutterTime+offset)
    if(age>=0&&age<1/30)item.cues.push([Math.round(offset*1000),kind])
   }
  }
  item.cues.sort((a,b)=>a[0]-b[0])
  item.cuePeriod=period
 }
 let recorded=false,recording=null,longest=0,started=false,accumulated=0,phase=0
 const clip=shot.clip={item,step,finish,playing:false,paused:false,toggle,complete}
 function toggle(){
  if(!started){
   // Recording runs behind the still. Rebuild the shutter pose on first
   // play and never splice that rewind into a partially recorded video.
   started=true
   const restart=!!recording
   if(restart)stopRecording()
   phase=accumulated=0
   shot.motion=shutterTime
   advancePhotoOrbit(0)
   draw()
   if(restart){startRecording();draw()}
  }
  clip.playing=!clip.playing
  clip.paused=!clip.playing
  canvas.hidden=false
  syncRecorder()
  motionIcon(clip.playing)
 }
 function syncRecorder(){
  const recorder=recording?.recorder
  if(!recorder)return
  if(clip.paused||window.document?.hidden){
   if(recorder.state==='recording')recorder.pause()
  }else if(recorder.state==='paused')recorder.resume()
 }
 window.document?.addEventListener('visibilitychange',syncRecorder)
 function draw(){
  const {x,y,w,h}=motionCrop(source,crop.getBoundingClientRect(),innerWidth,innerHeight)
  ctx.drawImage(source,x,y,w,h,0,0,canvas.width,canvas.height)
 }
 function stopRecording(){
  if(!recording)return
  const {recorder,stream}=recording
  recording=null
  if(recorder&&recorder.state!=='inactive')recorder.stop()
  for(const track of stream.getTracks())track.stop()
 }
 function complete(){
  stopRecording()
  if(!recorded&&!item.video&&!item.frames&&shot.ready&&!graphicsLost){
   try{motionLab.finish(shot,item,shutterTime,period,book)}
   catch(error){console.warn('Could not finish motion',error)}
  }
 }
 function finish(){
  window.document?.removeEventListener('visibilitychange',syncRecorder)
  complete()
  shot.clip=null
 }
 function step(dt){
  if(clip.paused||!clip.playing&&!recording)return
  // Keep one 30 Hz clock across 60/90/120 Hz displays. Never render a
  // backlog after a missed frame, or slow the animation to catch up.
  accumulated+=dt;phase+=dt
  if(phase+1e-8<1/30)return
  phase-=Math.floor((phase+1e-8)*30)/30
  advancePhotoOrbit(accumulated)
  if(clip.playing)clip.listen?.((shot.motion-shutterTime)%period)
  draw()
  if(recording&&(recording.elapsed+=accumulated)>=seconds){recorded=true;stopRecording()}
  accumulated=0
 }
 function startRecording(){
  try{
   if(!canvas.captureStream||!window.MediaRecorder)return
   const mimeType=['video/mp4','video/webm;codecs=vp8','video/webm;codecs=vp9'].find(type=>MediaRecorder.isTypeSupported(type))
   if(!mimeType)return
   const take=recording={stream:canvas.captureStream(30),elapsed:0},chunks=[]
   const recorder=take.recorder=new MediaRecorder(take.stream,{mimeType,videoBitsPerSecond:Math.max(8000000,rect.w*rect.h*9)})
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   recorder.onstop=()=>{
    if(!chunks.length||take.elapsed<seconds||take.elapsed<=longest)return
    const video=new Blob(chunks,{type:recorder.mimeType||mimeType})
    if(video.size<256)return
    longest=take.elapsed
    item.video=video
    item.motionSeconds=take.elapsed
    // Preserve the viewfinder cycle so the reel can cut around a full leap.
    if(period===10&&shot.item.actor.kind==='orca'||period===13&&shot.item.actor.kind==='whale'){
     item.breachPeak=(5.22-shutterTime%period+period)%period
    }
    item.motionPeriod=take.elapsed>=seconds?period:null
    voyageShelf.updateMotion(item,book)
    if(printed===item)$('playMotion').hidden=false
   }
   recorder.onerror=()=>{if(recording===take)stopRecording()}
   recorder.start()
  }catch(error){
   stopRecording()
   console.warn('Only live motion available',error)
  }
 }
 startRecording()
 draw()
}
let savedPlayback,printed
// Use two muted decoders for just the open print. The incoming video
// covers the outgoing one before it seeks, including on older recordings.
function playSavedVideo(item){
 const first=$('savedMotion'),other=first.cloneNode(false)
 other.removeAttribute('id');first.after(other)
 const url=URL.createObjectURL(item.video)
 let front=first,next=other,playing=false,closed=false,blending=false,single=false
 let raf=0,duration=item.motionSeconds||Infinity
 for(const video of [first,other]){
  video.muted=true;video.playsInline=true;video.preload='auto'
  video.hidden=false;video.style.opacity='0';video.src=url
 }
 first.onplaying=()=>{if(front===first)first.style.opacity='1'}
 // MediaRecorder WebM blobs can omit a duration. Probe only the hidden
 // copy so a seek never moves the visible frame or rewrites a saved file.
 other.onloadedmetadata=()=>{
  if(Number.isFinite(other.duration))duration=other.duration
  else if(!Number.isFinite(duration)&&!blending){
   other.onseeked=()=>{
    other.onseeked=null
    if(other.currentTime>0&&other.currentTime<3600)duration=other.currentTime
    other.currentTime=0
   }
   other.currentTime=86400
  }
 }
 function start(video){
  video.play().catch(()=>{
   if(closed||!playing||video.paused===false)return
   if(video===next){
    // Devices limited to one decoder retain native repeating playback.
    single=true;blending=false;front.loop=true;front.style.opacity='1'
    next.style.opacity='0'
    if(front.ended)start(front)
   }else{
    pause();front.hidden=next.hidden=true
    $('shareNotice').textContent='Motion playback unavailable in this browser.'
   }
  })
 }
 function frame(){
  if(!playing||closed)return
  if(front.readyState>=2){
   const rate=Number.isFinite(front.duration)&&front.duration>0&&item.motionSeconds?item.motionSeconds/front.duration:1
   motionTrack?.tick(front.currentTime*rate)
  }
  if(single){raf=requestAnimationFrame(frame);return}
  const length=Number.isFinite(front.duration)?front.duration:duration
  const overlap=Math.min(length*.23,item.motionPeriod&&item.motionSeconds?
   length*(1-item.motionPeriod/item.motionSeconds):.45)
  if(!blending&&(front.ended||front.currentTime>=length-overlap)){
   if(front.ended&&front.currentTime>0)duration=front.currentTime
   if(!next.seeking&&!next.onseeked){
    blending=true
    front.after(next)
    start(next)
   }
  }
  if(blending&&next.readyState>=2){
   const fade=smooth(0,overlap,next.currentTime)
   next.style.opacity=String(fade)
   if(fade>=1||next.ended){
    front.pause();front.style.opacity='0';front.currentTime=0
    const previous=front;front=next;next=previous
    front.style.opacity='1';blending=false
   }
  }
  raf=requestAnimationFrame(frame)
 }
 function pause(){
  playing=false;cancelAnimationFrame(raf)
  first.pause();other.pause();motionIcon(false)
 }
 function toggle(){
  if(playing){pause();return}
  playing=true;motionIcon(true)
  front.hidden=next.hidden=false
  if(!front.ended||single)start(front)
  if(blending)start(next)
  frame()
 }
 function dispose(){
  closed=true;pause()
  for(const v of [first,other]){
   v.onloadedmetadata=v.onseeked=v.onplaying=null
   v.hidden=true;v.loop=false;v.style.opacity=''
   v.removeAttribute('src');v.load()
  }
  other.remove();URL.revokeObjectURL(url)
 }
 return {toggle,dispose}
}
// Early journals saved individual JPEGs. Interpolate adjacent frames,
// including last to first, without repeatedly resizing the still image.
function playSavedFrames(item){
 const canvas=$('liveMotion'),ctx=canvas.getContext('2d'),cache=new Map()
 const count=item.frames.length,duration=item.duration||count/8
 let raf=0,elapsed=0,last=0,playing=false
 function imageAt(index){
  if(!cache.has(index)){
   const img=new Image();img.src=item.frames[index];cache.set(index,img)
  }
  return cache.get(index)
 }
 function frame(now){
  // The first animation timestamp can predate the click on busy frames.
  elapsed=(elapsed+Math.max(0,Math.min(.1,(now-last)/1000)))%duration;last=Math.max(now,last)
  motionTrack?.tick(elapsed*(item.cuePeriod||duration)/duration)
  const phase=elapsed*count/duration,i=Math.floor(phase)
  const a=imageAt(i),b=imageAt((i+1)%count)
  imageAt((i+2)%count)
  for(const j of cache.keys())if((j-i+count)%count>2)cache.delete(j)
  if(a.naturalWidth&&b.naturalWidth){
   if(canvas.width!==a.naturalWidth||canvas.height!==a.naturalHeight){
    canvas.width=a.naturalWidth;canvas.height=a.naturalHeight
   }
   ctx.globalAlpha=1;ctx.drawImage(a,0,0)
   ctx.globalAlpha=phase-i;ctx.drawImage(b,0,0);ctx.globalAlpha=1
   canvas.hidden=false
  }
  raf=requestAnimationFrame(frame)
 }
 return {toggle(){
  playing=!playing;motionIcon(playing)
  if(playing){last=performance.now();frame(last)}else cancelAnimationFrame(raf)
 },dispose(){cancelAnimationFrame(raf);cache.clear()}}
}
function stopMotion(){
 savedPlayback?.dispose();savedPlayback=null
 if(photoOrbit?.clip)photoOrbit.clip.playing=false
 $('liveMotion').hidden=true
 printed=null
 motionIcon(false)
}
function motionIcon(playing){
 if(playing&&printed&&!muted){
  unlockSound()
  if(sound){
   motionTrack?.stop()
   motionTrack=sound.motion(printed)
   if(photoOrbit?.clip)photoOrbit.clip.listen=motionTrack.tick
   syncSound()
  }
 }else if(motionTrack){
  motionTrack.stop();motionTrack=null
  if(photoOrbit?.clip)photoOrbit.clip.listen=null
  syncSound()
 }
 $('playMotion').setAttribute('aria-label',playing?'Pause motion photo':'Play motion photo')
 $('playMotion').querySelector('path').setAttribute('d',playing?'M8 5v14M16 5v14':'M7 4v16l13-8Z')
}
// The same media can be saved repeatedly, including in the same clock tick.
let lastMediaStamp=0
function nameDownload(link,kind,label,extension){
 const title=String(label||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
  .replace(/→/g,' to ').replace(/[^A-Za-z0-9]+/g,'-').slice(0,72).replace(/^-|-$/g,'')
 link.dataset.prefix=['Island-Passage',kind,title].filter(Boolean).join('-')
 link.dataset.extension=extension
 link.onclick=()=>refreshDownload(link)
 refreshDownload(link)
}
function refreshDownload(link){
 const d=new Date(lastMediaStamp=Math.max(Date.now(),lastMediaStamp+1))
 const stamp=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString()
  .slice(0,23).replace(/[-:]/g,'').replace(/[T.]/g,'-')
 link.download=link.dataset.prefix+'-'+stamp+'.'+link.dataset.extension
 return link.download
}
function showPrint(item,live,album=logbook.photos){
 if(!live&&$('print').open&&!reduceMotion.matches){
  previousPrint={width:$('print').getBoundingClientRect().width,height:$('exposure').getBoundingClientRect().height}
  printResize?.frame.cancel();printResize?.image.cancel();printResize=null
 }
 stopMotion()
 printed=item
 const index=album.indexOf(item),play=$('playMotion')
 for(const [id,step] of [['prevShot',-1],['nextShot',1]]){
  const next=album[index+step]
  $(id).disabled=!next
  $(id).onclick=()=>{if(next)showPrint(next,false,album)}
 }
 const clip=live&&photoOrbit?.clip?.item===item?photoOrbit.clip:null
 play.hidden=!(clip||item.video||item.frames?.length>1)
 play.onclick=()=>{
  if(clip){clip.toggle();return}
  if(!savedPlayback)savedPlayback=item.video?playSavedVideo(item):playSavedFrames(item)
  savedPlayback.toggle()
 }

 $('exposure').src=item.src;$('exposure').alt=item.name+' from the ferry'
 $('resume').classList.remove('earned')
 $('printMark').textContent='FIELD NOTES   /   No. '+String(album.length-album.indexOf(item)).padStart(2,'0')
 $('printName').textContent=item.name
 const date=new Date(item.id),caption=$('caption')
 caption.dataset.full=item.place+' · '+item.scene+' · '+date.toLocaleDateString()
 caption.dataset.compact=item.place.replace(' → ','→')+' · '+item.scene+' · '+date.toLocaleDateString(undefined,{year:'2-digit',month:'numeric',day:'numeric'})
 const hint=live&&photoOrbit?.hint
 const clue=hint&&momentLookup.get(hint)?.[1]
 $('shareNotice').textContent=clue&&!item.moments?.includes(hint)?'Still to capture \u00b7 '+clue:''
 $('anotherShot').hidden=!live
 $('resume').hidden=!live
 $('downloadShot').href=item.src
 nameDownload($('downloadShot'),'Photo',item.name,'jpg')
 // Use the native JPEG download even when motion playback is available.
 motionLab.pending(item)?.then(ready=>{
  if(ready&&printed===item){Object.assign(item,ready);play.hidden=false}
 })
 $('print').classList.toggle('newCapture',live)
 if(!$('print').open)showMenu($('print'))
 fitPrint()
}
$('shareShot').onclick=async()=>{
 const link=$('downloadShot'),src=link.href,notice=$('shareNotice')
 notice.textContent=''
 try{
  // Use the saved JPEG itself, including panoramic shots. Keep the share
  // call in the tap handler so mobile browsers retain user activation.
  if(!navigator.share)throw new Error('No file sharing')
  const bytes=atob(src.slice(src.indexOf(',')+1))
  const data=new Uint8Array(bytes.length)
  for(let i=0;i<bytes.length;i++)data[i]=bytes.charCodeAt(i)
  const file=new File([data],refreshDownload(link),{type:'image/jpeg'})
  const payload={files:[file],title:$('printName').textContent+' · Island Passage'}
  if(navigator.canShare&&!navigator.canShare(payload))throw new Error('Unsupported file')
  await navigator.share(payload)
 }catch(error){
  if(error.name!=='AbortError'&&link.href===src)
   notice.textContent='Sharing is unavailable here. Download the photo to share it from your device.'
 }
}
$('anotherShot').onclick=()=>{
 if(binoculars){binoculars.again=true;$('print').close();return}
 if(!photoOrbit?.reviewing)return
 photoOrbit.again=true
 $('print').close()
}
$('print').onclose=()=>{
 if(binoculars){
  if(binoculars.again){binoculars.again=false;teachCameraView(binoculars.selfie);$('scopeShot').focus()}
  else leaveScope()
 }
 stopMotion()
 for(const id of ['prevShot','nextShot','playMotion','downloadShot'])$(id).onclick=null
 const shot=photoOrbit
 if(shot?.reviewing){
  shot.clip?.finish()
  if(shot.again&&!graphicsLost){
   if($('resume').classList.contains('earned')){
    shot.hint=null
    $('targetClue').hidden=true
   }
   shot.again=shot.reviewing=false
   if(logbook.voyage.active&&!document.hidden)logbook.voyage.camera(true)
   $('shutter').focus({preventScroll:true})
  }else finishExposure(true)
 }
 releaseControls();syncSound()
}
$('resume').onclick=$('closePrint').onclick=()=>$('print').close()
function photoRoll(album){
 let roll=$('album')
 roll.replaceChildren()
 $('film').open=album.length>0
 $('photoCount').textContent='Photographs · '+album.length
 if(!album.length)roll.textContent='No photos taken on this voyage.'
 for(let item of album){
  let button=document.createElement('button'),img=new Image()
  img.loading='lazy';img.src=item.src;img.alt=''
  const label=document.createElement('span');label.textContent=item.name
  button.append(img,label);button.onclick=()=>showPrint(item,false,album)
  roll.append(button)
 }
}
function subjects(onScreen=false){
 let items=[]
 function add(actor,name,p,y,r){
  if(actor.body&&!actor.body.visible||!inPhotoRange(p,actor===flight))return
  const aim=new V(p.x,y,p.z)
  if(onScreen){
   const p=pinPoint.copy(aim).project(C)
   if(abs(p.x)>1||abs(p.y)>1||abs(p.z)>1)return
  }
  if(visibleFromFerry(aim))items.push({actor,name,aim,r})
 }
 for(let s of encounters()){
  if(s.circling)continue
  if(s===timber){add(s,'Floating log',s.body.position,3,24);continue}
  let name=({dolphin:'Dolphins',orca:'Pod of orcas',whale:'Whale',Kayak:'Kayakers'})[s.kind]||s.kind
  let p=s.body.position
  let y=subjectHeight(s,p)
  if(!onScreen&&s.swimmers?.body.visible)add(s.swimmers,'Superyacht',s.swimmers.body.position,2,15)
  add(s,s===patrolShip?'Frigate · '+s.body.name:s.kind==='Superyacht'?'Superyacht':s.kind==='Ferry'?s.body.name:s.title?s.kind+' · '+s.title:s.net?'Bubble-net feeding':s.pair?'Whale & calf':name,p,y,s.kind==='Sailing regatta'?54:s.kind==='Sailboat'?36:s.kind==='Superyacht'?62:s.kind==='Fishing boat'?36:s.kind==='Vintage schooner'?48:s.kind==='Tug and log boom'?99:s.length)
 }
 for(const ship of dockedSubjects){
  const p=ship.anchor.position
  if(Math.hypot(p.x-x,p.z-z)<1800)add(ship,ship.body.name,p,subjectHeight(ship,p),ship.length)
 }
 if(frenzy?.body.visible)add(frenzy,frenzy.kind,frenzy.body.position,18,65)
 for(let s of coastScenes)if(!s.away&&s.body.visible&&s.distance<1600)add(s,s.kind,s.body.position,s.body.position.y+s.eye,s.r)
 for(const b of birds)if(b.eagle&&t-b.born>1)add(b,'Bald eagle',b.body.position,b.body.position.y,23)
 for(let s of [...bears,...legends])add(s,s.big?'Bigfoot':'Black bears',s.body.position,s.body.position.y+(s.big?19:11),s.big?23:21)
 for(let p of haulouts)if(Math.hypot(p.x-x,p.z-z)<1800)add(p,p.kind,p,10,26)
 if(flight.body.visible)add(flight,flight.kind,flight.body.position,flight.body.position.y,flight===guard?47:55)
 return items
}
// Generate tapered locks once per joint when the viewfinder opens.
const scopeSphere=new T.SphereGeometry(1,14,9)
const coats=new Map(),photoSphere=new T.SphereGeometry(1,32,20)
function guardHairs(body,big,otter=false,first=0,end=body.count){
 if(coats.has(big))return coats.get(big)
 let seed=117,noise=()=> (seed=seed*16807%2147483647)/2147483647
 let vertices=[],colors=[],normals=[],m=new T.Matrix4(),color=new T.Color()
 for(let i=first;i<end;i++){
  body.getMatrixAt(i,m);body.getColorAt(i,color)
  if(otter?![0x51392f,0xb49b76,0xead4ae,0x796044,0xbc9972,0xedd6af,0x785339].includes(color.getHex()):big?color.r<.44:!bearCoats.includes(color.getHex()))continue
  let scale=new V().setFromMatrixScale(m),area=scale.x*scale.y+scale.x*scale.z+scale.y*scale.z
  let normalMatrix=new T.Matrix3().getNormalMatrix(m)
  for(let j=0;j<area*(otter?86:big?36:17);j++){
   let a=noise()*PI*2,y=noise()*2-1,r=Math.sqrt(1-y*y)
   let root=new V(r*cos(a),y,r*sin(a)),normal=root.clone().applyNormalMatrix(normalMatrix)
   root.applyMatrix4(m)
   if(big&&root.y>28&&root.y<32.8&&root.z>4.5&&abs(root.x)<2.45)continue
   const fluffy=otter==='pup'
   let length=(fluffy?.36:otter?.23:big?1.5:.85)*(.31+noise())*min(1,scale.x*.61)
   let across=new V(normal.z,0,-normal.x).normalize().multiplyScalar((.055+noise()*.11)*(otter?.38:big?1:.72))
   let tip=root.clone().addScaledVector(normal,length*(fluffy?.88:otter?.58:.38))
   tip.y-=length*(fluffy?.41:1);tip.x+=length*(sin(root.x*1.6+root.y*.6)*.12+noise()*.21-.105)
   let shade=otter?.85+.28*noise():(.56+.48*noise())*(1+.24*normal.y)
   // Comb neighbouring guard hairs in small clumps. Keep the original
   // seeded stream so existing portraits retain their markings.
   const wave=sin(root.x*3.2+root.y*.87+sin(root.z*2.1))
   tip.z+=length*(.16*wave-.14)
   shade*=1+.094*wave+.078*sin(root.z*4.9+root.y*2.2)
   for(let side of [-1,1,0]){
    let p=side?root.clone().addScaledVector(across,side):tip
    let f=shade*(otter?(side?.93:1.23):side===0?1.54:.84)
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
// A scene light changes Three's shader key for every visible material, including
// the water and reflection. Limit the warm fill to the bear and its fur instead.
const bearKey={direction:{value:new V()},colour:{value:new T.Color()}}
function bearFill(material){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'-bear-fill'
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer)
  shader.uniforms.bearDirection=bearKey.direction
  shader.uniforms.bearColour=bearKey.colour
  shader.fragmentShader='uniform vec3 bearDirection,bearColour;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
   #include <lights_fragment_end>
   IncidentLight bearLight;
   bearLight.visible=true;
   bearLight.direction=mat3(viewMatrix)*bearDirection;
   bearLight.color=bearColour;
   RE_Direct(bearLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  `)
 }
}
function portraitMaterial(count){
 const paint=new T.MeshPhongMaterial({shininess:6,specular:0x0e0f10})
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
function shelfMaterial(stone){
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
  return mat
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
 if(lion||big===false)portraitLedge(shore,actor)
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
  for(let i=0;i<620;i++){
   let x=(random()-.5)*91,z=9+random()*10+1.2*sin(x*.25)
   if(i%3===0)z=-18+random()*28
   if(abs(x)<30&&z<11.7)continue
   let y=height(x,z),size=.09+random()**4*(abs(x)>34?1.6:.39)
   if(y+shore.position.y<.1)continue
   rock(x,y,z,size*1.6,size*.59,size)
   if(i%5===0&&(z< -15||abs(x)>37&&z<4))sprig(x,y,z,.57+random()*1.06)
  }
  // Broken driftwood and a line of wrack above the wet sand.
  for(let s of [-1,1]){
   for(let i=0;i<12;i++){
    let x=s*(32+i*.92),z=11+.15*i
    part(ledges,x,height(x,z)+.26,z,1.26,.53,.51,i%3?0x92714c:0xb19369,0,-s*.12)
   }
  }
  for(let i=0;i<130;i++){
   let x=random()*77-39,z=13+sin(x*.27)+random()*1.6
   part(foliage,x,height(x,z)+.11,z,.24+random(),.14,.28,i%2?0x615329:0x67642e,0,random())
  }
 }else{
  const width=lion?46:big?20:26,top=lion?5.3:big?2:1.38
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
   if(big===false&&Math.hypot(a,z)<21||lion&&abs(a)<29&&abs(z)<10)continue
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
     size*=.18+.25*smooth(16,82,-local.z)
     if(abs(local.x)<37&&local.z> -21)break
    }
    if(j%4===0)rock(local.x,local.y,local.z,size*1.5,size,size)
    else sprig(local.x,local.y-.42,local.z,size)
    break
   }
  }
 }
 function batch(parts,shape,stone){
  if(!parts.length){shape.dispose();return}
  const mat=shelfMaterial(stone)
  let m=new T.InstancedMesh(shape,mat,parts.length)
  parts.forEach(([pose,tint],i)=>{m.setMatrixAt(i,pose);m.setColorAt(i,tint)})
  shore.add(m)
 }
 batch(ledges,new T.DodecahedronGeometry(1,0),true)
 batch(foliage,new T.OctahedronGeometry(1),false)
}
function dressSubject({actor,name},restore,updates,observing=false){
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
  if(!otter)bearFill(coat.material)
  attach(body,coat);follow(coat,mesh,start)
  restore.push(()=>{coat.geometry.dispose();coat.material.dispose()})
 }
 if(!observing&&(actor.sandHeight||actor.big!==undefined||actor.heads))shoreLens(actor,restore)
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
 // The flight clock stops while composing. Never freeze a half-faded
 // airframe against the sky, but preserve the floatplane's spinning disc.
 if(!observing&&actor===flight){
  for(const child of body.children){
   if(child.material)change(child.material,'opacity',actor.blur&&child===actor.prop?.22:1)
  }
 }
 if(!observing&&(actor.sandHeight||actor.big!==undefined))undergrowth(body,restore,updates)
 if(observing)name=actor.kind||name
 if(actor.heads){
  hauloutPortrait(actor,restore,updates)
  return
 }
 body.traverse(part=>{
  if(part.geometry===sphere||part.geometry===detailShape)change(part,'geometry',observing?scopeSphere:photoSphere)
 })
 if(actor.paws){
  const mesh=body.children[0]
  fur(mesh,0,actor.head-8,true)
  fur(mesh,actor.head-8,actor.head-7,true)
  fur(mesh,actor.head-7,actor.head-1,true)
  fur(mesh,actor.head-1,actor.head,true)
  fur(mesh,actor.head,actor.paws[0],true)
  // Each paw follows its own wrist instead of the shell it carries.
  const wrist=actor.paws[0]+1
  fur(mesh,wrist,wrist+11,true)
  fur(mesh,wrist+11,mesh.count,true)
  for(const side of [-1,1]){
   const pads=fittings(body,add=>{
    add(1.1,4.23,side*2.29,.68,.43,.125,0x392521)
    for(let i=0;i<5;i++){
     const h=.14*sin(.88*i)
     add(.35+.4*i,4.68+h,side*1.51,.156,.22,.095,0x634437)
    }
   })
   follow(pads,mesh,wrist+(side>0?11:0))
  }
  if(actor.pup.visible){
   // A loose ribbon of bull kelp crosses the mother's hip, then fans
   // into the surface. Keep the face and the pup's forepaws clear.
   const kelp=shipyard()
   function blade(points,width,tone){
    let prev
    const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
    for(let i=0;i<=32;i++){
     const f=i/32,p=curve.getPoint(f),w=width*(.09+.91*sin(f*PI))*(1+.15*cos(32*f))
     const twist=.86*sin(19*f)+.54*cos(12*f)
     const strip=[-1,0,1].map(j=>[p.x+j*w*cos(twist),p.y+j*w*.42*sin(f*18)-abs(j)*.044,p.z+j*w*sin(twist)])
     if(prev)for(let j=0;j<2;j++){
      const edge=j?0x585127:0x433e18
      const left=j?tone:edge,right=j?edge:tone
      kelp.triangle(prev[j],strip[j],strip[j+1],left,left,right)
      kelp.triangle(prev[j],strip[j+1],prev[j+1],left,right,right)
     }
     prev=strip
    }
   }
   blade([[-6,0,-4],[-5.3,2.7,-2],[-4.42,3.61,0],[-4.86,3.06,1.73],[-4,2.45,2.96],[-3.87,1.55,3.54],[-2.59,.65,4.14],[-2.84,.22,6]],.31,0x998637)
   blade([[-4.13,2.27,3.05],[-4.77,1.55,3.64],[-6.03,1.24,3.85],[-6.22,.71,4.25],[-8.31,.14,5.2]],.23,0x928139)
   blade([[-3.98,1.66,3.45],[-4.15,1.21,3.84],[-3.81,.62,4.65],[-4.17,.24,6.1],[-6,-.27,7.4]],.19,0x807729)
   const fronds=kelp.mesh()
   attach(body,fronds)
   updates.push(s=>{fronds.rotation.x=.045*sin(s*1.51);fronds.rotation.y=.029*cos(s*1.2)})
   restore.push(()=>{fronds.geometry.dispose();fronds.material.dispose()})
   const [coat,head]=actor.pup.children
   for(const part of [coat,head]){
    const fleece=guardHairs(part,false,'pup')
    attach(part,fleece)
    restore.push(()=>{fleece.geometry.dispose();fleece.material.dispose()})
   }
   const fine=shipyard()
   for(const s of [-1,1])for(let j=0;j<7;j++){
    const y=-.29+.066*j
    fine.tube([s*.53,y,1.72],[s*(1.5+.24*cos(j*4)),y-.21+.07*j,1.93-.08*cos(j)],.014,0xf2dfb9,4)
   }
   const whiskers=fine.mesh()
   attach(head,whiskers)
   restore.push(()=>{whiskers.geometry.dispose();whiskers.material.dispose()})
  }
  if(actor.shell.visible){
   fittings(body,add=>add(-.09,3.95,.24,1.42,.52,1.24,0x64615a))
  }
  const m=new T.Matrix4()
  mesh.getMatrixAt(actor.paws[0],m)
  const centre=new V().setFromMatrixPosition(m)
  if(!actor.pup.visible&&!actor.shell.visible){
   const spines=fittings(body,add=>{
    for(let i=0;i<110;i++){
     const y=2*i/109-1,r=Math.sqrt(1-y*y),a=i*2.4
     add(centre.x+1.36*r*sin(a),centre.y+1.15*y,centre.z+1.31*r*cos(a),.112,.17,.114,i%3?0x795286:0x452a54)
    }
   })
   follow(spines,mesh,actor.paws[0])
  }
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
 if(actor.kind==='Fishing bear'){
  const animal=body.children.find(c=>c.isInstancedMesh)
  const portrait=portraitMaterial(0)
  dressBear(animal,restore,updates,portrait)
  restore.push(()=>portrait.dispose())
  bearKey.direction.value.subVectors(C.position,body.position).normalize()
  bearKey.colour.value.setHex(0xffe6cf).multiplyScalar(1.84)
  bearFill(portrait)
 }
 if(coastScenes.includes(actor))return
 const dark=0x192735,ink=0x121921
 if(actor.big!==undefined){
  let portrait=portraitMaterial(actor.big?3:0)
  change(body,'material',portrait);restore.push(()=>portrait.dispose())
  if(actor.big)attach(body,guardHairs(body,true))
  else{
   const joints=body.userData.bearJoints
   dressBear(body,restore,updates,portrait)
   bearGrass(body,restore,updates)
   for(const joint of joints)bearPaws(body,joint,fittings,follow)
   const turn=Math.atan2(C.position.x-body.position.x,C.position.z-body.position.z)
   bearKey.direction.value.set(sin(turn+.95),.76,cos(turn+.95)).normalize()
   bearKey.colour.value.setHex(0xffefd7).multiplyScalar(1.85)
   bearFill(portrait)
  }
 }else if(actor.wings){
  fittings(actor.raptorHead||body,add=>{
   for(const s of [-1,1]){
    if(actor.eagle){
     add(s*1.144,1,-4.49,.046,.135,.163,0xd19a38)
     add(s*1.181,1,-4.52,.034,.084,.09,ink)
     add(s*1.215,1.047,-4.56,.014,.022,.024,white)
     add(s*.514,.91,-5.67,.04,.056,.105,0x824613)
     continue
    }
    add(s*1.104,.96,-4.46,.043,.144,.146,0xd5a54e)
    add(s*1.136,.96,-4.47,.039,.092,.094,0x11161b)
    add(s*1.171,.998,-4.499,.014,.024,.026,white)
   }
  })
 }else if(['whale','dolphin','orca'].includes(actor.kind)){
  // Keep jaw bumps on the rostrum, ahead of the articulated spine.
  // Batch all facial details per animal only while the lens is open.
  const family=observing?[actor]:[actor,...pod.filter(p=>p!==actor&&p.body.visible&&!p.dove)].slice(0,4)
  for(const member of family){
   const whale=member.kind==='whale',orca=member.kind==='orca'
   const facialDetails=fittings(member.body,add=>{
    if(!whale)add(0,orca?4.32:3.66,-6,.47,.11,.66,ink)
    for(const side of [-1,1]){
     const ex=orca?3.45:whale?4.2:2.87,ey=orca?.22:-.21,ez=orca?-11.09:-10.35
     add(side*(ex-.095),ey-.06,ez+.05,.112,.144,.212,0x312823)
     add(side*(ex-.031),ey-.06,ez+.04,.078,.109,.146,0x0b1219)
     add(side*(ex+.04),ey,ez,.027,.033,.047,0xdceaf2)
     if(whale){
      add(side*.43,3.84,-7,.23,.11,.67,ink,side*.12)
      // Follow the same elliptical sections as the skin, including the
      // steep taper at the tip of the jaw.
      const seed=member.body.userData.rakeSeed*11+side
      const jaw=(z,a)=>{
       const rows=member.body.userData.rostrum
       const i=rows.findIndex(row=>row[0]>=z)
       const l=rows[i-1],r=rows[i],f=(z-l[0])/(r[0]-l[0])
       const at=k=>l[k]+f*(r[k]-l[k])
       return [side*at(2)*cos(a),at(1)+at(3)*sin(a)]
      }
      for(let i=0;i<11;i++){
       const z=-15.42+.79*i
       const [x,y]=jaw(z,.34+.048*sin(i*7+seed))
       const size=.21+.055*cos(seed+i*2.1)
       add(x,y,z,size,size,size*1.18,0x485761)
       if(i<8){
        const [u,v]=jaw(z,1.16+.12*sin(i+seed))
        add(u,v,z,.18,.15,.22,0x566368)
       }
      }
      for(let i=0;i<17;i++){
       const z=-14.63+Math.floor(i/4)*.94+.22*cos(i*2+seed)
       const a=-.61+.14*cos(i*3.84+seed)
       const size=.105+.052*cos(i*2.7+seed)
       const [x,y]=jaw(z,a)
       add(x,y,z,size*1.28,size,size*1.14,i%3?0xb3aa91:0x938476)
       add(x+side*size*.84,y-size*.6,z,size*.44,size*.4,size*.51,0x504d43)
      }
     }else if(!orca){
      add(side*1.26,-.85,-15.78,.095,.072,1.04,0x172c39)
      add(side*2.78,-.27,-10.25,.22,.21,.31,0x0a1c26)
     }
    }
   })
   facialDetails.layers.set(1)
  }
 }else if(name==='Seaplane'){
  fittings(body,add=>{
   for(let s of [-1,1]){
    add(s*7.26,1.16,-.88,.16,.13,.2,s>0?green:red)
    add(s*1.43,-2.59,-.3,.1,.085,3,0x516471)
    add(s*1.04,.19,.93,.06,.12,1.7,body.userData.livery[0])
    add(s*2,1.35,-.6,.08,.08,.24,dark)
   }
   add(0,0,-4.81,.26,.26,.36,0xb6bdc2)
  })
 }else if(actor.kind==='Ferry'){
  portraitFerry(body,restore)
 }
}
let shutterBusy=false,photoOrbit=null
const finder=$('finder'),crop=$('crop'),lensPointers=new Map()
function expose(item){
 if(!item||!R||!controlsLive()||intro>.01)return
 hideCoach();clearSoftTip()
 if(controlTips){
  completeLesson('photo')
  logbook.cameraTipAfter=max(logbook.cameraTipAfter||0,logbook.elapsed+10)
 }
 $('photoHint').hidden=true
 shutterBusy=true
 releaseControls()
 const travel=mode!==1&&mode!==3&&leg!==goal&&!reduceMotion.matches
 const origin=C.position.clone(),distance=Math.hypot(origin.x-x,origin.z-z)
 const start=Math.atan2(x-origin.x,origin.z-z)
 const frame=photoFrame(item)
 const turn=angleDiff(Math.atan2(frame.aim.x-x,z-frame.aim.z)-start)
 const look=C.getWorldDirection(new V()).multiplyScalar(distance).add(origin)
 photoOrbit={item,frame,origin,distance,start,turn,look,fov:C.fov,elapsed:0,fraction:1,duration:travel?.58+.39*abs(turn)/PI:0,
  zoom:1,panX:0,panY:0,ready:false,motion:0,restore:[],camera:C.clone()}
 // Preserve the visibility test at the rail. As the lens settles,
 // keep distant haze behind the subject and clear the foreground banks.
 const density=S.fog.density
 photoOrbit.airDensity=density
 photoOrbit.restore.push(()=>{S.fog.density=weather.density.value=density})
 harbour.classList.add('framing')
 harbour.inert=true
 for(const tag of photoPins.values())tag.hidden=true
 pointer.hidden=true
 $('subjectName').textContent=item.name
 const target=photoOrbit.hint=photoPins.get(photoGroup(item.actor))?.targetName
 $('targetClue').textContent=momentLookup.get(target)?.[1]||''
 $('targetClue').hidden=!$('targetClue').textContent
 $('lensZoom').textContent='1×'
 finder.classList.add('approaching')
 finder.hidden=false
 // Build detail against the final lens direction, then draw the first
 // detailed frame from the original viewpoint before the pan starts.
 const shot=photoOrbit
 // Ease into the first leap while the lens pans. Give beginners a few
 // seconds of slow motion at the crest without changing the saved loop.
 shot.guidedLeap=teaching()&&!lessons.has('shutter')&&item.actor.featured&&item.actor.kind==='orca'
 C.position.copy(frame.eye)
 shot.updates=[];shot.sprays=[]
 dressSubject(item,shot.restore,shot.updates)
 shot.pose=subjectMotion(shot)
 shot.lens=createPhotoLens(shot)
 if(handheld)R.setPixelRatio(min(devicePixelRatio,2,Math.sqrt(1600000/(innerWidth*innerHeight))))
 shot.restore.push(()=>shot.lens.dispose())
 advancePhotoOrbit(0)
}
// Hold navigation fixed in the finder and motion loop. Waves, crews,
// flags and wakes keep animating without a jump back along the course.
function subjectMotion(shot){
 const {actor}=shot.item
 const poses=[]
 shot.soundEvents=[]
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
 function burst(object,cycle,width,height,duration,impact=null){
  if(impact&&(!pod.some(p=>p.body===object)||pod.includes(actor)||actor===frenzy))
   shot.soundEvents.push([impact,cycle])
  const spray=breachSpray(impact||actor.kind)
  spray.rotation.y=object.parent===actor.body?actor.body.rotation.y:object.rotation.y
  spray.scale.set(width,height,width)
  shot.sprays.push({object:spray,size:spray.material.uniforms.spraySize,factor:height<.1?.46:height<.5?.74:1})
  spray.visible=false
  shot.restore.push(()=>disposeSpray(spray))
  poses.push(seconds=>{
   const elapsed=cycle(seconds)
   const active=elapsed>=0&&elapsed<duration
   if(active&&!spray.visible){
    if(!shot.reviewing&&impact&&elapsed<.2&&seconds>.15&&sound&&!muted&&(!pod.some(p=>p.body===object)||pod.includes(actor)||actor===frenzy)){
     sound.coast.splash(impact,0,1)
    }
    object.getWorldPosition(spray.position)
    spray.position.y=.44
   }
   spray.visible=active
   spray.material.uniforms.age.value=elapsed/duration
   spray.children[0].material.uniforms.strength.value=(impact?1:.61)*smooth(0,.45,seconds)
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
  const start=t
  poses.push(seconds=>party.pose(start+seconds))
  shot.restore.push(()=>party.pose(start))
 }
 if(actor.big===false){
  const body=actor.body,eye=body.worldToLocal(shot.frame.eye.clone())
  // Set the family across the sightline in ledge space. The ferry
  // may have rounded the point since the group first became visible.
  const familyTurn=new T.Matrix4().makeRotationY(Math.atan2(eye.x,eye.z)-.33)
  const glance=-.75
  const pose=new T.Matrix4(),offset=new T.Matrix4(),angles=new T.Euler()
  instances(body,(s,read)=>{
   const ease=smooth(0,.85,s)
   for(let i=0;i<3;i++)body.setMatrixAt(i,offset.makeScale(0,0,0))
   body.userData.bearJoints.forEach(({torso,head,eyes,end,pivot,k},j)=>{
    const a=s*(actor.tempo??1)*(j?1.95:1.27)+j*2,lift=.28*k*sin(a)*ease
    const look=max(0,sin(.87*s-1.58+j*.39))**4
    // Shift over the planted feet before the cub tests a step.
    const weight=ease*k*(smooth(-.78,.78,sin(.76*a))-.5)
    const sniff=max(0,cos(a*.85))**3
    angles.set(.08*sin(a),.28*sin(a*.84)+look*(j?.78:-.89),.12*sin(a*1.5)-.13+look*(j?.52:-.26)+(.31+.043*sin(12*a))*sniff,'YXZ')
    angles.x*=ease
    angles.y=(angles.y+glance*.65)*ease
    angles.z*=ease
    // Cloned shoreline groups store the pivot as plain coordinates in userData.
    pose.makeRotationFromEuler(angles).setPosition(pivot.x,pivot.y,pivot.z)
    pose.multiply(offset.makeTranslation(-pivot.x,-pivot.y,-pivot.z))
    const blink=1-.97*ease*max(0,cos(a*.93+1.3))**160
    const eyeLine=read(eyes).elements[13]
    const last=body.userData.bearJoints[j+1]?.torso??body.count
    for(let i=torso;i<last;i++){
     const m=read(i)
     if(i>=head&&i<end){
      if(i===head+4)m.elements[13]+=.08*k*sin(12*a)*sniff*ease
      if(i>=end-4)m.elements[13]+=.57*k*ease*sin(18*a)*max(0,cos(a*1.3+(i>=end-2?2:0)))**7
      if(i>=eyes&&i<end-4){
       m.elements[5]*=blink
       m.elements[13]=eyeLine+(m.elements[13]-eyeLine)*blink
      }
      m.premultiply(pose)
     }
     if(i>=end){
      const leg=Math.floor((i-end)/3),part=(i-end)%3
      const step=j&&leg===2?ease*max(0,sin(.76*a))**9:0
      m.elements[14]+=weight*(1-part*.5)
      m.elements[13]+=step*(.18+.45*part)*k
      m.elements[12]+=step*(.13+.37*part)*k
     }
     if(i<end){
      m.elements[13]+=lift
      m.elements[14]+=weight
      m.elements[12]+=.38*weight
     }
     body.setMatrixAt(i,m.premultiply(familyTurn))
    }
   })
  })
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
  const pivot=new V(5.85,3.88,.38),neck=new T.Matrix4(),back=new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z)
  const angles=new T.Euler()
  instances(mesh,(s,read)=>{
   const wash=!actor.shell.visible&&!actor.pup.visible?smooth(3.1,4.15,s%10)*(1-smooth(5.88,6.91,s%10)):0
   const tap=smooth(1.1,2,s%7)*(1-smooth(3.6,4.4,s%7))
   const lift=actor.pup.visible?.07+.36*max(0,sin(1.05*s))**3:actor.shell.visible?
    .14+.6*(.5-.5*cos(2*s))*(1-tap)+tap*(.36-.63*cos(9*s)):
    (.5-.5*cos(2.3*s))**2*(1-wash)
   actor.cradle(t+s,lift)
   const nuzzle=actor.pup.visible?max(0,sin(1.05*s))**3:0
   angles.set(.12*lift-.11+.18*nuzzle,.23*sin(s*1.87)-.29*lift-.44*nuzzle-.09*wash,.14*sin(s*2.7)+.11*lift+.13*nuzzle)
   neck.makeRotationFromEuler(angles).setPosition(pivot).multiply(back)
   // Rub the chest below the chin. Keep the far wrist on its own
   // side of the shell and leave the eye line clear through the roll.
   for(let side=-1;side<=1;side+=2){
    const index=actor.head-(side<0?8:1),arm=read(index)
    arm.elements[12]+=(side<0?.56:1.05)*wash+.62*lift
    arm.elements[13]-=(.28+.12*cos(5*s+side*.49))*wash-.43*lift
    arm.elements[14]+=(side<0?.85:.43)*wash+.21*lift
    for(let row=0;row<3;row++)arm.elements[row]*=1+.12*wash
    mesh.setMatrixAt(index,arm)
   }
   const blink=1-.94*max(.12*wash,Math.exp(-Math.pow((s%4.7-2.83)/.088,2)))
   for(let i=actor.head;i<actor.paws[0];i++){
    const m=read(i)
    if(actor.eyes.some(([a,b])=>i>=a&&i<b)){
     m.elements[5]*=blink;m.elements[13]=5.57+(m.elements[13]-5.57)*blink
    }
    mesh.setMatrixAt(i,m.premultiply(neck))
   }
   for(const i of actor.paws){
    const m=read(i)
    m.elements[12]+=.85*lift;m.elements[13]+=.57*lift;m.elements[14]+=.3*lift
    if(i===actor.paws[0]&&wash>0){
     m.elements[12]-=.59*wash
     m.elements[13]+=.09*wash
    }
    if(i>actor.paws[0]){
     const side=i>actor.paws[0]+11?1:-1,stroke=5*s+side*.88
     m.elements[12]+=wash*((side<0?1.04:1.87)+.24*sin(stroke))+.17*nuzzle
     m.elements[13]+=wash*(-.65+.19*cos(stroke))+.18*nuzzle
     m.elements[14]+=wash*(side<0?.79:1.08)
    }
    mesh.setMatrixAt(i,m)
   }
  })
  shot.restore.push(()=>actor.cradle(t))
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
  if(actor.kind==='Great blue heron')burst(actor.body,s=>(t+s)%13-3.46,.105,.12,.73)
  if(actor.kind==='Harbour porpoises')actor.body.children.forEach((animal,i)=>{
   burst(animal,s=>(porpoisePhase(t+s,i)+2*PI-.35)%(2*PI)/1.29,.21,.042,1.29,'porpoise')
  })
 }
 if(frenzy.body.visible){
  poses.push(s=>frenzy.animate(t-frenzy.start+s,true))
  shot.restore.push(()=>frenzy.animate())
 }
 if(actor.wings){
  if(actor.hunt){
   const fish=actor.fish,feet=actor.talons,vis=feet.visible,caught=fish.visible
   watch(fish,(o,p,r,s)=>{o.rotation.z=.27*sin(s*9.8)})
   shot.restore.push(()=>{feet.visible=vis;fish.visible=caught})
  }
  const hunt=actor.hunt&&!actor.fish.visible&&actor.body.position.y>12&&!dry(actor.body.position.x,actor.body.position.z)
  watch(actor.body,(o,p,r,s)=>{
   o.rotation.z=r.z+.24*sin(s*1.4);o.rotation.x=r.x+.11*sin(s*1.8)
   if(!hunt)return
   const a=s%14-3.12,{low,pitch}=fishingPass(a)
   // Build speed through contact, then ease back to the portrait centre.
   const along=31*(smooth(-1.11,1.11,a)-.5)*smooth(-3,-1.15,a)*(1-smooth(1.15,4.86,a))
   o.position.x=p.x-along*sin(r.y);o.position.z=p.z-along*cos(r.y)
   o.position.y=p.y+(seaLevel(o.position.x,o.position.z,t+s)+3.73-p.y)*low
   o.rotation.x=o.rotation.x*(1-low)+pitch
   o.rotation.z*=1-low
   actor.talons.visible=a> -1.35&&a<8.55
   actor.talons.scale.setScalar(smooth(-1.35,-.19,a)*(1-smooth(7.1,8.55,a)))
   shot.trackBird=o.position
   actor.fish.visible=a>=0

  })
  if(hunt){
   const scale=actor.talons.scale.clone()
   shot.restore.push(()=>actor.talons.scale.copy(scale))
   if(actor.spray){
    const visible=actor.spray.visible
    actor.spray.visible=false
    shot.restore.push(()=>actor.spray.visible=visible)
   }
   burst(actor.body,s=>s%14-3.12,.21,.34,.94)
  }
  if(actor.scan){
   const i=birds.indexOf(actor)
   poses.push(s=>actor.scan(t+s,i,hunt?fishingPass(s%14-3.12).effort:0))
   shot.restore.push(()=>actor.scan(t,i,actor.effort||0))
  }
  const wrist=actor.wrist.value
  shot.restore.push(()=>actor.wrist.value=wrist)
  actor.wings.forEach((wing,j)=>watch(wing,(w,p,r,s,k)=>{
   let stroke=.1+.48*sin(s*8)
   if(actor.eagle){
    const {effort:lift,flare}=hunt?fishingPass(s%14-3.12):{effort:0,flare:0}
    stroke=eagleStroke(s,max(lift,smooth(.25,.88,cos(1.14*s))),actor.wrist)
    stroke+=(.39-stroke)*flare
    actor.wrist.value=wrist+(actor.wrist.value-wrist)*k
   }
   w.rotation.z=r.z+((j?1:-1)*stroke-r.z)*k
  }))
 }else if(actor===flight){
  watch(actor.body,(o,p,r,s)=>o.rotation.z=r.z+.21*sin(.84*s))
  for(const prop of [actor.prop,actor.tail,actor.blur])if(prop)watch(prop,(o,p,r,s)=>o.rotation.z=r.z+s*29)
 }else if(traffic.includes(actor)||hazards.includes(actor)){
  if(actor.body.userData.stroke){
   poses.push(seconds=>actor.body.userData.stroke(t+seconds))
   shot.restore.push(()=>actor.body.userData.stroke(t))
  }
  if(actor.kind==='Kayak')for(const i of [1,2]){
   watch(actor.body.children[i],(o,p,r,s)=>paddleStroke(o,t+s,i))
  }
  watch(actor.body,(o,p,r,s)=>floatCraft(actor,t+s))
 }
 if(pod.length){
  for(const [i,entry] of pod.entries()){
   if(!entry.body.visible||entry.dove)continue
   const dolphin=entry.kind==='dolphin',whale=entry.kind==='whale'
   const leap=entry.echo||whale&&!entry.calf||entry.kind==='orca'&&i===0
   const phase=s=>(s+(entry.net?t-entry.start:entry.calf&&entry.echo?11.5:entry.replyLag?10-entry.replyLag:0))%(whale?13:10)
   const flex=entry.body.userData.flex,original=flex.clone()
   const curl=entry.body.userData.curl,rest=curl?.clone()
   const gesture=entry.body.userData.gesture,neutral=gesture?.clone()
   shot.restore.push(()=>{flex.copy(original);if(rest)curl.copy(rest);if(neutral)gesture.copy(neutral)})
   if(entry.net){
    const elapsed=t-entry.start
    shot.restore.push(()=>entry.net.animate(elapsed))
   }
   if(entry.running){
    const age=t-entry.start,visible=entry.splash.visible
    entry.splash.visible=false
    shot.restore.push(()=>entry.splash.visible=visible)
    watch(entry.body,(body,p,r,s,mix)=>{
     runStroke(entry,age+s)
     body.position.y=p.y+(body.position.y-p.y)*mix
     flex.lerp(original,1-mix)
    })
    burst(entry.body,s=>((age+s)*2.18+entry.orbit+2*PI-2.33)%(2*PI)/2.18,.4,.22,.98)
    continue
   }
   if(entry.circling){
    watch(entry.body,(body,p,r,s,mix)=>{
     const age=t-entry.start+s,pose=huntPose(entry,age)
     body.position.set(pose.x,p.y+(pose.y-p.y)*mix,pose.z)
     body.rotation.set(pose.pitch,-pose.heading,pose.bank,'YXZ')
     swimStroke(entry,age*1.54+entry.orbit,age,false)
    })
    continue
   }
   if(whale){
    if(pod.includes(actor)||actor===frenzy)shot.soundEvents.push(['blow',s=>(phase(s)+(entry.calf?3.8:5))%13])
    const mist=entry.body.userData.blow,u=mist.material.uniforms.age
    const visible=mist.visible,age=u.value
    poses.push(s=>{u.value=(phase(s)+(entry.calf?3.8:5))%13;mist.visible=u.value<2.92})
    shot.restore.push(()=>{mist.visible=visible;u.value=age})
   }
   watch(entry.body,(body,p,r,seconds,mix)=>{
    const a=seconds*(dolphin?2.8:whale?.93:1.32+.24*(entry.energy??1))+(entry.kind==='orca'?1.79:whale?.46:1.77)*i
    const rise=.5+.5*sin(a)
    const h=dolphin?-3+21*(entry.energy??1)*rise*rise:whale?(entry.calf?.58:1)*(-4+6*rise):-5+6*rise
    body.position.y=p.y+(h-p.y)*mix
    body.rotation.x=r.x+(cos(a)*(dolphin?.68:.2)-r.x)*mix
    body.rotation.z=r.z+(.09*sin(a*.8)-r.z)*mix
    if(entry.kind==='orca'){
     const spy=!entry.echo&&i===1?smooth(.3,1.79,phase(seconds))*(1-smooth(2.83,4.62,phase(seconds))):0
     // The frozen sailing pose may already be mid-turn when opened.
     // Blend back to the swimming heading before applying this cycle.
     body.rotation.y=r.y+angleDiff(-entry.heading-r.y)*mix
     spyPose(body,mix*spy,phase(seconds))
    }
    if(dolphin)dolphinBank(body,rise*mix)
    if(leap){
     body.position.x=p.x;body.position.z=p.z
     if(entry.net)feedPose(entry,phase(seconds),true)
     else breachPose(entry,phase(seconds),true)
    }
    swimStroke(entry,a-PI/2,phase(seconds),leap)
    flex.lerp(original,1-mix)
    if(neutral)gesture.lerp(neutral,1-mix)
    if(rest)curl.lerp(rest,1-mix)
   })
   if(entry.splash){
    const visible=entry.splash.visible
    entry.splash.visible=false
    shot.restore.push(()=>entry.splash.visible=visible)
   }
   if(leap){
    const size=entry.calf?.58:1
    burst(entry.body,s=>phase(s)-breachLaunch,size*(whale ? .76 : .51),size*(whale ? .54 : .37),1.98)
    burst(entry.body,s=>phase(s)-breachImpact,size*(whale ? 1 : .74),size*(whale ? 1 : .74),whale?2.05:1.68,entry.kind)
   }
   if(dolphin){
    // Solve the two crossings of y = -3 + 21 * rise² in the pose above.
    const crossing=Math.asin(2*Math.sqrt(3/(21*(entry.energy??1)))-1)
    const elapsed=(s,angle)=>(s*2.8+1.77*i-angle+2*PI)%(2*PI)/2.8
    burst(entry.body,s=>elapsed(s,crossing),.32,.16,.84)
    burst(entry.body,s=>elapsed(s,PI-crossing),.43,.34,1.3,'dolphin')
   }
  }
 }
 return seconds=>{for(const pose of poses)pose(seconds)}
}
function composedFrame(shot){
 const {aim,eye,fov}=shot.frame
 const axis=aim.clone().sub(eye)
 const half=axis.length()*Math.tan(fov*rad/2)
 const right=axis.clone().cross(C.up).normalize(),up=right.clone().cross(axis).normalize()
 const target=aim.clone().addScaledVector(right,shot.panX*half).addScaledVector(up,shot.panY*half)
 if(shot.trackBird)target.add(shot.trackBird).sub(aim)
 // Move back slightly as focal length grows, retaining subject size.
 // Cache the safe travel so zooming never jumps through a coastal ridge.
 if(shot.extension===undefined){
  const end=eye.clone().addScaledVector(axis,-.18)
  shot.extension=end.y>12&&cameraReach(eye,end)>=eye.distanceTo(end)&&clearTerrain(end,aim)?.18:0
 }
 const pull=shot.extension*smooth(1,3,shot.zoom)
 const lensEye=eye.clone().addScaledVector(axis,-pull)
 return {eye:lensEye,aim:target,fov:2*Math.atan(Math.tan(fov*rad/2)/(shot.zoom*(1+pull)))/rad}
}
function advancePhotoOrbit(dt){
 const shot=photoOrbit
 const {frame,origin,distance,start,turn,look,fov,duration}=shot
 shot.elapsed+=dt
 const u=duration?smooth(0,duration,shot.elapsed):1,v=duration?smooth(duration*.49,duration+.32,shot.elapsed):1
 shot.seaBlend=v
 const mist=smooth(0,.32,weather.mistLevel.value)
 const lensDensity=min(shot.airDensity,(.53-.30*mist)/max(1,frame.eye.distanceTo(frame.aim)))
 S.fog.density=weather.density.value=shot.airDensity+(lensDensity-shot.airDensity)*v
 shot.lens.light(v)
 if(v===1&&!shot.ready){
  shot.ready=true
  if(logbook.voyage.active&&!document.hidden)logbook.voyage.camera(true)
  finder.classList.remove('approaching')
  if(teaching()&&!lessons.has('shutter')){
   finder.classList.add('teachShot')
   $('finderHelp').textContent=shot.guidedLeap?'Press the shutter as the orca leaps!':touchTips.matches?'Tap the shutter to save your photograph.':'Click the shutter or press Space to save your photograph.'
  }
  $('shutter').focus({preventScroll:true})
 }
 if(shot.lens){
  let next=shot.motion+dt
  if(shot.guidedLeap){
   const pan=shot.duration?shot.duration+.32:0
   if(pan&&shot.elapsed<=pan)next=3.55+1.34*shot.elapsed/pan
   else{
    const age=shot.elapsed-pan
    next=4.89+.15*age+.85*max(0,age-4)
   }
  }
  animateLens(shot,next)
  if(shot.ready&&!shot.reviewing&&sound&&!muted&&audio.state==='running')sound.coast.portrait(shot)
 }
 if(shot.ready){
  const view=composedFrame(shot)
  C.position.copy(view.eye);C.lookAt(view.aim)
  // Fit the selected print aspect inside the centred frame in either orientation.
  C.fov=2*Math.atan(Math.tan(view.fov*rad/2)*innerHeight/finderHeight())/rad
 }else{
  const a=start+turn*u,back=distance+(min(distance,310)-distance)*u
  const height=max(172,origin.y)
  C.position.set(x-sin(a)*back,origin.y+(height-origin.y)*u,z+cos(a)*back).lerp(frame.eye,v)
  protectCamera(C.position,shot,dt,v)
  C.lookAt(look.clone().lerp(new V(x,45,z),u).lerp(frame.aim,v))
  const fit=2*Math.atan(Math.tan(frame.fov*rad/2)*innerHeight/finderHeight())/rad
  C.fov=fov+(fit-fov)*v
 }
 C.near=12-11.5*v;C.updateProjectionMatrix()
 const visible=boat.visible
 if(v>.53)boat.visible=false
 try{if(shot.ready){shot.lens.render(false,dt)}else renderScene(dt)}finally{boat.visible=visible}
}
const usualFinderHelp=$('finderHelp').textContent
function finishExposure(saved=false){
 finder.classList.remove('teachShot')
 $('finderHelp').textContent=usualFinderHelp
 const shot=photoOrbit
 if(shot?.ready&&logbook.voyage.active){
  const v=logbook.voyage
  v.camera(false)
  voyageEvent('photo-mode',{subject:shot.item.name,duration:Math.round(v.viewMs/100)/10,saved})
  v.viewMs=0
 }
 if(shot){
  shot.clip?.finish()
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
 if(photoOrbit)finishExposure(!!photoOrbit.saved)
}
function captureExposure(){
 if(!photoOrbit?.ready||photoOrbit.reviewing||graphicsLost)return
 if(!muted)sound?.coast.shutter()
 completeLesson('shutter')
 takePhoto(photoOrbit.item,composedFrame(photoOrbit))
}
$('cancelShot').onclick=cancelExposure
$('shutter').onclick=captureExposure
function finderHeight(){return crop.getBoundingClientRect().width/1.5}
function printAspect(){return 1.5}
/* Wide capture temporarily disabled. Restore the button and crop rule in index.html too.
const formatShot=$('formatShot')
function printAspect(){return finder.classList.contains('wide')?2.5:1.5}
formatShot.onclick=()=>{
 const wide=finder.classList.toggle('wide')
 formatShot.setAttribute('aria-pressed',String(wide))
}
*/
const depthMode=$('depthMode')
depthMode.onclick=()=>{
 const enabled=depthMode.getAttribute('aria-pressed')!=='true'
 depthMode.setAttribute('aria-pressed',String(enabled))
}
function lensZoom(value){
 if(!photoOrbit?.ready)return
 photoOrbit.zoom=max(.5,min(3,value))
 $('lensZoom').textContent=Number(photoOrbit.zoom.toFixed(2))+'×'
}
$('lensZoom').onclick=()=>{
 const level=photoOrbit.zoom
 lensZoom(nextZoom(level,[.5,1,1.5,2,3]))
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
  const k=2/(finderHeight()*shot.zoom)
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
 if(item.actor.big===false)radius=max(radius,26)
 if(item.actor.racer>=0){
  const racers=traffic.filter(s=>s.racer>=0&&s.body.position.distanceTo(item.aim)<1000&&inSight(s))
  if(racers.length>1){
   const centre=new V()
   for(const s of racers)centre.add(s.body.position)
   centre.divideScalar(racers.length);centre.y=28
   const eye=railEye(centre,new V()),axis=centre.clone().sub(eye)
   const distance=axis.length(),right=axis.normalize().clone().cross(C.up).normalize()
   let fit=0
   for(const s of racers){
    const delta=s.body.position.clone().sub(eye),depth=delta.dot(axis)
    fit=max(fit,distance*max(37,(abs(delta.dot(right))+32)/1.5)/max(1,depth-24))
   }
   if(fit<distance*.6){aim.copy(centre);radius=max(40,fit);item.racers=racers}
  }
 }
 if(item.actor.heads){
  const site=item.actor
  // Centre uneven groups, including those with only one outer animal.
  const offset=(site.heads[0].u+site.heads[site.heads.length-1].u)*.5
  aim.x+=cos(site.axis)*offset;aim.z-=sin(site.axis)*offset
  aim.y=site.kind==='Harbour seals'?5.2:10.6
  radius=site.heads.length===3?18:site.heads.length===4?21:23
 }
 if(item.actor.kind==='Ferry'||item.actor===patrolShip){
  const spec=item.actor.body.userData.ferry
  aim.y=(spec?.mastY||81)*.46
  radius=max(aim.y+5,r*.69)
 }
 if(item.actor.kind==='Lighthouse'){aim.y=(item.actor.body.position.y+85)*.5;radius=max(r,aim.y*1.19)}
 if(item.actor.kind==='whale'){aim.y=14;radius=max(45,r)}
 if(item.actor.net){aim.set(item.actor.u,13,item.actor.v);radius=49}
 if(item.actor.circling||item.actor===frenzy&&pod.some(a=>a.circling)){
  aim.copy(frenzy.body.position);aim.y=11;radius=68
 }else if(item.actor.pair||item.actor.kind==='dolphin'||item.actor.kind==='orca'){
  const group=pod.filter(a=>a.body.visible&&!a.dove&&a.body.position.y> -9&&inSight(a))
  if(group.length>1){
   aim.set(0,0,0)
   for(let a of group)aim.add(a.body.position)
   aim.divideScalar(group.length);aim.y=item.actor.pair?12:max(7,aim.y)
   let bearing=Math.atan2(aim.x-x,z-aim.z)
   for(let a of group){
    let delta=a.body.position.clone().sub(aim)
    radius=max(radius,(abs(delta.x*cos(bearing)+delta.z*sin(bearing))+21)/1.65,abs(delta.y)+(item.actor.pair?22:13))
   }
  }
 }
 // Leave headroom for the first orca's breach even when the rest
 // of the pod is underwater at the instant the camera opens.
 if(item.actor.kind==='orca'){aim.y=max(11,aim.y);radius=max(28,radius)}
 // The orbit and the journal share a composition at the outward rail.
 const eye=railEye(aim,new V())
 const fov=max(2,min(78,2*Math.atan2(radius*1.3,eye.distanceTo(aim))/rad))
 return {aim,eye,fov}
}
// Reuse one depth buffer and lens throughout the exposure. The live image
// and JPEG use the same focus distance, lighting and subject geometry.
// One optical pass per renderer. Shrink the depth and colour attachments
// on close while keeping the programs available for the next subject.
// Distances measured in frame heights keep the image ghosts circular on
// both portrait screens and landscape prints. They cross the optical axis
// as the camera turns, and merge into the veil when centred.
const solarOptics=`
 uniform float solarTime;
 vec3 goldenFlare(vec2 p,vec2 sun,float clear){
  vec2 d=p-sun;
  float spread=smoothstep(.018,.21,length(sun));
  // Broad lens scatter grows slightly when the sun peeks through cover.
  // Directional light shafts belong to the cloud layer alone.
  float partial=4.*clear*max(0.,1.-clear);
  float radius2=dot(d,d);
  float veil=.055*exp(-32.*radius2)+(.12+.036*partial)*exp(-220.*radius2);
  if(radius2<.035){
   // Each pair responds independently to cloud drift and camera parallax.
   // Keep a stable aperture orientation, with only a slight angular sway.
   float r=sqrt(radius2);
   float wind=solarTime*.92+sun.x*8.+sun.y*4.;
   float rays=0.;
   for(int i=0;i<4;i++){
    float k=float(i);
    float phase=wind*(.78+.19*k)+k*4.23;
    float angle=.17+.7854*k+.038*sin(phase*.71);
    vec2 axis=vec2(cos(angle),sin(angle));
    float along=dot(d,axis);
    float strength=smoothstep(-.64,.92,sin(phase)+.42*cos(phase*1.57+sign(along)*1.9));
    float reach=.021+.031*strength+.019*partial;
    float edge=dot(d,vec2(-axis.y,axis.x))/(.0022+.034*r);
    rays+=strength*exp(-edge*edge-abs(along)/reach);
   }
   veil+=(.13+.16*partial)*rays*smoothstep(.012,.032,r)*(1.-smoothstep(.084,.18,r));
  }
  vec2 honey=p+sun*(.46+.32*spread);
  vec2 aqua=p+sun*(1.16-.19*spread);
  vec2 fleck=p-sun*.29;
  vec3 amber=vec3(1.,.56,.19);
  return amber*veil+spread*(
   amber*.104*exp(-dot(honey,honey)*930.)+
   vec3(.028,.067,.061)*exp(-dot(aqua,aqua)*235.)+
   vec3(.12,.083,.037)*exp(-dot(fleck,fleck)*5500.));
 }`

// Adapt more quickly to direct sun than to shade. A still capture uses
// the current setting without advancing the meter a second time.
function adaptSun(current,target,dt){
 if(current===undefined||reduceMotion.matches)return target
 return current+(target-current)*(1-Math.exp(-dt*(target>current?5:2.6)))
}

function makeSunFlare(){
 const patch=new T.FramebufferTexture(32,32),size=new T.Vector2(),corner=new T.Vector2()
 const source=new V(),dir=new V()
 let meter=0
 const material=new T.ShaderMaterial({
  transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  depthTest:false,depthWrite:false,
  uniforms:{disc:{value:patch},source:{value:source},aspect:{value:1},sampleRadius:{value:0},
   solarTime:weather.weatherTime,adaptation:{value:0},frameScale:{value:1}},
  vertexShader:`
   uniform sampler2D disc;
   uniform float aspect,sampleRadius,frameScale;
   varying vec2 point;
   varying float visibility;
   void main(){
    point=position.xy*.5*vec2(aspect,1.)*frameScale;
    gl_Position=vec4(position.xy,0.,1.);
    visibility=0.;
    // A disc of taps rather than one bright pixel peeking through a tree.
    for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
     if(i*i+j*j>5)continue;
     vec3 c=texture2D(disc,.5+vec2(float(i),float(j))*sampleRadius).rgb;
     visibility+=smoothstep(.79,.985,min(c.r,c.g*1.024))/21.;
    }
   }`,
  fragmentShader:solarOptics+`
   varying vec2 point;
   varying float visibility;
   uniform vec3 source;
   uniform float adaptation;
   void main(){
    vec3 light=vec3(0.);
    if(source.z*visibility>.001){
     light=goldenFlare(point,source.xy,visibility)*source.z*pow(visibility,.74);
    }
    gl_FragColor=vec4(light,adaptation*(.25+.75*visibility));
   }`
 })
 const overlay=new T.Mesh(new T.PlaneGeometry(2,2),material)
 overlay.frustumCulled=false
 return (dt,capture)=>{
  if(weather.dusk.value<.01||mode===1||R.getRenderTarget()){meter=0;return}
  const light=weather.lightDir.value
  const facing=C.getWorldDirection(dir).dot(light)
  source.copy(light).multiplyScalar(10000).add(C.position).project(C)
  const edge=facing>.35?max(abs(source.x),abs(source.y)):2
  const gain=weather.dusk.value*(1-smooth(.76,.99,edge))
  meter=adaptSun(meter,gain*smooth(.79,1,facing),dt)
  if(gain<=0&&meter<.006)return
  R.getDrawingBufferSize(size)
  if(min(size.x,size.y)<32)return
  const u=material.uniforms
  if(gain>0){
   corner.set(Math.round((1+source.x)*size.x*.5)-16,Math.round((1+source.y)*size.y*.5)-16)
   corner.clampScalar(0,Infinity)
   corner.x=min(corner.x,size.x-32);corner.y=min(corner.y,size.y-32)
   R.copyFramebufferToTexture(corner,patch)
   u.sampleRadius.value=min(7,max(.5,size.y*C.projectionMatrix.elements[5]*.0045))/32
  }
  const scale=capture&&binoculars?$('scopeFrame').getBoundingClientRect().height/innerHeight:1
  u.aspect.value=C.aspect
  u.frameScale.value=scale
  u.adaptation.value=.081*meter
  source.set(source.x*C.aspect*.5*scale,source.y*.5*scale,gain*(binoculars ? .94 : .69))
  const clear=R.autoClear
  R.autoClear=false
  try{R.render(overlay,C)}finally{R.autoClear=clear}
 }
}
const drawSunFlare=R?makeSunFlare():null

let optics
function photoPass(){
 if(optics)return optics
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),colorSpace:T.SRGBColorSpace})
 const lens=new T.ShaderMaterial({
  depthTest:false,depthWrite:false,
  uniforms:{picture:{value:target.texture},depthMap:{value:target.depthTexture},
   planes:{value:new T.Vector2(C.near,C.far)},limit:{value:0},waterFocus:{value:0},
   radius:{value:0},pixel:{value:new T.Vector2()},cropScale:{value:new T.Vector2()},
   solarTime:weather.weatherTime,sunset:weather.dusk,sunImage:{value:new T.Vector3()},aspect:{value:1},
   exposure:{value:1},air:{value:0},protectAlpha:{value:false},strength:{value:0}},
  vertexShader:`varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:solarOptics+`varying vec2 coord;
   uniform sampler2D picture;
   uniform highp sampler2D depthMap;
   uniform bool protectAlpha;
   uniform float limit,radius,strength,waterFocus,exposure,air;
   uniform vec2 planes,pixel,cropScale;
   uniform float sunset,aspect;
   uniform vec3 sunImage;
   // Work in frame-height units, so framing and export share the same optics.
   vec3 eveningLight(vec3 rgb,vec2 delta,float farMask){
    float luma=dot(rgb,vec3(.2126,.7152,.0722));
    float amber=smoothstep(.07,.65,luma);
    vec3 grade=mix(vec3(.97,1.01,1.06),vec3(1.105,1.019,.935),amber);
    rgb*=grade;
    float back=sunImage.z;
    if(back<.001)return rgb;
    vec2 axis=vec2(aspect,1.);
    vec2 source=sunImage.xy;
    vec2 ray=(source-coord)*cropScale*axis;
    vec2 stepUV=ray/(length(ray)+.0001)/axis/cropScale*.003;
    // Pick out only edges bordering a brighter, more distant surface.
    float nearZ=texture2D(depthMap,coord).r;
    float edgeZ=texture2D(depthMap,coord+stepUV).r;
    float edge=smoothstep(.00008,.003,edgeZ-nearZ)*(1.-farMask);
    float bright=dot(texture2D(picture,coord+stepUV).rgb,vec3(.3,.6,.1));
    vec3 honey=vec3(1.,.55,.21);
    rgb+=honey*edge*back*.36*max(0.,bright-luma);
    vec2 offset=(source-.5)*cropScale;
    float margin=max(abs(offset.x),abs(offset.y));
    if(margin<.5){
     // Fade the optical veil when terrain, a mast or a cloud covers the sun.
     float visible=0.;
     for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 tap=source+vec2(float(i),float(j))*.005/axis/cropScale;
      vec3 sunlight=texture2D(picture,tap).rgb;
      visible+=smoothstep(.54,.92,min(sunlight.r,sunlight.g*1.2))*
       smoothstep(.99995,.999999,texture2D(depthMap,tap).r)/9.;
     }
     visible*=1.-smoothstep(.39,.5,margin);
     rgb+=pow(visible,.74)*back*goldenFlare(delta*axis,offset*axis,visible)*max(vec3(0.),1.-rgb);
    }
    return rgb;
   }
   float background(vec2 p){
    highp float z=texture2D(depthMap,p).r;
    highp float distanceToEye=planes.x/(1.-z+z*(planes.x/planes.y));
    if(protectAlpha){
     float coverage=texture2D(picture,p).a;
     if(coverage>0.&&coverage<1.)return 0.;
    }
    // A whole kayak can fit inside the normal focus margin. Give the
    // surface a narrower focus band without touching paddles or passengers.
    if(waterFocus>0. && texture2D(picture,p).a<.5){
     return smoothstep(radius*.15,radius*.93,abs(distanceToEye-waterFocus));
    }
    return smoothstep(limit,limit+radius*1.8,distanceToEye);
   }
   void main(){
    vec3 color=texture2D(picture,coord).rgb;
    // The journal downsamples the colour buffer with bilinear filtering.
    // Protect the entire colour footprint, including thin rigging and blades
    // that touch only one of the four samples beside a background pixel.
    float blur=0.;
    if(strength>0.){
     vec2 cell=(floor(coord/pixel-.5)+.5)*pixel;
     float mask=min(background(cell),background(cell+pixel));
     mask=min(mask,min(background(cell+vec2(pixel.x,0.)),background(cell+vec2(0.,pixel.y))));
     blur=mask*strength*clamp(1./(pixel.y*cropScale.y*1200.),.48,1.);
    }
    if(blur>.08){
     vec3 sum=color;
     float weight=1.;
     vec2 v=vec2(1.,0.);
     for(int i=1;i<=16;i++){
      v=mat2(-.737,.675,-.675,-.737)*v;
      vec2 p=coord+pixel*v*sqrt(float(i))*blur*2.06;
      float keep=smoothstep(.0,.28,background(p));
      sum+=texture2D(picture,p).rgb*keep;
      weight+=keep;
     }
     color=sum/weight;
    }
    vec2 delta=clamp((coord-.5)*cropScale,-.5,.5);
    // Keep highlights on water and fur, easing only the distant backdrop.
    float farMask=background(coord);
    color=mix(color,vec3(.33,.43,.53),farMask*air);
    if(sunset>0.)color=mix(color,eveningLight(color,delta,farMask),sunset);
    color*=exposure*(1.-.21*dot(delta,delta));
    color/=1.+.11*max(vec3(.0),color-.74);
    color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,1.045);
    gl_FragColor=vec4(max(color,vec3(0.)),1.);
    #include <colorspace_fragment>
   }`
 })
 const print=new T.Mesh(new T.PlaneGeometry(2,2),lens)
 // Rain is in front of the lens blur. Test against scene depth so drops
 // behind the subject stay hidden, even when saving at a different size.
 const rainSize=new T.Vector2(),rainFrame={value:0}
 const drops=new T.Mesh(rainField.geometry,new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,defines:{PHOTO_RAIN:1},
  uniforms:{...weather,rainFrame,depthMap:lens.uniforms.depthMap,outputSize:{value:rainSize}},
  vertexShader:rainField.material.vertexShader,
  fragmentShader:rainField.material.fragmentShader
 }))
 drops.frustumCulled=false
 print.add(drops)
 print.frustumCulled=false
 return optics={target,lens,print,rainSize,rainFrame,drops}
}
function createPhotoLens({item,frame,restore,sprays}){
 let meter
 const focus=frame.eye.distanceTo(frame.aim)
 const fill=ambient.color.clone(),strength=ambient.intensity
 restore.push(()=>{ambient.color.copy(fill);ambient.intensity=strength})
 const portraitFill=fill.clone().lerp(new T.Color(0xfffbf5),.63-.39*weather.night.value)
 const backlit=max(0,frame.aim.clone().sub(frame.eye).normalize().dot(weather.lightDir.value))
 const fillBoost=(pod.includes(item.actor)||item.actor.heads||item.actor.paws)?.24:.08
 const portraitStrength=max(1.86-.61*weather.night.value,strength*1.17)+fillBoost*backlit**4
 // Depth textures measure distance along the optical axis. Keep the whole
 // animated subject (including companions) in front of the blur transition.
 const actor=item.actor,group=actor===frenzy||pod.includes(actor)
 // The photo target uses alpha 0 for water and 1 for solid scenery.
 // Composite translucent subject details toward half alpha, retaining
 // their normal RGB blend. Smoke and rotor discs have no depth of their own.
 const overlays=new Set()
 const root=actor.photoGroup||actor.body||actor.mesh
 function protectOverlay(o){
  const m=o.material
  if(!m?.transparent||m.depthWrite||overlays.has(m)||m.premultipliedAlpha||
     (m.blending!==T.NormalBlending&&m.blending!==T.AdditiveBlending))return
  overlays.add(m)
  const saved={}
  for(const key of ['blending','blendSrc','blendDst','blendSrcAlpha','blendDstAlpha','blendAlpha'])saved[key]=m[key]
  restore.push(()=>Object.assign(m,saved))
  m.blendSrc=T.SrcAlphaFactor
  m.blendDst=m.blending===T.AdditiveBlending?T.OneFactor:T.OneMinusSrcAlphaFactor
  m.blendSrcAlpha=T.ConstantAlphaFactor
  m.blendDstAlpha=T.OneMinusSrcAlphaFactor
  m.blendAlpha=.5
  m.blending=T.CustomBlending
 }
 root?.traverse(protectOverlay)
 if(group)for(const member of pod)if(member.body!==root)member.body.traverse(protectOverlay)
 const bounds=new T.Box3(),viewModel=new T.Matrix4()
 let farEdge
 function includeMesh(mesh){
  if(!mesh.geometry)return
  const shape=mesh.isInstancedMesh?mesh:mesh.geometry
  if(!shape.boundingBox)shape.computeBoundingBox()
  viewModel.multiplyMatrices(C.matrixWorldInverse,mesh.matrixWorld)
  bounds.copy(shape.boundingBox).applyMatrix4(viewModel)
  farEdge=max(farEdge,-bounds.min.z)
 }
 function subjectLimit(){
  const m=C.matrixWorldInverse.elements,p=frame.aim
  farEdge=-(m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14])+max(item.r,focus*.055)
  root?.traverseVisible(includeMesh)
  if(group)for(const member of pod){
   if(member.body!==root&&!member.dove)member.body.traverseVisible(includeMesh)
  }
  if(item.racers)for(const racer of item.racers)racer.body.traverseVisible(includeMesh)
  actor.swimmers?.body.traverseVisible(includeMesh)
  return farEdge+max(2,item.r*.12)
 }
 const {target,lens,print,rainSize,rainFrame,drops}=photoPass()
 lens.uniforms.radius.value=max(item.r,focus*.055)
 lens.uniforms.protectAlpha.value=overlays.size>0
 return {
  light(blend){
   ambient.color.lerpColors(fill,portraitFill,blend)
   ambient.intensity=strength+(portraitStrength-strength)*blend
  },
  render(saving,dt=0){
   const size=saving?(handheld?1800:2100):0
   const w=size||R.domElement.width,h=saving?Math.round(size/printAspect()):R.domElement.height
   const rect=crop.getBoundingClientRect()
   target.setSize(w,h)
   const scale=saving?size/600:max(.72,w*rect.width/innerWidth/600)
   for(const {size,factor} of sprays)size.value=scale*factor
   // Keep the subject out of the last few depth bins on mobile, where
   // distant sails and rotor blades can otherwise round to sky depth.
   // Use the same projection for the live frame and the saved exposure.
   C.near=max(.5,min(48,focus*.06))
   C.updateProjectionMatrix()
   lens.uniforms.planes.value.set(C.near,C.far)
   lens.uniforms.pixel.value.set(1/w,1/h)
   lens.uniforms.cropScale.value.set(saving?1:innerWidth/rect.width,saving?1:innerHeight/rect.height)
   drops.visible=weather.rainfall.value>.01
   if(drops.visible){
    R.getDrawingBufferSize(rainSize)
    rainFrame.value=2/(C.projectionMatrix.elements[5]*lens.uniforms.cropScale.value.y)
   }
   // The live finder is a crop. Match its angular detail to the saved frame.
   const finderScale=sky.material.uniforms.finderScale
   finderScale.value=lens.uniforms.cropScale.value.y
   try{renderScene(0,saving,target,dt)}finally{finderScale.value=1}
   const enabled=depthMode.getAttribute('aria-pressed')==='true'
   lens.uniforms.strength.value=enabled?1-.65*smooth(21,92,item.r):0
   const sunlight=max(0,C.getWorldDirection(new V()).dot(weather.lightDir.value))
   if(weather.dusk.value>0){
    const sunUV=lens.uniforms.sunImage.value
    if(sunlight>.5){
     sunUV.copy(weather.lightDir.value).multiplyScalar(10000).add(C.position).project(C)
     sunUV.set(.5+.5*sunUV.x,.5+.5*sunUV.y,smooth(.5,.97,sunlight))
    }else sunUV.set(.5,.5,0)
    lens.uniforms.aspect.value=saving?w/h:rect.width/rect.height
   }
   const day=(1-weather.night.value)*(1-weather.rainfall.value)
   meter=adaptSun(meter,day*sunlight**16,saving?0:dt)
   lens.uniforms.exposure.value=1.036-.19*meter
   const tele=smooth(1,3,photoOrbit.zoom)
   lens.uniforms.air.value=day*(1-weather.mistLevel.value)*(.011+.025*tele)
   lens.uniforms.strength.value*=1+.22*tele
   lens.uniforms.limit.value=subjectLimit()
   lens.uniforms.waterFocus.value=0
   if(enabled){
    const m=C.matrixWorldInverse.elements,p=frame.aim
    lens.uniforms.waterFocus.value=(actor.kind==='Kayak'||actor.kind==='Paddleboarders')?-(m[2]*p.x+m[10]*p.z+m[14]):0
   }
   R.render(print,C)
  },
  dispose(){target.setSize(1,1)}
 }
}
function takePhoto(item,frame){
 const {name}=item,{aim,eye,fov}=frame
 let moments=[]
 const ratio=R.getPixelRatio()
 let original=boat.visible,src
 try{
  C.position.copy(eye)
  C.lookAt(aim);C.aspect=printAspect();C.near=.5;C.fov=2*Math.atan(Math.tan(fov*rad/2)*1.5/C.aspect)/rad
  C.updateProjectionMatrix()
  boat.visible=false
  const width=C.aspect>2?2000:1500
  R.setDrawingBufferSize(width,width/C.aspect,1)
  photoOrbit.lens.render(true)
  src=R.domElement.toDataURL('image/jpeg',.96)
  // Evaluate before the viewfinder restores its camera or advances time.
  try{moments=photographMoments(item)}catch(e){console.warn('Moment check skipped',e)}
 }finally{
  boat.visible=original
  if(!src)finishExposure()
 }
 // Keep the live lens, pose and framing for a follow-up. Only leaving
 // the photo session should restore the sailing camera and subject.
 photoOrbit.saved=photoOrbit.reviewing=true
 lensPointers.clear()
 if(logbook.voyage.active)logbook.voyage.camera(false)
 R.setDrawingBufferSize(innerWidth,innerHeight,ratio)
 C.aspect=innerWidth/innerHeight
 advancePhotoOrbit(0)
 if(species.includes(name))record(name)
 if(name==='Fishing bear')record('Black bears')
 if(name==='Whale & calf'||item.actor.net)record('Whale')
 if(item.actor.species)record(item.actor.species)
 let itemData={id:Date.now(),src,name,moments,location:[x,z],place:inbound?sailing.name+' → Swartz Bay':sailing.name,scene:document.querySelector('[data-scene='+sceneKey+']').textContent.trim()}
 if(item.actor===trouble)itemData.collectible='Vessel in distress'
 beginMotion(photoOrbit,itemData)
 logbook.photos.unshift(itemData)
 voyageEvent('photo-taken',{subject:name})
 voyageShelf.save()
 showPrint(itemData,true)
 return itemData
}
viewport.onclick=e=>{
 if(dragged||!R||!controlsLive()||collision)return
 if(scopeArmed)return aimScope(e.clientX,e.clientY)
 if(intro>.01)return
 let chosen=null,best=Infinity
 function pick(item,aim,r){
  let p=aim.clone().project(C)
  if(abs(p.z)>1||abs(p.x)>1.05||abs(p.y)>1.05)return
  let d=Math.hypot((1+p.x)*innerWidth/2-e.clientX,(1-p.y)*innerHeight/2-e.clientY)
  let size=r*innerHeight/(2*Math.tan(C.fov*rad/2)*C.position.distanceTo(aim))
  if(d<max(23,min(100,size))&&d<best){chosen=item;best=d}
 }
 for(const item of subjects()){
  pick(item,item.aim,item.r)
  if(item.actor===frenzy)for(const member of pod){
   if(member.circling&&!member.dove&&member.body.visible&&inSight(member))
    pick(item,member.body.position,member.length)
  }
 }
 if(boat.visible){
  let tapped=null,nearest=min(best,21)
  for(const guest of deckGuests){
   // Test along the body so the face is tappable even when zoomed in.
   const u=guest.x+(guest===walker?stroll.value.x:0)
   for(const fraction of [.26,.48,.69,.89]){
    const p=new V(u,41+guest.height*fraction,guest.z).applyMatrix4(boat.matrixWorld).project(C)
    const d=Math.hypot((1+p.x)*innerWidth/2-e.clientX,(1-p.y)*innerHeight/2-e.clientY)
    if(abs(p.z)<=1&&d<nearest){tapped=guest;nearest=d}
   }
  }
  if(tapped){
   const eye=boat.worldToLocal(C.position.clone())
   greeting.value.set(tapped.x,tapped.z,Math.atan2(eye.x-tapped.x-(tapped===walker?stroll.value.x:0),eye.z-tapped.z))
   waveUntil=t+2.8
   return
  }
 }
 expose(chosen)
}

// Animal animations, dive tests and the photo log use water-relative Y.
// Add surface elevation only while drawing, including the reflection pass.
const floatingPos=[],floatingY=[],floatingTilt=[]
function floatForRender(object,absolute=false){
 if(!object?.visible)return
 const p=object.position,c=seaUniforms.seaCentre.value
 const fade=1-smooth(520,1350,Math.hypot(p.x-c.x,p.z-c.y))
 floatingPos.push(p);floatingY.push(p.y)
 if(absolute)p.y*=fade
 else p.y+=fade*seaLevel(p.x,p.z,water.material.uniforms.t.value)
}
function placeFloaters(){
 for(const entry of pod)floatForRender(entry.body)
 if(bubbleNet)floatForRender(bubbleNet.group)
 for(const scene of coastScenes)if(scene.paws||scene.swimmingPair||scene.discovery)floatForRender(scene.body)
 for(const ship of traffic){
  if(!ship.body.visible)continue
  if(photoOrbit)floatCraft(ship,water.material.uniforms.t.value)
  const {position:p,rotation:r}=ship.body,centre=seaUniforms.seaCentre.value
  const fade=1-smooth(520,1350,Math.hypot(p.x-centre.x,p.z-centre.y))
  if(fade<1){
   floatingTilt.push(r,r.x,r.z)
   r.x*=fade;r.z*=fade
   floatForRender(ship.body,true)
  }
  if(ship.swimmers)floatForRender(ship.swimmers.body)
 }
 for(const marker of markers)if(marker.dipAt===undefined)floatForRender(marker.buoy,true)
}
function resetFloaters(){
 for(let i=0;i<floatingPos.length;i++)floatingPos[i].y=floatingY[i]
 for(let i=0;i<floatingTilt.length;i+=3){
  const r=floatingTilt[i]
  r.x=floatingTilt[i+1];r.z=floatingTilt[i+2]
 }
 floatingTilt.length=floatingPos.length=floatingY.length=0
}
function renderScene(dt=0,shooting=false,target=null,ambientDt=dt){
 if(graphicsLost)return
 if(!R){overhead();if(harbourLoading)revealHarbour();return}
 let dx=sin(yaw),dz=-cos(yaw)
 const clock=t+ambientOffset+(photoOrbit?.motion||0)+(flareCamera?.time||0)
 function animateCrew(body,crew){
  if(!crew?.visible)return
  const distance=body.position.distanceToSquared(boat.position)
  if(distance>1600**2&&!photoOrbit&&!flareCamera?.active)return
  const bearing=Math.atan2(body.position.x-boat.position.x,body.position.z-boat.position.z)-body.rotation.y
  crew.userData.pose(clock,body.rotation.z,body.rotation.x,distance<780**2?clock-ambientOffset-lastReply:10,bearing)
 }
 if(trouble.body.visible)animateCrew(trouble.body,trouble.body.getObjectByName('Crew'))
 for(const ship of traffic)if(ship.body.visible){
  animateCrew(ship.body,ship.crew)
  if(ship.swimmers)ship.body.userData.party(clock)
  if(ship.body.userData.lounge&&(photoOrbit||ship.body.position.distanceToSquared(boat.position)<2200**2))ship.body.userData.lounge(clock)
  ship.body.userData.haul?.(clock)
  if(ship.body.userData.scanner)ship.body.userData.scanner.rotation.y=clock*1.75
 }
 const waterTime=weather.weatherTime.value
 for(const entry of pod)waterline(entry,entry.body,entry.kind,entry.body.rotation.y,waterTime)
 for(const scene of coastScenes){
  const body=scene.body
  if(scene.paws||scene.discovery)waterline(scene,body,'Sea otter',body.rotation.y,waterTime)
  if(scene.swimmingPair)for(const member of scene.swimmingPair)
   waterline(member,member.object,scene.kind,body.rotation.y,waterTime)
 }
 syncSeaLife(water.material.uniforms)
 water.material.uniforms.hullPose.value.set(boat.position.x,boat.position.z,cos(boat.rotation.y),-sin(boat.rotation.y))
 let k=mode===2?2.2:1
 if(!shooting&&!photoOrbit&&!binoculars){
 C.fov=mode===3?65:49+(mode===0?abs(wildlifeShoulder)*.105:0);C.near=mode===3?.3:mode===1?60:12;C.updateProjectionMatrix()
 if(mode===3){
  C.position.set(0,52.65,-72).applyQuaternion(boat.quaternion).add(boat.position)
  C.quaternion.copy(boat.quaternion);C.rotateX(-.055)
 }else if(mode===1){C.position.set(x,3100,z+1);C.lookAt(x,0,z)}
 else{
  let portrait=1-smooth(.42,1,C.aspect)
  let side=mode===0?108-76*portrait+wildlifeShoulder*portrait:0,range=mode===0?380+42*portrait:550
  let reveal=mode===0?smooth(0,1,intro):0
  const dockAngle=(143+portrait*14)*rad
  let back=range*k+(990-range+portrait*440)*reveal
  let focus=(mode===0?137:275)*k*(1-reveal)-reveal*322
  let height=(mode===0?173+40*weather.night.value:255)*k
  // Ease across the ±180° seam. Increase the broadside viewing distance
  // for portrait screens so the bow and stern both fit at normal zoom.
  let ease=1-Math.exp(-dt*18)
  angleView=angleDiff(angleView+angleDiff(orbit-angleView)*ease)
  pitchView+=(elevation-pitchView)*ease
  zoomView+=(zoom-zoomView)*ease
  // Unwind the terminal orbit along the shorter arc as the ferry leaves.
  const pan=angleView+(departureView?.angle??0)*reveal
  const tilt=pitchView+(departureView?.pitch??0)*reveal
  const scale=zoomView+((departureView?.zoom??1)-1)*reveal
  let broad=abs(sin(pan)),turned=smooth(0,.87,abs(pan))
  let manual=max(turned,smooth(0,.6,abs(scale-1)),smooth(0,.32,abs(tilt)))
  let distance=max(back,broad*285/(2*Math.tan(C.fov*rad/2)*C.aspect))
  const bearing=angleDiff((departureView?.angle??0)-dockAngle)
  let az=yaw+bearing*reveal+angleView,radius=distance/scale
  let sideAz=yaw+pan
  side*=1-manual
  let eye=30+(height-30+(distance-back)*.16+(660-height)*reveal)/scale
  // Rotate around the ferry at constant range, from the water to above the mast.
  const arm=Math.hypot(radius,eye-30)
  const pitch=min(79*rad,max(Math.asin(-18/arm),Math.atan2(eye-30,radius)+tilt))
  radius=arm*cos(pitch);eye=30+arm*sin(pitch)
  C.position.set(x-sin(az)*radius+cos(sideAz)*side,eye,z+cos(az)*radius+sin(sideAz)*side)
  // Lift the orbit over the ramp hardware when it lies between hull and eye.
  for(const {point:[a,b],axis} of terminals){
   const u=a-171*sin(axis)-x,v=b+171*cos(axis)-z
   const cx=C.position.x-x,cz=C.position.z-z
   const f=(u*cx+v*cz)/(cx*cx+cz*cz)
   if(f<=0||f>=1.3)continue
   const weight=(1-smooth(40,125,Math.hypot(u-f*cx,v-f*cz)))*(1-smooth(1,1.3,f))
   C.position.y+=weight*max(0,36+28/max(.16,f)-C.position.y)
  }
  let aim=(1-reveal)*k*(22+26*weather.dusk.value+38*weather.night.value)
  aim+=(31+25/scale-aim)*manual
  C.lookAt(x+dx*focus*(1-manual),aim,z+dz*focus*(1-manual))
  // Follow a fraction of the deck movement, keeping the horizon readable.
  if(stormMotion>0&&!reduceMotion.matches&&!secured&&!collision){
   const follow=(1-manual)*stormMotion*.46
   C.translateY(boat.position.y*.54*follow)
   C.rotateX(boat.rotation.x*.24*follow)
   C.rotateZ((boat.rotation.z-heel)*.15*follow)
  }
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
 if(collision&&mode!==1&&collision.strength&&!reduceMotion.matches){
  const {age,strength,side,fore,cx,cz,eye,view}=collision
  const blend=smooth(.025,1.18,age)
  const focus=new V(x+(cx-x)*.45,33,z+(cz-z)*.45)
  const bearing=Math.atan2(x-eye.x,eye.z-z)
  const direction=abs(side)>8?-Math.sign(side):(sin(bearing-yaw)<0?-1:1)
  const arc=bearing+direction*cos(bearing-yaw)*.74*blend
  const radius=max(320,270/C.aspect**.55)
  C.position.set(focus.x-sin(arc)*radius,215+48*strength,focus.z+cos(arc)*radius).lerp(eye,1-blend)
  protectCamera(C.position,collision,dt)
  C.lookAt(focus);C.quaternion.slerp(view,1-blend)
  const jolt=strength*Math.exp(-age*5.8)
  C.rotateZ(.047*(side/33)*jolt*sin(age*22))
  C.rotateX(.038*(fore/115)*jolt*sin(age*25))
  C.translateZ(-11*jolt*sin(age*18))
 }
 }
 if(opening&&!shooting){
  let portrait=1-smooth(.43,1.4,C.aspect)
  let [a,b]=bayPoint(545+portrait*235,-490-portrait*185)
  let [u,v]=bayPoint(-35,100)
  C.position.set(a,225+portrait*74,b)
  C.lookAt(u,24,v)
  C.fov=43+portrait*12
  if(compactLandscape.matches){
   C.rotateOnWorldAxis(C.up,.53)
   C.fov=37
  }
  C.updateProjectionMatrix()
 }
 if(secured&&!shooting){
  berth.visible=false
  if(!arrivalView)arrivalView={position:C.position.clone(),rotation:C.quaternion.clone(),fov:C.fov,elapsed:reduceMotion.matches?5:0}
  const start=arrivalView
  start.elapsed+=dt
  if(!$('landfall').hidden&&start.elapsed>=5)revealReport()
  arrivalGuests.value=mission&&!reduceMotion.matches?min(start.elapsed,5):0
  if(mission&&!logbook.practice)arrivalOrbit(start)
  else{
   const blend=smooth(0,1.35,start.elapsed),a=(mission?arrival:yaw)+.68
   const reach=410+180*(1-smooth(.45,1.1,C.aspect))
   C.position.set(x-reach*sin(a),reach*.41,z+reach*cos(a)).lerp(start.position,1-blend)
   C.lookAt(x,40,z)
   C.quaternion.slerp(start.rotation,1-blend)
   C.fov=start.fov+(48-start.fov)*blend;C.updateProjectionMatrix()
  }
 }
 if(!shooting&&mission&&leg===goal){
  if(!dockStaff){
   dockStaff=crewRig([[-30,14.65,-146,.25,navy,0xff7625,0xbf8057,yellow,'watch'],
    [30,14.65,-140,-.25,navy,0xff9921,0x915634,white,'strap']])
   S.add(dockStaff)
  }
  dockStaff.position.set(berth.position.x,0,berth.position.z);dockStaff.rotation.y=-arrival
  dockStaff.visible=berthFrame(x,z).distance<700
  if(dockStaff.visible)dockStaff.userData.pose(clock,0,0,secured?(arrivalView?.elapsed??5):10)
 }else if(dockStaff)dockStaff.visible=false
 if(!opening&&!shooting&&!photoOrbit&&!binoculars&&(mode===0||mode===2)){
  const range=C.position.distanceTo(cameraPivot.set(x,42,z))
  C.getWorldDirection(cameraAim).multiplyScalar(range).add(C.position)
  if(protectCamera(C.position,orbitGuard,dt)){
   cameraAim.lerp(cameraPivot.set(x,38,z),1-orbitGuard.fraction)
   C.lookAt(cameraAim)
  }
 }
 if(coaching?.name==='buoyView')buoyPan(dt)
 if(flareCamera?.active)flareCamera.view()
 // Ease birds out only in the immediate camera near field.
 for(let b of birds)if(b.body.visible){
  let k=shooting||photoOrbit?.ready?1:smooth(12,72,b.body.position.distanceTo(C.position))
  b.body.scale.setScalar((opening?1.06:b.eagle?1.65:.85)*(.35+.65*k))
  for(let material of b.materials)material.opacity=globalThis.voyageHighlights?.active||photoOrbit?.ready&&photoOrbit.item.actor===b?1:smooth(0,1.6,t-b.born)*(1-smooth(2550,3450,Math.hypot(b.a-x,b.c-z)))*k
 }
 const foreground=1-(photoOrbit?.seaBlend||0)
 movingAir.children[0].material.uniforms.foreground.value=foreground
 movingAir.visible=mode!==1&&weather.rainfall.value+weather.mistLevel.value*foreground>.005
 movingAir.position.set(C.position.x,0,C.position.z)
 trimScenery()
 updateShoals()
 // Carry the fine grid along the photo pan for distant wildlife portraits.
 if(weather.dusk.value>.001)coastSun.update(R,C.position,weather.lightDir.value)
 const centre=seaUniforms.seaCentre.value.set(C.position.x,C.position.z)
 if(photoOrbit){
  const {frame,seaBlend}=photoOrbit
  centre.x+=(frame.aim.x-centre.x)*(seaBlend||0)
  centre.y+=(frame.aim.z-centre.y)*(seaBlend||0)
 }
 water.position.set(centre.x,0,centre.y)
 markBows(centre)
 water.material.uniforms.lensPower.value=photoOrbit?smooth(0,1,photoOrbit.seaBlend||0)*(.44+.56*smooth(.6,2.2,photoOrbit.zoom)):0
 seaUniforms.seaTime.value=water.material.uniforms.t.value+ambientOffset
 if(coaching)foam.material.uniforms.clock.value=t+ambientOffset
 seaUniforms.harbourLight.value=opening&&!shooting?1:0
 updatePorches()
 seaUniforms.seaGain.value=swellGain()
 updateBuoys()
 updateWaterGuides(!(binoculars||shooting||opening||photoOrbit||secured||flareCamera?.active||globalThis.voyageHighlights?.active))
 if(binoculars||shooting||opening||photoOrbit||secured||flareCamera?.active){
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
  weather.rainTravel.value.x+=dropVelocity.x*ambientDt
  weather.rainTravel.value.y+=min(-.42,dropVelocity.y)*ambientDt
 }
 // Only submit individual vehicles and animated people at distances
 // where they resolve. Telephoto shots always get the complete ship.
 for(const body of fleetModels){
  if(!body.visible)continue
  const pos=body.parent===S?body.position:body.parent.position
  const close=photoOrbit?.item.actor.body===body||C.position.distanceToSquared(pos)<2400**2
  for(const part of body.children)if(part.name==='Promenade'||part.name==='Lounge passengers'||part.name.startsWith('Vehicle deck'))part.visible=close
 }
 if(boat.visible)retriever(dt,weather.rainfall.value,stroll.value.w)
 // The viewfinder freezes navigation, but cloth still gets real frame time.
 // Saving a photo passes zero for both deltas to preserve the preview pose.
 clothClock.value+=ambientDt
 if(boat.visible)sweepRadar()
 flyEnsign(boat,speed,ambientDt)
 for(const ferry of mooredFerries)flyEnsign(ferry,0,ambientDt)
 for(const ship of traffic)if((ship.kind==='Ferry'||ship===patrolShip)&&ship.body.visible)flyEnsign(ship.body,ship.pace/metresPerKnotSecond,ambientDt)
 bronze.uniforms.wash.value=min(1,abs(speed)/17)
 screws[0].rotation.z+=dt*(power*6+speed*.063)
 screws[1].rotation.z=-screws[0].rotation.z
 for(const ferry of mooredFerries){
  const berth=ferry.parent
  const spec=ferry.userData.ferry
  rideSea(ferry,-berth.rotation.y,spec.length*.7,spec.width*.74,water.material.uniforms.t.value,.58,0,berth.position)
  ferry.rotation.y=0
 }
 placeFloaters()
 deckShadows()
 lightBow();lightShips()
 exhaust.update(dt,shooting||photoOrbit?.ready)
 drive.visible=false
 mirror.copy(C)
 mirror.layers.disable(1)
 mirror.position.y*=-1
 let flip=new T.Matrix4().makeScale(1,-1,1)
 mirror.quaternion.setFromRotationMatrix(flip.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(C.quaternion)).multiply(flip))
 const reflectScale=(photoOrbit?.ready?.68:.45)+enhanced.value*(handheld?.04:.12)
 reflection.setSize(shooting?900:Math.ceil(innerWidth*reflectScale*sailingScale),shooting?Math.round(900/C.aspect):Math.ceil(innerHeight*reflectScale*sailingScale))
 rainField.visible=false
 water.visible=foam.visible=false
 // Reflect only the exposed skin. Clip at each animal’s own wave
 // height so a diving animal never appears as a second inverted body.
 for(const entry of pod){
  const o=entry.body
  entry.visible=o.visible
  if(!o.visible)continue
  const {x:u,z:v}=o.position
  const level=seaLevel(u,v,water.material.uniforms.t.value)*(1-smooth(520,1350,Math.hypot(u-centre.x,v-centre.y)))
  if(o.userData.mirrorLine&&o.position.y>level-14)o.userData.mirrorLine.value=level
  else o.visible=false
 }
 for(const {body} of coastScenes){
  if(body.visible&&body.userData.mirrorLine)body.userData.mirrorLine.value=body.position.y
 }
 for(const scene of coastScenes)if(scene.swimmingPair){
  scene.reflected=scene.body.visible;scene.body.visible=false
 }
 for(let marker of markers){
  marker.reflectHidden=marker.buoy.visible&&marker.buoy.position.y< -3
  if(marker.reflectHidden)marker.buoy.visible=false
 }
 R.setRenderTarget(reflection);R.render(S,mirror);R.setRenderTarget(null)
 for(let marker of markers)if(marker.reflectHidden)marker.buoy.visible=true
 for(const {body,visible} of pod){
  body.visible=visible
  if(body.userData.mirrorLine)body.userData.mirrorLine.value=-1e5
 }
 for(const scene of coastScenes){
  if(scene.body.userData.mirrorLine)scene.body.userData.mirrorLine.value=-1e5
  if(scene.swimmingPair)scene.body.visible=scene.reflected
 }
 rainField.visible=!target&&weather.rainfall.value>.01
 drive.visible=(!binoculars||!!binoculars.selfie)&&mode===0&&intro<.6
 water.visible=true;foam.visible=!binoculars||!!binoculars.selfie
 if(target){
  water.material.uniforms.photoTarget.value=true
  try{R.setRenderTarget(target);R.render(S,C)}
  finally{R.setRenderTarget(null);water.material.uniforms.photoTarget.value=false}
 }else{R.render(S,C);drawSunFlare(ambientDt,shooting)}
 resetFloaters()
 if(opening&&harbourLoading)revealHarbour()
 if(collision||binoculars||shooting||opening||photoOrbit||secured||flareCamera?.active)return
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
$('welcomeLink').onclick=()=>$('welcomeGuide').showModal()
$('newGame').onclick=()=>showMenu(routeScreen)
// Browsers that block autoplay resume the same context on the first gesture.
if(opening)unlockSound()
onresize=()=>{
 resize()
 if(!tick)return
 if(coaching)positionCoach()
 if(binoculars&&!scopeView.hidden)drawScope()
 else if(photoOrbit?.ready&&!photoOrbit.reviewing)advancePhotoOrbit(0)
 else renderScene()
}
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
