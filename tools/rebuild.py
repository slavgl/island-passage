import numpy as np,shapely as s,glob,json
from importlib.metadata import distribution
path=distribution('basemap-data-hires').locate_file('mpl_toolkits/basemap_data').as_posix()+'/'
f=open(path+'gshhs_f.dat','rb')
out=[]
for l in open(path+'gshhsmeta_f.dat'):
 t,a,n,y,Y,i,j,b=l.split()
 if t!='1' or float(y)>49.1 or float(Y)<48.5:continue
 f.seek(int(i));p=np.frombuffer(f.read(int(j)),'<f4').reshape(-1,2).astype(float)
 if p[:,0].min()>-123 or p[:,0].max()<-123.7:continue
 p=(p+np.array([123.35,-48.8]))*[73200,-111200]
 P=s.Polygon(p).buffer(0).intersection(s.box(-23500,-29000,29000,28000)).simplify(22)
 for g in s.get_parts(P):
  if g.area<6000:continue
  if g.area>1e6:print(round(g.area/1e6,1),*map(round,g.bounds))
  out.append(np.rint(g.exterior.coords[:-1]).astype(int).tolist())
print(len(out))
open('dist/coast.js','w').write('const coast='+json.dumps(out)+';')
import numpy as np,shapely as s,json,triangle
out=[]
for p in json.loads(open('dist/coast.js').read()[12:-1]):
 a=np.arange(len(p));g=s.Polygon(p)
 m=triangle.triangulate(dict(vertices=p,segments=np.c_[a,np.roll(a,1)]),'pa47000Q')
 x,z=m['vertices'].T
 d=s.distance(s.points(x,z),g.boundary)
 h=10+np.minimum(440,d*.52)*(1+.26*np.sin(x/390)+.19*np.cos(z/340))
 out.append([np.rint(np.c_[x,h,z]).astype(int).tolist(),m['triangles'].tolist()])
open('dist/land.js','w').write('const land='+json.dumps(out,separators=(',',':'))+';')
