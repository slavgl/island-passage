// All fixed hull and deck fittings share a vertex-coloured mesh per vessel.
function passageShip(kind){
 const body=new T.Group(),yard=shipyard(),{tier,tube,triangle,bridge,cap}=yard
 const cruise=kind==='Cruise ship',cat=kind==='Catamaran',glass=0x203e4a,teak=0xc99765
 const rail=0xdfe8e3,ink=0x182f48,sea=0x148f98,orange=0xf87728
 const cabinDecks=5,sunDeck=37+6.5*cabinDecks
 const lamps=shipyard(),crowd=[],guests=[]
 function hull(x,w,l,h,paint){
  const ring=(y,k,f)=>[[-1,.88],[-1,-.58],[-.78,-.8],[0,-1],[.78,-.8],[1,-.58],[1,.88],[.8,.96],[-.8,.96]].map(([i,j])=>[x+i*w*k,y,j*l*f])
  let prev=ring(-h*.52,.73,.87)
  for(const [y,k,f,c] of [[.5,.92,.961,cat?ink:0xad3829],[h*.84,1,.994,paint],[h*.91,1,.998,cat?sea:teak],[h,1,1,paint]]){
   const next=ring(y,k,f);bridge(prev,next,c,hullCode(cat?"glass":"steel",h));prev=next
  }
  cap(hullCurve(prev),cat?white:teak,cat?0:1.36)
 }
 function fence(x,y,a,b){
  for(let z=a;z<=b;z+=5)tube([x,y,z],[x,y+2,z],.12,rail)
  for(let h of [1,2])tube([x,y+h,a],[x,y+h,b],.15,h===2?teak:rail)
 }
 if(cat){
  for(let s of [-1,1]){
   const x=s*11;hull(x,3.65,42,6,0xfcffff)
   fence(s*14,6,-23,35)
   for(const end of [-28,31])deckHardware(yard,x,6,end,.91)
   for(let z=-18;z<29;z+=8)tier(3.4,1,3.72,z,z+4,ink,0,x)
   tube([x,6,-32],[0,68,0],.11,ink);tube([x,6,24],[0,68,0],.1,ink)
   tube([x,6,-33],[x,6,-38],.18,rail)
   if(s===1)for(let i=-31;i<-13;i+=2)tube([-10,5.8,i],[10,5.8,i],.12,rail)
   crowd.push([s*12.24,6,12*s],[s*12.24,6,29])
  }
  railLights(body,tube,14,8.1,-23)
  tier(4.7,1.5,11,-16,34,white);tier(6.2,.16,8,13,33,teak,0,0,.85)
  tier(6.2,3,9,-13,13,white,1);tier(9.2,3.7,8,-12,13,glass,1.4)
  yard.door(0,6.36,13.04,"aft",6,"glass")
  tier(12.9,.63,9,-13,22,white,.23);tier(13.5,.3,6,-6,10,sea)
  tube([0,6,0],[0,72,0],.45,rail);tube([0,16,0],[7,16,33],.38,rail)
  tube([0,70,0],[0,6,-40],.12,ink)
  for(let jib of [true,false]){
   function corner(u,v){
    const chord=(1-v)*u,belly=3*sin(u*PI)*(1-v)
    return jib?[6*chord+belly,8+56*v,(-38+34*u)*(1-v)]:[7*chord+belly,16.4+54*v,1+32*chord]
   }
   for(let j=0;j<16;j++)for(let i=0;i<8;i++){
    let a=corner(i/8,j/16),b=corner((i+1)/8,j/16),c=corner((i+1)/8,(j+1)/16),d=corner(i/8,(j+1)/16)
    const paint=j===2||j===13?sea:j===1?navy:i===7?0xd1dfdf:0xfffdf4
    yard.canvasPanel(a,b,c,paint);yard.canvasPanel(c,d,a,paint)
    if(i===7)tube(a,b,.084,0xa8c3c4)
   }
  }
 }else{
  const w=cruise?32:34,l=cruise?224:206
  hull(0,w,l,26,cruise?navy:ink)
  for(const s of [-1,1]){
   fence(s*(w-1),26,-114,174)
   for(const end of [-113,168])for(const j of [0,5]){
    const x=s*(w-4),z=end+j
    tube([x,26,z],[x,28,z],1.18,ink,10)
    tube([x,28,z],[x,28.48,z],1.47,0xd09b43,10)
   }
   if(cruise)for(let z=-120;z<174;z+=8)tube([s*(w-.9),18,z],[s*w,18,z],.88,0x294554)
  }
  if(cruise){
   salmonRun(body)
   // Recessed suites. Share the existing two meshes even at full occupancy.
   const shadow=0x193547,lightColour=new T.Color(),linen=[0xe1cda8,0x9bbec4,0xe6d8bf,0xaab4aa]
   function windowBay(x,y,z,width,height,side,id,publicRoom=false){
    // Side 0 faces aft, 2 faces forward, ±1 face the two promenades.
    const point=(u,v)=>[x+(abs(side)===1?0:u),y+v,z+(abs(side)===1?u:0)]
    const value=Math.sin(id*73.19+side*17.7)*43758.5453
    const roll=value-Math.floor(value)
    const lit=publicRoom||roll<.41
    const tone=publicRoom?0xffdc9a:roll<.11?0xffebb9:roll<.26?0xffbd75:0xca8850
    function panel(a,b,base,top,tint,mesh=yard){
     mesh.cap([point(a,base),point(b,base),point(b,top),point(a,top)],tint)
    }
    // Curtain positions stay fixed across the day/night transition. Clip
    // the light to the exposed glass so folds and blinds remain visible.
    const edge=width*.5,suite=!publicRoom&&height>3
    const seed=Math.sin(id*17.71+side*51.4)*5971
    const draw=seed-Math.floor(seed)
    const shade=suite&&draw>.78?height*(.34+(1-draw)*2):height
    const fabric=linen[Math.floor(draw*linen.length)]
    const reflected=[0x467384,0x538295,0x396170,0x6f949e][Math.floor(roll*4)]
    for(const sign of [-1,1]){
     const folds=suite&&draw<.68?edge*(.12+.82*draw)*(sign>0?1.1:.73):0
     const a=sign<0?-edge+folds:.12,b=sign>0?edge-folds:-.12
     if(folds){
      const seam=sign*(edge-folds*.68)
      panel(sign*edge,seam,0,height,fabric)
      panel(seam,sign*(edge-folds),0,height,0x887e70)
     }
     if(shade<height)panel(a,b,shade,height,fabric)
     panel(a,b,0,shade*.55,roll>.84?0x243c46:0x314e60)
     panel(a,b,shade*.55,shade,reflected)
     if(lit){
      // A warmer pool at reading height, dimmer at the floor and ceiling.
      const middle=min(shade*.72,height*.56)
      const strength=publicRoom?1:sign<0?.86+.14*draw:1-.22*draw
      const dim=lightColour.setHex(tone).multiplyScalar(.52*strength).getHex()
      const top=lightColour.setHex(tone).multiplyScalar(.68*strength).getHex()
      for(const [base,high,lower,upper] of [[0,middle,dim,tone],[middle,shade,tone,top]]){
       const l=point(a,base),r=point(b,base),u=point(b,high),v=point(a,high)
       lamps.triangle(l,r,u,lower,lower,upper)
       lamps.triangle(l,u,v,lower,upper,upper)
      }
      if(suite&&draw<.27&&sign===1){
       const l=point(.65,1.89),r=point(1.99,1.89)
       lamps.cap([l,r,point(1.74,2.72),point(.93,2.72)],0xffefbb)
       lamps.cap([point(1.24,0),point(1.4,0),point(1.4,1.9),point(1.24,1.9)],0x563829)
      }
     }
    }
   }
   // Balcony details use the ship's shared mesh. The glass rail hides
   // seat bases at water level, leaving the angled backs visible.
   function balcony(s,y,z,i,d){
    const mark=(i*17+d*47+s*7+71+i*i*11+d*i*5)%103
    const occupied=i===3+(d*13+(s>0?11:0))%23
    const seat=mark%3===0?0xcf8457:mark%3===1?0x2c7883:0xebe3cc
    const face=(x,y0,y1,a,b,colour,tilt=0)=>cap([[s*x,y0,z+a],[s*x,y0,z+b],
     [s*(x-tilt),y1,z+b],[s*(x-tilt),y1,z+a]],colour)
    if(occupied){
     crowd.push([s*29.35,y,z-.97])
     if(d%3===1)crowd.push([s*29.2,y,z+1.05])
    }
    if(mark<64&&(!occupied||d%3!==1)){
     const spread=1.61+.72*((mark*7)%13)/12
     for(let pos of occupied?[2.15]:mark<12?[-spread]:[-spread,spread]){
      face(28.36,y+.84,y+2.48,pos-.84,pos+.84,seat,.49)
      face(27.87,y+2.48,y+2.62,pos-.9,pos+.9,teak)
      cap([[s*28.36,y+.84,z+pos-.84],[s*29.93,y+.84,z+pos-.84],
           [s*29.93,y+.84,z+pos+.84],[s*28.36,y+.84,z+pos+.84]],seat)
     }
    }
    if(mark>92&&!occupied){
     const cloth=[0x358b99,0xe59a38,0xc65242][mark%3]
     for(let k=0;k<5;k++)face(30.87,y+.38+k*.27,y+.38+(k+1)*.27,-1.14,1.14,k%2?0xffedd4:cloth)
    }
   }
   tier(26,11,31,-151,196,white,1)
   // The lounge wraps around the stern above the open mooring deck.
   tier(29,5,31.14,137,196.3,shadow)
   for(let i=-4;i<=4;i++)windowBay(i*6.6,29.5,196.42,5.9,3.9,0,i,true)
   for(const s of [-1,1]){
    for(let i=0;i<8;i++)windowBay(s*31.27,29.5,141+i*7,6,3.9,s,i,true)
    for(let i=0;i<30;i++)windowBay(s*30.39,33.6,-124+i*8,5.7,2.1,s,i+100)
   }
   for(let d=0;d<cabinDecks;d++){
    let y=37+d*6.5,a=-146+d*2,b=193-d*7
    tier(y,5.8,27,a,b,shadow)
    tier(y+5.8,.7,31,a-2,b+2,white)
    const n=Math.floor((b-a)/9),step=(b-a)/n
    for(let s of [-1,1]){
     tier(y,1.48,.24,a,b,0x87b6bf,0,s*30.5)
     tier(y+1.48,.18,.25,a,b,teak,0,s*30.5)
     for(let i=0;i<n;i++){
      const z=a+i*step
      tier(y,5.8,1.94,z,z+.46,white,0,s*28.7)
      balcony(s,y,z+step*.52,i,d)
      windowBay(s*27.12,y+.35,z+step*.52,step*.72,4.67,s,60*d+i)
     }
    }
    for(let i=-4;i<=4;i++){
     if(i)windowBay(i*5.9,y+.4,b+.12,4.9,4.5,0,10*d+i+6)
     windowBay(i*5.9,y+.7,a-.12,4.8,3.9,2,10*d+i+6)
    }
    // A central slider opens onto each stepped stern terrace.
    yard.door(0,y,b+.22,"aft",5.6,"glass")
    const aft=b+(d?8.5:3)
    tier(y,1.6,30,aft-.32,aft,0x85a9b4)
    tier(y+1.6,.2,30,aft-.36,aft,teak)
    for(const s of [-1,1])tier(y,1.6,.16,b,aft,rail,0,s*30)
    if(d)for(let x=-24;x<=24;x+=12){
     if(x===0)continue
     tier(y,.79,2.4,b+3,b+5.4,teak,0,x)
     tier(y+.79,.94,2.4,b+3,b+3.5,sea,0,x)
    }
   }
   tier(29,5,23,-151.3,-149,shadow)
   for(let i=-4;i<=4;i++)windowBay(i*4.95,29.4,-151.42,4.4,4.2,2,i,true)
   for(let x of [-19,19]){
    tube([x,26,-155],[x,30,-155],.8,white)
    tube([x,30,-155],[x,30,-161],.8,white)
   }
   bowLounge(body,yard,lamps,guests)
   for(const s of [-1,1]){
    yard.door(s*15,26,-151.6,"bow",7.8,"glass")
    yard.door(s*19,sunDeck,-110,"aft",5,"glass")
   }
   for(let h of [1,2])tube([-30,sunDeck+h,166],[30,sunDeck+h,166],.15,h===2?teak:rail)
   for(let x=-25;x<=25;x+=5)tube([x,sunDeck,166],[x,sunDeck+2,166],.12,rail)
   for(let s of [-1,1]){
    for(let j=0;j<10;j++){
     const p=i=>[s*(23-i*2.3),29,-177-i*4.46]
     tube(p(j),p(j+1),.22,rail)
     tube(p(j),[p(j)[0],26,p(j)[2]],.17,rail)
    }
    fence(s*23,26,-177,-151)
    for(let z=-103;z<123;z+=24){
     tier(28,3,3.6,z,z+20,orange,1,s*32)
     tier(31,2,2.6,z+1,z+19,white,.72,s*32)
     tier(31.25,1.18,.14,z+3,z+17,shadow,0,s*34.56)
     for(let k of [5,10,15])tier(31.25,1.18,.18,z+k,z+k+.38,rail,0,s*34.6)
     for(let k of [2,18])tube([s*30,36,z+k],[s*34,32,z+k],.33,rail)
    }
    fence(s*30,sunDeck,-109,166)
    for(let z=-99;z<138;z+=12){
     tier(sunDeck+.1,1,2,z,z+7,z%8===1?white:sea,0,s*22)
     tier(sunDeck+1.1,1.5,2,z+5,z+7,sea,.3,s*22)
     // Leave open stretches between couples at the promenade rail.
     if((z+111)%60===12)crowd.push([s*28,sunDeck,z],[s*28,sunDeck,z+5])
    }
    for(let y of [36,sunDeck+.1])lamps.tube([s*31.2,y,-130],[s*31.2,y,166],.61,sea)
   }
   for(let d=0;d<cabinDecks;d++)for(let x=-24;x<=24;x+=6){
    const y=37+d*6.5
    for(let z of [-146+d*2,193-d*7])if(x||z<0)tier(y,5.8,.3,z-.28,z+.28,rail,0,x)
   }
   for(let x=-30;x<=30;x+=6)tube([x,sunDeck+5.0,-142],[x,sunDeck+9.0,-140],.32,white)
   tier(sunDeck,5,35,-140,-110,white,1);tier(sunDeck+5.0,4,35,-142,-112,shadow,2);tier(sunDeck+9.0,1,36,-143,-110,white)
   railLights(body,tube,35.75,sunDeck+4.6,-138.8,1.62)
   // Bridge wings and a raked signal mast.
   for(const s of [-1,1]){
    for(let z=-139;z<-112;z+=5)tube([s*35,sunDeck+5.0,z],[s*33,sunDeck+9.0,z],.27,rail)
    tier(sunDeck+4.0,.6,2,-140,-131,ink,0,s*35)
    tube([s*9,sunDeck+9.5,-116],[0,sunDeck+24.5,-113],.45,rail)
   }
   tube([0,sunDeck+9.5,-116],[0,sunDeck+32.5,-112],.59,white)
   for(let y of [sunDeck+20.5,sunDeck+26.5])tube([-8,y,-113],[8,y,-113],.36,rail)
   for(let x of [-17,17])tube([x,sunDeck+9.5,-122],[x,sunDeck+16.5,-122],1.3,rail)
   body.add(figure(add=>{for(let x of [-17,17])add(x,sunDeck+17.5,-122,6,6,6,white)}))
   tier(sunDeck+.5,23,12,27,57,sea,4);tier(sunDeck+23.5,4,9,31,53,ink)
   for(let s of [-1,1]){
    for(let i=0;i<4;i++)tier(sunDeck+3.5+i*1.3,.65,.36,34,51,ink,0,s*(11.6-i*.22))
    for(let i=0;i<3;i++)tube([s*(10.2-i*.4),sunDeck+11.5+i*2,33],[s*(9.6-i*.4),sunDeck+14.5+i*2,49],.64,i===1?white:navy)
   }
   tier(sunDeck+21.5,2.1,8.6,30,54,white)
   for(let x of [-5,5])tube([x,sunDeck+25.5,42],[x,sunDeck+32.5,44],3,ink)
   for(let z of [-57,104]){
    tier(sunDeck,1.2,14,z-20,z+20,white)
    tier(sunDeck+1.2,.28,12,z-18,z+18,0x25cfe4)
    for(const s of [-1,1]){
     for(let j of [-12,0,12]){
      const x=s*18
      tube([x,sunDeck,z+j],[x,sunDeck+6.5,z+j],.15,rail)
      cap(Array.from({length:8},(_,k)=>[x+4.36*cos(k*PI/4),sunDeck+5.5,z+j+4.36*sin(k*PI/4)]),sea)
      for(let k=0;k<8;k++){
       const rim=i=>[x+4.36*cos(i*PI/4),sunDeck+5.5,z+j+4.36*sin(i*PI/4)]
       triangle(rim(k),rim(k+1),[x,sunDeck+7.2,z+j],k%2?white:sea)
      }
     }
     for(let k of [8,10])tube([s*k,sunDeck+1.5,z-17],[s*k,sunDeck+3.5,z-17],.17,rail)
     tube([s*8,sunDeck+3.5,z-17],[s*10,sunDeck+3.5,z-17],.17,rail)
    }
    lamps.tier(sunDeck+1.5,.1,11.9,z-17,z+17,0x16d8ff)
   }
   // Corkscrew slide with a central support, landing beside the aft pool.
   tube([0,sunDeck-.5,73],[0,sunDeck+20.5,73],1.2,white)
   const slide=i=>[11*cos(i*.24),sunDeck+21.5-i*.41,73+11*sin(i*.24)]
   for(let i=0;i<45;i++)tube(slide(i),slide(i+1),1.7,i%9<5?orange:0xffce44)
   for(let s of [-1,1])for(let i=0;i<46;i++){
    let z=-108+i*6
    lamps.tube([s*30,sunDeck+4.5+3*cos(i*PI/8),z],[s*30,sunDeck+5.5+3*cos(i*PI/8),z],.64,i%2?0xffbc65:0xff608b)
    if(i%8===0)tube([s*30,sunDeck-.5,z],[s*30,sunDeck+8.5,z],.18,white)
    if(i)tube([s*30,sunDeck+5.5+3*cos((i-1)*PI/8),z-6],[s*30,sunDeck+5.5+3*cos(i*PI/8),z],.1,ink)
   }
   const lights=lamps.mesh()
   lights.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
   body.add(lights)
   body.userData.stroke=()=>{
    lights.visible=weather.night.value>.01
    lights.material.opacity=weather.night.value*.92
   }
  }else{
   const palette=[0xb14b35,0x346284,0xb66a36,0x397877,0xe5d7bb,0x963833,0x355070]
   for(let row=0;row<12;row++)for(let i=-3;i<=3;i++){
    const x=i*8.7,z=-132+row*26
    if(row===9||row===0&&abs(i)>2||!i&&[2,5,8].includes(row))continue
    let count=2+((row*7+i*i)%3)
    for(let k=0;k<count;k++){
     const y=26+k*8.5
     tier(y,8.1,4.17,z,z+25,palette[(row*11+i+7+k*3)%7],0,x)
     const paint=palette[(row*11+i+7+k*3)%7]
     if(abs(i)===3){
      const rib=new T.Color(paint).multiplyScalar(.63).getHex()
      for(let j=1;j<25;j+=2)tier(y+.36,7.38,.14,z+j,z+j+.38,rib,0,x+Math.sign(i)*4.2)
     }
     // Exposed doors, paired locking bars and small freight plates.
     if(row===8||row===11){
      for(const dx of [-2.6,-.38,.38,2.6])tier(y+.32,7.4,.105,z+25,z+25.19,0x839096,0,x+dx)
      tier(y+5.31,1.25,.78,z+25,z+25.2,0xe1d7ad,0,x+1.55)
     }
    }
   }
   for(const s of [-1,1])yard.door(s*20,26,114,s,7,"steel")
   tier(26,44,20,102,126,white,3)
   for(let y=35;y<70;y+=5){
    for(const s of [-1,1]){
     for(let z=105;z<124;z+=4)tier(y,1.56,.21,z,z+2.13,glass,0,s*20)
     for(let x=-15;x<=15;x+=5)tier(y,1.56,1.35,114+s*12-.21,114+s*12+.21,glass,0,x)
    }
   }
   railLights(body,tube,33,79,99.2,1.62)
   tier(70,4,33,99,128,white);tier(74,4,33,99,128,glass,1);tier(78,1,34,98,129,white)
   for(let x=-30;x<=30;x+=4){
    for(const z of [99,128])tier(74,4,.21,z-.18,z+.18,rail,0,x)
   }
   for(const s of [-1,1]){
    for(const z of [104,122])tube([s*19,57,z],[s*31,70,z],.81,rail)
    fence(s*32,79,100,127)
    for(const z of [-106,148]){
     tier(26,1,2,z,z+8,ink,0,s*31)
     for(const j of [2,6])tube([s*31,27,z+j],[s*31,29,z+j],1.04,0x58626a)
    }
    for(let j=0;j<7;j++)tier(49+j*1.65,.69,.27,186,191,ink,0,s*(6.9-j*.085))
    tube([s*4,68,188],[s*4,73,188],1.75,ink,10)
    // Aft rescue craft and davits, clear of the stacks.
    for(const z of [106,122])tube([s*19,49,z],[s*26,44,z],.5,rail)
    tube([s*26,42,105],[s*26,42,123],2.85,orange,10)
    tier(44,1.6,1.76,108,120,rail,.48,s*26)
    crowd.push([s*29,79,108],[s*28,79,114])
   }
   for(let x of [-11,11]){
    tube([x,79,115],[x,92,115],.6,rail)
    tube([x-6,90,115],[x+6,90,115],.46,rail)
   }
   tier(26,39,8,183,194,orange,2);tier(65,5,7,184,193,ink)
   for(let z of [-68,10,88]){
    tube([0,26,z],[0,79,z],1.6,0xe7b958)
    tier(68,5,3,z+1,z+6,0xe7b958)
    tier(70,2,3.1,z+2,z+5,glass)
    tube([0,73,z],[0,62,z-45],1.12,0xe7b958)
    tube([0,79,z],[0,63,z-45],.28,ink)
   }
  }
 }
 const shell=yard.mesh()
 marineWindows(shell.geometry,shell.material)
 body.add(shell)
 fleetFittings(body,kind)
 if(cat)body.add(crewRig(crowd.map(([x,y,z],i)=>[
  x,y,z,-Math.sign(x)*(i%2?2.24:.8),[orange,ink,sea,white][i],i%2?sea:ink,
  i%3?0xd29a70:0x965c40,i%2?white:navy,i%2?'strap':'watch'
 ])))
 else if(crowd.length)body.add(crewRig(crowd.map(([x,y,z],i)=>{
  const coat=[orange,ink,sea,white][i%4]
  const cabin=y<sunDeck
  return [x,y,z,-Math.sign(x)*(cabin?1.57+.26*sin(i):i%2?.69:2.43),coat,coat,i%3?0xd29a70:0x965c40,
   [white,sea,ink,orange][i%4],i%3?'watch':'cap',cabin?.56:.8]
 }).concat(guests)))
 return body
}

function boardGroup(){
 const body=new T.Group(),boards=Array.from({length:3},(_,i)=>paddleboard(i))
 body.add(...boards)
 body.userData.repaint=()=>{
  boards[2].visible=Math.random()<.53
  boards.forEach((board,i)=>{
   board.position.set((i-(boards[2].visible?1:.5))*11,0,i===1?-7:5)
   board.userData.repaint?.()
  })
 }
 body.userData.stroke=time=>boards.forEach((board,i)=>board.userData.stroke(time+i*.63))
 body.userData.repaint()
 return body
}

// A travelling V. Feet, breast, white chin strap and neck share a draw call.
function gooseFlight(){
 const body=new T.Group(),flock={kind:'Canada geese',body,r:62,eye:0,range:1280,origin:new V()}
 const black=0x241f20,back=0x675747
 const offsets=Array.from({length:8},(_,i)=>[(i%2?1:-1)*Math.ceil(i/2)*14,1.6*sin(i),Math.ceil(i/2)*13-25])
 body.add(figure(add=>{
  for(const [x,y,z] of offsets){
   add(x,y,z,1.37,1.21,3.16,0xd8cab4)
   add(x,y+.48,z+.55,1.5,.94,3,back)
   add(x,y,z+3,.99,.44,1.39,black)
   add(x,y+.55,z-3.54,.53,.55,2.35,black,0,.19)
   add(x,y+1,z-5.72,.71,.73,.96,black)
   add(x,y+.8,z-6.76,.44,.28,.75,black)
   add(x,y+.59,z-5.83,.745,.31,.46,white)
   for(const side of [-1,1]){
    add(x+.644*side,y+1.19,z-6.04,.091,.144,.157,0x583c29)
    add(x+.709*side,y+1.2,z-6.05,.063,.108,.105,0x090d10)
    add(x+.76*side,y+1.24,z-6.1,.026,.035,.035,white)
   }
  }
 }))
 // Fold the legs back under the tail, with the webbing nearly closed in flight.
 const feet=shipyard()
 offsets.forEach(([x,y,z],i)=>{
  for(const side of [-1,1]){
   const tilt=.09*sin(i*2.7+side)
   const foot=(u,h,d)=>[x+side*(.53+u+.055*d),y-.98+h+tilt*d*.34,z+1.32+d]
   const ankle=foot(0,-.06,1.52)
   feet.tube(foot(-.08,.12,0),ankle,.127,0x393432)
   const toes=[-1,0,1].map(j=>foot(.32*j,.02-.1*j,3.03-.2*abs(j)))
   for(let j=0;j<3;j++){
    feet.tube(ankle,toes[j],.067,0x272427)
    if(j){
     const web=foot((j-1.5)*.3,-.06,2.64)
     feet.triangle(ankle,toes[j-1],web,0x3c3534)
     feet.triangle(ankle,web,toes[j],0x3c3534)
    }
   }
  }
 })
 body.add(feet.mesh())
 // Both wings use outward-facing geometry. A bent wrist trails the
 // shoulder on the upstroke and extends again on the downstroke.
 const wing=shipyard(),beatClock={value:0}
 for(const side of [-1,1]){
  const pt=(x,y,z)=>[side*x,y,z]
  let prev
  for(const [x,y,lead,trail,h] of [[.6,0,-1.86,2.1,.49],[2.6,.23,-2.31,2.28,.4],[4.9,.53,-2.1,1.68,.32],[6.5,.6,-1.77,1.27,.26],[8,.57,-.91,1.17,.23],[9.1,.44,.18,1.4,.1],[10.35,.28,1.65,1.79,.04]]){
   const rim=Array.from({length:12},(_,j)=>{
    const a=PI*j/6
    return pt(x,y+h*sin(a),(lead+trail)*.5+(trail-lead)*.5*cos(a))
   })
   if(prev)wing.bridge(prev,rim,x>8?0x302c29:back)
   prev=rim
  }
  function feather(x,y,z,u,v,w,width,tone){
   const len=Math.hypot(u-x,w-z)
   let last
   for(const [f,k] of [[0,.61],[.5,1],[.84,.78],[.98,.35],[1,.05]]){
    const r=width*k
    const row=[-1,0,1].map(j=>pt(x+(u-x)*f+j*r*(w-z)/len,y+(v-y)*f-.036*abs(j),z+(w-z)*f-j*r*(u-x)/len))
    if(last)for(let j=0;j<2;j++){
     wing.triangle(last[j],row[j],row[j+1],tone)
     wing.triangle(last[j],row[j+1],last[j+1],tone)
    }
    last=row
   }
  }
  for(let j=0;j<10;j++){
   const x=1.05+j*.57,y=.12*x
   feather(x,y,.31,x+.48,y-.18,3.18-.067*j,.41,j%2?0x4b413b:0x433933)
   feather(x,y+.23,-.94,x+.42,y+.13,1.72-.08*j,.38,j%2?0x786858:0x716050)
  }
  for(let j=0;j<8;j++){
   const f=j/7
   feather(6.18,.6,-1.18+f*2.51,10.82-3.69*f*f,.22+.19*f,1.75+1.57*f,.37-.091*f,j%2?0x292727:0x35302e)
  }
 }
 const part=wing.mesh(),wings=new T.InstancedMesh(part.geometry,part.material,offsets.length)
 part.material.onBeforeCompile=shader=>{
  shader.uniforms.beatTime=beatClock
  shader.vertexShader='uniform float beatTime;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',`
   #include <beginnormal_vertex>
   float id=float(gl_InstanceID),span=abs(position.x);
   float beat=beatTime*(8.3+.34*sin(id*4.))+id*1.41;
   float effort=smoothstep(-.82,.14,sin(beatTime*.83+id*.31));
   float shoulder=.045+effort*.53*sin(beat);
   float wrist=-.09+effort*(.48*sin(beat-.94)-.13);
   float turn=sign(position.x)*(shoulder+wrist*smoothstep(4.5,7.5,span));
   objectNormal.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*objectNormal.xy;
  `).replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float tip=max(0.,span-5.75);
   vec2 wingPos=vec2(span-tip,position.y)+tip*vec2(cos(wrist),sin(wrist));
   wingPos=mat2(cos(shoulder),sin(shoulder),-sin(shoulder),cos(shoulder))*wingPos;
   transformed.xy=vec2(sign(position.x)*wingPos.x,wingPos.y);
   transformed.z+=.16*tip*effort*(1.+cos(beat));
  `)
 }
 offsets.forEach(([x,y,z],i)=>wings.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+.49,z)))
 wings.frustumCulled=false;body.add(wings);body.visible=false;S.add(body)
 flock.animate=(time=t)=>{beatClock.value=time}
 flock.reset=()=>{flock.start=undefined;flock.next=Math.random()<.45?t+108+Math.random()*50:Infinity;body.position.set(50000,245,0)}
 flock.reset()
 flock.travel=()=>{
  if(logbook.started&&logbook.elapsed>90&&!secured&&t>=flock.next&&speed>2&&
     !pacing.occupied&&!incident&&!flight.body.visible&&!pod.length&&t>=pacing.breather&&
     t>=pacing.rest&&(!mission||leg<goal)&&!(plan.rescue&&!logbook.requests&&rescueReady())){
   pacing.flockUntil=t+36
   pacing.patrolAfter=Math.max(pacing.patrolAfter,t+90)
   const side=Math.random()<.5?-1:1
   flock.heading=yaw+side*PI/2
   body.rotation.y=-flock.heading
   flock.origin.set(x+sin(yaw)*1110,230+70*Math.random(),z-cos(yaw)*1110)
   flock.start=t;flock.next=t+158+Math.random()*98
  }
  if(flock.start!==undefined){
   const d=(t-flock.start)*112-2380
   body.position.set(flock.origin.x+sin(flock.heading)*d,flock.origin.y,flock.origin.z-cos(flock.heading)*d)
  }
 }
 coastScenes.push(flock)
}

function gullRock(site){
 const scene=shoreScene(site,'Perched gulls',25,11,98,840),{body}=scene
 const yard=shipyard(),heads=[]
 const crag=(y,r)=>Array.from({length:14},(_,i)=>{
  const a=i*PI/7,k=r*(1+.12*sin(i*7.1+y)+.09*cos(3*a))
  return [k*cos(a),y+(y===12?0:.67*sin(i*5+y)),k*.69*sin(a)]
 })
 let last=crag(-6,26)
 for(const [y,r,c] of [[2,23,0x313d39],[5,20,0x60564a],[11,15,0x807b72],[12,14,0xbdb5a5]]){
  let ring=crag(y,r);yard.bridge(last,ring,c);last=ring
 }
 yard.cap(last,0x918d81)
 // Broken shelves around the tidal band, with smaller, darker feet.
 for(let i=0;i<17;i++){
  const a=i*2.4,r=16+5*sin(i*7),x=r*cos(a),z=r*.69*sin(a)
  const shelf=(h,k)=>Array.from({length:6},(_,j)=>{
   const f=j*PI/3+i
   return [x+k*cos(f),h+.97*sin(i+j*1.9),z+k*.77*sin(f)]
  })
  const base=shelf(-3,6.4),lip=shelf(1.9,5.9),height=5.4+3.1*cos(i*7)
  const rim=shelf(height,4.1+sin(i)),top=shelf(height+1.15,2.6+sin(i))
  yard.bridge(base,lip,0x373d37)
  const split=shelf(height*.64,5.33)
  yard.bridge(lip,split,0x494844)
  yard.bridge(split,rim,[0x524d46,0x655f59,0x5e5855][i%3])
  yard.bridge(rim,top,0x706b63);yard.cap(top,0x827b70)
 }
 const stone=yard.mesh()
 stone.material.onBeforeCompile=shader=>{
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec3 ledge;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ledge=position;')
  shader.fragmentShader='varying vec3 ledge; uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 site=(ledge.xz+vec2(-.47,.36)*ledge.y)/128.;
   vec3 veins=texture2D(grain,site*.43).rgb;
   vec3 grit=texture2D(grain,site*3.8).rgb;
   grit=mix(grit,texture2D(grain,(ledge.xy+ledge.z*vec2(.31,.14))*.081).rgb,.52);
   float damp=1.-smoothstep(1.2,3.9,ledge.y+veins.r*1.8);
   float seam=ledge.y*1.25+ledge.x*.38+ledge.z*.23+veins.g*5.7+grit.r*1.12;
   float cracks=smoothstep(.79,.995,sin(seam))*(1.-smoothstep(.2,1.9,fwidth(seam)));
   float lichen=smoothstep(.59,.8,.72*veins.b+.28*grit.g);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.19,.067),lichen*.69);
   diffuseColor.rgb*= (.44+.59*veins.r+.64*grit.b)*(1.-.22*cracks*smoothstep(.28,.67,veins.r));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.037,.058,.031)*(.5+grit.g),damp*.84);
  `)
 }
 const wrack=figure(add=>{
  for(let j=0;j<82;j++){
   const a=j*2.4,r=7+6*sin(j*4.1),k=.1+.29*cos(j)**2
   add(r*cos(a),12,r*.66*sin(a),1.5*k,k*.64,k,j%3?0x726d62:0xa99f86)
  }
 })
 body.add(stone,wrack)
 for(const [x,z,s] of [[-10,1,-1],[-3,-5,-1],[3,3,1],[10,-2,1]]){
  const bird=new T.Group(),feet=[],wings=[]
  const young=x===-3
  const torso=figure(add=>{
   const mantle=young?0x998c7b:0x8797a5
   add(x,14.53,z,2.57,1.36,1.32,0xf3f1e9)
   add(x+s*1.36,15.12,z,1.38,1.53,1.15,0xf8f6ed)
   add(x-s*.78,15.19,z,2.48,.96,1.37,mantle)
   for(let j of [-1,1]){
    // Overlapping scapulars follow the wing curve. One bird retains
    // the mottled buff edges of immature plumage.
    for(let row=0;row<3;row++)for(let n=0;n<7;n++){
     const f=n/6,a=.53-row*.39+.14*f,u=x+s*(.39-2.91*f-.14*row)
     const y=14.91+a+.19*f,v=z+j*(1.41-.24*a*a-.27*f*f)
     add(u,y,v,.56,.164,.108,young?(n%2?0x8f7965:0xb29e86):row===0?0x9aaab5:0xb6c2cb,-s*(.16+.2*f))
     add(u-.4*s,y+.088,v+j*.018,.19,.092,.083,young?0xdac7a8:0xe2e6e5,-s*.28)
    }
    const legs=shipyard()
    const ankle=[x-s*.16,12.78,z+j*.49],toe=[x+s*.07,12.07,z+j*.51]
    legs.tube([x+s*.14,13.94,z+j*.52],ankle,.114,0xc37d63)
    legs.tube(ankle,toe,.087,0xdf9b77)
    for(const k of [-1,1])legs.triangle(toe,[x+s*.93,12.05,z+j*.51],[x+s*.68,12.05,z+j*.51+k*.36],0xe0a077)
    const foot=legs.mesh()
    foot.position.set(x,13.94,z+j*.52)
    foot.geometry.translate(-x,-13.94,-z-j*.52)
    bird.add(foot);feet.push(foot)
    for(let k=0;k<6;k++){
     const d=k/5
     add(x-s*(2.47+.82*d),14.63+.83*d,z+j*(1.02-.45*d),1.43,.19,.2,0x30394a, s*-.12)
     add(x-s*(3.79+.82*d),14.78+.83*d,z+j*(1.02-.45*d),.18,.123,.14,0xebe9da)
     add(x-s*(.61+d),14.36+d*1.25,z+j*(1.26-.5*d*d),1.84,.26,.21,k%2?mantle:0xaab4bd,-s*.17)
    }
   }
  })
   const head=figure(part=>{
    part(0,0,0,1.23,1.24,1.12,0xfcfaf3)
    part(.46,-.37,0,1.03,.74,.91,0xf5f3e9)
    for(const j of [-1,1]){
     for(let n=0;n<6;n++)part(-.68+.12*n,.05-.09*n,j*(.93+.025*n),.29,.063,.052,young?0xab9580:0xe4e3db,.33)
     part(.48,.23,j*1.007,.234,.219,.118,0xb74c23)
     part(.48,.23,j*1.057,.19,.186,.114,0xe5c369)
     part(.49,.23,j*1.127,.126,.136,.078,0x131519)
     part(.54,.29,j*1.197,.043,.044,.023,white)
    }
   })
   const topBill=shipyard()
   gullBill(topBill,(x,y,z)=>[x,y,z],young,true);head.add(topBill.mesh())
   const jaw=figure(add=>{
    add(.67,0,0,.86,.1,.217,young?0x634e43:0xf5b637)
    for(const side of [-1,1])add(1.23,-.023,side*.17,.18,.105,.062,young?0x392b26:0xc23f1c)
   })
   jaw.position.set(1.08,-.33,0);head.add(jaw)
   head.position.set(x+s*1.83,16.38,z)
   for(const side of [-1,1]){
    const wing=shipyard()
    const shoulder=[s*1,0,0],elbow=[s*.3,.5,side*4],tip=[-s*2.2,.21,side*7.3]
    wing.triangle(shoulder,elbow,[-s*2,0,0],0xbac8ce)
    wing.triangle([-s*2,0,0],elbow,[-s*2,.15,side*4],0xe5e7e6)
    wing.triangle(elbow,tip,[-s*2,.15,side*4],0xa1acb3,0x202c36,0x455464)
    for(let j=0;j<8;j++){
     const k=j/7
     wing.triangle([s*(.17-1.87*k),.43,side*3.76],[-s*(1.84+1.63*k),.17,side*(7.56-2.68*k)],[-s*(1.52+1.65*k),.26,side*(6.82-2.64*k)],0xaebdc9,0x29313c,0x464f5a)
    }
    const panel=wing.mesh()
    panel.position.set(x,15,z);bird.add(panel);wings.push(panel)
   }
   bird.add(head,torso);body.add(bird)
   heads.push({head,jaw,s,bird,feet,wings,x,z})
 }
 scene.react=(range,blast)=>{
  if(range>1050)scene.reactionAt=undefined
  if(scene.reactionAt===undefined&&(blast&&range<750||range<260&&abs(speed)>3||
     range<500&&abs(passingWash(body.position.x,body.position.z))>.25))scene.reactionAt=t+.08+range/2200
  const age=t-(scene.reactionAt??-Infinity)
  scene.away=age>.45&&age<9.3
 }
 scene.animate=(time=t)=>{
  const launch=scene.reactionAt??-100
  heads.forEach(({head,jaw,s,bird,feet,wings,x:u,z:v},i)=>{
  const age=time-launch-i*.27
  const lift=smooth(0,1.8,age)*(1-smooth(6,9,age))
  const span=smooth(0,.36,age)*(1-smooth(8.65,9.2,age))
  const arc=PI*2*smooth(0,9,age)
  const a=-s*arc
  bird.position.set(s*18*sin(arc)+u*(1-cos(a))-v*sin(a),lift*(15+3*i+2*sin(3*age)),
   (1-cos(arc))*(11+i*3)+v*(1-cos(a))+u*sin(a))
  bird.rotation.y=a
  const cycle=(time*(.92+.035*i)+i*4.2)%16
  const tuck=smooth(1,1.8,cycle)*(1-smooth(5,6,cycle))*(1-span)
  const stretch=smooth(10,11,cycle)*(1-smooth(11.6,12.7,cycle))*(1-span)
  feet.forEach((foot,j)=>{
   const fold=j===i%2?tuck:0
   foot.rotation.z=-s*fold*1.19
   foot.scale.y=1-.68*fold
   foot.visible=lift<.18
  })
  wings.forEach((w,j)=>{
   const reach=j===i%2?stretch:0
   w.visible=span+reach>.001;w.scale.z=span+.73*reach
   w.rotation.x=(j?1:-1)*((.18+.68*cos(age*9+i))*span-.67*reach)
  })
  const call=max(0,cos(time*.89+i*4))**36*(1-lift)
  const preen=smooth(6.3,7.1,cycle)*(1-smooth(8.6,9.5,cycle))*(1-span)*(1-call)
  jaw.rotation.z=-.014-.36*call
  head.position.y=16.38+.08*sin(time*2+i)+.19*call-(.37+.14*sin(10*time))*preen
  head.rotation.y=(s<0?PI:0)+1.35*(smooth(-.8,.8,sin(time*(.87+.1*i)+i*3))-.5)*(1-preen)+preen*2.31
  head.rotation.z=.41*call-.37*preen+.12*sin(time*3+i)-.65*max(0,sin(time+i*2))**12*(1-lift)
  })
 }
 obstacle([body.position.x,body.position.z],scene.angle,46,32)
}

function dockHands(scene,residential,paint){
 const moving=[]
 for(const side of [-1,1]){
  const worker=new T.Group(),kit=shipyard(),coat=side>0?0xd7682c:0x1d6679
  const legs=[]
  for(let j of [-1,1]){
   const leg=figure(add=>{
    add(0,-.64,0,.496,1.03,.551,navy)
    add(0,-1.79,.08,.415,.884,.443,navy)
    add(0,-2.715,.25,.505,.127,.91,0x211c19)
    add(0,-2.3,.79,.28,.071,.094,0xd5c695)
    add(0,-2.48,.25,.5,.37,.88,0x3e3530)
   })
   leg.position.set(j*.53,2.8,0);worker.add(leg);legs.push(leg)
   kit.tube([j,5,0],[j*1.54,3.63,1.66],.42,coat)
   kit.tube([j*1.54,3.63,1.66],[j*1.54,4,2.3],.31,0xe0a475)
  }
  kit.tier(3.1,1.65,1.5,1,3.36,paint)
  kit.tier(4.75,.22,1.58,.93,3.43,white)
  const skin=side>0?0xca8c62:0x985437
  const head=fittedHead(worker,skin,0x352926,side,0,6.14,.09,.604,add=>{
   add(0,.19,.32,.874,.88,.659,0x352926)
   add(0,.74,0,.97,.528,.96,navy)
   add(0,.61,-.82,.866,.089,.73,navy)
  })
  head.rotation.y=PI
  worker.add(kit.mesh(),figure(add=>{
   add(0,4.17,0,1.22,1.73,.89,coat)
   add(0,5.52,.026,.337,.63,.34,skin)
   add(0,4.22,.86,.063,1.28,.067,navy)
   for(const j of [-1,1]){
    add(j*1.54,3.63,1.66,.39,.41,.414,coat)
    add(j*1.54,4,2.32,.29,.291,.327,skin)
    add(j*1.33,4.12,2.25,.127,.18,.176,skin)
    add(j*.86,5,.49,.209,.634,.256,0xffd26b)
   }
  }))
  worker.position.x=residential?side*28:side*50
  scene.body.add(worker)
  moving.push([worker,legs,head])
 }

 scene.animate=(time=t)=>moving.forEach(([worker,legs,head],i)=>{
  const a=time*.48+PI*i,step=sin(time*5.7+i)*cos(a)
  worker.position.setY(2.4+.2*abs(step));worker.position.z=20+14*sin(a)
  worker.rotation.y=PI*smooth(-.27,.27,-cos(a))
  head.rotation.y=PI+.21*sin(time*1.37+i);head.rotation.x=.13+.04*step
  legs[0].rotation.x=step*.62;legs[1].rotation.x=-step*.62
 })
}

// Local -Z faces the fire. Loft sleeves and coats on anatomical stations
// so a sleeve follows the elbow rather than a stack of separate joints.
// Single indexed surface from chin to crown. The rows set jaw width,
// front/back depth and nasal projection. Paint follows the same contours.
function portraitSurface(skin,hair,variant,n=48){
 const rows=[
  [-1,.035,.57,.05,0],[-.935,.31,.48,.287,0],[-.84,.47,.28,.514,0],
  [-.71,.575,.134,.659,0],[-.62,.622,.064,.762,0],[-.57,.654,.025,.811,0],
  [-.53,.66,.012,.807,0],[-.48,.67,0,.844,0],[-.4,.69,-.027,.789,0],
  [-.32,.704,-.039,.782,.02],[-.275,.72,-.047,.784,.166],
  [-.226,.74,-.04,.79,.267],[-.14,.759,-.037,.802,.221],
  [-.04,.77,-.047,.809,.161],[.057,.779,-.06,.811,.119],
  [.125,.78,-.066,.833,.081],[.208,.79,-.051,.872,.042],
  [.28,.797,-.05,.884,0],[.49,.781,-.074,.887,0],[.69,.74,-.097,.844,0],
  [.86,.621,-.116,.703,0],[1.016,.387,-.126,.455,0],[1.09,.001,-.12,.003,0]]
 const g=new T.BufferGeometry(),points=[],colors=[],indices=[]
 const tone=new T.Color(skin),beard=new T.Color(hair),lip=new T.Color(0x964e42)
 const gauss=x=>Math.exp(-x*x)
 for(let i=0;i<rows.length;i++){
  const [y,w,c,d,nose]=rows[i]
  for(let j=0;j<n;j++){
   const theta=2*PI*j/n,a=cos(theta),x=w*sin(theta),u=abs(x)
   const near=a>0?1:0,eye=gauss((u-.314)/.205)*gauss((y-.064)/.12)*near
   const cheek=gauss((u-.444)/.242)*gauss((y+.146)/.19)*near
   const mouth=gauss((y+.53)/.067)*gauss((u/.238)**2)*near
   const z=c+d*a+.088*cheek-.056*eye+near*(nose*gauss(x/.12)+.064*gauss((u-.132)/.078)*gauss((y+.264)/.06))
   points.push(x*(1+variant*.052*max(0,-y)),y+.036*mouth*u/.238,-z)
   const paint=tone.clone().lerp(lip,.75*mouth+.16*cheek).multiplyScalar(.97-.26*eye-.12*max(0,-y))
   if(variant>0&&y<-.35&&u>.18+(.74+y)*.33)paint.lerp(beard,.29)
   colors.push(paint.r,paint.g,paint.b)
   if(i){
    const k=i*n+j,l=i*n+(j+1)%n
    indices.push(k-n,k,l,l,l-n,k-n)
   }
  }
 }
 g.setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals()
 return new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}))
}
function portraitEyes(add,hair,skin){
 for(const j of [-1,1]){
  add(j*.766,-.054,0,.122,.247,.155,skin)
  add(j*.311,.063,-.739,.145,.051,.046,0xc8aa8f,0,0,-j*.42)
  add(j*.297,.063,-.781,.052,.049,.024,0x31251f)
  add(j*.287,.077,-.804,.011,.012,.009,0xffebce)
  add(j*.311,.107,-.757,.15,.016,.037,0x533828,0,0,-j*.42)
  add(j*.324,.255,-.777,.177,.033,.054,hair,-j*.134,0,-j*.42)
  add(j*.106,-.284,-.932,.041,.016,.022,0x66382a)
  add(j*.112,-.526,-.813,.123,.014,.019,0x6b392d,j*.126,0,-j*.155)
 }
}
// Close-ups and crowds use the same chin-to-crown sections. Crowd faces
// share a neutral mesh, tinted per person and driven by the existing pose.
let crowdPortrait
// Use the unposed coordinates so fibres stay pinned to moving sleeves.
// The face, flotation fabric and outerwear each use their existing batch.
function wornFinish(material,type){
 const setup=material.onBeforeCompile
 material.customProgramCacheKey=()=> 'wardrobe-'+type
 material.onBeforeCompile=shader=>{
  setup.call(material,shader)
  Object.assign(shader.uniforms,{weaveMap:{value:grain},wearSun:weather.lightDir,wearRain:weather.rainfall,
   wearNight:weather.night,wearDetail:enhanced})
  shader.vertexShader='varying vec3 garment;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n garment=position;')
  shader.fragmentShader='uniform vec3 wearSun;uniform float wearRain,wearNight,wearDetail;uniform sampler2D weaveMap;varying vec3 garment;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(wearDetail>.5){
    vec3 view=normalize(vViewPosition);
    vec3 sun=mat3(viewMatrix)*wearSun;
    float edge=1.-clamp(dot(view,normal),0.,1.);
    float light=(1.-wearNight)*(1.-.72*wearRain);
    float facing=clamp(dot(normal,sun),0.,1.);
    ${type==='face'?`
     float wrap=max(0.,.47+dot(normal,sun))-.93*facing;
     outgoingLight+=diffuseColor.rgb*vec3(.29,.138,.09)*wrap*light;
     outgoingLight+=vec3(.16,.067,.037)*edge*edge*light*(.21+.79*facing);
    `:`
     vec2 uv=vec2(garment.x+.47*garment.z,garment.y-.22*garment.z);
     float visible=1.-smoothstep(.06,.32,length(fwidth(uv)));
     vec2 weave=texture2D(weaveMap,uv*vec2(.09,.17)).rg;
     float fold=sin(uv.y*23.+sin(uv.x*5.)+weave.g);
     outgoingLight*=1.+visible*(.18*(weave.r-.5)+.054*fold);
     float fuzz=edge*edge*(.24+.76*facing);
     outgoingLight+=light*fuzz*(.12*diffuseColor.rgb+vec3(.016,.021,.025));
     ${type==='vest'?`
      float gloss=pow(max(0.,dot(reflect(-view,normal),sun)),18.);
      outgoingLight+=light*vec3(.145,.14,.12)*gloss;
     `:''}
    `}
   }
   #include <opaque_fragment>`)
 }
 return material
}
function faceBatch(parent,tones){
 if(!crowdPortrait){
  crowdPortrait=portraitSurface(0xffffff,0,0,24)
  wornFinish(crowdPortrait.material,'face')
 }
 const faces=new T.InstancedMesh(crowdPortrait.geometry,crowdPortrait.material,tones.length)
 faces.name='Faces'
 faces.instanceMatrix.setUsage(T.DynamicDrawUsage)
 tones.forEach((tone,i)=>faces.setColorAt(i,new T.Color(tone)))
 parent.add(faces)
 return faces
}
function fittedHead(parent,skin,hair,variant,x,y,z,k,style){
 const head=figure(add=>{
  portraitEyes(add,hair,skin)
  style(add)
 })
 head.add(portraitSurface(skin,hair,variant))
 head.position.set(x,y,z);head.scale.setScalar(k)
 parent.add(head)
 return head
}
function seatedCamper(side,kit){
 const skin=side>0?0xd79565:0xa56849,hair=side>0?0x452f26:0x261c1c
 const coat=side>0?0xad422c:0x305872,trim=side>0?0x792c24:0x233e50
 const denim=0x263441,sole=0x242122,boot=0x604133
 const point=(x,y,z)=>[side*(8+z),y,6-side*x]
 // Right vector and forward vector form a right handed frame.
 const group=new T.Group(),clothes=shipyard(),{tube}=clothes
 group.position.set(side*8,0,6);group.rotation.y=side*PI/2
 function profile(rows,color){
  let prev
  for(const [x,y,z,w,d] of rows){
   const ring=Array.from({length:16},(_,i)=>[x+w*cos(i*PI/8),y,z+d*sin(i*PI/8)])
   if(prev)clothes.bridge(prev,ring,color)
   else clothes.cap(ring,color)
   prev=ring
  }
  clothes.cap(prev,color)
 }
 function limb(a,b,r,s,tone,target=clothes){
  const axis=new V(...b).sub(new V(...a)).normalize(),u=axis.clone().cross(new V(1,0,0)).normalize(),v=u.clone().cross(axis)
  const ring=(p,r)=>Array.from({length:10},(_,i)=>new V(...p).addScaledVector(u,r*cos(i*PI/5)).addScaledVector(v,r*sin(i*PI/5)).toArray())
  const start=ring(a,r),end=ring(b,s)
  target.bridge(start,end,tone);target.cap(start,tone);target.cap(end,tone)
 }
 const w=side>0?1.22:1.12
 profile([[0,4.75,0,1,.73],[0,5.15,-.11,1.17,.97],[0,5.72,-.19,1.08,.88],
  [0,6.63,-.37,w,.89],[0,7.32,-.51,w+.04,.79],[0,7.59,-.53,.83,.61],[0,7.78,-.56,.57,.5]],coat)
 profile([[0,4.83,0,1.09,.83],[0,5.07,-.1,1.19,.98]],trim)
 profile([[0,7.43,-.34,1.05,.85],[0,7.72,-.25,1.09,.88],[0,7.91,-.35,.92,.71]],trim)
 tube([0,5.11,-1.108],[0,7.52,-1.35],.046,0x31302b)
 tube([0,7.47,-1.37],[0,7.19,-1.4],.064,0xc9b28f)
 // Keep the skewer in the right hand. Pivot the free sleeve and hand
 // about the shoulder on the seaward camper only.
 const sleeve=shipyard()
 const parts=figure(add=>{
  add(0,7.96,-.75,.342,.726,.398,skin)
  for(const j of [-1,1]){
   const x=j*.74,knee=[x,5.02,-2.11+j*.23],foot=[x,2.92,-2.48+j*.43]
   limb([j*.54,5.18,-.06],knee,.65,.53,denim)
   limb(knee,foot,.51,.38,denim)
   add(...knee,.53,.53,.53,denim)
   const z=foot[2]-.18
   profile([[x,2.34,z,.46,.86],[x,2.54,z,.47,.87]],sole)
   profile([[x,2.52,z,.46,.85],[x,2.79,z,.44,.81],[x,3.1,z+.25,.36,.45]],boot)
   for(let i=0;i<3;i++)tube([x-.21,2.81+i*.08,z-.71+i*.14],[x+.21,2.81+i*.08,z-.71+i*.14],.029,0xc2ae87,4)
   const shoulder=[j*w,7.09,-.53],elbow=[j*1.42,5.92,-1.23],hand=[j*.87,5.82,-2.62]
   const mobile=j<0&&side>0
   if(!mobile)limb(shoulder,elbow,.47,.41,coat)
   add(...shoulder,.48,.47,.47,coat)
   if(mobile){
    limb(shoulder,elbow,.47,.41,coat,sleeve)
    limb(elbow,hand,.43,.32,coat,sleeve)
    limb([j*.96,5.84,-2.39],hand,.353,.34,trim,sleeve)
    limb(hand,[-.82,5.81,-3.16],.24,.21,skin,sleeve)
    limb([-.69,5.86,-2.75],[-.55,6,-3.01],.125,.09,skin,sleeve)
    continue
   }
   add(...elbow,.42,.42,.42,coat)
   limb(elbow,hand,.43,.32,coat)
   limb([j*.96,5.84,-2.39],hand,.353,.34,trim)
   add(j*.82,5.82,-2.83,.25,.29,.39,skin)
   add(j*.64,5.94,-2.99,.11,.17,.26,skin)
   for(let i=0;i<3;i++)add(j*.83,5.66+.115*i,-3.09,.2,.086,.16,skin)
   tube([j*.35,7.46,-1.26],[j*.28,6.85,-1.33],.029,0xd7cbaf,4)
   tube([j*.97,5.99,-.67],[j*.49,5.53,-1.01],.051,trim)
  }
 })
 const head=figure(add=>{
  portraitEyes(add,hair,skin)
  add(0,.34,.2,.897,.929,.85,hair)
  if(side<0){
   add(0,-.25,.67,.78,.99,.44,hair)
   add(0,.24,.92,.55,.52,.54,hair)
  }else{
   add(0,-.66,-.21,.684,.416,.658,hair)
   add(0,.76,0,.962,.672,.99,0x28525b)
   add(0,.52,0,.993,.244,1.009,0x35646b)
  }
  for(const j of [-1,1]){
   add(j*.729,.23,-.27,.131,.396,.29,hair)
  }
 })
 head.scale.setScalar(side>0?.704:.675)
 const face=portraitSurface(skin,hair,side)
 head.add(face)
 // Light the moving face in its own coordinates. The fire is below
 // the chin, so the forehead receives less fill than the cheeks.
 face.material.onBeforeCompile=shader=>{
  shader.uniforms.campClock=weather.weatherTime
  shader.vertexShader='varying float hearthFacing;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   hearthFacing=max(0.,dot(normal,normalize(vec3(0.,-.5,-1.))));
  `)
  shader.fragmentShader='uniform float campClock;varying float hearthFacing;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight+=hearthFacing*diffuseColor.rgb*vec3(.79,.34,.115)*(.76+.083*sin(campClock*11.)+.14*sin(campClock*3.6));
   #include <opaque_fragment>
  `)
 }
 head.position.set(0,8.66,-.91)
 const jacket=clothes.mesh()
 wornFinish(jacket.material,'cloth')
 for(const m of [parts,head,jacket]){
  if(m.isInstancedMesh)m.material=new T.MeshLambertMaterial()
  m.material.emissive.setRGB(.049,.013,.004)
  group.add(m)
 }
 const skewer=point(.82,5.84,-2.9),end=[1.32*side,5.41,6-side*.15]
 kit.tube(skewer,end,.064,0x70452c)
 kit.tube(end,[end[0]-side*.68,5.35,end[2]+side*.11],.32,0xf5dfbb,10)
 const arm=side>0?sleeve.mesh():null
 if(arm){
  arm.position.set(-w,7.09,-.53)
  arm.geometry.translate(w,-7.09,.53)
  wornFinish(arm.material,'cloth')
  group.add(arm)
 }
 group.userData.relax=(time,age=Infinity)=>{
  const t=time+side*2.3
  const look=smooth(.32,.96,sin(.73*t))
  head.rotation.set(-.32+.31*look+.023*sin(1.9*t),.16*cos(t*.76)+side*.21*look,.049*sin(.84*t))
  head.position.y=8.6+.035*cos(t*1.68)
  const elapsed=age-(side<0?.38:0)
  const lookOut=smooth(0,.65,elapsed)*(1-smooth(3.9,5.1,elapsed))
  head.rotation.y+=(side*1.14-head.rotation.y)*lookOut
  head.rotation.x+=.22*lookOut
  if(arm){
   const lift=smooth(.31,1.13,age)*(1-smooth(3.3,4.2,age))
   arm.rotation.set(2.01*lift,.24*lift,(.35+.28*sin(7.8*time))*lift,'ZXY')
  }
 }
 return group
}
function beachParty(scene,index){
 const body=scene.body
 const variants=[-1,1].map(side=>{
  const dome=campTent(side,false),tunnel=campTent(side,true)
  tunnel.visible=false
  body.add(dome,tunnel)
  return {dome,tunnel}
 })
 const toys=shipyard(),cx=index%2?22.9:-22.9
 for(let side of [-1,1]){
  if(side*cx>0)continue
  const z=11,x=side*21,h=scene.sandHeight(x,z)+.36
  let prev
  for(let i=-8;i<=8;i++){
   const w=1.96*(1-(i/8)**2),u=x+i*1.33,keel=h+.76+.55*(i/8)**4
   const ring=[[u,keel,z-w],[u,keel-.87*w,z],[u,keel,z+w],[u,keel+.47*w,z]]
   if(prev)toys.bridge(prev,ring,side<0?0xf09512:0xb93120)
   prev=ring
  }
  toys.tier(h+1.49,.26,2.24,z-.9,z+.9,navy,0,x)
  for(let j of [-1,1])toys.tier(h+1.74,.21,1.48,z+j-.41,z+j+.41,0xe5dfc6,0,x+j*6)
  toys.tube([x-6,h+1.85,z-1],[x+6,h+1.85,z+1],.15,white)
 }
 const kayaks=toys.mesh()
 const kids=new T.Group(),sand=shipyard(),nightGroup=new T.Group(),arms=[],play=[]
 // One building site between the tents and the pulled-up kayaks.
 const cz=7.4,h=scene.sandHeight(cx,cz)
 sand.tier(h-.95,1.92,1.94,cz-1,cz+1,0xbc935c,.18,cx)
 sand.tier(h-.25,1.07,.38,cz+.93,cz+1.04,0x684531,0,cx)
 for(const side of [-1,1]){
  const u=cx+1.38*side
  sand.tier(h-.42,2.12,.58,cz-.66,cz+.65,0xd6af75,.12,u)
  for(const k of [-1,1])sand.tier(h+1.7,.31,.14,cz-.48,cz+.47,0xe1bd82,0,u+k*.31)
 }
 sand.tube([cx,h+.93,cz],[cx,h+3.24,cz],.046,0x573a21)
 sand.triangle([cx,h+3.24,cz],[cx,h+2.62,cz],[cx+1,h+3.08,cz],0xba3826)
 for(const side of [-1,1]){
  const child=new T.Group(),x=cx+side*3.17,z=cz-.62
  const shirt=side<0?0xe76a25:0x379cb9,skin=side<0?0xb77b54:0xe4ab82
  child.position.set(x,scene.sandHeight(x,z),z)
  child.rotation.y=-side*1.12
  child.scale.setScalar(side<0?1:.92)
  kids.add(child)
  child.add(figure(add=>{
   for(const j of [-1,1]){
    add(.44*j,.28,-.26,.39,.36,.98,navy)
    add(.44*j,.62,.29,.41,.46,.67,navy)
    add(.44*j,.27,-1.14,.32,.32,.43,0x49332c)
   }
   add(0,1.55,.07,.79,1.05,.66,shirt,0,.23)
   add(0,.95,-.035,.752,.24,.63,side<0?0xb74726:0x296581)
   add(0,1.98,.19,.93,.468,.628,shirt)
   add(0,2.25,.32,.48,.18,.46,0xf5e2bd)
   add(0,1.7,.771,.24,.17,.061,0xffeace)
   add(0,2.43,.33,.263,.42,.244,skin)
  }))
  const hair=side<0?0x462820:0x834328
  const childHead=fittedHead(child,skin,hair,-1,0,2.95,.455,.646,add=>{
   add(0,.36,.235,.91,.881,.879,hair)
   for(const j of [-1,1])add(j*.74,.24,.13,.178,.446,.495,hair)
   if(side<0){
    add(0,.59,-.32,1.078,.134,1.39,0xffca4f)
    add(0,.78,0,.969,.545,.987,0xf5b73b)
   }else{
    add(0,.62,.99,.545,.541,.55,hair)
    add(0,.18,1.29,.386,.692,.379,hair,0,.21)
    add(0,.37,1.21,.428,.135,.405,0xefa12a)
   }
  })
  childHead.rotation.set(.19,PI,0)
  // Pivot at the shoulder. The bent forearm, palm and thumb move together.
  for(const j of [-1,1]){
   const limb=figure(add=>{
    add(0,-.41,.14,.27,.57,.27,shirt,0,-.36)
    add(0,-.89,.38,.202,.35,.204,skin,0,-.56)
    add(0,-1.25,.81,.18,.52,.18,skin,0,-.97)
    add(0,-1.54,1.29,.194,.13,.257,skin,0,.23)
    for(let k=-1;k<=1;k++)add(k*.11,-1.59,1.51,.063,.07,.148-.029*abs(k),skin,0,.28)
    add(-j*.165,-1.48,1.25,.092,.088,.17,skin,0,.28)
   })
   limb.position.set(j*.723,2.06,.21)
   child.add(limb)
   if(j===side)play.push(limb)
   else limb.rotation.x=.46
  }
 }
 for(const side of [-1,1]){
  // The blankets follow the sand. Resting campers look up from rolled pillows.
  const mat=shipyard(),u=side*12
  for(let j=0;j<11;j++){
   const a=u-6.05+j*1.1
   const pt=(x,z)=>[x,scene.sandHeight(x,z)+.19,z]
   const tone=[1,2,8,9].includes(j)?0xcc9348:0x356976
   for(let d=5.5;d<10.5;d++){
    const A=pt(a,d),B=pt(a+1.1,d),C=pt(a+1.1,d+1),D=pt(a,d+1)
    mat.triangle(A,B,C,tone);mat.triangle(A,C,D,tone)
   }
  }
  const camper=new T.Group(),shirt=side>0?0xd48332:0x6484ae
  camper.position.set(u,scene.sandHeight(u,8)+.49,8)
  camper.scale.setScalar(1.47)
  camper.rotation.y=side>0?PI:0
  camper.add(figure(add=>{
   add(-2.7,.3,0,1.14,.48,1.26,0xbeaf88)
   add(-2.63,.629,0,.763,.27,.901,0xad976d)
   add(-.68,.76,0,1.53,.69,.96,shirt)
   add(-1.53,.87,0,.52,.626,1.12,shirt)
   add(-1.85,1.12,0,.26,.48,.52,0xc08d68)
   add(.45,.6,0,.6,.57,.91,navy)
   for(const j of [-1,1]){
    const bend=j===side?.48:.08
    add(1.14,.58+bend,j*.51,1.02,.46,.456,navy,bend*.82)
    add(2.5,.53+bend,j*.51,1,.39,.38,navy,-bend*1.03)
    add(3.36,.62,j*.51,.404,.63,.396,0x594133)
    add(3.65,.62,j*.51,.119,.65,.407,0x2c2623)
   }
   add(-.59,.6,-1,1.22,.34,.32,shirt)
  }))
  const arm=figure(add=>{
   add(.115,.53,0,.37,.81,.373,shirt,-.21)
   add(.137,1.42,0,.261,.64,.259,0xc08d68,.25)
   add(.23,1.14,0,.33,.21,.34,shirt)
   add(.198,1.95,.17,.111,.189,.11,0xc08d68)
   add(0,1.87,0,.29,.34,.24,0xc08d68)
   add(.018,2.21,0,.088,.34,.1,0xc08d68)
  })
  const hair=side<0?0x46302a:0x302522
  const gaze=fittedHead(camper,0xc08d68,hair,side,-2.44,1.17,0,.606,add=>{
   for(const p of hairShape(side<0?'bob':'crop',false))add(...p,hair)
  })
  gaze.rotation.set(PI*.5,0,PI*.5,'XYZ')
  arm.position.set(-1.2,.68,.88);arms.push(arm);camper.add(arm)
  mat.tube([u-6,2.87,10.5],[u+6,2.87,10.5],.125,0xe7ad60,6)
  const blanket=mat.mesh()
  firelight(blanket)
  // These meshes use camper-local coordinates. Keep their warm fill local too.
  const fill=new T.MeshLambertMaterial({emissive:0x27150d})
  camper.children[0].material=arm.material=gaze.material=fill
  gaze.children[0].material.emissive.setRGB(.067,.018,.006)
  nightGroup.add(blanket,camper)
 }
 kids.add(sand.mesh())
 scene.blankets=nightGroup;scene.castle={kids,cx,h}
 body.add(kids,kayaks,nightGroup)
 scene.stargaze=time=>{
  nightGroup.visible=weather.night.value>.55
  kids.visible=!nightGroup.visible&&!!scene.familyCamp
  kayaks.visible=!nightGroup.visible&&!!scene.paddling
  if(kids.visible)play.forEach((arm,i)=>{
   arm.rotation.x=-.27-.29*sin(time*(i?2.38:3.1)+i*2)
   arm.rotation.y=(i?1:-1)*.18*cos(time*1.7+i)
  })
  if(nightGroup.visible)arms.forEach((arm,i)=>{
   arm.material.emissive.setRGB(.078,.023,.006).multiplyScalar(.88+.11*sin(time*11)+.14*sin(time*3.6))
   arm.rotation.z=-1.15+1.04*smooth(-.86,-.08,sin(time*.63+i*PI))
   arm.rotation.x=.13*cos(time*.95+i)
  })
 }
 scene.reset=()=>{
  const style=varied('camp'+index,[0,1,2,3])
  variants.forEach(({dome,tunnel},i)=>{dome.visible=!!(style&(1<<i));tunnel.visible=!dome.visible})
  scene.familyCamp=Math.random()<.74;scene.paddling=Math.random()<.67;scene.stargaze(t)
 }
}

// Four independent hulls can yield, be photographed and be struck individually.
// Two open-water courses clear of the shipping lanes. Keep the lanes
// parallel but stagger the start and finish, including when hove to.
function raceLane(index,outer){
 const [u,v,a]=outer?[9600,-19050,PI*.75]:[4950,-11050,PI*.25]
 const offset=[-282,-96,77,285][index]
 return ['Sailing regatta',u+offset*sin(a),v-offset*cos(a),a,32+index,
  [-1260,-888,-1370,-1085][index],[1280,1410,990,1180][index]]
}

function raceCrew(team,surface,colour){
 // Keep the side decks clear of the shrouds and the aft benches.
 const stations=[
  [[-3,-15,.48,'watch'],[3.8,13,-1.92,'trim'],[-1.6,18,.24,'strap']],
  [[3.6,-10,-.73,'cap'],[-4,13,1.94,'trim']],
  [[1.8,18,-.23,'watch'],[-3.6,-11,.8,'cap'],[2.4,-16,-.2,'strap'],[-3.8,13,1.88,'trim']],
  [[-1.7,-17,.05,'watch'],[2,13,-.4,'strap'],[-3.4,14,1.42,'trim']]
 ][team]
 return crewRig(stations.map(([x,z,facing,task],i)=>[
  x,6,z,facing,i%2?white:navy,i===1?0xff942b:colour,
  [0xe4aa74,0xb77a50,0x905738,0xe7b58f][(team+i)%4],i%2?colour:white,task
 ]),surface)
}

// Use the same triangle fan as shipyard.cap. Sample once in vessel space
// so each boot stays on the deck through roll, pitch and weight shifts.
function deckSurface(ring){
 return (x,z,base)=>{
  const [a,h,b]=ring[0]
  for(let i=2;i<ring.length;i++){
   const [u,y,v]=ring[i-1],[m,k,n]=ring[i]
   const det=(u-a)*(n-b)-(v-b)*(m-a)
   if(abs(det)<1e-7)continue
   const f=((x-a)*(n-b)-(z-b)*(m-a))/det
   const g=((u-a)*(z-b)-(v-b)*(x-a))/det
   if(f>=-1e-6&&g>=-1e-6&&f+g<=1.000001)return h+f*(y-h)+g*(k-h)
  }
  return base
 }
}
// Head-local pieces are built once. Negative Z is the face.
function hairShape(style,covered){
 const pieces=[],add=(...p)=>pieces.push(p)
 add(0,.22,.28,.86,.77,.71)
 if(!covered)add(0,.68,.03,.88,style==='crop'?.37:.51,.87)
 if(style==='curls'){
  for(let i=0;i<9;i++){
   const a=i*2*PI/9
   if(covered&&cos(a)<-.2)continue
   add(.71*sin(a),covered?-.12:.65+.16*sin(3*a),.71*cos(a),.39,.39,.39)
  }
 }else if(style==='swept'&&!covered){
  add(-.22,.76,-.49,.69,.36,.47)
  add(.48,.61,-.43,.39,.31,.43)
 }else if(style==='bob'){
  add(0,-.22,.53,1.02,1.02,.6)
  for(const side of [-1,1])add(side*.79,-.16,.06,.25,.95,.68)
 }else if(style==='bun'){
  add(0,covered?.05:.75,.89,.55,.56,.55)
 }else if(style==='pony'){
  add(0,.03,.96,.43,.46,.53)
  add(0,-.69,1.25,.34,.92,.37)
 }
 return pieces
}
// One instanced mesh per crew. Feet stay in deck space, while the hips,
// chest and head have separate pivots. Each hand follows its own forearm.
// Shells share the paddlers' panel pattern, following each animated chest.
let lifejacketPattern
function crewVests(parent,people){
 const wearers=people.filter(p=>p[4]!==p[5]&&p[8]!=='spa')
 if(!wearers.length)return null
 if(!lifejacketPattern){
  const kit=shipyard()
  flotationVest(kit,1.13,0,1,white)
  for(const y of [.42,1.16]){
   const strap=[[0,-1.065],[1.03,-1.03],[1.28,-.72],[1.28,.54],[1.04,.91],[0,.93]]
   for(const side of [-1,1])for(let j=1;j<strap.length;j++){
    const point=([x,z],dy)=>[x*side*.88,y+dy,z*.74]
    const a=strap[j-1],b=strap[j]
    kit.triangle(point(a,0),point(b,0),point(a,.16),0x282828)
    kit.triangle(point(b,0),point(b,.16),point(a,.16),0x282828)
   }
   kit.tier(y-.036,.23,.17,-.84,-.779,0x484848)
  }
  lifejacketPattern=kit.mesh()
  wornFinish(lifejacketPattern.material,'vest')
 }
 const vests=new T.InstancedMesh(lifejacketPattern.geometry,lifejacketPattern.material,wearers.length)
 vests.name='Fitted lifejackets'
 wearers.forEach((p,i)=>vests.setColorAt(i,new T.Color(p[5])))
 vests.instanceMatrix.setUsage(T.DynamicDrawUsage)
 parent.add(vests)
 return vests
}
let crewCloth
function crewRig(people,surface=(x,z,y)=>y,uniformCrew=false){
 const lookoutIndex=people.findIndex(person=>person[8]==='watch')
 crewCloth??=wornFinish(detailPaint.clone(),'cloth')
 const mesh=new T.InstancedMesh(detailShape,crewCloth,people.length*100)
 mesh.name='Crew'
 const faces=faceBatch(mesh,people.map(p=>p[6])),vests=crewVests(mesh,people)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const deck=new T.Matrix4(),chest=new T.Matrix4(),head=new T.Matrix4()
 const matrix=new T.Matrix4(),angles=new T.Euler(),rotation=new T.Quaternion()
 const centre=new V(),axis=new V(),scale=new V(),up=new V(0,1,0),tint=new T.Color()
 const hip=new V(),knee=new V(),ankle=new V(),shoulder=new V(),elbow=new V(),wrist=new V()
 // Pick a wardrobe once, independent of animation and camera changes.
 const first=Math.floor(Math.random()*4)
 // Space hats through the group. Leave at least one bare head on small crews.
 const hatSlot=people.length<4?Math.floor(Math.random()*(people.length+1)):first
 const glassesSlot=Math.floor(Math.random()*5)
 const offset=Math.floor(Math.random()*6)
 const wardrobe=people.map((p,i)=>{
  const task=p[8]
  const kind=task==='mix'?3:task==='spa'||i%4!==hatSlot?0:
   task==='cap'?4:task==='haul'?1:[1,2,4][(mesh.id+i)%3]
  // Alternate crew assignments independently of who is working the gear.
  const woman=(offset+i)%2===0
  const height=uniformCrew?1+.018*sin(i*2.4):(woman?.94:.99)+.05*sin(mesh.id+3*i)
  const build=(woman?.89:1)+.058*cos(mesh.id+i*2.53)
  const style=['pony','crop','bob','swept','bun','curls'][(offset+i)%6]
  const locks=hairShape(style,kind!==0&&kind!==3)
  const [x,y,z,facing,,,,,,size=1]=p
  const feet=[-1,1].map(side=>{
   const u=side*.77*build*size,v=(side*.31-.19)*size
   return surface(x+u*cos(facing)+v*sin(facing),z-u*sin(facing)+v*cos(facing),y)
  })
  return {feet,kind,locks,woman,height,build,hair:[0x302120,0x63352a,0x302522,0xba8043,0x766456][(mesh.id+i)%5],
   shades:i%5===glassesSlot}
 })
 // The crew lean and turn above planted feet. Batch the soft shadows once.
 const pads=[]
 people.forEach(([x,y,z,facing,,,,,task,size=1],i)=>{
  if(task==='spa'||task==='dine')return
  pads.push([x,y,z,1.8*size,1.25*size,.22,facing])
  if(task==='sos')return
  const b=wardrobe[i].build*size
  for(const side of [-1,1]){
   const u=side*.77*b,v=(side*.31-.19)*size
   pads.push([x+u*cos(facing)+v*sin(facing),y,z-u*sin(facing)+v*cos(facing),.68*b,1.08*size,.59,facing])
  }
 })
 if(pads.length)contactPads(mesh,pads,surface)
 const sides=[-1,1],seed=mesh.id*1.793
 let n,initial=true
 function put(parent,colour){
  mesh.setMatrixAt(n,matrix.premultiply(parent))
  if(initial)mesh.setColorAt(n,tint.setHex(colour))
  n++
 }
 function part(parent,x,y,z,w,h,d,colour){
  matrix.makeScale(w,h,d).setPosition(x,y,z)
  put(parent,colour)
 }
 function eyePart(s,y,z,w,h,colour){
  matrix.makeRotationY(-s*.39).scale(scale.set(w,h,.025)).setPosition(s*.31,y,z)
  put(head,colour)
 }
 function limb(parent,a,b,r,colour){
  axis.subVectors(b,a)
  const length=axis.length()
  rotation.setFromUnitVectors(up,axis.multiplyScalar(1/length))
  matrix.compose(centre.lerpVectors(a,b,.5),rotation,scale.set(r,length*.5+r*.56,r))
  put(parent,colour)
 }
 function pose(time,roll=0,pitch=0,hornAge=10,rescueBearing=0){
  let jacket=0
  n=0
  for(let i=0;i<people.length;i++){
   const [x,y,z,facing,coat,vest,skin,cap,task,size=1]=people[i]
   const phase=seed+4.71*i,clock=time*(.92+.09*cos(phase))+phase
   const dj=task==='mix',work=task==='haul'||task==='trim'
   const side=i%2?1:-1
   const breath=sin(clock*1.78),shift=.15*sin(clock*.87)+.06*sin(clock*.37)
   const glance=smooth(.35,.88,sin(clock*.69))
   const greet=i===lookoutIndex?smooth(.38,1,hornAge)*(1-smooth(2,2.72,hornAge)):0
   const check=(1-greet)*smooth(.54,.96,cos(clock*.51))
   const brim=task==='cap'&&wardrobe[i].kind===4?smooth(.895,.991,sin(clock*.48)):0
   const pull=task==='trim'?smooth(.12,.94,sin(clock*.72))*(.6+.4*cos(clock*3)):work?.5-.5*cos(2*PI*(time%18)/9):0
   const lean=.03+.16*check+.21*pull+.023*breath-.5*pitch
   const {feet,kind,hair,shades,locks,woman,height,build}=wardrobe[i]
   const sos=task==='sos'
   const facingNow=sos?rescueBearing+.12*(i-1):facing+greet*Math.atan2(sin(rescueBearing-facing),cos(rescueBearing-facing))*.68
   if(sos)for(const side of sides){
    const u=side*.99*build,v=side*.52-.19
    feet[side<0?0:1]=surface(x+u*cos(facingNow)+v*sin(facingNow),z-u*sin(facingNow)+v*cos(facingNow),y)
   }
   const floor=(feet[0]+feet[1])*.5
   deck.makeRotationY(facingNow).scale(scale.set(build*size,height*size,size)).setPosition(x,floor,z)
   chest.makeRotationFromEuler(angles.set(-lean,.19*side*glance-.1*check,-shift*.21-.55*roll,'YXZ'))
   const dining=task==='dine'
   let hips=dining?2.21:3.27+.035*breath-.11*pull
   if(sos){
    // The shoes follow the flooded deck. Bend the knees and counter
    // its local X/Z tilt before turning the upper body towards help.
    hips-=.53+.12*i+.09*sin(clock)
    chest.makeRotationFromEuler(angles.set(-pitch,0,-roll,'ZXY'))
    chest.multiply(matrix.makeRotationY(facingNow)).scale(scale.set(build,height,1))
    chest.multiply(matrix.makeRotationX(-.085+.046*breath))
    chest.setPosition(centre.set(shift,hips,0).applyMatrix4(deck))
   }else chest.setPosition(shift,hips,0).premultiply(deck)
   for(const s of sides){
    hip.set(shift+s*.48,sos?hips+.06:3.33-.09*pull,0)
    const sole=(feet[s<0?0:1]-floor)/height
    ankle.set(s*(sos?.99:.77),sole+.46,s*(sos?.52:.31))
    knee.lerpVectors(hip,ankle,.49);knee.z-=(sos?.84:.19)+.43*pull+.1*s*sin(clock*.87)
    if(dining){
     hip.y=hips;knee.set(s*.63,hips,-1.51);ankle.z=-1.39
    }
    limb(deck,hip,knee,.51,0x263646);limb(deck,knee,ankle,.4,0x263646)
    part(deck,knee.x,knee.y,knee.z,.418,.436,.421,0x263646)
    part(deck,ankle.x,sole+.59,ankle.z,.426,.25,.465,0x323740)
    part(deck,ankle.x,sole+.58,ankle.z-.554,.272,.053,.084,0x938878)
    part(deck,ankle.x,sole+.37,ankle.z-.19,.48,.33,.84,0x20262b)
    part(deck,ankle.x,sole+.12,ankle.z-.19,.51,.12,.88,0x131b21)
   }
   const fitted=vest!==coat&&task!=="spa"
   const girth=fitted?.86:1,depth=fitted?.66:1
   part(chest,0,1.04,0,(woman?1.108:1.19)*girth,1.412,.865*depth,coat)
   part(chest,0,1.82,0,1.31*girth,.573,.762*depth,coat)
   part(chest,0,.355,0,1.099*girth,.558,.841*depth,coat)
   part(chest,0,-.18,0,woman?1.13:1.01,.62,.82,0x263646)
   if(fitted)vests.setMatrixAt(jacket++,chest)
   else part(chest,0,1.18,.33,1.25,1.34,.68,vest)
   part(chest,0,2.42,0,.334,.63,.358,skin)
   if(task!=='spa'){
    // Raised storm collar and centre zip sit between the two vest panels.
    part(chest,0,2.23,.18*depth,.89*girth,.35,.78*depth,coat)
    part(chest,0,1.31,fitted?-.65:-.879,.067,.87,.058,0x263541)
    part(chest,0,1.94,fitted?-.70:-.947,.071,.15,.048,0xb4bec0)
   }
   for(const s of sides){
    if(!fitted)part(chest,s*.55,1.12,-.61,.51,1.23,.42,vest)
    if(!fitted&&task!=='spa'){
     part(chest,s*.58,.85,-.995,.31,.25,.076,vest)
     part(chest,s*.58,.99,-1.05,.32,.034,.034,navy)
    }
    shoulder.set(s*(fitted?.98:1.1),1.86,0)
    const reach=dj?.54+.13*sin(4*time+s):work?.45*pull:0
    const strap=task==='strap'&&s===side?.84+.12*sin(clock):s===-side?check:0
    const wave=s===side?greet:0,adjust=s===side?brim:0
    const outward=.18+.08*s*shift+.11*strap+1.14*wave
    const forward=reach+.05*sin(clock*1.27+s)-.09*strap+1.89*adjust
    elbow.set(s*sin(outward),-cos(outward)*cos(forward),-cos(outward)*sin(forward))
    elbow.multiplyScalar(1.52).add(shoulder)
    // Flex toward the jacket strap, or reach down to the mixing desk.
    const bend=dj?1.43+.1*cos(3*time+s):work?.68+.54*pull:
      .35+.09*sin(clock*1.36+s)+1.86*strap+2.46*adjust+wave*(2.51+.1*cos(time*9))
    const inward=.33+.42*strap+.09*sin(clock+s)
    wrist.set(-s*sin(bend)*sin(inward),-cos(bend),-sin(bend)*cos(inward))
    if(wave)wrist.x+=wave*s*(.26+.24*sin(hornAge*10))
    wrist.setLength(1.43).add(elbow)
    if(adjust){
     // Bring the hand to the moving brim, bending the elbow outwards.
     wrist.lerp(centre.set(s*.414,3.45,-.88),adjust)
     elbow.lerp(centre.set(s*1.37,2.12,-1.48),adjust)
    }
    if(dining){
     const gesture=s===side?max(0,cos(clock*1.37))**5:0
     elbow.set(s*1.28,.85,-.66)
     wrist.set(s*.76,1.09+.93*gesture+.08*breath,-1.93+.59*gesture)
    }
    if(task==='spa'){
     // Rest elbows on the coping while turning to talk across the water.
     elbow.set(s*2.17,1.48,1.08)
     wrist.set(s*1.26,.17+.14*breath,.59)
    }
    if(task==='sos'){
     // Interpolate joint angles, not hand positions. Each sleeve keeps
     // its length as the crew signal, then relax between calls.
     const beat=time*(2.6+.19*i)+i*2.13
     const call=i===0?.88+.12*sin(clock):s===side?smooth(-.46,.49,sin(phase+time*.84)):0
     const lift=.5+.5*cos(beat+.09*s)
     const upper=.18+call*(1.25+1.17*lift)
     const lower=.28+call*(1.72+1.09*lift+.13*sin(beat+.38*s))
     const across=.23+.18*breath
     elbow.set(s*sin(upper),-cos(upper),-.17).setLength(1.52).add(shoulder)
     wrist.set(s*(sin(lower)*call-across*(1-call)),-cos(lower),-.55+.31*call)
     wrist.setLength(1.43).add(elbow)
    }
    limb(chest,shoulder,elbow,.42,coat)
    limb(chest,elbow,wrist,.35,task==='spa'?skin:coat)
    part(chest,elbow.x,elbow.y,elbow.z,.37,.37,.37,coat)
    if(task!=='spa'){
     centre.lerpVectors(elbow,wrist,.78)
     part(chest,centre.x,centre.y,centre.z,.37,.36,.37,coat)
    }
    const glove=work?0x29424d:skin
    axis.subVectors(wrist,elbow).normalize()
    rotation.setFromUnitVectors(up,axis)
    matrix.compose(wrist,rotation,scale.set(.267,.334,.294))
    put(chest,glove)
    centre.copy(wrist).addScaledVector(axis,.253)
    part(chest,centre.x,centre.y,centre.z,.224,.21,.248,glove)
    part(chest,wrist.x-.204*s,wrist.y,wrist.z-.12,.134,.194,.158,glove)
   }
   part(chest,0,.37,-.08,1.26,.16,.99,navy)
   head.makeRotationFromEuler(angles.set(-.07-.31*check-.19*pull+.058*sin(clock*1.3),
    side*((sos?.14:.58)*glance+.12*sin(clock*.81)),.055*cos(clock*.9)-(sos?0:.25*roll),'YXZ'))
   head.scale(scale.setScalar(uniformCrew?.59:woman?.568:.6)).setPosition(0,3.07,-.112).premultiply(chest)
   faces.setMatrixAt(i,head)
   if(!woman&&i%3===0)part(head,0,-.55,-.16,.75,.52,.59,hair)
   for(const p of locks)part(head,p[0],p[1],p[2],p[3],p[4],p[5],hair)
   const sun=shades?smooth(.42,.86,weather.dusk.value):0
   const blink=1-.89*smooth(.995,1,cos(clock*1.46+.37*sin(clock*.81)))
   for(const s of sides){
    eyePart(s,.063,-.739,.145,.051*blink,0xd6bdab)
    eyePart(s,.063,-.781,.052,.049*blink,0x352923)
    eyePart(s,.063+.044*blink,-.757,.15,.016,0x493428)
    eyePart(s,.255,-.777,.177,.033,hair)
    part(head,s*.81,0,.01,dj?.3:.13,dj?.54:.23,dj?.53:.17,dj?0x65eced:skin)
    if(shades){
     // Retract the complete frame into the head as the sunlight fades.
     part(head,s*.355*sun,.11,-.81*sun,.36,.2,.095,navy)
     limb(head,shoulder.set(s*.64*sun,.14,-.76*sun),elbow.set(s*.82*sun,.16,0),.057,navy)
    }
   }
   if(shades)part(head,0,.12,-.86*sun,.24,.047,.05,navy)
   part(head,0,-.526,-.814,.21,.019,.021,0x703c32)
   if(woman)for(const s of sides)part(head,s*.83,-.2,0,.073,.088,.071,0xebc583)
   if(kind===4){
    part(head,0,.73,0,.97,.54,.96,cap)
    part(head,0,.62,-.82,.9,.1,.84,cap)
    part(head,0,.86,-.88,.18,.14,.042,white)
   }else if(kind===1){
    // Ribbed watch cap and folded cuff.
    part(head,0,.87,.1,.95,.78,.96,cap)
    part(head,0,.58,0,1.02,.32,1.03,cap)
    part(head,0,.66,.01,1.025,.064,1.034,vest)
   }else if(kind===2){
    part(head,0,.86,0,.93,.54,.93,0xe0c492)
    part(head,0,.71,0,.96,.21,.96,cap)
    part(head,0,.61,0,1.47,.105,1.52,0xf2deae)
   }
  }
  mesh.count=n
  if(vests)vests.instanceMatrix.needsUpdate=true
  faces.instanceMatrix.needsUpdate=true
  mesh.instanceMatrix.needsUpdate=true
  initial=false
 }
 pose(0)
 mesh.computeBoundingSphere()
 mesh.boundingSphere.radius+=3
 faces.boundingSphere=mesh.boundingSphere.clone()
 if(vests)vests.boundingSphere=mesh.boundingSphere.clone()
 mesh.userData.pose=pose
 return mesh
}
// Original salmon run, drawn in hull coordinates. The two sides share a
// texture and the fish face the bow on both. Leave the nameboard clear.
function salmonRun(body){
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=160
 const c=canvas.getContext('2d'),shell='#fff0cb',red='#ef6648',tide='#42c7bf',ink='#112d44'
 function fill(path,colour){c.fillStyle=colour;c.fill(new Path2D(path))}
 function fish(x,y,k,colour){
  c.save();c.translate(x,y);c.scale(k,k)
  fill('M-170 6 Q-116 -72 -4 -51 Q17 -80 54 -69 Q32 -56 31 -42 Q97 -27 134 3 Q163 -38 205 -37 Q165 3 197 60 Q153 47 131 18 Q54 -9 -16 38 Q-83 72 -157 24 L-103 17Z',shell)
  fill('M-154 4 Q-99 -58 -10 -43 Q35 -36 103 1 Q52 -5 -25 31 Q-94 56 -130 28 L-79 16Z',colour)
  fill('M-103 -27 Q-49 -47 -38 -16 Q-32 12 -72 29 Q-42 -8 -103 -27 M-25 -34 Q-2 -28 7 -8 Q-9 -4 -29 15 Q-14 -14 -25 -34 M10 -25 Q49 -4 76 -2 Q51 0 15 11 Q31 -6 10 -25',ink)
  fill('M-134 -5 Q-108 -29 -82 -6 Q-105 17 -134 -5',shell)
  fill('M143 11 Q162 -21 184 -27 Q161 7 184 44 Q158 33 143 11',red)
  c.beginPath();c.arc(-108,-6,8,0,2*PI);c.fillStyle=ink;c.fill()
  c.restore()
 }
 fill('M556 139 Q779 -33 1067 93 Q862 40 556 139 M615 151 Q800 73 926 94 Q763 93 615 151 M1003 120 Q1202 -10 1441 61 Q1250 29 1003 120 M1507 134 Q1788 -53 2048 43 Q1796 -12 1507 134',tide)
 fill('M930 136 Q1214 61 1438 131 Q1189 93 930 136 M1450 32 Q1609 -23 1736 15 Q1596 3 1450 32',shell)
 fish(626,90,.64,tide);fish(932,67,.7,red);fish(1358,84,1.03,tide);fish(1785,80,.85,red)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mat=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2,side:T.DoubleSide,forceSinglePass:true})
 // Crop the bow end of the canvas and start the painted panel at
 // z=-44, leaving 8.5 units behind the nameboard edge at z=-52.5.
 const geo=new T.PlaneGeometry(229,14)
 const uv=geo.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setX(i,(494+1554*uv.getX(i))/2048)
 const pos=geo.attributes.position
 for(let i=0;i<4;i++){
  const y=pos.getY(i)+10.6
  pos.setXYZ(i,32*(.92+.08*(y-.5)/21.34)+.16,y,pos.getX(i)+70.5)
 }
 geo.computeVertexNormals()
 for(let side of [-1,1]){
  const art=new T.Mesh(geo,mat)
  art.scale.x=side;body.add(art)
 }
}

// Bow lounge. Keep the fixtures in the liner's existing hull and light batches.
function bowLounge(body,yard,lights,guests){
 const {tier,tube,cap}=yard
 const cream=0xfff2cf,blue=0x12485b,jade=0x24a49e,coral=0xf07856,oak=0x955334
 const brass=0xeab751,ink=0x19283b,water=0x54e8ee
 const sides=[-1,1]
 // Timber counter, slatted front, back bar and striped canvas awning.
 tier(26,5.8,11.4,-155,-152,blue)
 for(let y of [27.5,29.4,31.3]){
  tier(y,.2,11,-155.4,-154.9,oak)
  lights.tier(y+.2,.14,10.8,-155.44,-155.21,0xffc679)
  for(let i=-9;i<=9;i++){
   const h=.54+.21*cos(i*7+y)
   tube([i,y+.2,-155.1],[i,y+.4+h,-155.1],.23,[jade,brass,coral,cream][(i+10)%4])
   tube([i,y+.4+h,-155.1],[i,y+.69+h,-155.1],.11,cream)
  }
 }
 tier(26,3,11,-161.7,-159.2,oak)
 for(let x=-10.5;x<=10.5;x+=1.5)tier(26,2.78,.55,-161.86,-161.69,blue,0,x)
 tier(29,.32,11.5,-162.15,-159,cream)
 lights.tier(28.74,.18,11,-161.97,-161.86,0xffb15b)
 for(let i=-5;i<=5;i++){
  const x=i*2.18
  tier(34.1,.39,1.09,-161.86,-152,i%2?cream:jade,0,x)
  tier(33.63,.48,1.09,-161.86,-161.64,i%2?cream:jade,0,x)
 }
 for(let s of sides){
  tube([s*10.5,26,-160],[s*10.5,34.1,-160],.28,brass)
  for(let i=0;i<3;i++){
   const x=s*(2+i*3.45)
   tube([x,26,-163.7],[x,27.7,-163.7],.21,brass)
   tube([x,27.7,-163.7],[x,28.1,-163.7],.81,coral,10)
   tube([x,29.33,-161],[x,30,-161],.29,i===1?jade:0xffba45)
   tube([x,29.84,-161],[x+.34,30.5,-161],.05,cream)
   tube([x,34.1,-161],[x,32.2,-161],.07,ink)
   tube([x,32.2,-161],[x,31.73,-161],.59,brass)
   lights.tube([x,31.79,-161],[x,31.46,-161],.38,0xffde93)
  }
  tier(26,4.7,1.25,-162,-159,ink,0,s*13.8)
  for(let y of [27.3,29.4])tube([s*13.8,y,-162],[s*13.8,y,-162.21],.89,0x48505b,12)
  // Side banquettes and low drinks tables.
  for(let i=0;i<2;i++){
   const z=-171-i*9
   tier(26,1,1.74,z-4,z+4,oak,0,s*17)
   tier(27,.54,1.74,z-4,z+4,cream,0,s*17)
   tier(27.5,1.47,.47,z-4,z+4,jade,0,s*18.2)
   for(let k of [-2.85,2.85])tier(27.5,1.23,.51,z+k-.68,z+k+.68,coral,.13,s*17.36)
   tube([s*13,26,z],[s*13,27.44,z],.29,brass)
   tube([s*13,27.44,z],[s*13,27.63,z],1.64,cream,12)
  }
  // Suspended warm bulbs between the bar and spa.
  const cable=i=>[s*(21-i*.56),35-1.42*sin(i*PI/6)**2,-156-3*i]
  for(let i=0;i<=12;i++){
   const point=cable(i),[x,y,z]=point
   if(i%6===0)tube([x,26,z],point,.15,blue)
   if(i)tube(cable(i-1),point,.066,ink)
   tube(point,[x,y-.61,z],.33,cream)
   lights.tube([x,y-.5,z],[x,y-.96,z],.35,i%4?0xffdf99:0xff8474)
  }
 }
 // A raised teak spa with a moulded coping, twin hand rails and steps.
 const centre=-196
 for(const [y,h,r,tint] of [[26,2.97,8.55,oak],[28.97,.46,8.94,cream],[29.43,.12,8.26,jade]]){
  tube([0,y,centre],[0,y+h,centre],r,tint,40)
 }
 for(let i=0;i<32;i++){
  const x=8.51*sin(i*PI/16),z=centre+8.51*cos(i*PI/16)
  tube([x,26,z],[x,28.94,z],.14,0x693927,4)
 }
 for(let k=0;k<4;k++)tier(26,.68*(k+1),2.9,-184.2-k,-183.18-k,oak)
 for(let s of sides){
  tube([s*2.64,26,-184],[s*2.64,28.7,-184],.14,cream)
  tube([s*2.64,28.7,-184],[s*2.64,31.4,-188.5],.14,cream)
  tube([s*2.64,31.4,-188.5],[s*2.64,29.4,-188.5],.14,cream)
 }
 const jets={value:0}
 const surface=new T.MeshBasicMaterial({color:water})
 surface.onBeforeCompile=shader=>{
  shader.uniforms.jets=jets
  shader.uniforms.night=weather.night
  shader.uniforms.grain={value:grain}
  shader.vertexShader='varying vec2 pool;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pool=position.xy;')
  shader.fragmentShader='varying vec2 pool;uniform float jets,night;uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=pool*.012;
   float r=length(pool);
   vec2 churn=texture2D(grain,p+vec2(.014,-.009)*jets).rg;
   float spray=texture2D(grain,p*3.1+.018*churn-.011*jets).b;
   float foam=smoothstep(.46,.83,spray*.7+churn.r*.3)*smoothstep(2.,7.,r);
   diffuseColor.rgb=mix(vec3(.008,.19,.24),vec3(.04,.67,.73),.63*churn.g+.14*night);
   diffuseColor.rgb+=vec3(.68,.66,.54)*(foam+.065*sin(9.*r-4.*jets+churn.g*13.));
  `)
 }
 const spa=new T.Mesh(new T.CircleGeometry(8.04,40),surface)
 spa.rotation.x=-PI/2;spa.position.set(0,29.61,centre);body.add(spa)
 // Passengers face one another across the water, with their legs hidden.
 for(let i=0;i<4;i++){
  const a=i*PI/2+.61
  const suit=[coral,blue,0xffca57,0x7395c5][i]
  guests.push([6.97*sin(a),26.54,centre+6.97*cos(a),a,suit,suit,i%2?0x965634:0xe1a371,cream,'spa',.7])
 }
 guests.push([0,26,-157.85,0,cream,blue,0x955737,blue,'mix',.71],
  [5.9,26,-165.38,PI,coral,coral,0xc38451,cream,'watch',.7],
  [-4,26,-165.29,2.71,cream,cream,0x995e3d,jade,'watch',.69],
  [-7.3,26,-165,-2.64,jade,jade,0xe2a97d,blue,'cap',.72],
  [20.4,26,-179,-1.6,blue,blue,0xd19870,cream,'watch',.71],
  [-19.7,26,-182,1.55,coral,coral,0xe3a57c,cream,'watch',.69])
 const stage=new T.Group()
 stage.position.set(0,26.1,-169);stage.rotation.y=PI;stage.scale.setScalar(.69)
 body.add(stage)
 const dance=danceFloor(stage)
 for(let i=-7;i<=7;i++){
  tier(26.01,.08,.54,-181,-169,i%2?0xb98051:0xca9767,0,i*1.1)
 }
 for(let s of sides)lights.tier(26.1,.09,.13,-181,-169,0xffaa63,0,s*8.38)
 body.userData.lounge=time=>{
  jets.value=time
  const clock=audio?.state==='running'&&!muted?audio.currentTime:time
  dance(clock*.8)
 }
}
