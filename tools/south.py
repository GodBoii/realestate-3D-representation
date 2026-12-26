import requests,gzip,shapely,csv
from shapely.geometry import mapping
import json
url='https://storage.googleapis.com/open-buildings-data/v3/polygons_s2_level_6_gzip_no_header/3be7_buildings.csv.gz'
with requests.get(url,stream=True,timeout=60) as r, gzip.open("tools/south.gz","wt",compresslevel=2) as out:
 r.raise_for_status()
 for line in gzip.GzipFile(fileobj=r.raw):
    if not 18.88<float(line.split(b',',1)[0])<19.04: continue
    lat,lon,area,score,wkt,*_=next(csv.reader([line.decode()]))
    if 72.76<float(lon)<72.99 and float(score)>.65:
        print(json.dumps(dict(type='Feature',geometry=mapping(shapely.from_wkt(wkt)))),file=out)
