"""GLB ni software rasterizator bilan PNG ga render qiladi.

Brauzer yo'q muhitda modelni KO'Z bilan tekshirish uchun:
    python3 tools/glb-render.py public/models/puffer_jacket.glb /tmp/puffer.png

Har uchburchak qo'lda chiziladi (z-buffer), tekstura va yorug'lik
hisobga olinadi. numpy + Pillow kerak.
"""

import numpy as np, struct, json
from PIL import Image
import sys

def yukla(nom):
    d = open(nom,'rb').read()
    ju = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20+ju].decode('utf8').strip())
    bb = 20+ju
    bu = struct.unpack('<I', d[bb:bb+4])[0]
    bin = d[bb+8:bb+8+bu]
    return j, bin

def attrib(j, bin, acc_i):
    a = j['accessors'][acc_i]; bv = j['bufferViews'][a['bufferView']]
    ofs = bv.get('byteOffset',0) + a.get('byteOffset',0)
    n = a['count']
    tur = {'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
    fmt = {5126:'<f4',5125:'<u4',5123:'<u2',5120:'<i1',5121:'<u1'}[a['componentType']]
    arr = np.frombuffer(bin[ofs:ofs+n*tur*np.dtype(fmt[1:]).itemsize], dtype=np.dtype(fmt))
    return arr.reshape(n, tur)

def render(nom, chiqish, azimut=0.35):
    j, bin = yukla(nom)
    barcha_v, barcha_f, barcha_uv, barcha_nt = [], [], [], []
    ofs = 0
    for m in j['meshes']:
        for p in m['primitives']:
            v = attrib(j, bin, p['attributes']['POSITION'])
            f = attrib(j, bin, p['indices']).reshape(-1)
            nrm = attrib(j, bin, p['attributes']['NORMAL']) if 'NORMAL' in p['attributes'] else None
            # uint16 indeks + ofs → overflow. int64 ga o'giramiz.
            barcha_v.append(v); barcha_f.append(f.astype(np.int64)+np.int64(ofs)); barcha_uv.append((m,p))
            barcha_nt.append(nrm if nrm is not None else np.zeros_like(v))
            ofs += len(v)
    V = np.vstack(barcha_v).astype(np.float64)
    F = np.concatenate(barcha_f).reshape(-1,3)
    print(f'{nom}: {len(V)} vertex, {len(F)} uchburchak')

    # ── kamera: Y o'qi atrofida aylantirish + ko'rinish ──
    markaz = (V.min(0)+V.max(0))/2
    olcham = V.max(0)-V.min(0)
    k = 1.0 / max(olcham) * 2.0
    Vc = (V-markaz)*k

    ca, sa = np.cos(azimut), np.sin(azimut)
    R = np.array([[ca,0,-sa],[0,1,0],[sa,0,ca]])
    # yengil egish
    e = -0.18
    Re = np.array([[1,0,0],[0,np.cos(e),-np.sin(e)],[0,np.sin(e),np.cos(e)]])
    P = Vc @ R.T @ Re.T
    P[:,2] += 2.6   # kameradan uzoqlik

    # proyeksiya
    f = 1.35
    X = P[:,0]/P[:,2]*f; Y = P[:,1]/P[:,2]*f
    R_ = 620
    px = (X*R_+R_).astype(int); py = (-Y*R_+R_).astype(int)

    # ── yorug'lik ──
    N = np.zeros_like(V)
    if any(n is not None for n in barcha_nt):
        N = np.vstack([n if n is not None else np.zeros((0,3)) for n in barcha_nt]).astype(np.float64)
    else:
        # normalni yuzadan hisoblaymiz
        N = np.zeros_like(V)
        for tri in F[:20000]:
            a,b,c = V[tri[0]],V[tri[1]],V[tri[2]]
            nn = np.cross(b-a,c-a); nn/= (np.linalg.norm(nn)+1e-9)
            for i in tri: N[i]+=nn
        N /= (np.linalg.norm(N,axis=1,keepdims=True)+1e-9)

    # YUZ normallari: tekis soya uchun ishonchliroq (vertex normal int8
    # bo'lsa ham artefakt bermaydi).
    e0,e1,e2 = F[:,0],F[:,1],F[:,2]
    fn = np.cross(V[e1]-V[e0], V[e2]-V[e0])
    fn /= (np.linalg.norm(fn,axis=1,keepdims=True)+1e-12)
    Nf = fn @ R.T @ Re.T
    yor0 = np.array([0.4,0.75,0.55]); yor0/=np.linalg.norm(yor0)
    intens_yuz = np.clip(Nf@yor0,0,1)*0.75+0.34

    Nc = N @ R.T @ Re.T
    yor = np.array([0.4,0.75,0.55]); yor/=np.linalg.norm(yor)
    intens = np.clip(Nc@yor,0,1)*0.75+0.34

    # ── rang ──
    uv_bor = 'TEXCOORD_0' in j['meshes'][0]['primitives'][0]['attributes']
    if uv_bor and j.get('images'):
        bv = j['bufferViews'][j['images'][0]['bufferView']]
        img = Image.open(__import__('io').BytesIO(bin[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']])).convert('RGB')
        tex = np.asarray(img.resize((256,256))).astype(np.float64)
        UV = np.vstack([attrib(j,bin,p['attributes']['TEXCOORD_0']) for m in j['meshes'] for p in m['primitives']]).astype(np.float64)
        u = np.clip((UV[:,0]%1.0)*255,0,255).astype(int)
        v = np.clip((1-UV[:,1]%1.0)*255,0,255).astype(int)
        VC = tex[v,u]
    else:
        VC = np.tile(np.array([108,110,132],dtype=np.float64),(len(V),1))

    # ── z-buffer rasterizatsiya ──
    W,H = 1240,1240
    rasm = np.zeros((H,W,3),dtype=np.float64)+ np.array([12,13,17])
    zb = np.full((H,W), 1e9)
    for fi, tri in enumerate(F):
        i0,i1,i2 = tri
        if min(px[tri[0]],px[tri[1]],px[tri[2]])>=W or max(px[tri[0]],px[tri[1]],px[tri[2]])<0: continue
        x0,y0,z0 = px[i0],py[i0],P[i0,2]; x1,y1,z1 = px[i1],py[i1],P[i1,2]; x2,y2,z2 = px[i2],py[i2],P[i2,2]
        minx,maxx = max(0,min(x0,x1,x2)), min(W-1,max(x0,x1,x2))
        miny,maxy = max(0,min(y0,y1,y2)), min(H-1,max(y0,y1,y2))
        if minx>maxx or miny>maxy: continue
        xs = np.arange(minx,maxx+1); ys = np.arange(miny,maxy+1)
        xx,yy = np.meshgrid(xs,ys)
        den = (y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
        if abs(den)<1e-9: continue
        w0 = ((y1-y2)*(xx-x2)+(x2-x1)*(yy-y2))/den
        w1 = ((y2-y0)*(xx-x2)+(x0-x2)*(yy-y2))/den
        w2 = 1-w0-w1
        ich = (w0>=0)&(w1>=0)&(w2>=0)
        if not ich.any(): continue
        zz = w0*z0+w1*z1+w2*z2
        sub = zb[miny:maxy+1, minx:maxx+1]
        yangi = ich & (zz<sub)
        if not yangi.any(): continue
        sub[yangi] = zz[yangi]
        yuz_rang = (VC[i0]*w0[yangi,None]+VC[i1]*w1[yangi,None]+VC[i2]*w2[yangi,None])
        rasm[miny:maxy+1, minx:maxx+1][yangi] = np.clip(yuz_rang*intens_yuz[fi],0,255)
    Image.fromarray(rasm.astype(np.uint8)).save(chiqish)
    print(f'  → {chiqish}')

if __name__ == '__main__':
    render(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv)>3 else 0.35)
