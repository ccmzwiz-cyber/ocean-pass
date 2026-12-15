import tempfile
import bpy,os,random
from math import *
from mathutils import Vector
from collections import defaultdict
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(51)
materials={
 'Pool':'57b3d9','Back':'c8ddeb','Deep':'135299','Bottom':'08459c','Deck':'f3faff','Trim':'115bb7','Lip':'9addea','Shadow':'024575','Line':'143045','Steel':'86adbf','Buoy':'ecff42','Amber':'ff9c10','Snow':'f2ffff','Rubber':'08222e','Tree':'775433','Root':'493425','Rib':'ae8857','Navy':'032656','Water':'70f5fe','Glass':'22c9fa','Tile':'7ab1d2','Dusk':'355587','Text':'0046a1','Wall':'eef2ed','Arch':'7d9cbd'}
materials.update(dict(Enamel='7dd6fd', Porcelain='b1ecff', BlueMat='1b83d9', Marine='126fc7', Aqua='81d2f9',
 Concrete='b4c0cb', Window='a4e8ff', Frame='426184', Red='fa4938', Sky='45beef', PorcelainSide='b1ecff',
 Shell='c4d4dd', Treads='7b9bb7',Coping='0d4d9c',Glow='bcffff',Pane='5586ad',TileWhite='e1edf1'))
mats={}
for name,col in materials.items():
 m=bpy.data.materials.new(name);m.diffuse_color=[(c/255)**2.2 for c in bytes.fromhex(col)]+[1]
 if name in ('Glass','Water'):m.diffuse_color[3]=.15
 mats[name]=m
geo=defaultdict(lambda:[[],[]])
def face(m,ps,normal=None):
 p=[Vector((x,-y,z)) for x,y,z in ps]
 if normal and (p[1]-p[0]).cross(p[2]-p[0]).dot(Vector((normal[0],-normal[1],normal[2])))<0:p.reverse()
 v,f=geo[m];f.append(tuple(range(len(v),len(v)+len(p))));v.extend(p)
def slab(m,x,y,u,v,z):
 face(m,[(x,y,z),(u,y,z),(u,v,z),(x,v,z)],(0,0,1))
def wall(m,x,y,u,v,z,h,n=(0,1,0)):
 face(m,[(x,y,z),(u,v,z),(u,v,h),(x,y,h)],n)
def panel(m,x,y,u,v,z,h):
 slab(m,x,y,u,v,h);face(m,[(x,y,z),(u,y,z),(u,v,z),(x,v,z)],(0,0,-1))
 for a,b,c,d in [(x,y,u,y),(u,y,u,v),(u,v,x,v),(x,v,x,y)]:wall(m,a,b,c,d,z,h,(d-b,a-c,0))
def tube(m,path,r,n=9,bark=0):
 # parallel-transport cross sections, with irregular trunk furrows
 pp=[Vector(q) for q in path];last=None;side=Vector((1,.31,.01))
 for j,o in enumerate(pp):
  axis=(pp[min(j+1,len(pp)-1)]-pp[max(0,j-1)]).normalized()
  other=axis.cross(side).normalized();side=other.cross(axis).normalized()
  radius=r if isinstance(r,(float,int)) else r[j]
  ring=[]
  for i in range(n):
   a=i*tau/n
   scale=radius*(1+bark*(sin(7*a+j*.3)*.6+cos(16*a-j*.2)*.4+random.uniform(-.22,.22)))
   ring.append(o+scale*(side*cos(a)+other*sin(a)))
  if last:
   for i in range(n):face(m,[last[i-1],ring[i-1],ring[i],last[i]])
  else:face(m,ring, -axis)
  last=ring
 face(m,ring,axis)
def circle(x,y,z,r,n=96):return [(x+r*cos(tau*i/n),y+r*sin(tau*i/n),z) for i in range(n+1)]
def stripe(m,x,y,u,v,z,r=.022):tube(m,[(x,y,z),(u,v,z)],r,6)
def ladder(x,y,a,b,w,hand=False):
 for s in [-w/2,w/2]:
  path=[(x+s,y,a),(x+s,y,b)]
  if hand:
   path.extend((x+s,y+.42*(1-cos(t*pi/14)),b+.42*sin(t*pi/14)) for t in range(1,15))
   path.append((x+s,y+.84,.15))
  tube('Steel',path,.052)
 for i in range(int((b-a)/.33)):stripe('Steel',x-w/2,y,x+w/2,y,a+.2+i*.33,.043)
def buoy(x,y,d,m):
 tube('Line',[(x,y,.12),(x,y,-d)],.023,6)
 tube('Rubber',[(x,y,.125),(x,y,.23)],.073)
 tube(m,circle(x,y,.08,.36,36),.133,10)
 for a in range(4):
  t=a*pi/2
  tube('Rubber',[(x+.36*cos(t+k*.082),y+.36*sin(t+k*.082),.08) for k in [-1,0,1]],.145)
 tube('Rubber',[(x,y,-d),(x,y,-d+.21)],.09)
def lettering(txt,pos,size,flat=False):
 c=bpy.data.curves.new(txt,'FONT');c.body=txt;c.align_x='CENTER';c.size=size;c.extrude=.004;c.resolution_u=4
 ob=bpy.data.objects.new(txt,c);bpy.context.collection.objects.link(ob);ob.location=(pos[0],-pos[1],pos[2]);ob.rotation_euler.x=0 if flat else pi/2
 c.materials.append(mats['Text' if not flat else 'Snow'])
 bpy.context.view_layer.objects.active=ob;ob.select_set(True);bpy.ops.object.convert(target='MESH');ob.select_set(False)

def steps(x,y,z,run,rise,number,width):
 # Open riser stair with two stringers and round rail
 for j in range(number):
  v=y+j*run;k=z+j*rise
  panel('Treads',x,v,x+width,v+run,k-.07,k)
  panel('Snow',x,v,x+width,v+.05,k,k+.02)
 for a in [x+.06,x+width-.06]:
  end=y+run*(number-1);h=z+rise*(number-1)
  tube('Steel',[(a,y,z-.09),(a,end+run,h-.04)],.078)
  tube('Steel',[(a,y,z),(a,y,z+.79),(a,end,h+.79),(a,end+run,h+.79),(a,end+run,h)],.047)

def basin(parts,D,side,floor,deck):
 # Each tuple sets the right edge and depth of a continuous shelf
 W=parts[-1][0];x=0;last=None
 for u,d in parts:
  slab(floor,x,0,u,D,-d)
  wall(side,x,0,u,0,-d,.05)
  wall(side,x,D,u,D,-d,.05,(0,-1,0))
  if last:
   wall(floor,x,0,x,D,-d,-last,(1,0,0))
   slab('Snow',x-.18,0,x,D,-last+.012)
  stripe('Lip',x,D,u,D,-d,.04)
  x=u;last=d
 wall(side,0,0,0,D,-parts[0][1],.05,(1,0,0))
 wall(side,W,0,W,D,-d,.05,(-1,0,0))
 slab('Water',0,0,W,D,0)
 for a,b,c,e in [(-deck,-deck,W+deck,0),(-deck,D,W+deck,D+deck),(-deck,0,0,D),(W,0,W+deck,D)]:
  panel('Concrete',a,b,c,e,-.24,.09)
  panel('TileWhite',a,b,c,e,.09,.13)
 for a,b,c,e in [(0,0,W,0),(W,0,W,D),(W,D,0,D),(0,D,0,0)]:
  dx,dy=c-a,e-b;size=hypot(dx,dy);nx,ny=dy/size,-dx/size
  stripe('Coping',a+nx*.13,b+ny*.13,c+nx*.13,e+ny*.13,.113,.14)
  stripe('Frame',a+nx*.36,b+ny*.36,c+nx*.36,e+ny*.36,.14,.082)
  for j in range(int(size*4)):
   f=j/(size*4);s=a+dx*f;t=b+dy*f
   stripe('Deck',s+nx*.27,t+ny*.27,s+nx*.45,t+ny*.45,.203,.025)
 for a,b,d in [(1,1,parts[0][1]),(W-1,D-1,parts[-1][1])]:
  tube('Navy',[(a,b,-d),(a,b,-d+.027)],.13,16)

def windows(x,y,w,h,bays,rows,sill):
 for i in range(bays):
  a=x+i*w;v=a+w
  panel('Shell',a-.13,y-.2,a+.14,y+.22,.12,h+.22)
  for j in range(rows):
   z=sill+j*(h-sill)/rows;k=z+(h-sill)/rows
   wall('Pane' if j==rows-2 else 'Window',a+.13,y,v-.13,y,z,k)
   stripe('Frame',a,y+.02,v,y+.02,z,.058)
  for j in [1,2]:
   u=a+w*j/3
   tube('Frame',[(u,y+.02,sill),(u,y+.02,h)],.035)
 panel('Shell',x,y-.14,x+w*bays,y+.14,.08,sill)
 panel('Shell',x,y-.18,x+w*bays,y+.18,h,h+.23)

def osan():
 basin([(4.4,1.5),(15.2,5),(25,10)],12,'Marine','BlueMat',1.25)
 # Inset observation glass at the intermediate shelf, illuminated deep windows
 for x in [7,11.2,17,21]:
  z=-2.65 if x<15 else -3.8
  panel('Frame',x,.01,x+2.05,.086,z-.84,z+.84)
  wall('Window' if x<15 else 'Glow',x+.1,.09,x+1.95,.09,z-.74,z+.74)
  for dy in [0,.03]:
   stripe('Lip',x,.1,x+2,.1,z-.84+dy)
 for a in [2,5,9,13,17,21,24]:
  panel('Glow',a-.33,.006,a+.33,.041,-.64,-.5)
 # Stepped white boundary at entrance, submerged platforms and underside fittings
 slab('Snow',1,1,1.2,11,-1.48);slab('Snow',1,1,4.37,1.17,-1.48)
 steps(.75,9.2,-1.38,.35,.21,8,1.55)
 for x in [3.6,12.8,23.7]:ladder(x,11.7,-1.42,.71,.69,True)
 for x in [2.65,5.7,14,16.3,23.7]:
  for y in [2.1,9.9]:
   d=1.5 if x<4.4 else 5 if x<15.2 else 10
   tube('Shadow',[(x,y,-d),(x,y,-d+.05)],.14,18)
 lettering('TSN',(19.8,6.45,-9.965),1.45,True)
 for x,d in [(4.4,5),(15.2,10)]:
  for y in [3.5,8.5]:
   tube('Line',[(x+.45,y,.03),(x+.45,y,-d)],.027)
   tube('Rubber',[(x+.45,y,-d),(x+.45,y,-d+.16)],.118)
  stripe('Amber',x,0,x,12,.05,.026)
  buoy(x+1.6,6,d,'Red')
 # Concrete hall with cylindrical piers, clerestories and floor-to-ceiling end glazing
 windows(-.8,-1.19,4.45,3.45,6,2,1.85)
 for x in [.2,5.15,10.1,15.05,20,24.91]:
  tube('Concrete',[(x,-.42,.1),(x,-.42,3.82)],.32,28)
  panel('Shell',x-.38,-1.18,x+.38,.22,3.52,3.91)
  panel('Glow',x-.16,.18,x+.16,.24,3.48,3.57)
 panel('Frame',-.95,-1.24,26,-.88,3.39,3.75)
 for j in range(10):
  y=j*1.2
  wall('Window',25.97,y,25.97,y+1.2,.16,3.54,(-1,0,0))
  tube('Frame',[(25.9,y,.12),(25.9,y,3.6)],.066)
 for z in [.18,1.87,3.56]:stripe('Frame',25.9,0,25.9,12,z,.088)
 for y in [.3,6,11.8]:tube('Concrete',[(26,y,.1),(26,y,3.63)],.17)
 for x in [2.8,8.5,20.9]:
  panel('Frame',x,-.92,x+2.25,-.48,.48,.57)
  for j in [x+.12,x+2.11]:panel('Steel',j,-.9,j+.1,-.52,.1,.5)
 lettering('T S N',(12.57,-.95,.8),.69)

def rail(x,y,u,v,z):
 for i in range(5):
  a=x+(u-x)*i/4;b=y+(v-y)*i/4
  tube('Deck',[(a,b,z),(a,b,z+1.04)],.042)
 for h in [.38,.7,1.05]:stripe('Deck',x,y,u,v,z+h,.045)

def tower():
 # Battered concrete pylons with branching, curved cantilever brackets.
 for y,h in [(7.6,5),(12.35,10),(17.1,7.5)]:
  panel('Shell',-1.77,y-.67,-.31,y+.67,.1,h-.22)
  panel('Deck',-1.9,y-.42,-1.74,y+.42,.1,h-.06)
  for z,reach in [(h,3.7 if h==10 else 3.05),(h-5,2.46)]:
   if z<2:continue
   for j in range(12):
    def profile(i):
     t=i/12
     return -.36+(reach+.23)*t,z-.24-1.75*(1-t**.43)**1.35
    a,k=profile(j);u,l=profile(j+1)
    for b in [y-.48,y+.48]:
     face('Deck',[(a,b,k),(u,b,l),(u,b,z-.18),(a,b,z-.18)])
    face('Sky',[(a,y-.48,k),(u,y-.48,l),(u,y+.48,l),(a,y+.48,k)])
   panel('Sky',-2.45,y-1.27,reach,y+1.27,z-.33,z-.085)
   panel('Deck',-2.45,y-1.27,reach,y+1.27,z-.085,z)
   for b in [y-1.225,y+1.225]:rail(-2.4,b,reach-.85,b,z)
   rail(-2.45,y-1.2,-2.45,y+1.2,z)
 for i in range(4):
  z=2.5*(i+1);y=[15.8,11.5,15.8,11.5][i]
  panel('Deck',-2.57,y-1.1,-.68,y+1.1,z-.2,z)
  for j in range(13):
   a=11.45+(j if i%2==0 else 12-j)*.356
   k=z-2.4+j*.2
   panel('Concrete',-2.8,a,-1.76,a+.36,k-.08,k)
  tube('Steel',[(-2.8,11.45,z-1.5 if i%2==0 else z+.95),(-2.8,16.06,z+.95 if i%2==0 else z-1.5)],.05)
 for y in [4,5.7,19.2,20.9]:
  panel('Shell',-1.74,y-.53,.44,y+.53,.12,1.06)
  panel('Sky',-1.77,y-.61,1.43,y+.61,1.06,1.24)
  panel('Deck',-1.7,y-.34,3.6,y+.34,1.24,1.34)
  rail(-1.7,y-.57,1.22,y-.57,1.24)

def suwon():
 # Guide proportions, not a surveyed footprint
 basin([(34,5)],25,'PorcelainSide','Porcelain',1.85)
 windows(-1.7,-1.8,4.67,10.5,8,6,.52)
 for z in [-1,-2,-3,-4]:
  wall('Navy',.01,0,.01,25,z-.08,z+.08,(1,0,0))
  wall('Navy',33.99,0,33.99,25,z-.08,z+.08,(-1,0,0))
 for x in range(2,34,4):
  for z in [-1.42,-3.66]:
   tube('Frame',[(x,.014,z),(x,.09,z)],.23,18)
   tube('Glow',[(x,.09,z),(x,.112,z)],.16,16)
 for x in [5,28]:
  for y in [4,20]:
   slab('Frame',x,y,x+1.25,y+1.25,-4.974)
   for j in range(9):stripe('Steel',x,y+.14*j,x+1.25,y+.14*j,-4.925,.026)
 for x in [2,31.8]:ladder(x,24.72,-1.7,.82,.8,True)
 for i in range(84):
  x=i*.405
  slab('Amber' if i%2==0 else 'Rubber',x,25,x+.406,25.18,.271)
 for x in [6.5,15.6,24.9]:
  buoy(x,17.2,5,'Amber' if x==6.5 else 'Red')
 panel('Shell',-3.28,-1.88,-1.69,-1.67,.1,10.68)
 panel('Shell',-3.28,-1.86,-3.1,1.52,.1,10.68)
 panel('Shell',-3.25,1.5,-1.78,25.95,-.21,.14)
 for y in [1.5,6.4,11.3,16.2,21.1]:
  wall('Shell',-3.2,y,-3.2,y+4.8,.1,10.6,(1,0,0))
  for z in [1.6,6.15]:
   wall('Pane',-3.12,y+.16,-3.12,y+4.55,z,z+3.98,(1,0,0))
 for x in [4,10,16,22,28]:
  panel('Deck',x,-1.38,x+3.38,-.83,.59,.71)
  for a in [x+.12,x+3]:panel('Frame',a,-1.35,a+.14,-.9,.12,.59)
 # Open steel roof truss along the window line
 for z in [10.6,11.9]:stripe('Steel',-2,-1.66,35.7,-1.66,z,.13)
 for j in range(32):
  a=-2+j*1.18
  tube('Steel',[(a,-1.66,10.6+1.3*(j%2)),(a+1.18,-1.66,11.9-1.3*(j%2))],.072)
 tower()

blend_dir = tempfile.mkdtemp(prefix='ocean3d-')
print('Blender files:', blend_dir)
for name,generate in [('Osan',osan),('Suwon',suwon)]:
 bpy.ops.object.select_all(action='SELECT')
 bpy.ops.object.delete()
 geo.clear()
 generate()
 for key,(v,f) in geo.items():
  me=bpy.data.meshes.new(key);me.from_pydata(v,[],f);me.update()
  ob=bpy.data.objects.new(key,me);bpy.context.collection.objects.link(ob);me.materials.append(mats[key])
 bpy.ops.wm.save_as_mainfile(filepath=os.path.join(blend_dir,name+'.blend'))
 bpy.ops.export_scene.gltf(filepath=os.path.abspath('src/ocean3d/'+name+'.glb'),export_format='GLB',export_yup=True,export_animations=False)
