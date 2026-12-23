const fs=require('node:fs')

function nextTag(refs,now=new Date()){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Vancouver'}).format(now)
 // Last release before daily lettering.
 let day='2026-12-23',number=5,count=0
 for(const line of refs.split(/\r?\n/)){
  const match=line.match(/\srefs\/tags\/pages\/(\d{4}-\d\d-\d\d)\/v1\.(\d+)([a-z]+)$/)
  if(!match)continue
  const [,date,n,letters]=match
  let sequence=0
  for(const c of letters)sequence=sequence*26+c.charCodeAt(0)-96
  if(+n>number||(+n===number&&sequence>count)){
   day=date
   number=+n
   count=sequence
  }
 }
 if(today<day)throw Error('Release date precedes latest Pages tag')
 if(today!==day){number++;count=0}
 let suffix=''
 for(let i=count+1;i>0;i=Math.floor((i-1)/26)){
  suffix=String.fromCharCode(97+(i-1)%26)+suffix
 }
 return 'pages/'+today+'/v1.'+String(number).padStart(2,'0')+suffix
}

if(require.main===module)console.log(nextTag(fs.readFileSync(0,'utf8')))
module.exports=nextTag
