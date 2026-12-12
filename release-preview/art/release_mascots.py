"""Create the release hero GLB and transparent poster with Blender 5.3.

Run from release-preview with
blender -b --factory-startup --python-exit-code 1 --python art/release_mascots.py
Pass -- --preview for a quick temporary render. No external files required.
Coordinates below are Three.js local coordinates, in metres, with Y up.
"""
from pathlib import Path
from math import sin, cos, pi, tau, copysign, radians
from random import Random
import sys
import tempfile
import bpy
from mathutils import Vector as V, Matrix, Euler

output = Path(__file__).resolve().parents[1] / "public/media"
quick = "--preview" in sys.argv
scene = bpy.context.scene
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
# Three to Blender, keeping the final glTF local axes in the authored orientation.
B = Matrix.Rotation(pi / 2, 4, 'X')
rng = Random(741)


def linear(hexcode):
    def f(x):
        c = int(x, 16) / 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055)**2.4
    return tuple(f(hexcode[i:i+2]) for i in (0, 2, 4)) + (1,)


def mat(name, color, rough=.42, metal=0, light=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value = linear(color)
    p['Roughness'].default_value = rough
    p['Metallic'].default_value = metal
    if light:
        p['Emission Color'].default_value = linear(color)
        p['Emission Strength'].default_value = light
    return m


ivory = mat("Porcelain", "F0E7D6", .265, .08)
edge = mat("Warm trim", "C5AC8A", .35, .28)
gold = mat("Brass", "E49B34", .25, .48)
amber = mat("Beacon", "FFB22C", .24, .12, 1.3)
black = mat("Rubber", "1A1D26", .47)
steel = mat("Gunmetal", "555665", .31, .55)
screen = mat("Glass", "071421", .158, .36)
cyan = mat("Blue plasma", "34DDFF", .23, .0, 2.6)
leather = mat("Walnut", "734530", .59)
trim = mat("Dark saddle", "432C2A", .6)
terrain = [mat('Basalt'+str(i), c) for i, c in enumerate(('263254', '38466A', '495979', '192844'))]
earth = mat("Peat", "87513D", .85)
grass = [mat('Moss'+str(i), c, .76) for i, c in enumerate(('407F49','70A83A','9ACC39','BBDF4D'))]
teal = mat("Fern", "23907A", .57)
star = mat("Collectible", "FFCB37", .29, .22, .48)
shine = mat("Star trim", "FFF397", .32, .0, 1.2)
shell = mat("Sandstone", "B07A4A", .79)


def transform(at, rot, scale):
    return Matrix.LocRotScale(V(at), Euler(tuple(map(radians,rot))).to_quaternion(), V((scale,)*3))


def group(name, parent=None, at=(0,0,0), rot=(0,0,0), scale=1):
    g = bpy.data.objects.new(name, None)
    scene.collection.objects.link(g)
    g.parent = parent
    g.matrix_local = B @ transform(at,rot,scale) @ B.inverted()
    return g


def power(x,e):
    return copysign(abs(x)**e, x)


class Model:
    """Collect all static pieces of a rigid part into a single multi-material mesh."""
    def __init__(self, parent):
        self.parent = parent
        self.v, self.f, self.materials, self.indices = [], [], [], []

    def surface(self, material, rings):
        if material not in self.materials:
            self.materials.append(material)
        index = self.materials.index(material)
        prev = None
        for ring in rings:
            cur = list(range(len(self.v), len(self.v) + len(ring)))
            self.v.extend(B @ V(point) for point in ring)
            if prev:
                n = max(len(prev),len(cur))
                for i in range(n):
                    j = (i + 1) % n
                    if len(prev) == 1:
                        face = (prev[0], cur[j], cur[i])
                    elif len(cur) == 1:
                        face = (prev[i], prev[j], cur[0])
                    else:
                        face = (prev[i],prev[j],cur[j],cur[i])
                    self.f.append(face)
                    self.indices.append(index)
            prev = cur

    def finish(self):
        mesh = bpy.data.meshes.new(self.parent.name + ' geometry')
        mesh.from_pydata(self.v, [], self.f)
        for material in self.materials:
            mesh.materials.append(material)
        mesh.polygons.foreach_set('material_index', self.indices)
        mesh.polygons.foreach_set('use_smooth', [True]*len(self.f))
        mesh.update()
        obj = bpy.data.objects.new(self.parent.name+'Mesh', mesh)
        obj.parent = self.parent
        scene.collection.objects.link(obj)

    def oval(self, m, c, r, e=1, rot=(0,0,0), n=16):
        # Rounded superellipsoids, with circular cross section at e=1.
        M = transform(c,rot,1)
        if isinstance(r,(float,int)):
            r = (r,)*3
        rings = [[M @ V((0,-r[1],0))]]
        for j in range(1,n//2):
            a = pi*(j/(n//2)-.5)
            t = power(cos(a),e)
            rings.append([M @ V((r[0]*t*power(cos(b*tau/n),e), r[1]*power(sin(a),e),
                                 -r[2]*t*power(sin(b*tau/n),e))) for b in range(n)])
        rings.append([M @ V((0,r[1],0))])
        self.surface(m,rings)

    def axis(self,m,a,b,r,end=None,bevel=.16,n=16):
        """Two softly rolled edges on a turned part, optional taper."""
        start = V(a)
        delta = V(b) - start
        t = delta.normalized()
        u = t.orthogonal().normalized()
        v = t.cross(u)
        end = r if end is None else end
        h = min(delta.length * .4,min(r,end)*bevel)
        d = h / delta.length
        profile = [(0,r-h),(.293*d,r-.293*h),(d,r),(1-d,end),(1-.293*d,end-.293*h),(1,end-h)]
        rings = [[start]]
        unit = [u*cos(i*tau/n)+v*sin(i*tau/n) for i in range(n)]
        for s,w in profile:
            rings.append([start+delta*s+offset*w for offset in unit])
        self.surface(m,rings+[[V(b)]])

    def line(self,m,points,r,n=8,ends=True):
        points = list(map(V,points))
        rings = [[points[0]]]
        u = None
        for i,p in enumerate(points):
            t = (points[min(i+1,len(points)-1)] - points[max(i-1,0)]).normalized()
            if u is None:
                u = t.orthogonal()
            v = t.cross(u).normalized()
            u = v.cross(t)
            rings.append([p + r*(cos(j*tau/n)*u + sin(j*tau/n)*v) for j in range(n)])
        self.surface(m, rings+[[points[-1]]])
        if ends:
            for p in (points[0],points[-1]):
                self.oval(m,p,r,n=12)


def robot_head(parent, name, center, rot):
    head = group(name+'Head',parent,center,rot)
    p = Model(head)
    p.oval(ivory,(0,0,0),(.93,.715,.718),.741,n=48)
    # Continuous dark gasket, metallic inner lip and convex glass.
    def rim(r,z):
        return [(.745*r*power(cos(i*pi/32),.715), .492*r*power(sin(i*pi/32),.715)-.014,z)
                for i in range(64)]
    p.surface(edge,[rim(1.096,.339),rim(1.096,.549),rim(1.084,.596),rim(1.055,.641),rim(1.033,.659)])
    p.surface(black,[rim(1.033,.659),rim(1.023,.681),rim(1,.691)])
    p.surface(screen,[rim(j/12,.839-.148*(j/12)**2) for j in range(12,0,-1)] + [[(0,-.014,.839)]])
    for s in (-1,1):
        for m,a,b,r in [(trim,.813,.933,.335),(gold,.854,.992,.315),(steel,.954,1.005,.255),
                        (black,.961,1.022,.236),(amber,1.002,1.032,.216),(steel,1.026,1.042,.19)]:
            p.axis(m,(s*a,-.048,-.018),(s*b,-.048,-.018),r,n=28)
        # Rear panel joints and twin recessed service screws.
        p.oval(edge,(s*.383,-.05,-.56),(.315,.422,.111),.48,n=20)
        p.oval(ivory,(s*.383,-.05,-.57),(.298,.405,.11),.48,n=20)
        p.axis(steel,(s*.495,-.274,-.65),(s*.495,-.274,-.69),.033,n=10)
    p.oval(edge,(0,.65,0),(.404,.08,.322),.5,n=28)
    p.oval(ivory,(0,.66,0),(.385,.075,.306),.5,n=28)
    a = V((.566,.425,-.201))
    d = V((.385,.909,-.16))
    for m,t0,t1,r in [(gold,0,.136,.132),(black,.074,.30,.083),(steel,.163,.208,.105),(gold,.272,.33,.079)]:
        p.axis(m,a+t0*d,a+t1*d,r)
    p.oval(steel,a+.439*d,(.098,.197,.080),.6,(-8,0,-23),20)
    p.oval(amber,a+.457*d+V((0,0,.038)),(.073,.168,.069),.6,(-8,0,-23),20)
    p.finish()
    q = Model(group(name+'Eyes',head,(0,-.036,.819)))
    for s in (-1,1):
        arc = []
        for j in range(17):
            t = pi*j/16
            x = .302*s + .137*cos(t)
            y = .17*sin(t) - .076
            z = .031 - .244*x*x - .422*y*y
            arc.append((x,y,z))
        q.line(cyan,arc,.038,12)
    q.finish()


def robot_body(p,y):
    # Utility pack with a hinged top, two pockets and double belt.
    p.oval(trim,(0,y+.021,-.492),(.589,.424,.251),.46,n=24)
    p.oval(leather,(0,y+.021,-.536),(.582,.412,.245),.49,n=24)
    p.oval(trim,(0,y+.292,-.562),(.599,.169,.258),.52,n=20)
    p.oval(leather,(0,y+.309,-.564),(.60,.17,.262),.48,n=20)
    p.oval(black,(0,y-.367,0),(.443,.206,.334),.73,n=20)
    p.oval(steel,(0,y-.412,0),(.346,.123,.293),.756,n=24)
    p.oval(trim,(0,y-.036,0),(.504,.428,.369),.73,n=24)
    p.oval(ivory,(0,y,0),(.546,.443,.403),.725,n=32)
    for s in (-1,1):
        p.oval(leather,(s*.552,y-.072,-.45),(.12,.223,.171),.5)
        p.oval(trim,(s*.57,y+.027,-.448),(.126,.09,.181),.54)
        p.oval(trim,(s*.322,y+.003,-.773),(.056,.39,.083),.42)
        p.oval(edge,(s*.322,y-.046,-.848),(.073,.068,.015),.35)
        p.oval(black,(s*.322,y-.046,-.858),(.042,.039,.013),.38)
        # Shoulder straps wrap over the collar to the side of the chest.
        pts = [(s*x,y+dy,z) for x,dy,z in [(.366,.428,-.441),(.355,.468,-.19),(.364,.448,.025),
               (.378,.37,.198),(.39,.246,.30),(.403,.033,.326),(.484,-.109,.222),(.527,-.17,.094),(.466,-.21,-.056),(.408,-.19,-.251)]]
        p.line(trim,pts,.07)
        p.line(leather,[(x,dy+.009,z+.012) for x,dy,z in pts],.067)
        p.oval(steel,(s*.394,y+.164,.36),(.083,.098,.033),.34,(18,0,0))
        p.oval(leather,(s*.394,y+.164,.382),(.049,.064,.022),.41,(18,0,0))
        p.axis(steel,(s*.261,y+.063,.349),(s*.261,y+.063,.395),.024,n=12)
    for m,z,w,h in [(trim,.389,.166,.081),(gold,.402,.15,.071),(amber,.422,.119,.047)]:
        p.oval(m,(0,y+.096,z),(w,h,.035),.59,n=24)
    for i in range(4):
        p.axis(steel if i%2 else black,(0,y+.34+.055*i,0),(0,y+.412+.055*i,0),.218+.018*(i%2))


def limb(p,a,b,ra,rb):
    x = V(a)
    d = V(b) - x
    p.oval(black,x,ra*.953)
    p.axis(steel,x,x+d,ra*.791,rb*.72)
    p.axis(black,x+d*.176,x+d*.82,ra*.866,rb*.85)
    p.axis(ivory,x+d*.23,x+d*.83,ra,rb,.242,20)
    p.axis(edge,x+d*.731,x+d*.752,ra*.15+rb*.852)
    p.oval(steel,x+d,rb*.81)


def boot(p,x,y,z,s):
    p.oval(black,(x,y+.076,z+.084),(.273,.084,.376),.425,n=24)
    p.oval(edge,(x,y+.146,z+.087),(.268,.081,.374),.47,n=24)
    p.oval(ivory,(x,y+.182,z+.104),(.265,.166,.358),.697,n=24)
    p.oval(ivory,(x,y+.226,z-.02),(.238,.182,.264),.61,n=20)
    for k in (-1,0,1):
        p.oval(steel,(x+k*.122,y+.043,z+.447),(.016,.043,.013),.48,n=12)
    for m,dx,r in [(black,.238,.117),(gold,.25,.081),(amber,.26,.058)]:
        p.axis(m,(x+s*(dx-.051),y+.219,z-.066),(x+s*(dx+.012),y+.219,z-.066),r)


def hand(p, at, rot, pointing=False):
    # Local index finger extends towards -X. Cupped hands hold the turf block.
    M = transform(at,rot,1)
    def pt(x,y,z):
        return M @ V((x,y,z))
    p.oval(steel,pt(0,0,0),(.163,.19,.132),.76,rot)
    p.oval(ivory,pt(.018,.014,.026),(.138,.185,.126),.735,rot)
    p.axis(black,pt(.026,0,.136),pt(.026,0,.161),.077)
    p.axis(gold,pt(.026,0,.155),pt(.026,0,.171),.055)
    p.axis(amber,pt(.026,0,.167),pt(.026,0,.178),.034)
    for i in range(3):
        y = .105 - .106*i
        open_finger = i==0 and pointing
        base = pt(-.091,y,.048)
        knuckle = pt(-.242 if open_finger else -.201,y,.078)
        tip = pt(-.406 if open_finger else -.246,y,.086 if open_finger else -.05)
        for a,b in [(base,knuckle),(knuckle,tip)]:
            p.oval(black,a,.059,n=12)
            p.axis(ivory,a+(b-a)*.15,b,.054,.049,.46,12)
    a = pt(.042,.119,.02)
    b = pt(-.023,.192,-.027)
    t = pt(-.117,.179,-.109)
    p.oval(black,a,.066,n=12)
    p.axis(ivory,a,b,.065,n=12)
    p.oval(black,b,.058,n=12)
    p.axis(ivory,b,t,.058,.054,.5,12)


guide = group('Guide',at=(1.295,.055,-.008),rot=(0,-12,0))
body = Model(guide)
robot_head(guide,'Guide',(0,2.657,0),(-11,-13,8))
robot_body(body,1.586)
for s in (-1,1):
    hip = (s*.243,1.175,0)
    knee = (s*.394,.743,.094)
    ankle = (s*.467,.245,-.065)
    limb(body,hip,knee,.227,.232)
    limb(body,knee,ankle,.219,.252)
    body.oval(steel,(s*.394,.743,.153),(.171,.165,.141))
    boot(body,s*.467,0,-.045,s)
limb(body,(.5,1.733,0),(.816,1.323,.064),.178,.154)
limb(body,(.816,1.323,.064),(.973,.932,.242),.159,.208)
hand(body,(1.02,.798,.271),(19,-24,98))
body.finish()

point = Model(group('GuideArm',guide,(-.495,1.74,0),(0,0,-8)))
limb(point,(0,0,0),(-.49,.142,.209),.187,.164)
limb(point,(-.49,.142,.209),(-.949,.412,.424),.174,.21)
hand(point,(-1.09,.506,.451),(8,15,-48),True)
point.finish()


def tile(p,x,y,z,w):
    p.oval(earth,(x,y-.024,z),(w,.224,w),.375,n=20)
    p.oval(shell,(x,y-.013,z),(w*1.003,.202,w*1.003),.341,n=20)
    for k in (-1,1):
        p.oval(earth,(x+w*k*.45,y-.085*k,z+.99*w),(.055,.041,.018),.42,n=12)
    p.oval(grass[1],(x,y+.164,z),(w*1.055,.087,w*1.055),.332,n=20)
    for side in (-1,1):
        for i in range(-2,3):
            p.oval(grass[2],(x+i*w*.392,y+.142,z+side*w*.91),(.107,.128+.027*sin(i*7),.093),.69,n=12)


builder = group('Builder',at=(-1.754,.032,.277),rot=(0,30,0),scale=.881)
small = Model(builder)
robot_head(builder,'Builder',(.113,2.151,.114),(11,3,-11))
robot_body(small,1.084)
limb(small,(-.231,.772,0),(-.495,.601,.381),.227,.219)
limb(small,(-.495,.601,.381),(-.482,.218,-.044),.208,.241)
boot(small,-.482,0,-.043,-1)
limb(small,(.228,.753,0),(.422,.253,.387),.228,.226)
limb(small,(.422,.253,.387),(.473,.213,-.195),.207,.239)
boot(small,.474,.013,-.421,1)
limb(small,(-.467,1.187,.023),(-.492,.941,.466),.172,.152)
limb(small,(-.492,.941,.466),(-.151,.982,.91),.157,.19)
hand(small,(-.023,1.014,.983),(10,22,148))
small.finish()

carry = Model(group('BuilderArm',builder,(.483,1.206,.023)))
limb(carry,(0,0,0),(.235,-.294,.317),.17,.145)
limb(carry,(.235,-.294,.317),(.328,-.218,.776),.158,.187)
hand(carry,(.261,-.179,.939),(25,8,31))
carry.finish()
held = Model(group('Block',builder,(.349,.787,1.024)))
tile(held,0,0,0,.389)
held.finish()


def make_star(p,at,r,depth):
    # A faceted gold star with a raised luminous inset and five bevels.
    shape = [V((sin(i*pi/5),cos(i*pi/5),0))*r*(.525 if i%2 else 1) for i in range(10)]
    points = []
    for i,pt in enumerate(shape):
        for k in (-1,1):
            points.append(pt.lerp(shape[(i+k)%10],.106 if not i%2 else .037))
    def ring(size,z):
        return [V(at)+V((0,0,z*depth))+pt*size for pt in reversed(points)]
    p.surface(gold,[[V(at)-V((0,0,depth))],ring(.92,-1),ring(1,-.66),ring(1,.66),ring(.92,1)])
    p.surface(shine,[ring(.92,1),ring(.852,1.02)])
    p.surface(star,[ring(.852,1.02),ring(.79,1.22),[V(at)+V((0,0,depth*1.52))]])


core = Model(group('Core',at=(-.671,3.243,.032),rot=(-12,9,10)))
make_star(core,(0,0,0),.431,.105)
for x,y,size in ((-.477,.155,.066),(.412,-.124,.069),(.321,.372,.036)):
    core.oval(shine,(x,y,.018),(size*.576,size,.033),1.444,n=12)
core.finish()


island = Model(group('Island'))
# Floating piece of volcanic rock, mossy ledges and stepped basalt concretions.
for i in range(13):
    a = tau*i/13
    x,z = 2.094*cos(a),.826*sin(a)
    h = rng.uniform(.183,.289)
    island.oval(rng.choice(terrain),(x,-.391,z),(.648,h,.498),.516,
                (rng.uniform(-13,15),-i*360/13,rng.uniform(-13,15)),12)
island.oval(terrain[3],(0,-.547,0),(2.193,.465,1.046),.627,n=20)
for i in range(12):
    x = rng.uniform(-1.92,1.92)
    h = rng.uniform(.237,.5)*(1-abs(x)*.255)
    island.oval(rng.choice(terrain),(x,-.65,rng.uniform(.25,.802)),(.466,h,.388),.52,
                (rng.uniform(-22,22),rng.uniform(-25,25),rng.uniform(-26,26)),12)
island.oval(earth,(0,-.219,0),(2.813,.226,1.355),.535,n=36)
island.oval(grass[0],(0,-.129,0),(2.843,.163,1.386),.572,n=36)
# Denser on the lawn so the exported contact shading resolves small footprints.
lawn = [[(0,-.162,0)]]
for j in range(24,0,-1):
    r = j/24
    lawn.append([(2.747*r*power(cos(tau*i/96),.572),
                  -.053+.107*power(1-r**(2/.572),.572/2),
                  -1.336*r*power(sin(tau*i/96),.572)) for i in range(96)])
island.surface(grass[1],lawn+[[(0,.054,0)]])
for i in range(48):
    a = tau*i/48
    x,z = 2.648*power(cos(a),.572),1.248*power(sin(a),.572)
    island.oval(rng.choice(grass[0:3]),(x,-.108,z),(.245,rng.uniform(.104,.217),.198),.74,n=12)


def tree(x,y,z,scale):
    island.axis(trim,(x,y,z),(x+.053,y+scale*.79,z),.094*scale,.062*scale,n=10)
    for i in range(6):
        a = i*tau/5
        r = scale*(.201 if i<5 else 0)
        pos = (x+r*cos(a), y+scale*(.796 if i<5 else 1.044), z+r*sin(a))
        island.oval(grass[1+(i%2)] if i<5 else grass[2],pos,(scale*.262,scale*.334,scale*.253),.854,n=12)
        for k in range(3):
            island.oval(grass[2+(k%2)], (pos[0]+scale*.134*cos(k*tau/3),pos[1]+scale*.257,
                        pos[2]+scale*.124*sin(k*tau/3)),(.081*scale,.103*scale,.111*scale),.79,n=10)


tree(-2.506,.01,-.678,1.008)
tree(2.506,.015,-.458,1.172)
tree(2.691,-.023,-.057,.66)
tree(-.406,.023,-.837,.647)
tile(island,-.047,.203,.219,.374)
for i in range(4):
    island.oval(edge,(.367+.125*i,.053,.648+.203*i),(.21,.062,.141),.491,(0,21+i*7,0),12)
for i in range(31):
    a = tau*(i+.22)/31
    x,z = 2.561*power(cos(a),.633),1.169*power(sin(a),.628)
    for j in range(3):
        length = rng.uniform(.081,.184)
        island.oval(rng.choice([grass[2],teal,grass[3]]),(x+(j-1)*.067,.06+length*.39,z),
                    (.044,length,.047),1.16,(rng.uniform(-23,23),0,(1-j)*37),8)
    if i%3==0:
        island.oval(star,(x,.124,z+.044),.064,n=10)
island.finish()


def contact_shading():
    """Short-range occlusion for Three.js, encoded in glTF COLOR_0.
    Cycles computes its own indirect light, so this layer is export-only.
    """
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    objects = [o for o in scene.objects if o.type == 'MESH']
    positions, faces = [], []
    for obj in objects:
        start = len(positions)
        positions.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        faces.extend([i + start for i in f.vertices] for f in obj.data.polygons)
    bvh = BVHTree.FromPolygons(positions, faces)
    count = 8 if quick else 24
    rays = []
    for i in range(count):
        radius = ((i+.5)/count)**.5
        a = i * pi * (3 - 5**.5)
        rays.append(V((cos(a)*radius,sin(a)*radius,(1-radius**2)**.5)))
    for obj in objects:
        mesh = obj.data
        colors = mesh.color_attributes.new(name='Contact',type='BYTE_COLOR',domain='POINT')
        mesh.color_attributes.active_color = colors
        rot = obj.matrix_world.to_quaternion()
        for v in mesh.vertices:
            normal = rot @ v.normal
            q = normal.to_track_quat('Z','Y')
            start = obj.matrix_world @ v.co + normal*.003
            total = 0
            for ray in rays:
                d = bvh.ray_cast(start,q@ray,.382)[3]
                if d is not None:
                    total += (1-d/.382)**2
            factor = 1 - .761*total/count
            colors.data[v.index].color = (factor,factor,factor,1)


contact_shading()
# Export only the authored nodes. Three.js sets up its own light rig and camera.
bpy.ops.export_scene.gltf(
    filepath=str(Path(tempfile.gettempdir())/'ada-release-preview.glb' if quick
                 else output/'release-mascots.glb'), export_format='GLB', export_yup=True,
    export_texcoords=False, export_animations=False, export_cameras=False, export_vertex_color='ACTIVE',
    export_extras=False, export_lights=False, export_apply=True
)


def aim(obj,at,target):
    obj.location = B @ V(at)
    obj.rotation_euler = (B @ V(target) - obj.location).to_track_quat('-Z','Y').to_euler()


def softbox(name,color,pos,energy,size,target=(0,1.35,0)):
    lamp = bpy.data.lights.new(name,'AREA')
    lamp.shape = 'DISK'
    lamp.color = linear(color)[:3]
    lamp.energy = energy
    lamp.size = size
    obj = bpy.data.objects.new(name, lamp)
    scene.collection.objects.link(obj)
    aim(obj,pos,target)


cam = bpy.data.cameras.new("Poster")
cam.type = 'ORTHO'
cam.ortho_scale = 7.4
scene.camera = bpy.data.objects.new("Camera", cam)
scene.collection.objects.link(scene.camera)
aim(scene.camera,(0,5.25,12),(0,1.2,0))
softbox('Daylight','FFE2B1',(4.8,7.8,4.1),864,4.2)
softbox('Sky','ADD4FF',(-4.4,4.1,3.8),505,4.6)
softbox('Rim','82C8FF',(-1,4.4,-3.3),866,3.85)
softbox('Sunset','FFAD55',(3.7,1.8,-1.7),280,2.4)
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.31,.324,.41,1)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 4 if quick else 40
scene.cycles.use_denoising = True
prefs = bpy.context.preferences.addons['cycles'].preferences
for gpu in ('OPTIX','CUDA','METAL','HIP'):
    try:
        prefs.compute_device_type = gpu
    except TypeError:
        continue
    prefs.refresh_devices()
    if any(d.type == gpu for d in prefs.devices):
        for d in prefs.devices:
            d.use = d.type == gpu
        scene.cycles.device = 'GPU'
        break
scene.render.film_transparent = True
scene.render.resolution_x = 800 if quick else 1600
scene.render.resolution_y = 640 if quick else 1280
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG' if quick else 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 94
scene.render.filepath = str(Path(tempfile.gettempdir())/'ada-release-preview.png' if quick
                            else output/'release-mascots-poster.webp')
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.render.render(write_still=True)

