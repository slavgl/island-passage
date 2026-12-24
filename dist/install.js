;(()=>{
 const button=document.getElementById('installGame')
 let offer
 window.addEventListener('beforeinstallprompt',event=>{
  if(matchMedia('(display-mode: standalone)').matches)return
  event.preventDefault()
  offer=event
  button.hidden=false
 })
 button.onclick=async()=>{
  if(!offer)return
  const prompt=offer
  offer=null
  button.hidden=true
  await prompt.prompt()
 }
 window.addEventListener('appinstalled',()=>{offer=null;button.hidden=true})
 if('serviceWorker' in navigator&&location.protocol!=='file:'){
  // Start installing the new offline copy as soon as its HTML arrives.
  const worker='./sw.js'+new URL(document.currentScript.src).search
  navigator.serviceWorker.register(worker,{updateViaCache:'none'})
   .catch(error=>console.warn('Offline game unavailable',error))
 }
})()
