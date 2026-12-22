// The share sheet and download use the same local JPEG. No upload service.
const voyageCards=(()=>{
 const dialog=$('postcard'),paper=$('cardArt'),photo=$('cardPhoto')
 const save=$('saveCard'),share=$('shareCard'),status=$('cardStatus')
 const link='https://slavgl.github.io/island-passage/'
 const ink='#0b3940',teal='#296562',stock='#f5edd7',gold='#b47032'
 let book,file,url,version=0
 function viewFromSea(){
  const before=C.clone(),visible=boat.visible,guides=berth.visible
  try{
   // Looking inland along the berth keeps the terminal in the background.
   const a=(mission&&secured?arrival:yaw)+.68
   C.position.set(x-286*sin(a),126,z+286*cos(a))
   C.lookAt(x,41,z)
   C.aspect=1.5;C.fov=43;C.near=1;C.updateProjectionMatrix()
   boat.visible=true;berth.visible=false
   R.setDrawingBufferSize(1500,1000,1);renderScene(0,true)
   return R.domElement.toDataURL('image/jpeg',.95)
  }finally{
   boat.visible=visible;berth.visible=guides;C.copy(before);resize();renderScene()
  }
 }
 function routeStamp(g,cx,cy,r){
  const points=book.path
  let [west,north]=points[0],east=west,south=north
  for(const [u,v] of points){
   west=min(west,u);east=max(east,u);north=min(north,v);south=max(south,v)
  }
  const scale=r*1.63/max(1150,Math.hypot(east-west,south-north))
  g.save();g.translate(cx,cy)
  g.strokeStyle=teal;g.lineWidth=3;g.beginPath();g.arc(0,0,r+8,0,PI*2);g.stroke()
  g.beginPath();g.arc(0,0,r,0,PI*2);g.clip()
  g.fillStyle='#124653';g.fillRect(-r,-r,r*2,r*2)
  g.scale(scale,scale);g.translate(-(east+west)/2,-(north+south)/2)
  g.fillStyle='#7eaa94';paths.forEach(path=>g.fill(path))
  g.lineCap=g.lineJoin='round';g.beginPath()
  for(const [u,v,move] of points)move?g.moveTo(u,v):g.lineTo(u,v)
  g.lineWidth=10/scale;g.strokeStyle=ink;g.stroke()
  g.lineWidth=5/scale;g.strokeStyle='#ffce72';g.stroke()
  for(const [u,v] of [points[0],points.at(-1)]){
   g.beginPath();g.arc(u,v,8/scale,0,2*PI);g.fillStyle=stock;g.fill()
   g.strokeStyle=ink;g.lineWidth=3/scale;g.stroke()
  }
  g.restore()
 }
 function draw(image,caption){
  const w=paper.width=1800,h=paper.height=1080
  const g=paper.getContext('2d')
  function textAt(label,x,y,font,color=ink,align='left',width=w-120){
   g.font=font;g.fillStyle=color;g.textAlign=align;g.fillText(label,x,y,width)
  }
  function line(y){g.strokeStyle='#96a798';g.lineWidth=2;g.beginPath();g.moveTo(56,y);g.lineTo(w-56,y);g.stroke()}
  g.fillStyle=stock;g.fillRect(0,0,w,h)
  g.lineWidth=4;g.strokeStyle=ink;g.strokeRect(21,21,w-42,h-42)
  g.strokeStyle=teal;g.lineWidth=5
  for(let j=0;j<3;j++){
   const y=61+j*13
   g.beginPath();g.moveTo(57,y);g.bezierCurveTo(82,y-17,96,y+17,122,y);g.stroke()
  }
  textAt('Island Passage',143,92,'bold 56px Georgia')
  textAt('S O U T H E R N   G U L F   I S L A N D S',w-57,83,'bold 24px Arial',teal,'right')
  const iw=1110,ih=iw/1.5
  const scale=max(iw/image.width,ih/image.height),sw=iw/scale,sh=ih/scale
  g.drawImage(image,(image.width-sw)/2,(image.height-sh)/2,sw,sh,56,127,iw,ih)
  textAt(caption,56,127+ih+42,'italic 31px Georgia',teal,'left',iw)
  const left=1224,base=205,col=515
  const title=book.destination
  textAt(title,left,base,'bold 66px Georgia',ink,'left',col)
  textAt('From '+book.origin,left,base+58,'39px Georgia',teal,'left',col)
  textAt(book.weather,left,base+119,'italic 38px Georgia',teal)
  const stats=[['Distance',(book.metres/1000).toFixed(1)+' km'],['Wildlife sightings',String(book.sightings.size)],
   book.state==='Docked'?[book.practice?'Practice docking':'Docking',book.docking]:['Photographs',String(book.photos.length)]]
  for(let i=0;i<stats.length;i++){
   const y=base+199+i*53
   textAt(stats[i][0],left,y,'32px Arial',ink)
   textAt(stats[i][1],left+505,y,'bold 36px Georgia',ink,'right')
  }
  routeStamp(g,1475,737,165)
  line(h-126)
  textAt(book.date,59,h-62,'bold 30px Georgia',gold)
  textAt(link.slice(8,-1),w-59,h-62,'30px Arial',teal,'right')
 }
 function clearFile(){
  if(url)URL.revokeObjectURL(url)
  file=url=null;save.removeAttribute('href');share.disabled=true
 }
 async function compose(pick){
  const id=++version
  clearFile();dialog.setAttribute('aria-busy','true')
  try{
   const image=new Image()
   if(!pick?.src&&!book.ferry)throw Error('Image unavailable')
   image.src=pick?.src||book.ferry
   await image.decode()
   if(id!==version)return
   draw(image,pick?.name||(book.state==='Docked'?'The ferry at '+book.destination:'Under way'))
   const blob=await new Promise(resolve=>paper.toBlob(resolve,'image/jpeg',.94))
   if(id!==version)return
   if(!blob)throw Error('Image unavailable')
   url=URL.createObjectURL(blob);save.href=url
   file=new File([blob],save.download,{type:blob.type})
   const native=!!navigator.share&&!!navigator.canShare?.({files:[file]})
   share.hidden=!native;share.disabled=!native
   status.textContent=native?'':'Save the image to share it from your photos.'
  }catch{
   if(id===version)status.textContent='Could not create this postcard. Try another image.'
  }finally{
   if(id===version)dialog.removeAttribute('aria-busy')
  }
 }
 function open(record){
  book=record
  // Reserve the final preview and action sizes before opening the dialog.
  paper.width=1800;paper.height=1080
  const probe=new File(['preview'],save.download,{type:'image/jpeg'})
  share.hidden=!(navigator.share&&navigator.canShare?.({files:[probe]}))
  status.textContent=share.hidden?'Save the image to share it from your photos.':''
  photo.replaceChildren()
  $('cardChoices').hidden=!book.photos.length
  showMenu(dialog)
  if(!book.photos.length){compose();return}
  const choices=[...book.photos]
  if(book.ferry)choices.push({name:'Ferry view',src:book.ferry})
  choices.forEach((item,i)=>{
   const button=document.createElement('button'),thumb=new Image()
   thumb.alt='';thumb.loading='lazy';thumb.src=item.src
   button.append(thumb,item.name)
   button.setAttribute('aria-label',(i+1)+' · '+item.name)
   button.onclick=()=>{
    for(const sibling of photo.children)sibling.setAttribute('aria-pressed',String(button===sibling))
    compose(i<book.photos.length?item:null)
   }
   photo.append(button)
  })
  photo.scrollTop=0;photo.firstChild.click()
 }
 $('closeCard').onclick=()=>dialog.close()
 dialog.onclose=()=>{version++;dialog.removeAttribute('aria-busy');photo.replaceChildren();book=null;clearFile();paper.width=paper.height=1}
 share.onclick=async()=>{
  if(!file)return
  try{
   await navigator.share({files:[file],title:'Island Passage',text:'My Island Passage voyage · '+link})
   if(!opening)voyageEvent('postcard-shared')
  }catch(error){
   if(error.name!=='AbortError')status.textContent='Sharing is unavailable. Save the postcard to share it from your photos.'
  }
 }
 return {open,viewFromSea}
})()
