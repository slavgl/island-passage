// The same local east/south projection serves the helm, journal and postcard.
const voyageAtlas=(()=>{
 const ink='#082f3d',paper='#fff1cb',gold='#ffcf70',mint='#95ecdc'
 function view(cx,cz,k,n){
  return {cx,cz,k,n,xy:([u,v])=>[(u-cx)*k+n/2,(v-cz)*k+n/2]}
 }
 function fit(points,size,minimum,pad){
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  for(const [u,v] of points){l=min(l,u);r=max(r,u);t=min(t,v);b=max(b,v)}
  return view((l+r)/2,(t+b)/2,size/max(minimum,(r-l)*pad,(b-t)*pad),size)
 }
 function disk(g,u,v,r,fill,stroke,width=2){
  g.beginPath();g.arc(u,v,r,0,2*PI)
  if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
 }
 function label(g,text,u,v,font,color=paper,limit=900){
  g.save();g.font=font;g.textAlign='center';g.textBaseline='middle'
  g.strokeStyle='#08333fd9';g.lineWidth=6;g.lineJoin='round';g.strokeText(text,u,v,limit)
  g.fillStyle=color;g.fillText(text,u,v,limit);g.restore()
 }
 // Sample the actual terrain triangles for shaded relief on the large chart.
 function relief(g,{cx,cz,k,n}){
  const m=400,h=new Float32Array(m*m),s=k*m/n
  for(let i=0;i<wallStart*3;i+=9){
   const a=(pos[i]-cx)*s+m/2,b=(pos[i+2]-cz)*s+m/2
   const c=(pos[i+3]-cx)*s+m/2,d=(pos[i+5]-cz)*s+m/2
   const e=(pos[i+6]-cx)*s+m/2,f=(pos[i+8]-cz)*s+m/2
   const x0=max(0,Math.ceil(min(a,c,e))),x1=min(m-1,max(a,c,e))
   if(x0>x1)continue
   const y0=max(0,Math.ceil(min(b,d,f))),y1=min(m-1,max(b,d,f))
   const det=(c-a)*(f-b)-(e-a)*(d-b)
   if(!det||y0>y1)continue
   for(let v=y0;v<=y1;v++)for(let u=x0;u<=x1;u++){
    const p=((u-a)*(f-b)-(v-b)*(e-a))/det,q=((v-b)*(c-a)-(u-a)*(d-b))/det
    if(p>=0&&q>=0&&p+q<=1)h[v*m+u]=pos[i+1]*(1-p-q)+pos[i+4]*p+pos[i+7]*q
   }
  }
  const layer=document.createElement('canvas')
  layer.width=layer.height=m
  const ctx=layer.getContext('2d'),img=ctx.createImageData(m,m)
  for(let i=m;i<h.length-m;i++){
   if(!h[i])continue
   const light=(h[i+1]-h[i-1]+h[i+m]-h[i-m])*s*.75-h[i]*.001
   img.data.set(light>0?[246,226,157,min(90,light*85)]:[10,59,56,min(118,-light*105)],4*i)
  }
  ctx.putImageData(img,0,0);g.drawImage(layer,0,0,n,n)
 }
 function base(g,v,detail){
  const {cx,cz,k,n}=v
  const sea=g.createLinearGradient(0,0,n,n)
  sea.addColorStop(0,'#104657');sea.addColorStop(1,'#082f43')
  g.fillStyle=sea;g.fillRect(0,0,n,n)
  const margin=(n/2+40)/k
  const rings=paths.filter((_,i)=>{
   const [l,t,r,b]=bounds[i]
   return r>=cx-margin&&l<=cx+margin&&t<=cz+margin&&b>=cz-margin
  })
  g.save();g.translate(n/2,n/2);g.scale(k,k);g.translate(-cx,-cz);g.lineJoin='round'
  // Decorative coast bands indicate proximity to land, not measured depth.
  const w=min(1.2,max(.5,k*14))
  for(const [width,color] of [[46,'#144d5c'],[28,'#1b606a'],[14,'#31797b'],[4,'#afc5a0']]){
   g.strokeStyle=color;g.lineWidth=width*w/k
   for(const p of rings)g.stroke(p)
  }
  g.fillStyle='#71977c'
  for(const p of rings)g.fill(p)
  g.save();g.translate(deltaPort.x,deltaPort.z);g.rotate(-deltaPort.angle)
  g.fillStyle='#918e7b'
  g.fillRect(-deltaPort.length/2,-deltaPort.depth,deltaPort.length,deltaPort.depth)
  g.fillStyle='#dfc599'
  for(let i=-1;i<=1;i++)g.fillRect(i*370-165,-75,330,75)
  g.restore()
  g.restore()
  if(!detail)return
  relief(g,v)
  g.save();g.globalAlpha=.095;g.strokeStyle=paper;g.lineWidth=1
  g.beginPath()
  for(let j=50;j<n;j+=100){g.moveTo(j,0);g.lineTo(j,n);g.moveTo(0,j);g.lineTo(n,j)}
  g.stroke();g.restore()
 }
 function trace(g,v,points,color,width,fade=false){
  if(points.length<2)return
  g.save();g.lineJoin=g.lineCap='round'
  for(const [paint,size] of [[ink,width+3],[color,width]]){
   g.strokeStyle=paint;g.lineWidth=size;g.beginPath()
   for(let i=0;i<points.length;i++){
    const p=points[i],xy=v.xy(p)
    if(!i||p[2])g.moveTo(...xy)
    else g.lineTo(...xy)
    if(fade&&i&&i%12===0){
     g.globalAlpha=.38+.62*i/points.length;g.stroke();g.beginPath();g.moveTo(...xy)
    }
   }
   g.globalAlpha=1;g.stroke()
  }
  g.restore()
 }
 function compass(g,v){
  g.save();g.translate(89,106)
  disk(g,0,0,54,'#0b35448f','#ecd8a6',1.5)
  for(let i=0;i<32;i++){
   g.fillStyle=i%4?'#c4d5be':gold;g.fillRect(-1,-51,2,i%4?4:9);g.rotate(PI/16)
  }
  for(let i=0;i<4;i++){
   g.fillStyle=i===0?gold:paper
   g.fill(new Path2D('M0 0L-10 -10L0 -46L10 -10Z'))
   g.fillStyle='#48736d';g.fill(new Path2D('M0 0L0 -46L10 -10Z'));g.rotate(PI/2)
  }
  disk(g,0,0,6,gold,ink);label(g,'N',0,-73,'bold 29px Georgia')
  g.restore()
  const km=[10,5,2,1,.5,.2,.1].find(d=>d*1000*v.k<=180)||.1
  const len=km*1000*v.k
  g.save();g.translate(36,958)
  g.fillStyle=ink;g.fillRect(-3,-3,len+6,14)
  g.fillStyle=paper;g.fillRect(0,0,len,8);g.fillStyle=ink;g.fillRect(len/2,2,len/2-2,4)
  label(g,distanceText(km*1000),len/2,-23,'bold 25px Georgia')
  g.restore()
 }
 function trafficLayer(g,v,big){
  if(R)for(const ship of encounters()){
   if(!ship.body.visible)continue
   const p=ship.body.position,[u,b]=v.xy([p.x,p.z])
   if(u<0||b<0||u>v.n||b>v.n)continue
   const danger=highlight?.ship===ship&&highlight.danger
   if(ship.q===undefined)disk(g,u,b,big?7:6,danger?'#ff5848':mint,ink)
   else disk(g,u,b,big?9:8,danger?'#ff5848':'#ffa697',ink,2.5)
  }
 }
 // North is up on both live charts. Follow the bow, independent of camera orbit.
 const arrow=new Path2D('M0 -32 L23 21 L0 12 L-23 21 Z')
 const facet=new Path2D('M0 -32 L23 21 L0 12 Z')
 function ownShip(g,v){
  g.save()
  g.translate(...v.xy([x,z]));g.rotate(yaw)
  g.lineJoin='round'
  g.lineWidth=9;g.strokeStyle=ink;g.stroke(arrow)
  g.fillStyle='#55ccff';g.fill(arrow)
  g.fillStyle='#1274da';g.fill(facet)
  g.lineWidth=4;g.strokeStyle='#f1fbff';g.stroke(arrow)
  g.restore()
 }

 function names(g,v,reserved){
  const waters=[['Active Pass',960,-6750],['Satellite Channel',-7750,8580],
   ['Swanson Channel',690,3640],['Strait of Georgia',12600,-12400],
   ['Navy Channel',5520,-1720],['Plumper Sound',9660,1460]]
  function place(name,u,b,sea){
   const font=sea?'italic 31px Georgia':'bold 31px Georgia'
   g.font=font
   const half=g.measureText(name).width/2+8
   if(u<half+12||u>988-half||b<30||b>970)return false
   if(reserved.some(([a,c,w,h])=>abs(a-u)<w+half&&abs(c-b)<h+21))return false
   label(g,name,u,b,font,sea?'#b4dcdf':paper)
   reserved.push([u,b,half,21])
   return true
  }
  for(const [name,u,b] of waters){
   const [a,c]=v.xy([u,b])
   if(a<0||c<0||a>1000||c>1000)continue
   if(place(name,a,c,true))continue
   // Narrow, checkpoint-filled passages get an offset label with a leader.
   if(name!=='Active Pass'&&name!=='Swanson Channel')continue
   for(const [dx,dy] of [[1,-1],[-1,-1],[1,1],[-1,1],[1,0],[-1,0]]){
    const bx=a+dx*(name==='Active Pass'?145:186),by=c+dy*57
    if(!place(name,bx,by,true))continue
    g.strokeStyle='#c0e2d7b0';g.lineWidth=2
    g.beginPath();g.moveTo(a+dx*12,c);g.lineTo(bx-dx*(name==='Active Pass'?86:126),by);g.stroke()
    break
   }
  }
  const used=new Set()
  for(const island of islandLabels){
   if(used.has(island.name))continue
   let best,score=-Infinity
   for(const [a,b,d] of island.points){
    const [u,w]=v.xy([a,b])
    if(u<76||u>924||w<42||w>958)continue
    const rank=min(120,d*v.k)-.12*Math.hypot(u-500,w-500)
    if(rank>score){score=rank;best=[u,w]}
   }
   if(best&&place(island.name,...best,false))used.add(island.name)
   else if(best){
    for(const [a,b] of island.points){
     const p=v.xy([a,b])
     if(Math.hypot(p[0]-best[0],p[1]-best[1])<155&&place(island.name,...p,false)){
      used.add(island.name);break
     }
    }
   }
  }
 }
 function voyage(g,v,big){
  const emergency=rescuing()
  if(mission){
   g.save()
   if(emergency)g.globalAlpha=.35
   const cleared=logbook.voyage.cleared
   trace(g,v,route.slice(0,cleared+1),'#72aaa2',4)
   trace(g,v,route.slice(cleared),gold,5)
   for(let i=0;i<=goal;i++){
    if(i===leg&&emergency)continue
    disk(g,...v.xy(route[i]),i===0||i===goal?10:7,i===leg?ink:i<=cleared?mint:gold,ink)
   }
   g.restore()
  }
  trace(g,v,[...logbook.path,[x,z]],'#aaf4df',big?4:3,true)
  if(emergency){
   const p=trouble.body.position
   g.save();g.setLineDash([9,7]);trace(g,v,[[x,z],[p.x,p.z]],'#ffab82',4);g.restore()
   disk(g,...v.xy([p.x,p.z]),17,null,'#ffab82',4)
  }
  trafficLayer(g,v,big)
 }
 function pulse(g,v,time){
  if(mission&&!secured&&!rescuing()){
   const xy=v.xy(route[leg])
   disk(g,...xy,15+4*sin(time*3),null,'#95ecdc88',3)
   disk(g,...xy,10,null,mint,3)
  }
 }
 let timer,cache
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 function full(canvas,book){
  const live=!book
  const track=live?[...logbook.path,[x,z]]:book.path
  const all=[...track]
  if(live&&mission)all.push(...route)
  // Keep the whole archipelago on free-roam charts, including Tsawwassen.
  if(live&&!mission)all.push([-20100,-24400],[25300,23400])
  const v=fit(all,1000,live?11900:4200,live&&!mission?1.18:1.34)
  const backing=document.createElement('canvas')
  backing.width=backing.height=1000
  const g=backing.getContext('2d'),ctx=canvas.getContext('2d')
  base(g,v,true)
  const reserved=[[85,90,72,83],[115,944,115,52]]
  if(live)voyage(g,v,true)
  else {
   trace(g,v,track,gold,6)
   disk(g,...v.xy(track[0]),10,paper,ink)
   disk(g,...v.xy(track.at(-1)),11,mint,ink)
  }
  if(live&&mission||book?.mission){
   const ends=live?[route[0],route[goal]]:[track[0],track.at(-1)]
   const titles=live?[originName(),destinationName()]:[book.origin,book.state==='Docked'?book.destination:'']
   ends.forEach((p,i)=>{
    if(!titles[i])return
    const [a,b]=v.xy(p)
    // Keep the two neighbouring causeways clear of the ferry port name.
    const delta=titles[i]==='Tsawwassen'
    const u=max(158,min(842,a+(delta?116:0))),y=b+(b<500?(delta?-77:-54):54)
    reserved.push([u,y,154,23],[a,b,27,27])
    label(g,titles[i],u,y,'bold 37px Georgia',gold,300)
   })
  }
  if(live){
   reserved.push([...v.xy([x,z]),36,36])
   if(rescuing()){
    const p=trouble.body.position
    reserved.push([...v.xy([p.x,p.z]),32,32])
   }
   if(mission)for(const p of route)reserved.push([...v.xy(p),15,15])
  }
  const [qx,qy]=v.xy([deltaPort.x,deltaPort.z])
  if(qx>204&&qx<994&&qy>18&&qy<960){
   const u=qx-120,b=qy+13
   if(!reserved.some(([a,c,w,h])=>abs(a-u)<w+79&&abs(c-b)<h+16)){
    g.strokeStyle='#d9d8b5';g.lineWidth=2;g.beginPath();g.moveTo(qx,qy);g.lineTo(qx-42,b);g.stroke()
    label(g,'Deltaport',u,b,'bold 26px Georgia',paper,145)
    reserved.push([u,b,81,18])
   }
  }
  names(g,v,reserved);compass(g,v)
  ctx.drawImage(backing,0,0)
  if(!live)return
  clearTimeout(timer)
  const still=reduced.matches
  function animate(){
   if($('panel').hidden)return
   const time=still?0:performance.now()/1000
   ctx.drawImage(backing,0,0)
   pulse(ctx,v,time);ownShip(ctx,v)
   if(!still)timer=setTimeout(animate,100)
  }
  animate()
 }
 function mini(){
  const canvas=$('chart'),g=canvas.getContext('2d'),n=canvas.width,k=n/(mission?4200:9000)
  g.clearRect(0,0,n,n)
  if(mission&&berthFrame(x,z).distance<420)return dockingChart(g,n,berthFrame(x,z))
  const v=view(x,z,k,n)
  if(!cache||cache.k!==k||max(abs(x-cache.cx),abs(z-cache.cz))*k>n*.45){
   const layer=document.createElement('canvas')
   layer.width=layer.height=2*n
   cache={...view(x,z,k,2*n),layer}
   base(layer.getContext('2d'),cache,false)
  }
  g.drawImage(cache.layer,(cache.cx-x)*k-n/2,(cache.cz-z)*k-n/2)
  labelIslands(g,n,k)
  voyage(g,v,false);pulse(g,v,reduced.matches?0:performance.now()/1000)
  ownShip(g,v)
  label(g,'N',n/2,27,'bold 27px Georgia')
 }
 // Fixed chart extent. Keep lettering clear of every route and terminal leader.
 function departureIslands(g,v){
  for(const [name,x,z,angle] of [
   ['Mainland',20440,-20300,0],
   ['Galiano',-7900,-14300,.54],
   ['Salt Spring',-9400,6500,0],
   ['Mayne',5600,-4110,.27],
   ['N. Pender',5750,3070,.39],
   ['S. Pender',10700,7180,.24],
   ['Saturna',16100,2300,.06],
   ['Vancouver Island',-9130,14200,0]
  ]){
   g.save()
   g.translate(...v.xy([x,z]))
   g.rotate(angle)
   label(g,name,0,0,'italic bold 33px Georgia, serif','#e0efcd')
   g.restore()
  }
 }
 return {mini,full,fit,base,trace,disk,departureIslands}
})()
