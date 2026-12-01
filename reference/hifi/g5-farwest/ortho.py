import cv2, numpy as np, json, math, sys
R='/Users/rithvikpraveenkumar/.gemini/antigravity/worktrees/9e1b1782-afb1-490b-bdf3-f08c47cf8cc0/subagent-G5-Far-west-Buildings-Modeller-self-2527769e/'
LAT0,LON0=40.42728706,-86.91406754; K=111320*math.cos(math.radians(LAT0))
def loc(lat,lon): return ((lon-LON0)*K, -(lat-LAT0)*110574)
src=cv2.imread('aerial.jpg'); H,W=src.shape[:2]
lon0,lat1,lon1,lat0=-86.923744013631591,40.430270999999998,-86.919141986368402,40.425207
# output grid x -820..-430, z -330..230 at 0.15 m
X0,Z0,MPP=-820,-330,0.15; OW,OH=int(390/MPP),int(560/MPP)
xs=X0+np.arange(OW)*MPP; zs=Z0+np.arange(OH)*MPP
gx,gz=np.meshgrid(xs,zs)
lon=LON0+gx/K; lat=LAT0-gz/110574
mx=((lon-lon0)/(lon1-lon0)*W).astype(np.float32); my=((lat1-lat)/(lat1-lat0)*H).astype(np.float32)
out=cv2.remap(src,mx,my,cv2.INTER_LINEAR)
cv2.imwrite('ortho.jpg',out,[cv2.IMWRITE_JPEG_QUALITY,90])
json.dump({'x0':X0,'z0':Z0,'mpp':MPP,'w':OW,'h':OH},open('ortho.json','w'))
P=lambda x,z:(int((x-X0)/MPP),int((z-Z0)/MPP))
ov=out.copy()
d=json.load(open(R+'data/campus.json'))
for b in d['buildings']:
  pts=np.array([P(x,z) for x,z in b['outer']],np.int32)
  cv2.polylines(ov,[pts],True,(0,255,255),2)
g=json.load(open(R+'data/raw/purdue-historic-buildings.geojson'))
for f in g['features']:
  geo=f['geometry']
  if not geo: continue
  polys=[geo['coordinates']] if geo['type']=='Polygon' else geo['coordinates']
  for poly in polys:
    for ring in poly:
      pts=np.array([P(*loc(la,lo)) for lo,la in ring],np.int32)
      cv2.polylines(ov,[pts],True,(255,0,255),1)
for gx_ in range(-800,-420,20):
  cv2.line(ov,P(gx_,-330),P(gx_,230),(255,255,255) if gx_%100==0 else (120,120,120),1)
for gz_ in range(-320,240,20):
  cv2.line(ov,P(-820,gz_),P(-430,gz_),(255,255,255) if gz_%100==0 else (120,120,120),1)
for gx_ in range(-800,-420,100):
  for gz_ in range(-300,240,100): cv2.putText(ov,f'{gx_},{gz_}',P(gx_+1,gz_-1),cv2.FONT_HERSHEY_SIMPLEX,0.8,(255,255,255),2)
cv2.imwrite('ortho-overlay.jpg',ov,[cv2.IMWRITE_JPEG_QUALITY,85])
