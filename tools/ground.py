import mapbox_vector_tile as m,shapely as s,math,json
from pathlib import Path
from shapely.geometry import shape,box
from shapely import affinity
lon,lat=72.81630,19.01062
X=(lon+180)/360*16384
Y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)*8192
area=box(-1600,-1600,1600,1600)
water=[];roads=[]
for p in Path('public').glob('115*.pbf'):
    x,y=map(int,p.stem.split('-'))
    doc=m.decode(p.read_bytes(),default_options={'y_coord_down':True})
    for key in ['water','transportation']:
        for f in doc.get(key,{}).get('features',[]):
            g=affinity.affine_transform(shape(f['geometry']),[2313/4096,0,0,2313/4096,(x-X)*2313,(y-Y)*2313])
            if not g.intersects(area):continue
            if key=='water':water.append(g.buffer(0))
            else:
                for line in s.get_parts(g.intersection(area)):
                    if line.geom_type=='LineString':roads.append([[round(a),round(b)] for a,b in line.coords])
land=area.difference(s.union_all(water)).simplify(1)
print('site on land',land.contains(s.Point(0,0)),land.distance(s.Point(0,0)))
Path('public/site.json').write_text(json.dumps(dict(roads=roads,land=[[[round(a),round(b)] for a,b in g.exterior.coords] for g in s.get_parts(land) if g.area>35])))
