// Finish a photo without retaining the live lens or rewinding navigation.
// Sample only the portrait rig while it is still dressed. Subsequent frames
// use independent transforms and a fixed camera, one render per animation tick.
const motionLab=(()=>{
 const jobs=new Map()
 let queue=Promise.resolve()
 const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 function copy(v){
  if(Array.isArray(v))return v.map(copy)
  if(v?.isTexture)return v
  if(ArrayBuffer.isView(v))return v.slice()
  return v?.clone?.()??v
 }
 function snapshot(shot,start,period){
  const actor=shot.item.actor,waterU=water.material.uniforms
  const fps=20,count=Math.round(period*fps),total=count+9
  const width=handheld?900:1080,height=width*2/3
  const stage=new T.Scene(),camera=C.clone(),mirrorCamera=mirror.clone()
  stage.fog=S.fog?.clone();stage.background=S.background
  stage.add(ambient.clone(),sun.clone())
  const dynamic=new Set(),nodes=new Map(),frames=[],disposables=[]
  const props=new Set(),vectors=new Set(),staticProps=new Map()
  const roots=new Set([actor.photoGroup||actor.body,actor.swimmers?.body,...shot.sprays.map(s=>s.object)])
  for(const entry of pod)if(!entry.dove&&entry.body.visible){
   roots.add(entry.body);roots.add(entry.net?.group);roots.add(entry.wash)
   for(const value of [entry.body.userData.flex,entry.body.userData.curl])if(value)vectors.add(value)
  }
  for(const root of roots)root?.traverse(o=>dynamic.add(o))
  const uniforms=photoPass().lens.uniforms
  for(const u of [...Object.values(bearKey),...Object.values(weather),...Object.values(waterU),...Object.values(uniforms)]){
   if(!u.value?.isTexture)staticProps.set(u,copy(u.value))
  }
  for(const u of [waterU.t,weather.weatherTime,waterU.seaTime,waterU.diverCount,waterU.divers,waterU.dives,waterU.divePose,waterU.diverBounds,actor.wrist])if(u)props.add(u)
  for(const o of dynamic){
   const u=o.material?.uniforms
   for(const value of [u?.strength,u?.age])if(value)props.add(value)
  }
  function include(o){
   if(nodes.has(o)||!o.geometry||!o.material)return
   // Flatten only what the lens submitted. Never deep-clone the island
   // meshes, scene graph or circular userData attached to a ferry.
   let mesh
   if(o.isSkinnedMesh){
    // The portrait bear's face and paws are separate from its articulated
    // coat. Keep the bone transforms after the viewfinder frees its rig.
    mesh=new T.SkinnedMesh(o.geometry,o.material)
    const bones=o.skeleton.bones.map(()=>{
     const bone=new T.Bone();bone.matrixAutoUpdate=false;mesh.add(bone);return bone
    })
    mesh.bind(new T.Skeleton(bones,o.skeleton.boneInverses),o.bindMatrix)
    disposables.push(mesh.skeleton)
   }else if(o.isInstancedMesh){
    mesh=new T.InstancedMesh(o.geometry,o.material,dynamic.has(o)?o.instanceMatrix.count:o.count)
    mesh.instanceMatrix.array.set(o.instanceMatrix.array.subarray(0,o.count*16))
    mesh.count=o.count
    mesh.instanceColor=o.instanceColor?.clone()||null
    disposables.push(mesh)
   }else if(o.isSprite)mesh=new T.Sprite(o.material)
   else if(o.isPoints)mesh=new T.Points(o.geometry,o.material)
   else if(o.isLineSegments)mesh=new T.LineSegments(o.geometry,o.material)
   else if(o.isLine)mesh=new T.Line(o.geometry,o.material)
   else mesh=new T.Mesh(o.geometry,o.material)
   mesh.layers.mask=o.layers.mask;mesh.renderOrder=o.renderOrder
   mesh.matrixAutoUpdate=false;mesh.matrix.copy(o.matrixWorld)
   mesh.frustumCulled=false
   nodes.set(o,mesh);stage.add(mesh)
  }
  const list=R.renderLists.get(S,0)
  for(const entries of [list.opaque,list.transparent,list.transmissive||[]])for(const entry of entries)include(entry.object)
  for(const o of dynamic)include(o)
  const moving=[...nodes].filter(([o])=>dynamic.has(o))
  const prev=shot.motion,original=shot.reviewing
  shot.reviewing=true
  try{
   for(let i=0;i<total;i++){
    const seconds=start+i*period/count
    animateLens(shot,seconds)
    waterU.seaTime.value=waterU.t.value
    for(const entry of pod)if(entry.wash)waterline(entry,entry.body,entry.kind,entry.body.rotation.y,t+seconds)
    syncSeaLife(waterU)
    if(actor.crew?.visible)actor.crew.userData.pose(t+seconds,actor.body.rotation.z,actor.body.rotation.x,10,0)
    actor.body?.userData.party?.(t+seconds)
    actor.body?.userData.lounge?.(t+seconds)
    actor.body?.userData.haul?.(t+seconds)
    for(const root of roots)root?.updateWorldMatrix(true,true)
    const transforms=moving.map(([o])=>{
     for(let p=o;p;p=p.parent)if(!p.visible)return null
     return {matrix:o.matrixWorld.clone(),bones:o.skeleton?.bones.map(b=>b.matrix.clone()),instances:o.instanceMatrix?.array.slice(0,o.count*16)}
    })
    frames.push({view:composedFrame(shot),transforms,values:Array.from(props,u=>copy(u.value)),flex:Array.from(vectors,copy)})
   }
  }finally{
   shot.reviewing=original;animateLens(shot,prev)
   waterU.seaTime.value=waterU.t.value;syncSeaLife(waterU)
  }
  const surface=new T.WebGLRenderTarget(width,height,{depthTexture:new T.DepthTexture(width,height),colorSpace:T.SRGBColorSpace})
  const result=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace,depthBuffer:false})
  const sea=new T.WebGLRenderTarget(width/2,height/2)
  disposables.push(surface,result,sea)
  const data=new Uint8Array(width*height*4)
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height)
  const flip=new T.Matrix4().makeScale(1,-1,1)
  // Queue pixel transfer on the GPU. A synchronous readback here would
  // block the helm and live water rendering for each encoded frame.
  let pack
  disposables.push({dispose(){if(pack)gl.deleteBuffer(pack)}})
  async function draw(i){
   let fence
   const frame=frames[i],prior=R.getRenderTarget()
   const state=new Map(),flex=Array.from(vectors,copy)
   function set(u,v){if(!state.has(u))state.set(u,u.value);u.value=v}
   try{
    for(const [u,value] of staticProps)set(u,value)
    let j=0
    for(const u of props)set(u,frame.values[j++])
    j=0
    for(const v of vectors)v.copy(frame.flex[j++])
    for(const spray of shot.sprays)set(spray.size,width/600*spray.factor)
    for(const [n,[,mesh]] of moving.entries()){
     const pose=frame.transforms[n]
     mesh.visible=!!pose
     if(!pose)continue
     mesh.matrix.copy(pose.matrix)
     pose.bones?.forEach((m,index)=>mesh.skeleton.bones[index].matrix.copy(m))
     if(pose.instances){mesh.count=pose.instances.length/16;mesh.instanceMatrix.array.set(pose.instances);mesh.instanceMatrix.needsUpdate=true}
    }
    const {eye,aim,fov}=frame.view
    camera.position.copy(eye);camera.lookAt(aim);camera.fov=fov;camera.aspect=1.5;camera.updateProjectionMatrix()
    mirrorCamera.copy(camera);mirrorCamera.layers.disable(1);mirrorCamera.position.y*=-1
    mirrorCamera.quaternion.setFromRotationMatrix(flip.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(camera.quaternion)).multiply(flip))
    for(const o of [water,foam])if(nodes.has(o))nodes.get(o).visible=false
    for(const root of roots)if(root?.userData.mirrorLine)set(root.userData.mirrorLine,0)
    R.setRenderTarget(sea);R.render(stage,mirrorCamera)
    for(const root of roots)if(root?.userData.mirrorLine)set(root.userData.mirrorLine,-1e5)
    for(const o of [water,foam])if(nodes.has(o))nodes.get(o).visible=true
    set(waterU.reflected,sea.texture);set(waterU.photoTarget,true)
    R.setRenderTarget(surface);R.render(stage,camera)
    set(uniforms.picture,surface.texture);set(uniforms.depthMap,surface.depthTexture)
    set(uniforms.cropScale,new T.Vector2(1,1));set(uniforms.pixel,new T.Vector2(1/width,1/height))
    set(uniforms.aspect,1.5)
    R.setRenderTarget(result);R.render(photoPass().print,camera)
    if(!pack){
     pack=gl.createBuffer()
     gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
     gl.bufferData(gl.PIXEL_PACK_BUFFER,data.byteLength,gl.STREAM_DRAW)
    }else gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    gl.flush()
   }finally{
    R.setRenderTarget(prior)
    for(const [u,value] of state)u.value=value
    let j=0
    for(const v of vectors)v.copy(flex[j++])
   }
   try{
    let state
    do{
     await new Promise(resolve=>setTimeout(resolve,4))
     state=gl.clientWaitSync(fence,0,0)
    }while(state===gl.TIMEOUT_EXPIRED&&!graphicsLost)
    if(graphicsLost||state===gl.WAIT_FAILED)throw Error('Graphics context interrupted')
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,data)
   }finally{
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    gl.deleteSync(fence)
   }
   for(let y=0;y<height;y++){
    const p=(height-y-1)*width*4
    image.data.set(data.subarray(p,p+width*4),y*width*4)
   }
   ctx.putImageData(image,0,0)
   return canvas
  }
  return {width,height,count,total,period,draw,dispose(){for(const o of disposables)o.dispose()}}
 }
 async function encode(scene,allowFrames=true){
  const {width,height,count,total,period}=scene
  const framerate=Math.round(count/period)
  let encoder,mux,failed
  if(window.VideoEncoder)for(const mp4 of [true,false]){
   const config={codec:mp4?'avc1.42001f':'vp8',width,height,bitrate:4500000,framerate}
   if(!(await VideoEncoder.isConfigSupported(config)).supported)continue
   failed=null
   const lib=mp4?PassageMedia.mp4:PassageMedia.webm
   mux=new lib.Muxer({target:new lib.ArrayBufferTarget(),video:{codec:mp4?'avc':'V_VP8',width,height,frameRate:framerate},...(mp4?{fastStart:'in-memory'}:{})})
   encoder=new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error:e=>failed=e})
   try{
    encoder.configure(config)
    for(let i=0;i<total;i++){
     do{await tick()}while(encoder.encodeQueueSize>3&&!failed)
     if(failed||graphicsLost)throw failed||Error('Rendering interrupted')
     const frame=new VideoFrame(await scene.draw(i),{timestamp:Math.round(i*1e6/framerate),duration:Math.round(1e6/framerate)})
     try{encoder.encode(frame,{keyFrame:i%20===0})}finally{frame.close()}
    }
    await encoder.flush();mux.finalize()
    return {video:new Blob([mux.target.buffer],{type:mp4?'video/mp4':'video/webm'}),motionPeriod:period,motionSeconds:total/framerate}
   }catch(error){
    if(graphicsLost||error.message==='Cancelled')throw error
    console.warn('Trying another motion format',error)
   }finally{if(encoder.state!=='closed')encoder.close()}
  }
  // Non-secure LAN previews and older devices may lack WebCodecs.
  if(!allowFrames)throw Error("No video encoder available")
  const frames=[]
  for(let i=0;i<count;i+=2){await tick();frames.push((await scene.draw(i)).toDataURL('image/jpeg',.85))}
  return {frames,duration:period}
 }
 function finish(shot,item,start,period,book){
  if(jobs.has(item.id))return
  const scene=snapshot(shot,start,period)
  const task=queue.then(()=>encode(scene)).then(record=>{
   Object.assign(item,record)
   if(period===13&&shot.item.actor.kind==='whale'||period===10&&shot.item.actor.kind==='orca')item.breachPeak=(5.22-start%period+period)%period
   voyageShelf.updateMotion(item,book)
   if(printed?.id===item.id){Object.assign(printed,item);$('playMotion').hidden=false}
   return item
  }).catch(e=>console.warn('Motion unavailable',e)).finally(()=>{scene.dispose();jobs.delete(item.id)})
  jobs.set(item.id,task);queue=task
 }
 return {encode,finish,pending:item=>jobs.get(item.id)}
})()

const photoExports=(()=>{
 const dialog=$('exportPhoto'),note=$('exportNote')
 const still=$('stillFile'),gif=$('gifFile'),movie=$('videoFile')
 let session
 function download(item,file,kind,ext){
  const link=document.createElement('a')
  nameDownload(link,kind,item.name,ext)
  link.href=typeof file==='string'?file:URL.createObjectURL(file)
  document.body.append(link);link.click();link.remove()
  if(typeof file!=='string')setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 }
 function load(video,event,action){
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>done(false),10000)
   function done(ok){
    clearTimeout(timer);video['on'+event]=video.onerror=null
    if(ok)resolve()
    else reject(Error('Video frame unavailable'))
   }
   video['on'+event]=()=>done(true);video.onerror=()=>done(false)
   action()
  })
 }
 async function animation(item,active){
  const {GIFEncoder,quantize,applyPalette}=PassageMedia.gif
  const file=GIFEncoder(),canvas=document.createElement('canvas')
  const video=document.createElement('video')
  video.muted=true;video.playsInline=true;video.preload='auto'
  const url=item.video&&URL.createObjectURL(item.video)
  try{
   // Decode at explicit timestamps so encoder speed never drops a leap.
   if(url)await load(video,'loadeddata',()=>video.src=url)
   const frames=item.frames,frame=new Image()
   if(!url){frame.src=frames[0];await frame.decode()}
   const length=Number.isFinite(video.duration)?video.duration:item.motionSeconds
   const seconds=url?(item.motionPeriod&&item.motionSeconds?length*item.motionPeriod/item.motionSeconds:length):(item.duration||frames.length/8)
   if(!Number.isFinite(seconds)||seconds<=0)throw Error('Unknown duration')
   const count=Math.max(2,Math.round(seconds*15))
   const w=canvas.width=Math.min(540,video.videoWidth||frame.naturalWidth)
   const h=canvas.height=Math.round(w*(video.videoHeight||frame.naturalHeight)/(video.videoWidth||frame.naturalWidth))
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   for(let i=0;i<count;i++){
    if(!active())return
    if(url){
     if(i)await load(video,'seeked',()=>video.currentTime=i*seconds/count)
    }else{
     frame.src=frames[Math.floor(i*frames.length/count)];await frame.decode()
    }
    ctx.drawImage(url?video:frame,0,0,w,h)
    const rgba=ctx.getImageData(0,0,w,h).data
    const palette=quantize(rgba,256,{format:'rgb444'})
    const delay=10*(Math.round((i+1)*seconds*100/count)-Math.round(i*seconds*100/count))
    file.writeFrame(applyPalette(rgba,palette,'rgb444'),w,h,{palette,delay,repeat:0})
    if(!active())return
    note.textContent='Creating GIF · '+Math.round(100*(i+1)/count)+'%'
    if(i%3===0)await new Promise(r=>requestAnimationFrame(r))
   }
   file.finish()
   return new Blob([file.bytesView()],{type:'image/gif'})
  }finally{
   if(url){video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
  }
 }
 function open(item,clip){
  const token=session={}
  const active=()=>dialog.open&&session===token
  note.textContent=''
  gif.hidden=!(clip||item.video||item.frames?.length>1||motionLab.pending(item))
  movie.hidden=gif.hidden||(!item.video&&!window.VideoEncoder&&!!item.frames)
  gif.disabled=movie.disabled=false
  movie.querySelector('small').textContent=item.video?(item.video.type.includes('mp4')?'MP4':'WebM'):''
  still.onclick=()=>{download(item,item.src,'Photo','jpg');dialog.close()}
  async function save(asGif){
   gif.disabled=movie.disabled=true
   try{
    if(!item.video&&!item.frames){
     note.textContent='Finishing the full animation…'
     clip?.complete()
     const ready=await motionLab.pending(item)
     if(ready)Object.assign(item,ready)
    }
    if(!active())return
    if(!item.video&&!item.frames)throw Error('Motion not available')
    let file=item.video
    if(asGif)file=await animation(item,active)
    else if(!file&&item.frames){
     note.textContent='Creating video…'
     const frames=item.frames,period=item.duration||frames.length/8
     const img=new Image();img.src=frames[0];await img.decode()
     const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
     const width=canvas.width=img.width&~1,height=canvas.height=img.height&~1
     const count=frames.length
     const result=await motionLab.encode({width,height,period,count,total:count,async draw(i){
      if(!active())throw Error('Cancelled')
      img.src=frames[i];await img.decode();ctx.drawImage(img,0,0);return canvas
     }},false)
     file=result.video
    }
    if(!active())return
    if(!file)throw Error('Encoder unavailable')
    download(item,file,asGif?'Animation':'Video',asGif?'gif':file.type.includes('mp4')?'mp4':'webm')
    dialog.close()
   }catch(error){
    if(active())note.textContent='Could not create this file. You can still save the photo.'
    console.warn(error)
   }finally{if(active())gif.disabled=movie.disabled=false}
  }
  gif.onclick=()=>save(true)
  movie.onclick=()=>save(false)
  showMenu(dialog)
 }
 $('closeExport').onclick=()=>dialog.close()
 dialog.onclose=()=>{session=null;still.onclick=gif.onclick=movie.onclick=null}
 return {open}
})()
