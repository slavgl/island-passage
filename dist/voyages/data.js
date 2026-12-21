// Umami Cloud exports event properties separately from the event headers.
// Discard everything except Island Passage measurements during import.
const VoyageData=(()=>{
 const names=new Set(['voyage-start','voyage-rewind','voyage-exit','voyage-hidden','voyage-resumed','voyage-progress',
  'checkpoint-reached','docking-attempt','docking-retry','docked','collision','roam-finish',
  'photo-mode','photo-taken','wildlife-contact','wildlife-sighted','postcard-shared'])
 const fields=['voyageId','sequence','direction','route','difficulty','scene','seconds','checkpoint','checkpoints',
  'attempts','photoSeconds','cause','subject','species','duration','reason','saved','practice']
 const normal=s=>String(s).trim().replace(/[_ -]/g,'').toLowerCase()
 const keys=new Map(fields.map(s=>[normal(s),s]))
 const utf=new TextDecoder()
 const tooLarge='This export is too large for this view. Export a shorter date range.'
 const limit=96*1024*1024
 async function unpack(bytes,format){
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader()
  const chunks=[]
  let size=0
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   if((size+=value.length)>limit){await reader.cancel();throw Error(tooLarge)}
   chunks.push(value)
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
 }
 // Read only event files. Never extract filenames to disk or follow links.
 async function files(bytes,accept,depth=0){
  if(depth>3||bytes.length>limit)throw Error(tooLarge)
  if(bytes[0]===31&&bytes[1]===139)return files(await unpack(bytes,'gzip'),accept,depth+1)
  const useful=name=>!name.includes('__MACOSX')&&/(event|events|event_data|website_event).*\.csv(\.gz)?$/i.test(name.split('/').pop())
  if(bytes[0]===80&&bytes[1]===75){
   const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),u=i=>d.getUint16(i,true),v=i=>d.getUint32(i,true)
   let end=bytes.length-22
   while(end>=0&&v(end)!==0x06054b50)end--
   if(end<0)throw Error('Incomplete ZIP. Download the file again.')
   let pos=v(end+16),total=0
   for(let i=0;i<u(end+10);i++){
    if(v(pos)!==0x02014b50)throw Error('Unsupported ZIP. Open the CSV files instead.')
    const name=utf.decode(bytes.subarray(pos+46,pos+46+u(pos+28)))
    if(useful(name)){
     if((total+=v(pos+24))>limit)throw Error(tooLarge)
     const at=v(pos+42),start=at+30+u(at+26)+u(at+28),method=u(pos+10)
     if(method!==8&&method!==0)throw Error('Open the CSV files inside this archive instead.')
     const data=bytes.subarray(start,start+v(pos+20))
     await files(method?await unpack(data,'deflate-raw'):data,accept,depth+1)
    }
    pos+=46+u(pos+28)+u(pos+30)+u(pos+32)
   }
   return
  }
  if(utf.decode(bytes.subarray(257,262))==='ustar'){
   for(let i=0;i+512<=bytes.length&&bytes[i];){
    const name=utf.decode(bytes.subarray(i,i+100)).split('\0')[0]
    const size=parseInt(utf.decode(bytes.subarray(i+124,i+136)),8)
    if(!(size>=0&&size<=limit))throw Error('Check the archive and try again.')
    if(useful(name))await files(bytes.subarray(i+512,i+512+size),accept,depth+1)
    i+=512+Math.ceil(size/512)*512
   }
   return
  }
  accept(utf.decode(bytes))
 }
 function csv(text,visit){
  let row=[],value='',quoted=false,header
  for(let i=0;i<=text.length;i++){
   const c=text[i]??'\n'
   if(c==='"'){
    if(quoted&&text[i+1]==='"'){value+='"';i++}
    else quoted=!quoted
   }else if(!quoted&&(c===','||c==='\n'||c==='\r')){
    row.push(value);value=''
    if(c===',')continue
    if(row.length>1){
     if(!header)header=row.map(normal)
     else{
      const record=Object.create(null)
      header.forEach((key,i)=>{if(row[i]&&row[i]!=='\\N'&&row[i]!=='NULL')record[key]=row[i]})
      visit(record)
     }
    }
    row=[]
   }else value+=c
  }
  if(quoted)throw Error('Incomplete CSV. Download the export again.')
 }
 async function read(inputs){
  const events=new Map()
  let bytes=0
  for(const file of inputs){
   if(file.size>limit)throw Error(tooLarge)
   await files(new Uint8Array(await file.arrayBuffer()),text=>{
    if((bytes+=text.length)>limit)throw Error(tooLarge)
    csv(text,r=>{
     const id=r.websiteeventid||r.eventid
     if(!id||r.eventname&&!names.has(r.eventname))return
     if(r.websiteid&&r.websiteid!=='4e60cff0-ec30-482c-a5de-d139c3d4d87d')return
     const e=events.get(id)||{}
     if(r.eventname)e.name=r.eventname
     if(r.sessionid)e.session=r.sessionid
     if(r.createdat)e.time=Date.parse(r.createdat.replace(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d(?:\.\d+)?)$/,'$1T$2Z'))||0
     const key=keys.get(normal(r.datakey))
     if(key)e[key]=r.numbervalue??r.stringvalue??r.datavalue??r.value
     if(!r.datakey)for(const [col,prop] of keys)if(r[col]!=null)e[prop]=r[col]
     events.set(id,e)
    })
   })
  }
  return [...events.values()].filter(e=>e.voyageId&&names.has(e.name))
 }
 function group(events,now=Date.now()){
  const voyages=new Map(),sessions=new Map()
  for(const e of events){
   if(!e.voyageId||!names.has(e.name))continue
   if(!voyages.has(e.voyageId))voyages.set(e.voyageId,[])
   voyages.get(e.voyageId).push(e)
  }
  const list=[]
  for(const [id,all] of voyages){
   const rows=all.sort((a,b)=>+a.sequence-+b.sequence||a.time-b.time)
   const start=rows.find(e=>e.name==='voyage-start')
   if(!start)continue
   const last=rows.at(-1),session=start.session
   if(session&&!sessions.has(session))sessions.set(session,sessions.size+1)
   let outcome='Recent'
   for(const e of rows){
    if(e.name==='docking-retry'||e.name==='voyage-rewind')outcome='Recent'
    if(e.name==='collision')outcome='Collision'
    if(e.name==='voyage-exit')outcome='Restarted'
    if(e.name==='docked')outcome='Docked'
    if(e.name==='roam-finish')outcome='Roamed'
   }
   if(outcome==='Recent'&&last.time&&now-last.time>1800000)outcome='Inactive'
   const photos=rows.filter(e=>e.name==='photo-taken').map(e=>e.subject||'Unknown')
   const highest=k=>rows.reduce((v,e)=>Math.max(v,Number(e[k])||0),0)
   list.push({id,rows,outcome,session:sessions.get(session),route:start.route,direction:start.direction,
    time:start.time,scene:start.scene,difficulty:start.difficulty,photos,
    duration:highest('seconds'),camera:highest('photoSeconds'),attempts:highest('attempts'),
    checkpoint:highest('checkpoint'),total:highest('checkpoints'),retries:rows.filter(e=>e.name==='docking-retry').length})
  }
  return list.sort((a,b)=>b.time-a.time)
 }
 return {read,group}
})()
