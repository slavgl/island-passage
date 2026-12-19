const T=THREE,$=id=>document.getElementById(id),V=T.Vector3, S=new T.Scene(),gl=$('sea').getContext('webgl2',{antialias:true}),R=gl?new T.WebGLRenderer({canvas:$('sea'),context:gl}):null,C=new T.PerspectiveCamera(49,1,2,34000)
const {sin,cos,PI,abs,min,max}=Math
function resize(){if(!R){$('sea').width=innerWidth;$('sea').height=innerHeight;return}R.setPixelRatio(min(devicePixelRatio,1.6));R.setSize(innerWidth,innerHeight,false);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()}
onresize=resize;resize()
S.background=new T.Color(0xb7e8ef);S.fog=new T.FogExp2(0xb7e8ef,.000127)
S.add(new T.HemisphereLight(0xfff8ec,0xbaddf5,1.76))
let sun=new T.DirectionalLight(0xffebc9,2.1);sun.position.set(-7,10,4);S.add(sun)
let seed=37;function rand(){return (seed=seed*16807%2147483647)/2147483647}
let pos=[],col=[],trees=[]
function face(a,b,c,color,k=1){let q=new T.Color(color).multiplyScalar(k);pos.push(...a,...b,...c);for(let i=0;i<3;i++)col.push(q.r,q.g,q.b)}
for(let [vs,fs] of land){
 for(let [i,j,k] of fs){
 let a=vs[i],b=vs[k],c=vs[j],h=(a[1]+b[1]+c[1])/3
 face(a,b,c,h<15?0xb8aa85:h<37?0x82ad66:h>300?0x387856:0x529554,.82+rand()*.22)
 if(h>16 && rand()<.75)trees.push([(a[0]+b[0]+c[0])/3,h,(a[2]+b[2]+c[2])/3,35+rand()*68])
 }}
for(let p of coast)p.forEach(([x,z],i)=>{
let [u,v]=p[(i+1)%p.length],a=[x,10,z],b=[u,10,v],c=[u,-6,v],d=[x,-6,z]
face(a,b,c,0xc1b698);face(a,c,d,0xc1b698)
})
let geo=new T.BufferGeometry()
for(let [n,d] of [['position',pos],['color',col]])geo.setAttribute(n,new T.Float32BufferAttribute(d,3))
geo.computeVertexNormals();S.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))
let forest=new T.InstancedMesh(new T.ConeGeometry(.29,1,5),new T.MeshLambertMaterial({flatShading:true}),trees.length)
trees.forEach(([x,y,z,h],i)=>{forest.setMatrixAt(i,new T.Matrix4().makeScale(h,h,h).setPosition(x,y+h*.39,z));forest.setColorAt(i,new T.Color(rand()<.5?0x175e4b:0x226c53))});S.add(forest)
const water=new T.Mesh(new T.PlaneGeometry(90000,90000),new T.ShaderMaterial({
 uniforms:{t:{value:0}},vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
 fragmentShader:`varying vec3 p;uniform float t;
 float hash(vec2 v){return fract(sin(dot(v,vec2(41.31,75.17)))*4375.1);}
 void main(){vec2 a=p.xz;vec2 q=a/vec2(67.,37.)+vec2(t*.15,t*.07);
 vec2 f=fract(q);float r=hash(floor(q)+step(1.,f.x+f.y)*.31);
 float d=length(cameraPosition-p);float w=sin(a.y*.004+t*.4)+cos(a.x*.005+a.y*.003);
 vec3 c=mix(vec3(.035,.42,.54),vec3(.06,.68,.72),.45+.16*w+.26*r);
 c+=.42*step(.97,r)*step(.88,sin(q.y*13.+t))*step(.35,f.x);
 gl_FragColor=vec4(mix(c,vec3(.718,.91,.94),1.-exp(-d*d*1.61e-8)),1.);}`}))
water.rotation.x=-PI/2;S.add(water)
let boat=new T.Group();S.add(boat)
const white=0xfff8df,navy=0x123651,green=0x008578,red=0xe84930
function box(x,y,z,w,h,d,c,parent=boat){
 let m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}))
 m.position.set(x,y,z);parent.add(m);return m}
for(let [y,w,d,h,c] of [[1,57,224,9,navy],[8,60,226,9,green],[15,60,222,7,white],[21,53,191,7,navy],[27,57,201,6,white],[34,49,162,10,white],[40,51,166,3,green],[44,34,98,6,white]])box(0,y,0,w,h,d,c)
for(let s of [-1,1]){
 for(let i=-7;i<=7;i++)box(s*24.7,35,i*10,1,5,7,navy)
 for(let i=-9;i<=9;i++)box(s*27,21,i*10,2,8,2,white)
 box(0,45,s*65,39,9,26,white);box(0,52,s*65,45,7,28,navy);box(0,57,s*65,48,3,31,white)
 for(let i=-2;i<=2;i++)box(i*9,52,s*79,1,7,1,white)
 box(s*12,55,4,10,18,17,green);box(s*12,65,4,10,5,17,navy)
 for(let z of [-38,37])box(s*21,44,z,6,6,22,red)
 box(0,65,s*56,2,19,2,white);box(0,71,s*56,16,2,2,white)
}
box(0,75,-56,4,3,4,red)
let foam=new T.InstancedMesh(new T.CircleGeometry(1,7),new T.MeshBasicMaterial({color:0xd6fffa,transparent:true,opacity:.72,depthWrite:false}),380)
foam.frustumCulled=false;S.add(foam)
let trail=[],dummy=new T.Object3D()
let x,z,yaw,speed,power,turn,mode=0,t=0,pause=false,keys={},notice=0,brake=false
function reset(){x=0;z=-3950;yaw=28*PI/180;speed=power=turn=0;trail=[];brake=false}
reset()
let bounds=coast.map(p=>{let X=p.map(a=>a[0]),Z=p.map(a=>a[1]);return [min(...X),min(...Z),max(...X),max(...Z)]})
function dry(X,Z){
 if(X<-21500||X>26700||Z<-26700||Z>25600)return true
 return coast.some((p,k)=>{
 let [l,u,r,b]=bounds[k];if(X<l||X>r||Z<u||Z>b)return false
 let inside=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
 let [a,h]=p[i],[c,d]=p[j];if((h>Z)!=(d>Z)&&X<a+(Z-h)*(c-a)/(d-h))inside=!inside
 }return inside})
}
function blocked(X,Z,A){
 for(let u of [-115,-60,0,60,115])for(let v of [-33,0,33])if(dry(X+sin(A)*u+cos(A)*v,Z-cos(A)*u+sin(A)*v))return true
 return false
}
function tell(s,n=2){$('msg').hidden=false;$('msg').style.display='flex';$('msg').textContent=s;notice=n}
function stop(){power=0;brake=true}
$('stop').onclick=stop
function camera(){if(!R){mode=(mode+1)%3;tell(['Close','North up','Wide'][mode]);return}mode=(mode+1)%3;tell(['Chase','Overhead · North up','Wide chase'][mode])}
$('cam').onclick=camera
function freeze(){pause=!pause;$('pause').textContent=pause?'▶':'Ⅱ';tell(pause?'Paused':'Under way',pause?Infinity:1)}
$('pause').onclick=freeze
function toggle(){let p=$('panel');p.hidden=!p.hidden;keys={};if(!p.hidden)chart(true)}
for(let id of ['chart','view','closemap'])$(id).onclick=toggle
$('reset').onclick=()=>{reset();toggle();if(pause)freeze();tell('Active Pass')}
let audio
function horn(){audio??=new AudioContext();audio.resume();let n=audio.currentTime
 for(let f of [110,147,220]){let o=audio.createOscillator(),g=audio.createGain();o.frequency.value=f;o.type='triangle';g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(.14,n+.12);g.gain.exponentialRampToValueAtTime(.001,n+1.9);o.connect(g).connect(audio.destination);o.start();o.stop(n+2)}}
$('horn').onclick=horn
let key=e=>({w:'ArrowUp',a:'ArrowLeft',s:'ArrowDown',d:'ArrowRight'}[e.key]||e.key)
onkeydown=e=>{if(e.repeat)return;keys[key(e)]=1;if(e.code=='Space'){e.preventDefault();stop()}if(e.key=='c')camera();if(e.key=='m'||e.key=='Escape'&&!$('panel').hidden)toggle();if(e.key=='h')horn();if(e.key=='p')freeze()}
onkeyup=e=>keys[key(e)]=0
onblur=()=>keys={}
document.querySelectorAll('[data-k]').forEach(b=>{
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=1;b.classList.add('held')}
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{keys[b.dataset.k]=0;b.classList.remove('held')}
})
const paths=coast.map(p=>{let a=new Path2D();for(let [x,z] of p)a.lineTo(x,z);a.closePath();return a})
function chart(big=false){
 let c=$(big?'map':'chart'),g=c.getContext('2d'),n=c.width,k=n/(big?58000:9000)
 g.clearRect(0,0,n,n);g.save();g.translate(n/2,n/2);g.scale(k,k);g.translate(big?-2500:-x,big?500:-z)
 g.fillStyle='#71a980';g.strokeStyle='#cdddb1';g.lineWidth=2/k
 paths.forEach(p=>{g.stroke(p);g.fill(p)})
 g.textAlign='center';g.font='bold '+(big?22:24)/k+'px system-ui'
 for(let [name,a,b] of [['Galiano',-5300,-12900],['Mayne',4450,-4930],['Saturna',16100,1100],['North Pender',4950,2150],['South Pender',9900,5900],['Salt Spring',-8900,-2700],['Prevost',-2250,-2900],['Moresby',2870,9250],['Portland',-1850,8210],['Vancouver Island',-10500,18700],['Active Pass',750,-5400]]){
 if(!big)continue;g.strokeStyle='#17465a';g.lineWidth=5/k;g.strokeText(name,a,b);g.fillStyle='white';g.fillText(name,a,b)}
 g.translate(x,z);g.rotate(yaw);g.scale(1/k,1/k);g.beginPath();g.moveTo(0,-23);g.lineTo(14,16);g.lineTo(0,10);g.lineTo(-14,16);g.closePath();g.lineWidth=3;g.fillStyle='#ffad39';g.strokeStyle='white';g.fill();g.stroke();g.restore()
 g.fillStyle='white';g.font='bold 26px system-ui';g.textAlign='center';g.fillText('N',n/2,35)
}
let last=performance.now(),tick=0
function frame(now){
 requestAnimationFrame(frame)
 let dt=min(.066,(now-last)/1000);last=now
 if((pause||!$('panel').hidden)&&tick)return
 t+=dt
 if(notice>0&&(notice-=dt)<=0)$('msg').style.display='none'
 let gas=(keys.ArrowUp||0)-(keys.ArrowDown||0),steer=(keys.ArrowRight||0)-(keys.ArrowLeft||0)
 if(gas){brake=false;if(!notice||notice<0)$('msg').style.display='none'}
 power=max(-.45,min(1,power+gas*dt*.58))
 speed+=(power*22-speed)*(1-Math.exp(-dt*(brake?4:.85)))
 turn+=(steer*.48-turn)*(1-Math.exp(-dt*3))
 let a=yaw+turn*dt
 if(!blocked(x,z,a))yaw=a
 let dx=sin(yaw),dz=-cos(yaw),d=speed*9.26*dt,X=x+d*dx,Z=z+d*dz
 if(d&&blocked(X,Z,yaw)){speed=power=0;tell('Shore or map edge · Reverse or turn away',3)}
 else{x=X;z=Z}
 boat.position.set(x,1.8*sin(t*1.7),z);boat.rotation.set(.012*sin(t),-yaw,.017*sin(t*1.3)+.04*turn,'YXZ')
 if(abs(speed)>.3)for(let side of [-1,1]){
 let u=-68*Math.sign(speed),r=side*(25+rand()*12)
 trail.push([x+u*dx-r*dz,z+u*dz+r*dx,-dz*side*26-dx*43,dx*side*26-dz*43,t,9+rand()*15])}
 trail=trail.filter(p=>t-p[4]<3.3).slice(-380)
 foam.count=trail.length
 trail.forEach(([a,b,u,v,start,w],i)=>{let age=t-start,r=w*(1-age/3.3);dummy.position.set(a+age*u,1,b+age*v);dummy.rotation.x=-PI/2;dummy.scale.set(r,r,1);dummy.updateMatrix();foam.setMatrixAt(i,dummy.matrix)})
 foam.instanceMatrix.needsUpdate=true;water.material.uniforms.t.value=t
 let k=mode===2?2.2:1
 if(mode===1){C.position.set(x,3100,z+1);C.lookAt(x,0,z)}
 else{C.position.set(x-dx*650*k,365*k,z-dz*650*k);C.lookAt(x+dx*330*k,0,z+dz*330*k)}
 $('spd').textContent=speed.toFixed(1);$('hd').textContent=String((Math.round(yaw*180/PI)%360+360)%360).padStart(3,'0')+'°';$('th').textContent=Math.round(power*100)+'%'
 if(tick++%4===0)chart()
 if(R)R.render(S,C);else overhead()
}
requestAnimationFrame(frame)
if(!R){mode=2;$('cam').textContent='Zoom + / −';document.querySelector('header').style.cssText='background:#fff8e9eb;padding:9px 13px;border-radius:16px'}
let atlas;function overhead(){
 const g=$('sea').getContext('2d'),w=innerWidth,h=innerHeight,k=min(h/1000,w/650)*[.83,.24,.42][mode],u=mode===1?0:yaw
 let sea=g.createLinearGradient(0,0,w,h);sea.addColorStop(0,'#126783');sea.addColorStop(.55,'#159da7');sea.addColorStop(1,'#076983');g.fillStyle=sea;g.fillRect(0,0,w,h)
 g.save();g.translate(w/2,h*(mode===1?.5:.61));g.scale(k,k);g.rotate(-u);g.translate(-x,-z)
 let range=(w+h)*.8/k
 g.fillStyle='#caffff63'
 for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++){
 let a=(Math.floor(x/130)+i)*130,b=(Math.floor(z/110)+j)*110
 g.fillRect(a+sin(b+a)*60+sin(t+a)*10,b+cos(a-b)*45+sin(t+b)*9,16+12*cos(t+a+b),2.5)}
 if(!atlas){
 atlas=document.createElement('canvas');atlas.width=atlas.height=4096
 const g=atlas.getContext('2d')
 g.scale(.07,.07);g.translate(26000,30000)
  paths.forEach((p,i)=>{let [l,o,r,b]=bounds[i];
 g.lineJoin='round';for(let [m,c] of [[75,'#51c7bb70'],[27,'#b1efda'],[16,'#f5d48d']]){g.strokeStyle=c;g.lineWidth=m;g.stroke(p)}
 g.fillStyle='#77ae69';g.fill(p)})
 for(let [a,b,c,d] of trees){
 for(let j=0;j<3;j++){
 let X=a+cos(a+j*5)*39,Y=c+sin(c+j*5)*40,r=d*.24
 g.fillStyle='#205d48';g.beginPath();g.moveTo(X,Y-r);g.lineTo(X-r*.6,Y+r*.6);g.lineTo(X+r*.6,Y+r*.6);g.fill()
 g.fillStyle='#39855a';g.beginPath();g.moveTo(X,Y-r);g.lineTo(X-r*.6,Y+r*.6);g.lineTo(X,Y+r*.6);g.fill()}}
 }
 g.drawImage(atlas,-26000,-30000,4096/.07,4096/.07)
 g.fillStyle='#e4ffff9a'
 for(let [a,b,l,v,s,r] of trail){let e=t-s;g.beginPath();g.arc(a+l*e,b+v*e,r*(1-e/3.3),0,2*PI);g.fill()}
 g.translate(x,z);g.rotate(yaw)
 function rect(c,a,b,w,h,r=2){g.fillStyle=c;g.beginPath();g.roundRect(a-w/2,b-h/2,w,h,r);g.fill()}
 rect('#063d5677',6,6,76,231,26);rect('#112e46',0,0,68,226,24);rect('#fcf5da',0,0,63,220,22);rect('#1b897d',0,0,57,192,12);rect('#fdf9e9',0,0,49,167,8)
 for(let s of [-1,1]){
 rect('#193b51',0,s*68,49,21,6);rect('white',0,s*65,44,15,4)
 rect('#f26739',s*21,0,7,40,4);rect('#1a495a',s*8,4,10,22)
 for(let j=-4;j<=4;j++)rect('#165566',s*27,j*11,4,6)}
 rect('#df4932',0,-97,6,6);g.restore()
}
