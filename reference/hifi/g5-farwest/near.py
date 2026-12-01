import json,math,sys
R='/Users/rithvikpraveenkumar/.gemini/antigravity/worktrees/9e1b1782-afb1-490b-bdf3-f08c47cf8cc0/subagent-G5-Far-west-Buildings-Modeller-self-2527769e/'
LAT0,LON0=40.42728706,-86.91406754
def loc(lat,lon): return ((lon-LON0)*111320*math.cos(math.radians(LAT0)), -(lat-LAT0)*110574)
print('relation bounds', loc(40.428965,-86.9212537), loc(40.4300418,-86.9201843))
d=json.load(open(R+'data/campus.json'))
for x in d['buildings']:
  r=x['outer'];cx=sum(p[0] for p in r)/len(r); cz=sum(p[1] for p in r)/len(r)
  if -800<cx<-450 and -260<cz<200: print('OSM',x['id'],x.get('name'),round(cx),round(cz),x.get('heightLidar'),len(r),len(x['holes']), x['tags'].get('building'))
g=json.load(open(R+'data/raw/purdue-historic-buildings.geojson'))
for f in g['features']:
  geo=f['geometry']
  if not geo: continue
  cs=geo['coordinates'][0] if geo['type']=='Polygon' else geo['coordinates'][0][0]
  pts=[loc(la,lo) for lo,la in cs]
  cx=sum(p[0] for p in pts)/len(pts); cz=sum(p[1] for p in pts)/len(pts)
  p=f['properties']
  if -800<cx<-450 and -260<cz<200: print('GIS',p['OBJECTID'],p['Name'],p['ABBR'],round(cx),round(cz),len(pts),'raze' if p.get('RazeYear') else '', p.get('BUILTYear'))
