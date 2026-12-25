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
  const points=book.path,n=2*r
  const v=voyageAtlas.fit(points,n,2200,1.86)
  g.save();g.translate(cx-r,cy-r)
  voyageAtlas.disk(g,r,r,r+8,null,teal,3)
  voyageAtlas.disk(g,r,r,r,null,null);g.clip()
  voyageAtlas.base(g,v,false)
  voyageAtlas.trace(g,v,points,'#ffce72',6)
  for(const p of [points[0],points.at(-1)])voyageAtlas.disk(g,...v.xy(p),8,stock,ink,3)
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
  g.save();g.translate(56,36);g.scale(1.14,1.14)
  for(const path of document.querySelectorAll('main header svg path')){
   const shape=new Path2D(path.getAttribute('d'))
   if(path.getAttribute('fill')!=='none'){g.fillStyle=ink;g.fill(shape)}
   if(path.hasAttribute('stroke')){
    g.strokeStyle=path.getAttribute('stroke')==='#123747'?stock:path.getAttribute('stroke')==='currentColor'?gold:teal
    g.lineWidth=Number(path.getAttribute('stroke-width'));g.lineCap='round';g.stroke(shape)
   }
  }
  g.restore()
  textAt('Island Passage',143,92,'bold 56px Georgia')
  textAt('S O U T H E R N   G U L F   I S L A N D S',w-57,83,'bold 24px Arial',teal,'right')
  const iw=1074,ih=iw*image.height/image.width,top=145+(716-ih)/2
  g.save();g.shadowColor='#071e233b';g.shadowBlur=15;g.shadowOffsetY=5
  g.fillStyle='#fffdf6';g.fillRect(56,top-18,iw+36,ih+36);g.restore()
  g.drawImage(image,74,top,iw,ih)
  textAt(caption,56,top+ih+64,'italic 31px Georgia',teal,'left',iw)
  const left=1224,base=183,col=515
  const title=book.mission?book.origin+' → '+book.destination:book.destination
  g.font='bold 56px Georgia'
  const font=Math.min(56,Math.floor(56*col/g.measureText(title).width))
  textAt(title,left,base,'bold '+font+'px Georgia',ink,'left',col)
  textAt(book.weather,left,base+62,'italic 38px Georgia',teal)
  const stats=[['Distance',distanceText(book.metres)],['Time',clockText(book.elapsed)],
   ['Sightings',String(book.sightings.size)],['Photographs',String(book.photos.length)]]
  for(let i=0;i<stats.length;i++){
   const y=base+139+i*53
   textAt(stats[i][0],left,y,'32px Arial',ink)
   textAt(stats[i][1],left+505,y,'bold 36px Georgia',ink,'right')
  }
  routeStamp(g,1475,737,180)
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
   nameDownload(save,'Postcard',book.destination,'jpg')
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
   await navigator.share({files:[new File([file],refreshDownload(save),{type:file.type})],title:'Island Passage',text:'My Island Passage voyage · '+link})
   if(!opening)voyageEvent('postcard-shared')
  }catch(error){
   if(error.name!=='AbortError')status.textContent='Sharing is unavailable. Save the postcard to share it from your photos.'
  }
 }
 return {open,viewFromSea}
})()
