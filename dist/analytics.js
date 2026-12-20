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

// This ID is only for one sailing. Never use it for Umami identify(), or
// store it in cookies, browser storage, saved photos or shared postcards.
function newVoyageMetrics(){
 let id
 try{
  id=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('')
 }catch{
  // Analytics must never prevent a game from starting.
  id=Array.from({length:3},()=>Math.floor(Math.random()*2**32).toString(16).padStart(8,'0')).join('')
 }
 let since=null
 return {id,active:false,finished:false,hidden:false,sequence:0,cleared:0,attempts:0,
  approaching:false,nextProgress:60,cameraMs:0,viewMs:0,
  camera(open,now=performance.now()){
   if(open){since??=now;return}
   if(since!==null){
    const delta=Math.max(0,now-since)
    this.cameraMs+=delta;this.viewMs+=delta;since=null
   }
  }
 }
}
