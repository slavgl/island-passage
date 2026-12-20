const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const {gzipSync}=require('node:zlib')
const context=vm.createContext({location:{hostname:'localhost'},crypto:globalThis.crypto,
 Blob,DecompressionStream,TextDecoder,performance})
for(const file of ['analytics.js','voyages/data.js']){
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist',file),'utf8'),context)
}
const {group,read}=vm.runInContext('VoyageData',context)
test('fresh sailing IDs and visible viewfinder time',()=>{
 const a=context.newVoyageMetrics(),b=context.newVoyageMetrics()
 assert.match(a.id,/^[0-9a-f]{24}$/)
 assert.notEqual(a.id,b.id)
 a.camera(true,0);a.camera(true,100);a.camera(false,200)
 a.camera(false,600);a.camera(true,700);a.camera(false,800)
 assert.equal(a.cameraMs,300)
 assert.equal(b.cameraMs,0)
})
test('overlapping exports join out of order and preserve separate games in one session',async()=>{
 const headers=new Blob([gzipSync('event_id,event_name,created_at,session_id\r\n'+
  '1,voyage-start,2026-01-01 00:00:00,s\r\n2,photo-taken,2026-01-01 00:01:00,s\r\n3,voyage-start,2026-01-01 00:02:00,s')])
 const data=new Blob(['website_event_id,data_key,string_value,number_value\n'+
  '2,subject,"Sea otter, ""pup""",\n2,voyageId,a,\n2,photoSeconds,,4.5\n1,voyageId,a,\n3,voyageId,b,'])
 const list=group(await read([data,headers,data,headers]),Date.UTC(2026,0,1,0,32))
 assert.equal(list.length,2)
 assert.equal(list[0].session,list[1].session)
 assert.equal(list[1].photos.length,1)
 assert.equal(list[1].photos[0],'Sea otter, "pup"')
 assert.equal(list[1].camera,4.5)
 assert.equal(list[1].outcome,'Inactive')
 assert.equal(list[0].outcome,'Recent')
})
test('a successful retry counts as one completion, without older or partial trips',()=>{
 const events=['voyage-start','checkpoint-reached','collision','docking-retry','docked','postcard-shared']
  .map((name,sequence)=>({name,sequence,voyageId:'test',attempts:sequence===4?2:0}))
 events.push({name:'voyage-start'},{name:'docked',voyageId:'partial'})
 const list=group(events.reverse())
 assert.equal(list.length,1)
 assert.equal(list[0].outcome,'Docked')
 assert.equal(list[0].attempts,2)
 assert.equal(list[0].retries,1)
})
