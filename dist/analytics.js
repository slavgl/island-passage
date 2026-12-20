// Load Umami only for the published game. Local builds never contact the service.
const trackPassage=(()=>{
 const ignore=()=>{}
 if(location.hostname!=='slavgl.github.io'||!location.pathname.startsWith('/island-passage/'))return ignore

 const tracker=document.createElement('script')
 tracker.src='https://cloud.umami.is/script.js'
 tracker.dataset.websiteId='4e60cff0-ec30-482c-a5de-d139c3d4d87d'
 tracker.dataset.excludeSearch='true'
 tracker.dataset.excludeHash='true'
 // Keep early actions if the player starts before the async script arrives.
 let pending=[]
 function send(name,data){
  // A blocked tracker or failed request must never interrupt sailing.
  try{window.umami?.track(name,data)?.catch(ignore)}catch{}
 }
 tracker.onload=()=>{
  for(const [name,data] of pending)send(name,data)
  pending=null
 }
 tracker.onerror=()=>{pending=null}
 document.head.append(tracker)
 return (name,data)=>{
  if(!pending)send(name,data)
  else if(pending.length<32)pending.push([name,data])
 }
})()
