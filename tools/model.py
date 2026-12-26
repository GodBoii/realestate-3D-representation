"""Run with Blender's bpy package. Units are metres, Z up."""
import bpy,math,random
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(28)
mats=[]
for name,color in dict(bronze='ac7042',wood='70422c',glass='263b51',lit='ffb05d',cream='f9e4bd',dark='271f20',stone='c4a383',linen='fff6e5',green='41683a',gold='ffd18b',blue='50858a',rug='b57a54',dim='8b6454',leaf='7d963d',plaster='fff6e9',steel='a89f93',floor='f0e6d7',fabric='fbf4ec',concrete='d1c3ae').items():
    m=bpy.data.materials.new(name)
    m.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(color))+(1,)
    m.metallic=.52 if name in ('glass','bronze','gold','steel') else .04
    m.roughness=.24 if m.metallic>.1 else .72
    bsdf=m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value=m.diffuse_color
    bsdf.inputs["Metallic"].default_value=m.metallic
    bsdf.inputs["Roughness"].default_value=m.roughness
    mats.append(m)
verts,faces,colors=[],[],[]
def box(c,x,y,z,w,d,h,r=0):
    pts=[]
    if r:
        r=min(r,w*.499,d*.499)
        for i,(a,b) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            for j in range(6):
                t=(i+j/5)*math.pi/2
                pts.append((x+a*(w/2-r)+r*math.cos(t), y+b*(d/2-r)+r*math.sin(t)))
    else:
        pts=[(x+a*w/2,y+b*d/2) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    start=len(verts)
    n=len(pts)
    verts.extend((a,b,Z) for Z in (z,z+h) for a,b in pts)
    faces.extend([list(range(start+n-1,start-1,-1)),list(range(start+n,start+2*n))])
    for i in range(n):
        a,b=start+i,start+(i+1)%n
        faces.append([a,b,b+n,a+n])
    colors.extend([c]*(n+2))
def finish(name,z=0):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    used=sorted(set(colors))
    for i in used:mesh.materials.append(mats[i])
    for f,c in zip(mesh.polygons,colors):f.material_index=used.index(c)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.z=z
    verts.clear();faces.clear();colors.clear()
def tree(x,y,z,s):
    box(1,x,y,z,.12,.12,1.6*s)
    for i in range(9):
        size=random.uniform(.35,.94)*s
        box(random.choice([8,13]),x+random.uniform(-.54,.54)*s,y+random.uniform(-.54,.54)*s,z+random.uniform(1,1.85)*s,size,size,size*.6,size/2)
# Recessed lobby with a colonnade, transoms and stone plinth.
box(2,0,0,-6.86,41,30,6.4,3)
box(18,0,0,-7,44.8,33.8,.32,4)
for side in (-1,1):
    for j in range(-6,7):
        box(15,side*20.55,2*j,-6.7,.16,.086,6.2)
        if j%3==0: box(18,side*21.36,2*j,-6.7,.82,.77,6.2,.095)
    for z in (-3.55,-1.4):
        box(0,side*20.61,0,z,.25,25,.14)
        box(0,0,side*15.1,z,36,.24,.14)
    box(0,side*22,0,-3.43,4.5,10,.24,.5)
    box(9,side*23.95,0,-3.49,.07,9,.06)
for a in range(-38,39):
    for b in [-1,1]:box(0,a*.51,16.5*b,-7,.18,.4,7)
box(0,0,0,-.5,44.3,33.3,.5,4)
for x in range(-18,19,3):
    for y in [-14,14]:tree(x,y,0,random.uniform(1.1,2))
finish('Podium')
# 30 storeys with a sky garden on 15
for level in range(1,32):
    roof=level==31
    garden=level in (15,31)
    box(18,0,0,0,27,20,.31,3.4)
    box(5,0,0,.31,27,20,.09,3.4)
    box(9,0,0,.32,27.04,20.04,.055,3.4)
    box(6,0,0,.39,26.9,19.9,.09,3.4)
    if not garden:
        box(2,0,0,.48,23,16,3.12,2)
        for side in [-1,1]:
            for i in range(-7,8):
                box(random.choice([2,2,2,3,12,12,4]),i*1.35,side*8.03,.59,1.29,.09,2.83)
                box(0,i*1.35+.65,side*8.1,.5,.064,.14,3.1)
            for i in range(-4,5):
                box(random.choice([2,2,3,12]),side*11.52,i*1.35,.57,.12,1.24,2.88)
            for i in range(-4,5):
                box(0,i*.43,side*10.04,0,.22,.48,3.6)
    else:
        box(2,0,2,.48,8,6,3.12,1)
        for a in [-10,10]:
            for b in [-7,7]:box(0,a,b,.48,.57,.57,3.2,.28)
        
        if roof:
            box(10,0,-4,.49,14,5,.1,.9)
            for j in range(-24,25):box(9,j*.53,0,3.6,.19,19,.23)
    for a in [-1,1]:
        box(15,0,a*9.82,1.42,20,.09,.07)
        box(15,a*13.29,0,1.42,.09,13,.07)
        for j in range(-6,7):
            box(5,j*1.65,a*9.82,.45,.04,.04,1)
    finish('Level%02d'%level,(level-1)*3.6)
# Apartment
box(1,0,0,-.45,23,16,.43,1.25)
box(16,0,1,-.02,22.96,13.98,.02,.45)
for i in range(13):box(0,0,-7.94+i*.15,0,21,.019,.014)
for x,y,w,d in [(0,7.9,22,.2),(-11.35,1,.2,13),(11.35,1,.2,13),(-4.3,-2,.17,8),(4.3,-2,.17,8),(-4.3,6,.17,4),(4.3,6,.17,4),(-8.5,1.9,5.6,.17),(8.5,1.9,5.6,.17),(-8.7,5,.17,6)]:
    box(14,x,y,0,w,d,2.38)
    box(1,x,y,2.38,w,d,.04)
for i in range(-7,8):box(5,i*1.5,-5.92,0,.048,.048,2.2)
box(5,0,-5.92,2.2,21.2,.065,.065)
for x,y in [(-7.9,-2.2),(7.9,-2.2),(7.9,4.6)]:
    box(11,x,y,0,4.8,4.3,.038,.18)
    box(1,x,y,.04,3.2,3.4,.32,.15)
    box(1,x,y+1.6,.12,3.7,.21,1.32,.09)
    box(7,x,y,.36,3.1,3.22,.36,.19)
    box(6,x,y-.9,.72,3.14,.89,.09,.03)
    for a in [-1,1]:
        box(17,x+a*.74,y+1,.72,1.28,.75,.2,.2)
        box(1,x+a*2.2,y+1,0,.79,.84,.61,.06)
        box(9,x+a*2.2,y+1,.61,.48,.48,.45,.24)
    box(1,x,y+2.82,0,5.4,.68,1.67,.05)
box(11,0,-2.55,0,7.25,5.04,.06,.3)
for j in range(5):
    box(7,-2.55+j*1.05,-.95,.06,1.05,1.24,.59,.15)
    box(6,-2.55+j*1.05,-.46,.42,1.05,.31,.63,.1)
box(7,-2.6,-2.1,.06,1,1.5,.55,.2)
for x in [2.75,-2.75]:box(11,x,-4,.06,1.26,1.26,.77,.61)
box(1,0,-2.9,.06,1.96,1.25,.37,.61)
box(0,0,-2.9,.43,2.32,1.55,.028,.76)
box(6,0,-2.9,.458,2.42,1.62,.062,.81)
box(9,.3,-2.8,.52,.39,.39,.36,.18)

for x in [-5,5]:box(7,x,-7,0,3.5,1.24,.64,.35)
box(1,0,7.25,0,8.2,1.2,1.4)
box(4,0,7.25,1.4,8.3,1.3,.09)
box(1,0,4.9,0,5,1.33,1.2,.15)
box(7,0,4.9,1.2,5.2,1.43,.12,.15)
box(1,0,2.13,.76,4,1.2,.08,.55)
for leg in (-1.21,1.21): box(0,leg,2.13,0,.47,.7,.76,.23)
for i in range(-1,2):
    for y in [1.13,3.1]:
        box(17,i*1.28,y,.43,.76,.68,.15,.19)
        for a in (-.27,.27):
            for b in (-.22,.22):box(1,i*1.28+a,y+b,0,.049,.049,.43,.02)
for i in range(2):
    box(7,-10,3.5+i*2.75,0,1.3,2.34,.6,.62)
    box(4,-6.35,3.5+i*2.75,0,2.32,1.2,.86,.18)
finish('Home')
home=bpy.data.objects['Home']
bpy.context.view_layer.objects.active=home
bevel=home.modifiers.new('Eased joinery','BEVEL')
bevel.segments=3
bevel.limit_method='ANGLE'
bevel.use_clamp_overlap=False
bevel.affect='EDGES'
# Limit the radius to suit the thinnest trim.
bevel.width=.005
bpy.ops.object.modifier_apply(modifier=bevel.name)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(Path('tools/Aurelia.blend').resolve()))
bpy.ops.export_scene.gltf(filepath=str(Path('public/aurelia.glb').resolve()),export_format='GLB')
