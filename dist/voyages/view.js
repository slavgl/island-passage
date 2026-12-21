const $=id=>document.getElementById(id)
const labels={sunset:'Serene Sunset',night:'Starry Night',fog:'Foggy Morning',morning:'Foggy Morning',storm:'Stormy Day',
 relaxed:'Relaxed',standard:'Standard',challenging:'Challenging',inbound:'To Swartz Bay',outbound:'From Swartz Bay',roam:'Roaming'}
const display=v=>Object.hasOwn(labels,v)?labels[v]:v||'Unknown'
const title={'voyage-rewind':'Rewound after collision','voyage-start':'Departed','voyage-exit':'Restarted from the menu','voyage-hidden':'Page hidden',
 'voyage-resumed':'Returned to sailing','voyage-progress':'Under way','checkpoint-reached':'Cleared buoy',
 'docking-attempt':'Entered docking zone','docking-retry':'Retried docking',docked:'Docked',collision:'Collision',
 'roam-finish':'Finished roaming','photo-mode':'Viewfinder','photo-taken':'Saved photo',
 'wildlife-contact':'Wildlife contact','wildlife-sighted':'Spotted','postcard-shared':'Shared postcard'}
const clock=value=>Math.floor(value/60)+'m '+Math.round(value%60)+'s'
const date=value=>value?new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Time unknown'
const sum=(a,fn)=>a.reduce((s,v)=>s+fn(v),0)
function el(tag,txt,cls){
 const node=document.createElement(tag)
 if(txt!=null)node.textContent=txt
 if(cls)node.className=cls
 return node
}
function pair(a,b,cls){
 const node=el('span')
 node.append(el('b',a,cls),el('small',b))
 return node
}
function examples(){
 const events=[]
 const trips=['Fulford Harbour','Otter Bay','Sturdies Bay','Village Bay','Tsawwassen','Roam Around']
 const photos=['Pod of orcas','Whale & calf','Sea otter','Pod of orcas','Salish Dawn','Black bears','Dolphins','Bald eagle']
 for(let i=0;i<32;i++){
  const k=i%6,roam=k===5,total=[5,8,15,10,19,0][k]
  const start=Date.now()-(i*194+62)*60000
  const details={voyageId:'sample-'+(3100+i),session:String(1+Math.floor(i/2)),route:trips[k],direction:roam?'roam':i%4<2?'outbound':'inbound',
   difficulty:['standard','relaxed','challenging'][Math.floor(i/4)%3],scene:['sunset','fog','night','storm'][(i+Math.floor(i/5))%4],checkpoints:total}
  let sequence=0,seconds=0,checkpoint=0,attempts=0,photoSeconds=0
  function add(name,extra={}){
   events.push({...details,name,sequence:++sequence,checkpoint,seconds,photoSeconds,attempts,time:start+(seconds+photoSeconds)*1000,...extra})
  }
  add('voyage-start')
  const cut=!roam&&i%5===2
  for(let j=1;j<=(cut?Math.min(total,2+i%5):total||4);j++){
   seconds+=13+i%8
   if(!roam){checkpoint=j;add('checkpoint-reached')}
   if(j===2||j===4&&i%3===0){
    const subject=photos[(i+j-2)%photos.length],duration=6+i%13
    photoSeconds+=duration
    add('photo-mode',{subject,duration});add('photo-taken',{subject})
   }
  }
  if(roam)add('roam-finish')
  else if(cut){if(i%2)add('voyage-exit')}
  else if(i%7===3)add('collision',{cause:'Ran aground'})
  else{
   attempts++;add('docking-attempt')
   if(i%8===0){
    add('collision',{cause:'Pier collision'});add('docking-retry');seconds+=16;attempts++;add('docking-attempt')
   }
   seconds+=23;add('docked')
  }
 }
 return events
}
const filters={route:'All routes',direction:'Both ways & roam',difficulty:'All levels',scene:'All scenes'}
let voyages=[],limit=20
function load(rows,sample){
 const grouped=VoyageData.group(rows)
 if(!grouped.length)throw Error('No voyage starts with IDs found. Select the event data and website event files together, including the departure date. Older sailings have no IDs.')
 voyages=grouped
 $('dataset').replaceChildren(el('strong',sample?'Sample data':'Umami export'),document.createTextNode(' · '+voyages.length+' sailings'+(sample?' · Fictional voyages': ' · Latest start '+date(voyages[0].time))))
 for(const [key,all] of Object.entries(filters)){
  $(key).replaceChildren(new Option(all,''))
  for(const label of [...new Set(voyages.map(v=>v[key]).filter(Boolean))].sort())$(key).add(new Option(display(label),label))
 }
 $('period').value='0';$('query').value='';$('notice').textContent=''
 $('sample').hidden=sample
 limit=20;draw()
}
function tally(values){
 const counts=new Map()
 for(const v of values)counts.set(v,(counts.get(v)||0)+1)
 return [...counts].sort((a,b)=>b[1]-a[1])
}
function chart(id,records,empty){
 const plot=$(id);plot.replaceChildren()
 if(!records.length)plot.append(el('p',empty,'note'))
 for(const [key,n,max,text] of records){
  const row=el('div',null,'bar'),meter=el('meter')
  meter.max=max;meter.value=n;meter.setAttribute('aria-label',key)
  row.append(el('span',key),el('b',text??n),meter);plot.append(row)
 }
}
function eventLine(e){
 const li=el('li')
 const detail=e.name==='checkpoint-reached'?Number(e.checkpoint)+' / '+Number(e.checkpoints):
  e.name==='photo-mode'?Number(e.duration||0)+'s · '+e.subject:
  e.name==='docking-attempt'?'#'+Number(e.attempts):e.subject||e.species||e.cause
 li.append(el('small',clock(Number(e.seconds)||0)),el('span',title[e.name]+(detail?' · '+detail:'')))
 return li
}
function entry(v){
 const line=el('details'),s=el('summary'),detail=el('div',null,'more')
 const session=v.session?'Session '+v.session:'Session unknown'
 const progress=v.total?v.checkpoint+' / '+v.total+' buoys':'Free roam'
 const desc=v.direction==='inbound'?v.route+' → Swartz Bay':v.direction==='outbound'?'Swartz Bay → '+v.route:v.route
 s.append(pair(date(v.time),session),pair(desc,display(v.difficulty)+' · '+display(v.scene)),
  pair(v.outcome,progress,'status'+(['Inactive','Restarted','Collision'].includes(v.outcome)?' warn':'')),
  pair(clock(v.duration),'Under way'),pair(v.photos.length+(v.photos.length===1?' photo':' photos'),clock(Math.round(v.camera))+' framing'))
 const timeline=el('ol',null,'timeline')
 for(const e of v.rows)timeline.append(eventLine(e))
 detail.append(el('p','Voyage '+v.id,'note'),
  el('p',clock(v.duration)+' under way · Docking attempts '+v.attempts+' · Retries '+v.retries+' · Photos '+v.photos.length+' · '+v.camera.toFixed(1)+'s in viewfinder'),timeline)
 if(v.session){
  const button=el('button','See this session','link')
  button.onclick=()=>{reset();$('query').value=session;draw();$('logHead').scrollIntoView()}
  detail.append(button)
 }
 line.append(s,detail);return line
}
function draw(){
 const days=Number($('period').value)
 const query=$('query').value.toLowerCase().trim()
 const data=voyages.filter(v=>Object.keys(filters).every(key=>!$(key).value||$(key).value===v[key])&&
  (days===0||v.time>Date.now()-days*86400000)&&
  (!query||v.id.toLowerCase().includes(query)||'session '+v.session===query))
 const routes=data.filter(v=>v.direction!=='roam')
 const docked=rows=>rows.filter(v=>v.outcome==='Docked').length
 const percent=rows=>rows.length?Math.round(100*docked(rows)/rows.length)+'%':'—'
 const n=docked(routes),attempts=sum(data,v=>v.attempts),photos=data.flatMap(v=>v.photos)
 const stats=[[data.length,'Sailings started'],[percent(routes),n+' of '+routes.length+' scheduled docked'],[attempts,'Docking attempts'],[clock(Math.round(sum(data,v=>v.camera))),'Time in viewfinder']]
 $('totals').replaceChildren(...stats.map(([value,caption])=>{
  const block=el('div');block.append(el('b',value),el('span',caption));return block
 }))
 chart('routes',tally(routes.map(v=>v.route)).map(([key,total])=>{
  const group=routes.filter(v=>v.route===key),done=docked(group)
  return [key,done,total,done+' / '+total+' · '+percent(group)]
 }),'No scheduled sailings')
 for(const [id,values,empty] of [['subjects',$('animals').checked?photos.filter(name=>/gull|eagle|sea lion|bear|dolphin|orca|whale|bigfoot|porpoise|otter|kingfisher|seal|feeding frenzy/i.test(name)):photos,'No photos saved'],['stops',routes.filter(v=>['Restarted','Inactive'].includes(v.outcome)).map(v=>v.attempts?'Docking':v.checkpoint?'After buoy '+v.checkpoint:'Before buoy 1'),'No interrupted sailings']]){
  const tallyRows=tally(values)
  chart(id,tallyRows.slice(0,6).map(([k,count])=>[k,count,tallyRows[0][1]]),empty)
 }
 $('count').textContent=data.length+(data.length===1?' sailing':' sailings')
 $('log').replaceChildren(...data.slice(0,limit).map(entry))
 if(!data.length)$('log').append(el('p','No voyages match these filters. Try Reset.'))
 $('next').hidden=data.length<=limit
}
function reset(){
 $('animals').checked=false
 for(const key of [...Object.keys(filters),'period'])$(key).selectedIndex=0
 $('query').value='';limit=20;draw()
}
for(const id of [...Object.keys(filters),'period','query'])$(id).oninput=()=>{limit=20;draw()}
$('animals').onchange=draw
$('reset').onclick=reset
$('next').onclick=()=>{limit+=20;draw()}
$('open').onclick=()=>$('files').click()
$('guide').onclick=()=>{
 const hidden=$('instructions').hidden=!$('instructions').hidden
 $('guide').setAttribute('aria-expanded',String(!hidden))
}
$('sample').onclick=()=>load(examples(),true)
$('files').onchange=async()=>{
 if(!$('files').files.length)return
 $('open').disabled=true;$('notice').textContent='Reading your export…'
 try{load(await VoyageData.read($('files').files),false)}
 catch(error){$('notice').textContent=error.message+' The previous view is unchanged.'}
 finally{$('open').disabled=false;$('files').value=''}
}
load(examples(),true)
