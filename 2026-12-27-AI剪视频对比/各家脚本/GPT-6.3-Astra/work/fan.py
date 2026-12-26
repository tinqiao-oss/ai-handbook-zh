"""Original, independently rotatable axial cooling fan geometry, Z towards viewer."""
import numpy as np


def meshes():
    steel = (.47, .57, .68)
    pearl = (.78, .86, .94)
    navy = (.11, .15, .215)
    gun = (.21, .27, .35)
    ink = (.048, .071, .109)
    cyan = (.18, .94, .97)
    bore = (.073, .105, .149)
    housing, rotor = [], []
    tau = 2*np.pi

    def unit(a):
        return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)

    def panel(dst, a, b, c, d, col, normals=None):
        # Batched quad strips. Split at hard edges, share normals on smooth curves.
        p = np.stack([a, b, c, d], axis=-2)
        n = (unit(np.cross(b-a, d-a))[..., None, :] if normals is None
             else np.stack(normals, axis=-2))
        f = np.concatenate((p, np.broadcast_to(n, p.shape), np.broadcast_to(col, p.shape)), axis=-1)
        dst.append(f[..., [0, 1, 2, 0, 2, 3], :].reshape(-1, 9))

    def ring(dst, profile, seg=96, base=(0, 0), start=0, end=tau):
        # Each profile entry is (radius, z, colour of the next band [, shape]).
        a = np.linspace(start, end, seg+1)
        x, y = np.cos(a), np.sin(a)
        octagon = np.minimum(1/np.maximum(abs(x), abs(y)), 1.816/(abs(x)+abs(y)))
        # Hexagonal screw socket, flats at 0, 60, 120, ... degrees
        hexagon = np.cos(np.pi/6)/np.cos((a+np.pi/6)%(np.pi/3)-np.pi/6)

        def section(row):
            r, z = row[:2]
            if len(row) > 3:
                r *= octagon if row[3] == 'case' else hexagon
            return np.stack((r*x+base[0], r*y+base[1], np.full_like(a, z)), -1)

        for s, e in zip(profile, profile[1:]):
            p, q = section(s), section(e)
            normals = None
            if len(s) == len(e) == 3:
                dz, dr = e[1]-s[1], e[0]-s[0]
                ns = unit(np.stack((-x*dz, -y*dz, np.full_like(x, dr)), -1))
                normals = ns[:-1], ns[:-1], ns[1:], ns[1:]
            panel(dst, p[:-1], q[:-1], q[1:], p[1:], s[2], normals)

    def disk(dst, radius, z, col, segments=96, base=(0, 0)):
        a = np.linspace(0, tau, segments+1)
        arc = np.stack((base[0]+radius*np.cos(a), base[1]+radius*np.sin(a),
                        np.full_like(a, z)), -1)
        xyz = np.stack((np.tile([*base,z], (segments,1)), arc[:-1], arc[1:]), 1).reshape(-1,3)
        dst.append(np.concatenate([xyz, np.tile([0,0,1,*col], (len(xyz),1))], -1))

    ring(housing, [
        (.862,-.160, bore), (.862,.117,gun), (.878,.151,steel),
        (.895,.164,navy), (.905,.164,ink), (.912,.159,gun),
        (.925,.159,steel), (.932,.168,gun), (.943,.168,navy),
        (.965,.168,steel,'case'), (.988,.155,gun,'case'),
        (1,.140,navy,'case'), (1,.077,steel,'case'),
        (.989,.069,ink,'case'), (.989,.049,gun,'case'),
        (1,.042,navy,'case'), (1,-.135,gun,'case'),
        (.990,-.152,ink,'case'), (.984,-.161,gun,'case'),
        (.984,-.18,navy,'case'), (.955,-.194,navy,'case'),
        (.895,-.194,gun), (.862,-.160,bore)
    ], 192)

    for i in range(4):
        a = i*tau/4
        ring(housing, [(.909,.161,cyan), (.921,.161,cyan)],
             22, start=a+.13, end=a+.61)
        ring(housing, [(.909,.161,steel), (.921,.161,steel)],
             5, start=a+.66, end=a+.724)
        xy = (.815*(1 if i in (0,3) else -1), .815*(1 if i in (0,1) else -1))
        ring(housing, [
            (.030,.181,ink,'hex'), (.030,.192,gun,'hex'), (.036,.196,steel,'hex'),
            (.066,.196,pearl), (.074,.188,gun), (.074,.176,ink), (.082,.176,steel),
            (.090,.182,gun), (.100,.182,ink), (.108,.169,ink)
        ], 36, xy)
        disk(housing,.043,.180,ink,24,xy)
        # Rear support spokes, swept in the opposite direction from the rotor.
        t = np.linspace(0,1,12)
        def rail(side, z):
            r = .16 + .717*t
            phi = a+.25-.48*t*t + (.053-.019*t)*side/r
            return np.stack((r*np.cos(phi), r*np.sin(phi), np.full_like(r,z)), -1)
        l, r, u, v = rail(-1,-.131), rail(1,-.131), rail(-1,-.18), rail(1,-.18)
        for s, e, col in [(l,r,gun),(r,v,ink),(v,u,bore),(u,l,navy)]:
            panel(housing,s[:-1],s[1:],e[1:],e[:-1],col)
    ring(housing,[(.247,-.130,navy),(.247,-.193,ink)])
    disk(housing,.247,-.130,navy)

    # Blade sweep and pitch vary along the airfoil. Finite, rounded outside
    # corners prevent the individual blades from merging into a solid disk.
    u, v = np.meshgrid(np.linspace(0,1,22), np.linspace(-1,1,15), indexing='ij')
    for i in range(9):
        phi = tau*i/9 + .54*u**1.85 - .055*np.sin(u*np.pi) + v*(.249+.068*np.sin(2.1*u))
        r = .221 + u*(.620 - .043*v**8 - .016*(v+1))
        z = .006+.027*np.sin(u*np.pi) + .042*(1-v**2) + (.079-.025*u)*v
        h = .008+.009*(1-v*v)
        def surface(zz):
            p = np.stack((r*np.cos(phi), r*np.sin(phi), zz), -1)
            n = unit(np.cross(np.gradient(p,axis=0),np.gradient(p,axis=1)))
            return p,n
        front, fn = surface(z+h)
        back, bn = surface(z-h)
        colour = np.array([.445,.586,.732]) + u[...,None]*[.295,.257,.202]
        colour += np.exp(-((v+.56)/.3)**2)[...,None]*[.065,.064,.055]
        def corners(arr):
            return arr[:-1,:-1], arr[1:,:-1], arr[1:,1:], arr[:-1,1:]
        panel(rotor, *corners(front), corners(colour)[0][...,None,:], corners(fn))
        panel(rotor, *corners(back.transpose(1,0,2)), gun, corners(-bn.transpose(1,0,2)))
        for idx, col in [((slice(None),0),pearl),((-1,slice(None)),steel),
                         ((slice(None,None,-1),-1),steel),((0,slice(None,None,-1)),gun)]:
            a,b = front[idx],back[idx]
            panel(rotor,a[:-1],b[:-1],b[1:],a[1:],col)

    # Motor housing with concentric turned-metal bands and a polished bevel.
    ring(rotor,[
        (.022,.188,steel), (.042,.188,gun), (.048,.186,steel),
        (.135,.186,pearl), (.143,.184,gun), (.150,.180,navy),
        (.16,.180,steel), (.165,.183,ink), (.172,.183,cyan),
        (.179,.183,ink), (.186,.183,gun), (.199,.183,steel),
        (.219,.173,gun), (.229,.169,ink), (.237,.169,pearl),
        (.250,.153,gun), (.255,.140,navy), (.255,.113,gun),
        (.262,.108,navy), (.262,-.093,gun), (.246,-.110,ink),
        (.022,-.110,ink)
    ],128)
    disk(rotor,.022,.188,steel)
    return tuple(np.concatenate(a,axis=0).astype('f4') for a in (housing,rotor))
