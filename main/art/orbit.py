"""Rebuild the non-interactive sky plates. Run from project root with numpy,
Pillow and scipy installed. Source files: see public/space/credits.txt."""
from PIL import Image, ImageDraw
import os, math, urllib.request
import numpy as np
from scipy.ndimage import map_coordinates as sample

rng=np.random.default_rng(451)
folder='public/space/'
os.makedirs(folder,exist_ok=True)
os.makedirs('checks',exist_ok=True)
def read(name,channel='L'):
    path='/tmp/'+name+'.jpg'
    if not os.path.exists(path):
        urllib.request.urlretrieve('https://www.solarsystemscope.com/textures/download/'+name+'.jpg',path)
    return np.asarray(Image.open(path).convert(channel))
def tex(a,u,v):
    return sample(a,[v*(a.shape[0]-1),u*(a.shape[1]-1)],order=1,output=np.float32,mode='wrap')
def tint(s,c): return s[...,None]*np.asarray(c,dtype=np.float32)
def exp(d): return np.exp(-np.abs(d))
def image(rgb): return Image.fromarray(np.clip(rgb+0.5,0,255).astype('uint8'))
def grain(shape): return rng.standard_normal(shape,dtype='f')
def neb(x,y):
    lo=0
    for k in range(4,12):
        p=2**k
        lo+=tex(grain((p,p)),x,y)*(0.74**(k-4))
    return lo

milky=read('8k_stars_milky_way')
# Equirectangular flight panorama
z=np.asarray(Image.fromarray(milky).resize((4096,2048)),dtype='f')
fy,fx=np.indices(z.shape,dtype='f');fx/=4096;fy/=2048
flare=exp((fy-.5)/.21)*np.sin(fx*np.pi)**2
haze=neb(fx,fy)
field=np.array([2,4,9],dtype='f')+tint(np.minimum(z,28),[1.16,1.85,2.8])+tint(np.maximum(z-28,0),[2.6,2.5,2.4])
field+=tint(flare*(haze+3),[1.9,1.8,4.9])+tint((fx-.4)*(np.minimum(z,40)+3),[1.75,-.5,-2])
image(field).save(folder+'stellar.jpg',quality=94)
del fy,fx,z,flare,haze,field

# Hangar panorama
w,h=2560,1536
y,x=np.indices((h,w),dtype='f')/w
u=.27+.46*x;v=.455+(y-.284+(x-.5)*.268)*.58
m=tex(milky,u,v)
a=neb(x,y);b=neb(x,y)
cloud=np.exp(-((y-.31+(x-.46)*.305+.024*b)/.135)**2)
dust=np.clip((.7*a-.36*b+1.1)**2,0,28)*cloud
sky=np.array([3.,5.,12.],dtype='f')+tint(2.5+a*.45+1.8*cloud,[.7,1.35,2.6])
sky+=tint(dust,[.75,1.25,2.05])+tint(np.maximum(b-.72,0)**2*cloud,[2.,1.1,1.1])
sky+=tint(np.minimum(m,29),[.78,1.12,1.67])+tint(np.maximum(m-29,0),[1.9,2.,2.15])
for i in range(1800):
    xx=rng.integers(16,w-16);yy=rng.integers(16,h-16);sz=1.3*rng.random()**2+.42
    color=[[172,211,255],[255,235,215],[220,242,255]][i%3]
    ys,xs=np.indices((31,31),dtype='f')-15.-rng.random()
    if i<26:sz=sz+1
    rad=np.hypot(xs,ys)
    power=(.18+rng.random()*.85)*(np.exp(-(rad/sz)**2)+.24*exp(rad/(sz*2.9)))
    if sz>1.55:power+=.34*exp(xs/(sz*3))*exp(ys/.94)+.22*exp(ys/(sz*2))*exp(xs/.64)
    sky[yy-15:yy+16,xx-15:xx+16]+=tint(power,color)

del a,b,u,v,dust,cloud,m,milky
# Orthographic close-up of the limb. Parametrize the texture in the tangent
# basis of the view, retaining orbital foreshortening near the horizon.
X,Y,R=1.95,1.58,1.743
dx=X-x;dy=Y-y
d=R-np.hypot(dx,dy)
u=.228+(np.arctan2(dx,dy)-.57)*.63
v=.196+np.arccos(np.minimum(1.-d/R,1.))*.53
lit=np.exp(-((x-.949)/.29)**2)
shine=.15+.85*lit
sky+=tint((exp(d/.075)*.36+exp(d/.019)*.58+exp(d/.005)*1.27)*shine,[16,62,131])
sky+=tint(exp(d/.0021)*shine,[65,110,154])

cc=read('8k_earth_clouds'); day=read('8k_earth_daymap'); night=read('8k_earth_nightmap')
D=tex(day,u,v)/255.;N=tex(night,u,v)/255.;C=tex(cc,u,v)/255.;shadow=tex(cc,u-.002,v+.003)/255.
small=tex(cc,u*2.8-.3,v*2.3)/255.
C=np.clip(C*1.07+.29*small-.03,0,1.)
albedo=.1+.15*D+.34*np.maximum(D-.24,0)+.72*C-.115*shadow*(1-C)
solar=(.30+.78*lit)*(.14+.80*exp(d/.107))
world=tint(albedo*solar,[151,192,229])+tint(solar,[4,17,47])
world+=tint(.5+.65*D,[6,9,14])+tint((1.-solar)*np.maximum(N-.085,0)*(1.-C),[285,189,115])
world+=tint(shine*(exp(d/.052)*.66+exp(d/.013)*.78),[16,69,130])
world+=tint(shine*(exp(d/.004)*.93+exp(d/.0014)*.83),[144,201,250])
sky=np.where((d>0)[...,None],world,sky)
# A point of light emerging above the horizon, with a mild anamorphic flare.
sx=.922;sy=Y-math.sqrt(R**2-(X-sx)**2)-.0002
px=x-sx;py=y-sy
r=np.hypot(px,py)
sky+=tint(.42*exp(r/.107)+.65*exp(r/.034)+exp(r/.012),[81,136,212])
sky+=tint(exp(r/.004)*1.45+.53*exp(px/.048)*exp(py/.00075)+.13*exp(px/.12)*exp(py/.003),[165,204,249])
sky+=tint(grain(d.shape),[1.1,1.1,1.1]);im=image(sky)
im.save(folder+'orbit.jpg',quality=94,subsampling=0)
# Tiny distant moon, kept separate to avoid distortion on tall screens.
sy,sx=(np.indices((448,448),dtype='f')-224)/168
r=np.hypot(sx,sy);z=np.sqrt(np.maximum(0,1.-r*r))
rock=tex(read('2k_moon'),.52+np.arctan2(sx,z)*.159,.47+np.arcsin(np.clip(sy,-1,1))*.31)
light=np.maximum(0.,.88*sx-.43*sy-.36*z)
edge=exp((1-r)/.025)
moon=tint((rock/126)**1.75*(.029+light**.73),[123,154,181])+tint(edge*(.1+light)*.71,[152,202,242])+[6,10,18]
moon+=tint(light**1.8,[35,50,89]);halo=tint(exp((r-1)/.10)*light,[50,86,129])
moon=np.where((r<1)[...,None],moon,halo)
alpha=np.where(r<1,255,exp((r-1)/.066)*light*142)
mo=image(np.dstack((moon,alpha)));mo.save(folder+'moon.png')
mo=mo.resize((267,267));im.paste(mo,(239,350),mo);im.resize((1440,864)).save('checks/sky.jpg',quality=94)
