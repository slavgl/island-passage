const {test}=require('node:test')
const assert=require('node:assert/strict')
const nextTag=require('./pages-version.cjs')
const ref=tag=>'abc123\trefs/tags/'+tag+'\n'

test('daily lettering starts after v1.05 and uses Vancouver time',()=>{
 const evening=new Date('2026-12-24T03:00:00Z')
 const first=nextTag('',evening)
 assert.equal(first,'pages/2026-12-23/v1.05a')
 assert.equal(nextTag(ref(first),evening),'pages/2026-12-23/v1.05b')
 assert.equal(nextTag('',new Date('2026-12-24T09:00:00Z')),'pages/2026-12-24/v1.06a')
})
test('skip quiet days and use the highest suffix regardless of tag ordering',()=>{
 const previous=ref('pages/2026-12-24/v1.06aa')+ref('pages/2026-12-24/v1.06z')+ref('pages/2026-12-23/v1.05c')
 const noon=new Date('2026-12-24T20:00:00Z')
 assert.equal(nextTag(ref('pages/2026-12-24/v1.06z'),noon),'pages/2026-12-24/v1.06aa')
 assert.equal(nextTag(previous,noon),'pages/2026-12-24/v1.06ab')
 assert.equal(nextTag(previous,new Date('2027-01-12T20:00:00Z')),'pages/2027-01-12/v1.07a')
})
