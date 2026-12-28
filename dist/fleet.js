// Fictional Gulf Islands fleet. Half dimensions are shared with the traffic
// forecast and berth obstacles. Local -Z is the bow, +Y is up.
const ferryTypes={
 island:{name:'Pender Star',length:81,width:25,wing:20,bridgeY:46,bridgeZ:0,mastY:65,pitch:1.21},
 classic:{name:'Queen of Haro',length:106,width:28,wing:21,bridgeY:55,bridgeZ:-58,mastY:77,pitch:1.06},
 salish:{name:'Salish Dawn',length:113,width:31,wing:24,bridgeY:59,bridgeZ:-60,mastY:81,pitch:.96},
 spirit:{name:'Spirit of Cascadia',length:151,width:34,wing:27,bridgeY:73,bridgeZ:-92,mastY:95,pitch:.81}
}
const ferryPatterns=new Map()
function buildFerry(model,berthName=''){
 if(!ferryPatterns.has(model))ferryPatterns.set(model,buildPattern(model))
 const ship=ferryPatterns.get(model).clone()
 const spec=ship.userData.ferry
 ship.name=berthName||spec.name
 fleetFittings(ship,model)
 const sign=fleetLettering(ship.name)
 for(const side of [-1,1]){
  const plate=new T.Mesh(new T.PlaneGeometry(model==='island'?42:69,model==='island'?4.7:6.1),sign)
  plate.rotation.y=side*PI/2
  plate.position.set(side*(spec.width-.83),11.4,0)
  ship.add(plate)
 }
 return ship
}
function fleetLettering(name){
 const c=document.createElement('canvas');c.width=name==='329'?210:1024;c.height=128
 const p=c.getContext('2d')
 p.font='bold 77px Georgia';p.textAlign='center';p.fillStyle=name==='329'?'#162d3e':'#102d49'
 p.fillText(name.toUpperCase(),c.width/2,94,c.width-14)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2,side:T.FrontSide})
}
function buildPattern(model){
 const spec={...ferryTypes[model],model,outlets:[]}
 const {length:L,width:W,wing,bridgeY:H,bridgeZ:Z,mastY:M}=spec
 const compact=model==='island',classic=model==='classic',big=model==='spirit',modern=model==='salish'
 const B=W-1,D=big?39:27,roof=compact?27:big?54:41,end=compact?54:L-23
 const accent=modern?0x027c88:classic?0x163869:compact?0x157b92:0x09588c
 const shell=classic?0xfff9e7:pearl,matte=0x536874,orange=0xf66e20
 const body=new T.Group(),parts=new T.Group(),kit=ferryKit(parts)
 body.userData.ferry=spec
 const {box,deck,roundPart:cyl}=kit
 const bridgeGlass=[],lounges=[]
 // Cut the side wall into bays. The lit panel is the back of the room.
 function lounge(side,wall,y,z,w,h,pitch,i){
  const x=side*wall,base=y-h/2
  panel(x-side*3.65,y,z,.2,h,pitch,.86)
  for(const sign of [-1,1])box(x-side*1.75,y,z+sign*(pitch+w)/4,3.7,h,(pitch-w)/2,shell)
  const a=[x,base,z-w/2],b=[x,base,z+w/2],c=[x,base+h,z+w/2],d=[x,base+h,z-w/2]
  if(side<0)bridgeGlass.push(...a,...b,...c,...a,...c,...d)
  else bridgeGlass.push(...a,...c,...b,...a,...d,...c)
  const occupied=[0,1,0,0,3,0,2,0,0,1,0,2,0,0,0][(i+side*3+L)%15]
  for(const sign of [-1,1]){
   const seat=z+sign*w*.23
   box(x-side*1.84,base+.08,seat,2.32,.24,1.7,0x27536a)
   box(x-side*1.84,base+.74,seat+sign*.86,2.32,1.65,.28,0x27536a)
   if(occupied&(sign>0?1:2))lounges.push({x:x-side*1.84,base,seat,sign,h,i:i+(sign>0?1:0)})
  }
 }
 function facade(side,wall,span,bottom,top,y,h){
  for(const [a,b] of [[bottom,y-h/2],[y+h/2,top]])
   box(side*(wall-1.9),(a+b)/2,0,3.8,b-a,span,shell)
 }
 const panel=(x,y,z,w,h,d,lamp=1)=>{
  const pane=box(x,y,z,w,h,d,glass);pane.userData.lamp=lamp
  return pane
 }
 // Cargo and people have their own shared batches for distance culling.
 function finish(name,dy=0){
  const mesh=new T.Mesh(batchFerry(parts,false,name.startsWith("Vehicle deck")),shipPaint)
  mesh.position.y=dy;mesh.name=name;body.add(mesh)
 }
 function stanchions(side,x,y,z0,z1){
  for(let h of [1.42,2.38,3.34])box(side*x,y+h,(z0+z1)/2,.27,.24,z1-z0,h>3?accent:rail)
  const n=Math.ceil((z1-z0)/6)
  for(let j=0;j<=n;j++)box(side*x,y+1.63,z0+j*(z1-z0)/n,.32,3.3,.32,rail)
 }
 function rescue(side,z,y){
  const x=side*(B-4)
  for(let j of [-6,6]){
   box(x-side*2.2,y+3,z+j,.57,6,.59,steel)
   box(x,y+5.9,z+j,5,.53,.56,steel)
  }
  cyl(x,y+2.94,z,2.55,16,orange,'z')
  box(x,y+5,z,3.6,1.85,9.6,shell)
  panel(x+2*side,y+5,z,.24,.85,7.6,.65)
  for(let j of [-5,5])box(x,y+3,z+j,5.3,5.15,.49,white)
 }
 // Broad working ends, painted rubbing strips, fairleads and loading gates.
 const cut=compact?7:big?12:9
 ferryHullMarks(parts,B,B,(L-cut*2-2)*.82)
 deck(-13,19,B*2,L*2-2,cut,0x102939)
 deck(6,2.1,B*2+.35,L*2,cut,accent)
 deck(8.1,6.3,B*2,L*2-.42,cut,shell)
 deck(14.4,.66,B*2-.4,2*L-1,cut,0x536065)
 for(const side of [-1,1]){
  const limit=L-cut*2-2
  box(side*B,8.4,0,.74,.56,2*limit,modern?0xd9ad52:navy)
  for(let j=0;j<8;j++){
   const z=(2*j/7-1)*limit
   if(abs(z)<35)continue
   box(side*B,8.1,z,1.65,10,3.4,rubber)
   box(side*(B+.85),8.2,z,.18,8.7,1,0x3c535c)
  }
  box(0,15.19,side*(L-2),2*(B-cut-1),.31,1.2,yellow)
  box(0,17.1,side*(L-3),2*(B-cut-1),.27,.48,orange)
  for(const sign of [-1,1]){
   const u=sign*(B-cut-1)
   box(u,10,side*L,2.36,8,1.4,rubber)
   cyl(u,16.9,side*(L-4),.64,3.7,yellow)
   for(let j=0;j<2;j++){
    cyl(sign*(B-4),16,side*(limit-3-3*j),.79,2,navy)
    cyl(sign*(B-4),17,side*(limit-3-3*j),1.1,.37,steel)
   }
  }
  box(side*(B-.92),16.8,0,1.37,3.6,2*limit,shell)
  box(side*(B-.92),18.68,0,1.47,.36,2*limit,accent)
  if(compact){
   // Twin side lounges with a clear view down the centre car lanes.
   for(const s of [-1,1])deckDoor(box,side*20,15,s*54,s<0?"bow":"aft",7,"steel")
   box(side*18.15,20.8,0,3.9,11.6,108,shell)
   facade(side,23.9,108,15,26,22.3,3.64)
   for(const sign of [-1,1])box(side*22,22.3,sign*52,3.8,3.64,4,shell)
   box(side*20,26.5,0,8.4,1,112,accent)
   for(let j=-6;j<=6;j++){
    lounge(side,23.9,22.3,j*7.8,6.2,3.64,7.8,j+6)
    box(side*24.05,24.25,j*7.8,.55,.26,6.5,steel)
   }
   box(side*19.8,32.5,0,7,11,25,shell)
   for(let j=-3;j<=3;j++)box(side*23.4,31+j*.7,0,.3,.31,14,matte)
   for(let j of [-1,1])stanchions(side,23.3,roof,j*33-20,j*33+20)
  }else{
   // Open car bays. Deep lintels give the two loading levels distinct shadows.
   for(const y of big?[15,28]:[15]){
    const top=y===15&&big?28:D
    for(let z=-end+10;z<=end-10;z+=13){
     box(side*(B-2),y+(top-y)/2,z,3.3,top-y,3.12,shell)
     box(side*(B-2),y+.66,z,3.5,1.32,3.24,yellow)
    }
    box(side*(B-2),top-1,0,3.5,2,2*end-14,shell)
    box(side*(B-2),top-1.4,0,3.65,.7,2*end-14,accent)
    if(y===28)stanchions(side,B-2,28,-end+8,end-8)
   }
   const wall=B-4
   const pitch=classic?7.7:9.4,h=classic?3.8:5.1,count=Math.floor((2*end-28)/pitch)+1
   facade(side,wall,2*end-8,D+2.4,roof-1.8,D+6.9,h)
   const margin=end-4-count*pitch/2
   for(const sign of [-1,1])box(side*(wall-1.9),D+6.9,sign*(end-4-margin/2),3.8,h,margin,shell)
   for(let i=0;i<count;i++){
    const z=(i-(count-1)/2)*pitch
    const w=classic?5.4:8.2
    lounge(side,wall,D+6.9,z,w,h,pitch,i)
    if(big||classic)box(side*(wall+.29),D+6.9,z,.1,4.7,.22,rail)
    if(big)panel(side*(wall+.1),D+11.33,z,.32,1.53,5.55,.78)
   }
   box(side*wall,D+3.21,0,.52,.57,2*end-27,accent)
   stanchions(side,B-1.8,roof,-end+12,end-12)
   for(const j of big?[-56,-29,29,56]:[-27,27])rescue(side,j,roof)
  }
 }
 if(compact){
  deck(35.8,2,44,27,3,shell)
  deck(38,1.5,40,24,3,accent)
 }else{
  if(big){
   deck(26.7,1.3,2*B-1,2*L-9,cut,shell)
   for(let sign of [-1,1])box(0,28.22,sign*(L-7),38,.44,1.2,yellow)
  }
  deck(D,2.4,2*B-.5,2*end,5,shell)
  deck(D+2.4,roof-D-4.2,2*B-16,2*end-8,2,shell)
  deck(roof-1.8,1.8,2*B-1.8,2*end,5,shell)
  for(let sign of [-1,1]){
   for(let j=-3;j<=3;j++)panel(j*4.8,D+7,sign*(end-4),4.23,4.2,.35)
   for(let h of [1.35,2.42,3.32])box(0,roof+h,sign*(end-1),2*B-13,.21,.28,h>3?navy:rail)
   for(let j=-3;j<=3;j++)box(j*(B-7)/3,roof+1.69,sign*(end-1),.27,3.4,.27,rail)
  }
  // Top lounge, HVAC banks, ventilation slats and doors.
  deck(roof,6.7,big?39:29,big?121:68,3,shell)
  for(let side of [-1,1]){
   for(let j=-3;j<=3;j++)panel(side*(big?19.5:14.5),roof+3.94,j*7,.42,3.15,5.8)
   for(const s of [-1,1])deckDoor(box,side*7,roof,s*(big?60.5:34),s<0?"bow":"aft",6.5,"glass")
   if(side===1)for(let z of [-19,19]){
    box(0,roof+7.6,z,12,2.1,11,steel)
    for(let j=-3;j<=3;j++)box(0,roof+8.75,z+j*1.42,11,.24,.61,matte)
   }
  }
 }
 for(let sign of compact?[0]:[-1,1]){
  const z=-sign*Z
  if(!compact)deck(roof,H-roof-6,wing*1.51,22,2,shell,z)
  if(!compact)for(const side of [-1,1])deckDoor(box,side*wing*.755,roof,z,side,Math.min(7,H-roof-7),"steel")
  deck(H-7,1.45,2*wing,24,2,accent,z)
  wheelhouse(parts,bridgeGlass,z,H-5.55,H-.2,wing-1.9,10,sign||-1)
  deck(H-.2,1.1,2*wing+1,25,2,shell,z)
  if(sign<=0)fitSidelights(body,cyl,wing-1,H+.9,z-10.6,1.45)
  for(let face of [-1,1]){
   cyl(face*8,H+2.3,z,1.7,3.1,rail)
   cyl(face*11,H+4.4,z+1,.16,8.4,steel)
  }
  const mastTop=sign===1?M-4:M
  cyl(0,(H+mastTop)/2,z,.48,mastTop-H,shell)
  for(let k of [6,11]){
   box(0,H+k,z,15,.51,.58,steel)
   for(let d of [-6,6])cyl(d,H+k+1.5,z,.16,3,rail)
  }
  cyl(0,mastTop,z,.66,1.22,white)
  box(0,H+5,z-2,7,.66,1.1,rail)
  box(0,H+3,z-1.6,1.2,4,1.4,steel)
 }
 // Each stack owns its smoke origins.
 const stacks=compact?[[-20,39],[20,39]]:classic?[[0,0]]:big?[[-11,-4],[11,-4]]:[[-13,0],[13,0]]
 for(const [x,z] of stacks){
  const y=compact?roof:roof+6.7,h=compact?10:big?19:classic?16:14,w=compact?5.3:classic?15:9,d=compact?9:18
  if(classic){
   for(let [a,k,c] of [[0,h,navy],[h*.54,3,white],[h*.8,3.6,rubber]])cyl(x,y+a+k/2,z,w/2+(a?.28:0),k,c)
  }else{
   box(x,y+h/2,z,w,h,d,accent)
   box(x,y+h*.72,z,w+.33,1.65,d+.42,0x5cc6c4)
   box(x,y+h-1.1,z,w+.5,2.25,d+.63,navy)
   for(let j=0;j<5;j++)box(x+Math.sign(x)*(w/2+.1),y+1.7+j*.94,z,.25,.5,d*.73,navy)
  }
  for(const off of [-1,1]){
   const at=z+off*d*.21
   cyl(x,y+h+1,at,compact?1.34:2.45,2.5,rubber)
   spec.outlets.push([x,y+h+2.25,at])
  }
 }
 if(!compact){
  cyl(0,(M+roof)/2,16,.35,M-roof,rail)
  box(0,M-7,16,13,.42,.47,rail)
 }
 for(let lane=-2;lane<=2;lane++)for(const y of big?[15,28]:[15])
  box(lane*8,y+.12,0,.23,.12,2*L-9,abs(lane)===2?yellow:rail)
 if(!compact)for(let layer=0;layer<=(big?1:0);layer++)vehiclePassage(parts,end-10,big&&!layer?26.7:D,layer)
 finish('Superstructure')
 fitGlazing(body,bridgeGlass)
 // Cargo is present on both decks, down to the tyres and mirrors.
 for(let layer=0;layer<=(big?1:0);layer++){
  for(let lane=0;lane<4;lane++){
   const rows=Math.floor((2*L-10)/16)
   for(let j=0;j<rows;j++){
    const x=8*lane-12,z=(rows-1-2*j)*8
    const load=!layer&&((j===0&&lane%2===0)||(j===rows-2&&lane===1))
    if(load){kit.longLoad(x,z-8,lane===2?'truck':'rv');j++}
    else kit.car(x,z,cars[(j*3+lane*5+layer+L)%cars.length],(j+lane)%3===1)
   }
  }
  finish('Vehicle deck '+(layer+1),layer*13)
 }
 const coats=[0xb33f36,0xd3912c,0x3c537f,0xefad61,0x237572,0xcf6447]
 for(const {x,base,seat,sign,h,i} of lounges){
  kit.passenger(x,seat,sign>0?PI:0,min(5.32,h*1.14),coats[i%6],
   [0xb87955,0xf0b98b,0x965533,0xda9263][i%4],i%2?0x392623:0x926548,2,true,
   ['book','view','phone','music'][i%4],base+.2)
 }
 finish('Lounge passengers')
 for(let side of [-1,1]){
  // Leave room for the same folding umbrellas as the player's sundeck.
  const group=compact?[-28,-21,21,28]:big?[-110,-103,-81,-74,-6,2,74,81,103,110]:[-68,-61,-6,1,58,65]
  group.forEach((z,j)=>kit.passenger(side*(B-3.85-j%2),z,side*(1.16+.67*(j%2)),j===2?4.8:6.24,
   coats[(j+(side>0?1:0))%6],[0xb37955,0xe4ad81,0x925e41][j%3],0x362921,j%3))
 }
 finish('Promenade',roof-41)
 const flag=boat.getObjectByName('Canadian flag').clone()
 flag.position.set(0,M-2,compact?0:16);body.add(flag)
 paintPassage(body,model,B)
 return body
}
// Original marine illustrations. Bake once per model and share across the fleet.
function paintPassage(body,model,B){
 const [length,height,y,z]={
  player:[146,7,27.85,-12],island:[100,3.45,17.1,0],
  salish:[132,7.8,24.9,0],classic:[130,7.8,24.9,0],spirit:[192,8,37,0]
 }[model]
 const c=document.createElement('canvas')
 c.width=model==='island'?1024:2048;c.height=128
 const p=c.getContext('2d')
 p.scale(c.width/3400,c.height/200)
 function shape(d,color){p.fillStyle=color;p.fill(new Path2D(d))}
 function disc(x,y,r,color){p.fillStyle=color;p.beginPath();p.arc(x,y,r,0,2*PI);p.fill()}
 const cream='#faf6e5'
 p.fillStyle=cream;p.fillRect(0,0,3400,200)
 if(model==='player'){
   const blue='#072937',red='#c54631',foam='#fdf7e8',green='#008887'
   for(let i=0;i<6;i++){
    p.save();p.translate(i*630-125,0)
    shape('M0 180 Q165 -66 380 90 T720 50 Q590 242 374 136 T0 180',green)
    shape('M0 110 Q172 -70 340 53 Q167 -22 0 110',blue)
    shape('M12 182 Q204 29 395 178 Q193 92 12 182',red)
    p.restore()
   }
   function orca(x,y,k){
    p.save();p.translate(x,y);p.scale(k,k)
    p.strokeStyle=foam;p.lineWidth=15
    let outline=new Path2D('M0 120 Q24 54 197 54 L309 53 Q369 17 444 7 Q403 27 407 64 Q559 117 671 95 Q725 41 829 67 L732 103 Q816 123 821 176 Q750 129 672 120 Q565 160 367 142 Q392 168 446 187 Q332 203 245 148 Q38 172 0 120Z')
    p.stroke(outline);p.fillStyle=blue;p.fill(outline)
    shape('M18 124 Q125 153 256 112 Q204 150 57 144Z',foam)
    shape('M105 101 Q166 45 242 83 Q184 74 161 102 Q139 123 105 101',foam)
    shape('M252 93 Q327 34 397 93 Q344 148 252 93',green)
    shape('M276 93 Q325 55 374 93 Q326 127 276 93',foam)
    shape('M296 93 Q325 68 355 93 Q325 114 296 93',red)
    shape('M404 89 Q539 150 648 109 Q554 158 404 122 Q458 115 404 89',foam)
    shape('M460 110 Q533 139 608 119 Q535 150 460 110',green)
    shape('M292 145 Q335 134 387 178 Q340 172 292 145',red)
    shape('M41 112 Q64 82 88 104 Q70 124 41 112',foam)
    p.fillStyle=blue;p.beginPath();p.arc(67,105,8,0,7);p.fill()
    p.restore()
   }
   orca(685,0,1);orca(1570,51,.73)
 }else if(model==='classic'){
  // A dusk skyline with gulls, retained from the original fleet.
  p.scale(3400/1536,200/128)
  p.fillStyle='#17496b';p.fillRect(0,0,1536,128)
  for(let i=0;i<3;i++){
   p.fillStyle=['#4989a6','#32b2ae','#004f64'][i]
   p.beginPath();p.moveTo(0,128)
   for(let x=0;x<=1536;x+=3)p.lineTo(x,50+i*24+20*sin(x*.017+i*2)+12*cos(x*.023+i*3)+5*sin(x*.05))
   p.lineTo(1536,128);p.fill()
   if(!i){p.fillStyle='#ffb844';p.beginPath();p.arc(975,50,38,0,2*PI);p.fill()}
  }
  p.strokeStyle='#faf8eb';p.lineWidth=5
  for(let i=0;i<7;i++){
   const x=215+i*147,y=34+sin(i)*18
   p.beginPath();p.moveTo(x-27,y-10);p.quadraticCurveTo(x-5,y-9,x,y+4);p.quadraticCurveTo(x+11,y-9,x+32,y-9);p.stroke()
  }
 }else if(model==='salish'){
  // Sockeye swimming against fine current lines.
  for(let i=0;i<12;i++){
   p.save();p.translate(i*320-100,0)
   shape('M0 130 Q150 232 320 130 Q175 268 0 130','#007e81')
   shape('M0 49 Q150 -38 320 49 Q150 2 0 49','#154457')
   p.restore()
  }
  for(let i=0;i<6;i++){
   p.save();p.translate(52+555*i,i%2?35:4);p.scale(.95,.86)
   shape('M0 106 Q75 12 256 39 L302 9 L347 55 L427 87 L523 31 L500 94 L523 159 L430 112 L347 128 L292 174 L262 141 Q72 175 0 106','#113847')
   shape('M110 71 Q197 5 410 95 Q246 87 143 132 Q151 84 110 71','#d3472a')
   shape('M119 135 Q195 101 371 105 Q209 148 119 135','#ffb542')
   shape('M78 57 Q164 60 123 136 Q140 83 78 57',cream)
   disc(66,94,18,cream);disc(65,94,10,'#122c39')
   for(let j=0;j<5;j++)disc(177+32*j,59+j*j,6,cream)
   p.restore()
  }
 }else if(model==='island'){
  // Sunlit blades of bull kelp with amber floats.
  p.fillStyle='#093951';p.fillRect(0,0,3400,200)
  for(let i=0;i<18;i++){
   p.save();p.translate(i*207-110,0)
   shape('M0 200 Q77 15 301 70 Q132 65 62 200',i%2?'#50c4ad':'#158788')
   shape('M106 200 Q163 83 326 114 Q187 123 164 200','#c3e1bc')
   disc(99,52,24,'#f5bb51');p.restore()
  }
 }else{
  // Humpback flukes above overlapping swells.
  p.fillStyle='#092b49';p.fillRect(0,0,3400,200)
  disc(1700,145,137,'#e69a56')
  for(const sign of [-1,1]){
   p.save();p.translate(1700,0);p.scale(sign,1)
   shape('M-2 88 Q193 -17 474 18 Q359 35 332 86 Q139 89 75 191 L-2 191',cream)
   shape('M23 106 Q176 32 364 28 Q258 42 203 79 Q96 95 23 141','#167d91')
   for(let i=0;i<5;i++){
    p.save();p.translate(272+i*309,0)
    shape('M0 123 Q104 -18 250 62 Q151 35 168 101 Q205 164 321 115 Q224 205 104 122 Q59 96 0 123','#50aab8')
    p.restore()
   }
   p.restore()
  }
  for(let i=0;i<10;i++){
   p.save();p.translate(i*390-153,0)
   shape('M0 200 Q105 96 275 160 T529 164 L529 200','#126580')
   shape('M0 200 Q173 119 333 199 Q139 158 0 200','#90e0d5')
   p.restore()
  }
 }
 // Paint the illustration directly on the exposed face. A separate
 // plane 0.06 units above its backing used to flicker at ferry distances.
 const rimX=3400*.27/length,rimY=200*.11/height
 p.fillStyle='#112d43'
 for(const u of [0,3400-rimX])p.fillRect(u,0,rimX,200)
 for(const v of [0,200-rimY])p.fillRect(0,v,3400,rimY)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mat=new T.MeshLambertMaterial({map,polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-1})
 for(const side of [-1,1]){
  const panel=new T.BoxGeometry(.76,height,length)
  const {normal,uv}=panel.attributes
  for(let i=0;i<uv.count;i++){
   // Sample the border on the edges. Both pods swim toward local -Z.
   if(normal.getX(i)!==side)uv.setXY(i,.001,.005)
   else if(side===1)uv.setX(i,1-uv.getX(i))
  }
  const mural=new T.Mesh(panel,mat)
  mural.position.set(side*(B-.21),y,z);body.add(mural)
 }
}
function portraitFerry(body,restore){
 const spec=body.userData.ferry
 if(!spec)return
 const {length:L,width:W,bridgeY:H,bridgeZ:Z}=spec
 const fittings=shipyard()
 for(let side of [-1,1]){
  // Tension cables and grab rails resolve in close-ups.
  for(let z of Z?[Z,-Z]:[0]){
   fittings.tube([0,H+12,z],[side*11,H+1,z+6],.065,steel)

  }
  const x=side*(W-2)
  for(let z of [-L+26,L-39]){
   for(let h of [19.8,21])fittings.tube([x,h,z],[x,h,z+13],.12,rail)
   for(let j=0;j<=4;j++)fittings.tube([x,18,z+3.25*j],[x,21,z+3.25*j],.135,rail)
  }
 }
 const mesh=fittings.mesh();body.add(mesh)
 restore.push(()=>{body.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()})
}
// A fictional Canadian patrol frigate. Local fittings use the same metres
// and deck lighting as the passenger fleet. Only the radar turns separately.
function patrolFrigate(){
 const body=new T.Group(),parts=new T.Group(),{box,roundPart:cyl,passenger}=ferryKit(parts)
 body.name='Cape Sentinel'
 const {bridge,cap,tube,tier,mesh}=shipyard()
 const grey=0x8799a1,light=0xabbabe,slate=0x536675,deckPaint=0x465963,black=0x24323d
 const ridge=(y,w,k)=>[[-.83,111],[-1,70],[-1,-35],[-.82,-67],[-.51,-91],[0,-118],[.51,-91],[.82,-67],[1,-35],[1,70],[.83,111]]
  .map(([a,b])=>[a*w,y+max(0,-b-43)*k,b])
 const deck=ridge(12,17,.1),water=ridge(1.8,15.5,0)
 bridge(ridge(-11,12.2,0),water,black,hullCode("naval",12))
 bridge(water,deck,grey,hullCode("naval",12));cap(hullCurve(deck),deckPaint)
 // Breakwater, anchor machinery, enclosed foredeck mount.
 tier(13,2.4,11,-75,-70,grey,1)
 cyl(0,17,-85,5.4,3,slate)
 tier(18,6,5,-91,-80,light,1.6)
 tube([0,21.7,-88],[0,24,-104],.7,slate,10)
 for(const side of [-1,1]){
  cyl(side*2.8,19,-101,1.25,1.7,black)
  tube([side*2.8,19,-101],[side*6,17,-95],.36,black)
  for(let j=0;j<5;j++){
   const a=deck[side<0?j:10-j]
    const b=deck[side<0?j+1:9-j]
    for(let h of [1.3,2.7])tube([a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.115,light)
    const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/6)
    for(let i=0;i<n;i++){
     const p=a.map((v,k)=>v+(b[k]-v)*i/n)
     tube(p,[p[0],p[1]+2.7,p[2]],.145,light)
    }
  }
 }
 // Stepped bridge with angled glass. Separate light masks keep the
 // wheelhouse dim and the hangar lamps warm at night.
 tier(11,12,14.6,-62,55,grey,1.1)
 tier(22,9,13,-55,-15,light,1.4)
 tier(31,2,15,-54,-23,grey)
 tier(33,5.4,13.7,-52,-25,grey,-.57)
 tier(38.4,1.2,15.3,-54,-24,light)
 fitSidelights(body,cyl,14.5,39.6,-52.5,1.26)
 for(let j=-4;j<=4;j++)box(j*2.84,35.8,-52.45,2.45,3.54,.4,glass).userData.lamp=2
 for(const side of [-1,1]){
  for(let j=0;j<6;j++)box(side*14.1,35.8,-49+j*3.94,.56,3.6,3.33,glass).userData.lamp=2
  for(let j=0;j<19;j++)cyl(side*14.25,18,-55+j*5.6,.66,.68,black,'x')
  for(let z of [-42,30]){
   box(side*14.4,17,z,.73,6.78,3.55,slate)
   box(side*14.8,17,z,.25,6.4,3.17,light)
   box(side*15,16.4,z+.8,.33,.23,.86,black)
   cyl(side*15,18.4,z,.63,.27,glass,'x')
   for(let j=0;j<8;j++)box(side*14.7,14+j*1.02,z+5,.67,.18,2.8,steel)
  }
  // Enclosed rescue launch on twin davits and canister life rafts.
  for(let z of [-14,-3])tube([side*10,23,z],[side*15,30,z],.61,light)
  cyl(side*12,25,-8.5,2,15,black,'z')
  box(side*12,26.6,-8.5,3.6,1.4,11,0xd67329)
  box(side*12,28,-10,2,.93,2.2,glass)
  for(let j=0;j<6;j++)cyl(side*12.2,24.4,9+2.7*j,1.18,3.85,rail,'x')
  for(let j=0;j<10;j++)box(side*13.6,24+j*.95,44,.33,.51,10,slate)
  for(let z of [-58,-32,52,96])cyl(side*15.4,13.3,z,.68,2.2,slate)
 }
 // Twin exhaust uptakes, helicopter hangar and folded segmented doors.
 tier(23,14,8,-4,13,slate,1.65)
 tier(37,2,7,-3,12,black)
 for(let x of [-3,3])cyl(x,39.4,5,2.63,2,black)
 tier(22,14,13.7,23,55,grey,.48)
 tier(36,1.1,14,22,56,light)
 box(0,23.6,55.22,21,21,.52,slate)
 for(let j=0;j<15;j++)box(0,14.5+j*1.29,55.62,19.5,1.11,.36,grey)
 for(let x of [-9,0,9])box(x,34,55.66,3,.67,.6,glass).userData.lamp=1
 // Landing circle, dashed centre marks, deck-edge safety net.
 for(let j=0;j<36;j++){
  const at=i=>[10.5*sin(i*PI/18),12.22,83+10.5*cos(i*PI/18)]
  tube(at(j),at(j+1),.29,white)
 }
 for(let x of [-3,3])box(x,12.28,83,1,.16,11,white)
 box(0,12.28,83,6,.16,1,white)
 for(let j=0;j<4;j++)for(let s of [-1,1])box(0,12.2,83+s*(12+3.5*j),.47,.2,2,yellow)
 for(let s of [-1,1]){
  box(13*s,12.17,83,.64,.19,49,white)
  for(let j=0;j<11;j++)box(s*(17.5-j*.26),12.16,64+j*4.3,3,.18,.17,steel)
  tube([18.9*s,12.16,64],[16.2*s,12.16,107],.21,steel)
 }
 // Lattice mast with platforms, stays, radomes and a rotating scanner.
 for(const [z,y,h] of [[-33,39.5,38],[31,37,21]]){
  for(let s of [-1,1])for(let d of [-1,1]){
   const leg=i=>[s*(4-.66*i),y+h*i/5,z+d*(4-.66*i)]
   tube(leg(0),leg(5),.4,light)
   for(let i=0;i<5;i++){
    const opposite=leg(i+1);opposite[0]*=-1
    tube(leg(i),opposite,.18,grey)
   }
   tube(leg(4),[s*11,y,z+d*8],.076,black)
  }
  for(let k of [.35,.68,1]){
   const a=y+h*k
   box(0,a,z,14-6*k,.72,6,grey)
   box(0,a+1,z,24-12*k,.63,.6,light)
   for(let s of [-1,1])cyl(s*(11-6*k),a+2.7,z,.2,4.5,steel)
  }
 }
 for(const [x,y,z,r] of [[-9,40,-37,2.64],[9,40,-37,2.64],[0,37,47,4.8],[0,58,31,2.7]]){
  cyl(x,y+1,z,r*.79,2.9,light)
  const globe=new T.Mesh(new T.SphereGeometry(r,16,12),new T.MeshLambertMaterial({color:rail}))
  globe.position.set(x,y+2.6+r*.6,z);parts.add(globe)
 }
 for(let side of [-1,1])for(let j=0;j<3;j++)cyl(side*(7+j*2),43+j,51,.16,15+j*2,black)
 const plating=mesh()
 marineWindows(plating.geometry,plating.material)
 body.add(plating,new T.Mesh(batchFerry(parts),shipPaint))
 fleetFittings(body,"Navy frigate")
 const rotor=shipyard()
 rotor.tier(0,3.4,7,-.74,.74,slate)
 for(let j=-6;j<=6;j++)rotor.tier(.23,2.97,.09,-.92,.93,light,0,j)
 const scanner=body.userData.scanner=rotor.mesh()
 scanner.position.set(0,78.8,-33);body.add(scanner)
 const flag=boat.getObjectByName('Canadian flag').clone()
 flag.position.set(0,63,-33);body.add(flag)
 const number=fleetLettering('329')
 for(let s of [-1,1]){
  const id=new T.Mesh(new T.PlaneGeometry(13,7.9),number)
  id.rotation.set(-.12,s*(PI/2+.094),0,'YXZ');id.position.set(15.78*s,8,-45);body.add(id)
  for(const z of [57,61,100])passenger(s*11.9,z,s*1.4,5.7,0x283945,0xd2996c,0x192431,1,true)
 }
 const crew=new T.Mesh(batchFerry(parts),shipPaint);crew.position.y=-29;body.add(crew)
 return body
}

// Ribs share the passenger's animated grip. Folded panels contract along
// the shaft in the deck shader, with no extra draw calls in the rain.
function rainCanopy(parent,colour){
 const dark=new T.Color(colour).multiplyScalar(.69),base=new T.Color(colour)
 for(let j=0;j<10;j++){
  const points=[],a=j*Math.PI/5
  function tip(r,k){
   const angle=a+k*Math.PI/5
   return [-.84+2.36*r*sin(angle),8.13-1.05*r*r+.16*r*sin(k*PI),1.24+2.36*r*cos(angle)]
  }
  for(let step=0;step<3;step++){
   const u=step/3,v=(step+1)/3
   for(let k of [0,.5]){
    const A=tip(u,k),B=tip(v,k),C=tip(v,k+.5),D=tip(u,k+.5)
    points.push(...A,...B,...C,...A,...C,...D,...C,...B,...A,...D,...C,...A)
   }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));geometry.computeVertexNormals()
  const panel=new T.Mesh(geometry,new T.MeshLambertMaterial({color:j%2?base:dark}))
  panel.userData.arm=6;parent.add(panel)
 }
}

// One retriever on the clear strip behind the aft wheelhouse.
// All parts share a single instanced draw. Paws plant independently.
function deckRetriever(parent){
 const mesh=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshLambertMaterial(),56)
 mesh.name='Sundeck retriever';mesh.frustumCulled=false;parent.add(mesh)
 const pose=new T.Object3D(),ink=new T.Color()
 const coat=0xdb8b36,cream=0xffdb91,ear=0xad5821,dark=0x241c1b
 let clock=1,painted=false
 return (dt,rain,horn)=>{
  clock+=dt*(1-.51*rain)
  const phase=clock%16,back=phase>=8,step=phase%8
  const f=smooth(0,4.45,step),direction=back?-1:1
  const trot=sin(PI*min(1,step/4.45))
  const sniff=smooth(4.4,5.15,step)*smooth(0,.7,6.65-step)*(1-horn)
  const turn=smooth(6.55,7.96,step)
  mesh.position.set(direction*(f*32-16),41.04,56.65+.34*sin(f*PI*2))
  mesh.rotation.y=direction*(.5-turn)*PI
  const beat=f*2*PI*5.65,hop=.115*trot*(1+sin(2*beat))
  const hip=1.38+hop,shoulder=1.53+hop-.19*sniff
  let n=0
  function part(x,y,z,w,h,d,c,pitch=0,roll=0,yaw=0){
   pose.position.set(x,y,z);pose.scale.set(w,h,d)
   pose.rotation.set(pitch,yaw,roll,'YXZ');pose.updateMatrix()
   mesh.setMatrixAt(n,pose.matrix)
   if(!painted)mesh.setColorAt(n,ink.set(c))
   n++
  }
  part(0,hip,0,.54,.62,1.33,coat,.05)
  part(0,shoulder,.77,.58,.75,.7,coat)
  part(0,hip,-.89,.54,.6,.62,coat)
  part(0,shoulder-.11,1,.47,.62,.5,cream)
  for(const side of [-1,1])for(const front of [-1,1]){
   const a=beat+(front*side<0?PI:0)
   const x=.34*side,z=front*.84,y=front>0?shoulder:hip
   const lift=.48*max(0,sin(a))*trot
   const paw=z+.69*cos(a)*trot,ankle=.18+lift,knee=(paw+z)*.5-front*(.14+.14*lift)
   const mid=(y+ankle)*.51
   part(x,(mid+y)/2,(z+knee)/2,.222,.19+.5*Math.hypot(y-mid,z-knee),.235,coat,Math.atan2(z-knee,y-mid))
   part(x,(mid+ankle)/2,(knee+paw)/2,.132,.11+.5*Math.hypot(mid-ankle,knee-paw),.133,cream,Math.atan2(knee-paw,mid-ankle))
   part(x,ankle-.037,paw+.08,.172,.136,.26,cream)
  }
  // Neck pivots from the shoulders so the muzzle can reach the planks.
  const dip=.46+1.88*sniff-.35*horn+.09*trot*cos(beat*2)
  const hy=shoulder+cos(dip)*.98,hz=.79+sin(dip)*.98
  const headPitch=.07+.55*sniff-.15*horn+.06*sin(clock*3)
  part(0,(hy+shoulder)/2,(hz+.79)/2,.46,.8,.49,coat,dip)
  part(0,shoulder+.51*cos(dip),.79+.51*sin(dip),.515,.12,.53,0x00848d,dip)
  function head(x,y,z,w,h,d,c,pitch=0,roll=0){
   part(x,hy+y*cos(headPitch)-z*sin(headPitch),hz+z*cos(headPitch)+y*sin(headPitch),w,h,d,c,headPitch+pitch,roll)
  }
  head(0,0,0,.5,.53,.57,coat)
  head(0,-.14,.53,.32,.245,.43,cream)
  head(0,-.1,.89,.187,.132,.121,dark)
  head(0,-.338,.56,.236,.055,.26,dark)
  head(0,-.41,.67,.11,.1,.126,0xda6961)
  for(const s of [-1,1]){
   head(s*.253,.085,.437,.079,.094,.075,dark)
   head(s*.26,.11,.503,.025,.024,.018,white)
   head(s*.46,-.075,-.1,.165,.43,.277,ear,.28+.26*trot*cos(2*beat),s*(.17+.34*horn))
  }
  let x=0,y=hip+.27,z=-1.15
  for(let i=0;i<8;i++){
   const yaw=.71*sin(9*clock-.21*i),pitch=.63-.085*i+.16*cos(clock*3-.34*i)
   x+=.227*sin(yaw)*cos(pitch);y+=.227*sin(pitch);z-=.227*cos(yaw)*cos(pitch)
   part(x,y,z,.14-i*.008,.225-i*.015,.23,i<5?coat:cream,pitch,0,-yaw)
  }
  mesh.count=n;painted=true;mesh.instanceMatrix.needsUpdate=true
 }
}
