// Periodic wind sea. Bake one small volume of wave slopes, height and
// curvature once, then sample it at two different scales and headings.
// Long waves and ship displacements remain in the buoyancy simulation.
function windSeaVolume(){
 const N=64,frames=64,mask=N-1,area=N*N
 const data=new Uint8Array(area*frames*4)
 const real=new Float32Array(area),imag=new Float32Array(area)
 const rev=new Uint8Array(N),cosine=new Float32Array(N),sine=new Float32Array(N)
 const waves=[]
 let seed=719
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<N;i++){
  cosine[i]=Math.cos(2*Math.PI*i/N)
  sine[i]=Math.sin(2*Math.PI*i/N)
  rev[i]=(rev[i>>1]>>1)|((i&1)<<5)
 }
 // Directional spectrum with deep-water dispersion. Quantise temporal
 // frequencies to whole cycles so the final slice blends into the first.
 for(let z=-24;z<=24;z++)for(let x=-24;x<=24;x++){
  const k=Math.hypot(x,z)
  if(k<2||k>24)continue
  const bearing=x/k
  const energy=Math.exp(-16/(k*k)-k*k/440)*(.08+.92*bearing*bearing)*(x<0?.13:1)
  const magnitude=Math.sqrt(-2*Math.log(random())*energy)/(k*k)
  waves.push({index:(z&mask)*N+(x&mask),phase:Math.floor(random()*frames),
   frequency:Math.round(3.6*Math.sqrt(k)),magnitude})
 }
 // Inverse radix-2 transform on a row or column. Normalise by RMS below.
 function transform(start,stride){
  for(let j=1;j<N;j++){
   if(rev[j]<=j)continue
   const a=start+j*stride,b=start+rev[j]*stride
   const r=real[a],i=imag[a]
   real[a]=real[b];real[b]=r;imag[a]=imag[b];imag[b]=i
  }
  for(let half=1;half<N;half*=2){
   const step=N/(2*half)
   for(let offset=0;offset<N;offset+=2*half)for(let j=0;j<half;j++){
    const a=start+(offset+j)*stride,b=a+half*stride
    const c=cosine[j*step],s=sine[j*step]
    const r=real[b]*c-imag[b]*s,i=imag[b]*c+real[b]*s
    real[b]=real[a]-r;imag[b]=imag[a]-i
    real[a]+=r;imag[a]+=i
   }
  }
 }
 const pack=x=>Math.max(0,Math.min(255,Math.round(127.5+x)))
 let scale=0
 for(let frame=0;frame<frames;frame++){
  real.fill(0);imag.fill(0)
  for(const wave of waves){
   const j=(wave.phase-frame*wave.frequency)&mask
   real[wave.index]=cosine[j]*wave.magnitude
   imag[wave.index]=sine[j]*wave.magnitude
  }
  for(let j=0;j<N;j++)transform(j*N,1)
  for(let j=0;j<N;j++)transform(j,N)
  if(!frame)scale=Math.sqrt(area/real.reduce((sum,h)=>sum+h*h,0))
  for(let i=0;i<area;i++){
   const left=real[(i&~mask)|((i-1)&mask)],right=real[(i&~mask)|((i+1)&mask)]
   const up=real[(i-N)&(area-1)],down=real[(i+N)&(area-1)]
   const p=4*(frame*area+i)
   data[p]=pack((left-right)*scale*54)
   data[p+1]=pack((up-down)*scale*54)
   data[p+2]=pack(real[i]*scale*40)
   data[p+3]=pack((4*real[i]-left-right-up-down)*scale*58)
  }
 }
 return {data,size:N,frames}
}
