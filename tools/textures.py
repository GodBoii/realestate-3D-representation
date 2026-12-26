import requests
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
def texture(asset):
    name,slug=asset
    d=requests.get('https://api.polyhaven.com/files/'+slug,headers={'User-Agent':'AureliaArchitecturalStudy/1.0'}).json()
    for key in ['Diffuse','nor_gl','Rough']:
        if key not in d:continue
        url=d[key]['1k']['jpg']['url']
        r=requests.get(url,timeout=25)
        print(name,key,r.status_code)
        if r.ok:Path('public/'+name+key+'.jpg').write_bytes(r.content)
with ThreadPoolExecutor(4) as pool:list(pool.map(texture,dict(asphalt='asphalt_02',plaster='white_plaster_02',linen='rough_linen',concrete='concrete_wall_004',oak='american_walnut_veneer',stone='marble_01',cloth='quatrefoil_jacquard_fabric',ground='aerial_grass_rock').items()))

