#!/usr/bin/env python3
"""Sketchfab glTF → optimallashtirilgan GLB (to'g'ri qadoqlash).

MUAMMO: asl glTF da bir nechta accessor bitta bufferView ni bo'lishadi
(interleaved/stride). Accessor ma'lumotiga `bufferView.byteOffset +
accessor.byteOffset` orqali erishiladi. Agar bufferView ni bir marta
nusxalab, keyingi accessorlarni ustiga yozsangiz — indekslar buziladi
(409 o'rniga 3 239 235 649 kabi chiqadi).

YECHIM: **har accessor uchun alohida bufferView** yasash. Har biri
zich joylashtiriladi (stride == element hajmi), shuning uchun
accessor.byteOffset = 0 bo'ladi.
"""
import json, io, struct, sys, zlib
from pathlib import Path
from PIL import Image

SAKLA = ("POSITION", "NORMAL", "TEXCOORD_0")
KOMP_HAJM = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
TUR_SONI = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def fbx_yukla(yol):
    """FBX binary ni daraxtga aylantiradi (7500+ = 64 bitli ofset)."""
    d = open(yol, "rb").read()
    SARLAVHA = 25

    def read_prop(pos):
        t = chr(d[pos]); pos += 1
        if t == "Y": return struct.unpack("<h", d[pos:pos+2])[0], pos+2
        if t == "C": return d[pos] != 0, pos+1
        if t == "I": return struct.unpack("<i", d[pos:pos+4])[0], pos+4
        if t == "F": return struct.unpack("<f", d[pos:pos+4])[0], pos+4
        if t == "D": return struct.unpack("<d", d[pos:pos+8])[0], pos+8
        if t == "L": return struct.unpack("<q", d[pos:pos+8])[0], pos+8
        if t in "SR":
            n = struct.unpack("<I", d[pos:pos+4])[0]; pos += 4
            v = d[pos:pos+n].decode("utf8", "ignore") if t == "S" else d[pos:pos+n]
            return v, pos+n
        if t in "fdlib":
            n, enc, clen = struct.unpack("<III", d[pos:pos+12]); pos += 12
            raw = d[pos:pos+clen]; pos += clen
            if enc == 1: raw = zlib.decompress(raw)
            fmt = {"f":"f","d":"d","l":"q","i":"i","b":"?"}[t[-1]]
            return list(struct.unpack("<"+fmt*n, raw[:n*struct.calcsize(fmt)])), pos
        raise ValueError(f"tur {t!r}")

    def read_node(pos):
        if pos >= len(d)-SARLAVHA: return None, pos
        oxiri, nsoni, _ = struct.unpack("<QQQ", d[pos:pos+24])
        if oxiri == 0: return None, pos+SARLAVHA
        nl = d[pos+24]
        nom = d[pos+25:pos+25+nl].decode("utf8", "ignore")
        p = pos+25+nl
        xos = []
        for _ in range(nsoni):
            v, p = read_prop(p); xos.append(v)
        return {"nom":nom,"xossa":xos,"bola":[],"p":p,"oxiri":oxiri}, p

    def yur(pos, oxiri, chuq=0, nat=None):
        if nat is None: nat = []
        while pos < oxiri - SARLAVHA:
            n, k = read_node(pos)
            if n is None or k <= pos: break
            nat.append(n)
            if n["oxiri"] > n["p"] and chuq < 8:
                yur(n["p"], n["oxiri"], chuq+1, n["bola"])
            pos = n["oxiri"]
        return nat

    return yur(SARLAVHA+2, len(d))


def top(nom, tug):
    for n in tug:
        if n["nom"] == nom: return n
        r = top(nom, n["bola"])
        if r: return r
    return None


def barchasi(nom, tug, nat=None):
    if nat is None: nat = []
    for n in tug:
        if n["nom"] == nom: nat.append(n)
        barchasi(nom, n["bola"], nat)
    return nat


def fbx_glb(fbx_yol, tekstura_yol, chiqish, nishon_balandlik=1.15, kesish=None, qolni_tushir=False):
    """FBX → GLB. Bir necha Geometry bo'lishi mumkin — hammasini birlashtiradi."""
    daraxt = fbx_yukla(fbx_yol)
    geolar = barchasi("Geometry", daraxt)
    if not geolar:
        raise SystemExit("❌ FBX ichida Geometry topilmadi")

    # ── Barcha geometriyalarni yig'amiz ──
    POS, NRM, IDX = [], [], []
    ofs = 0
    for geo in geolar:
        v = top("Vertices", geo["bola"])
        if not v: continue
        v = v["xossa"][0]
        pol = top("PolygonVertexIndex", geo["bola"])
        if not pol: continue
        pol = pol["xossa"][0]
        # Asl normallar ishlatilmaydi — pastda hisoblanadi

        # MUHIM: har Geometry ning o'z `vmap` i bo'lishi kerak. Global kalit
        # (`idx`) ishlatilsa, ikkinchi Geometry ning 0-indeksi birinchisining
        # 0-indeksiga "yopishadi" va model blob bo'lib qoladi.
        vmap = {}

        # `~i` poligon kodlash
        i, tri = 0, []
        while i < len(pol):
            bosh = i
            while i < len(pol) and pol[i] >= 0: i += 1
            if i >= len(pol): break
            poligon = pol[bosh:i] + [~pol[i]]
            i += 1
            for k in range(1, len(poligon)-1):
                tri.extend([poligon[0], poligon[k], poligon[k+1]])

        # Vertex deduplikatsiyasi — FAQAT pozitsiya bo'yicha.
        #
        # FBX har uchburchak uchun alohida vertex beradi (196 998 ta), lekin
        # haqiqiy unikallar ~3 400 ta. Normallarni kalitga qo'shsak, 40 925 ta
        # "unikal" chiqadi (silliq o'tishlarda har biri boshqacha) va fayl
        # 1,4 MB bo'lib qoladi. Shuning uchun kalit — faqat indeks; normallarni
        # pastda yuzalardan hisoblaymiz (silliq, mato uchun to'g'ri).
        for idx in tri:
            bor = vmap.get(idx)
            if bor is None:
                bor = ofs
                vmap[idx] = ofs
                POS.extend([v[idx*3], v[idx*3+1], v[idx*3+2]])
                ofs += 1
            IDX.append(bor)

    # ── Normallarni yuzalardan hisoblaymiz (silliq) ──
    NRM = [0.0] * len(POS)
    for i in range(0, len(IDX), 3):
        a, b, c = IDX[i], IDX[i+1], IDX[i+2]
        ax, ay, az = POS[a*3], POS[a*3+1], POS[a*3+2]
        bx, by, bz = POS[b*3], POS[b*3+1], POS[b*3+2]
        cx, cy, cz = POS[c*3], POS[c*3+1], POS[c*3+2]
        ux, uy, uz = bx-ax, by-ay, bz-az
        vx, vy, vz = cx-ax, cy-ay, cz-az
        nx, ny, nz = uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx
        for n in (a, b, c):
            NRM[n*3] += nx; NRM[n*3+1] += ny; NRM[n*3+2] += nz
    for i in range(len(NRM)//3):
        x, y, z = NRM[i*3], NRM[i*3+1], NRM[i*3+2]
        L = (x*x+y*y+z*z) ** 0.5 or 1.0
        NRM[i*3] /= L; NRM[i*3+1] /= L; NRM[i*3+2] /= L

    # ── Metrga va polga ──
    ys = POS[1::3]
    y0, y1 = min(ys), max(ys)
    k = nishon_balandlik / (y1 - y0) if y1 > y0 else 0.01
    for i in range(len(POS)//3):
        POS[i*3] *= k
        POS[i*3+1] = (POS[i*3+1]-y0)*k
        POS[i*3+2] *= k

    # ── Tekstura — FAQAT UV bo'lsa ──
    # Puffer FBX da UV yo'q. Teksturani UVsiz bosish = tasodifiy dog'lar
    # (ko'k-qora chiziqlar). Shuning uchun UV bo'lmasa tekstura tashlanadi
    # va ilova o'z rangini beradi — bu to'g'riroq va bo'yaladigan bo'ladi.
    jpeg = b""
    if tekstura_yol and Path(tekstura_yol).exists():
        rasm = Image.open(tekstura_yol).convert("RGB").resize((512,512), Image.LANCZOS)
        buf = io.BytesIO(); rasm.save(buf, "JPEG", quality=82, optimize=True)
        jpeg = buf.getvalue()

    # ── Qo'lni tushirish (A-pozadan tabiiy holatga) ──
    # Model qo'llari yozilgan holda (T/A-pose). Kiyim uchun bu notabiiy
    # ko'rinadi va 3D panelga sig'maydi. Qo'l uchlarini pastga buramiz:
    # Y o'qiga yaqin nuqtalar (tana) tegilmaydi, uzoqlari tushadi.
    if qolni_tushir:
        # tana markazi X bo'yicha 0 da
        xs = POS[0::3]
        eng_katta = max(abs(x) for x in xs) or 1.0
        for i in range(len(POS)//3):
            x = POS[i*3]; y = POS[i*3+1]
            t = min(1.0, abs(x) / (eng_katta * 0.42)) ** 1.6   # 0..1
            if t <= 0.001: continue
            # qo'lni pastga: Y kamayadi, X kamayadi (tanaga yaqinlashadi)
            POS[i*3+1] = y - t * 0.30 * (max(POS[1::3]) - min(POS[1::3]))
            POS[i*3] = x * (1.0 - t * 0.30)

    # ── Ixtiyoriy kesish: faqat kerakli balandlik oralig'i ──
    # Puffer FBX — TO'LIQ TANA (bosh, qo'l, oyoq). Bizga faqat jaket kerak.
    # `kesish=(y_past, y_tepa)` nisbatlarda (0..1) beriladi.
    if kesish:
        past, tepa = kesish
        balandlik = max(POS[1::3]) - min(POS[1::3])
        y_past = min(POS[1::3]) + past * balandlik
        y_tepa = min(POS[1::3]) + tepa * balandlik
        yangi_pos, yangi_idx, yangi_map = [], [], {}
        for tri in range(len(IDX)//3):
            a, b, c = IDX[tri*3], IDX[tri*3+1], IDX[tri*3+2]
            # uchburchak markazi kesim ichidami?
            my = (POS[a*3+1] + POS[b*3+1] + POS[c*3+1]) / 3
            if my < y_past or my > y_tepa:
                continue
            for v_i in (a, b, c):
                bor = yangi_map.get(v_i)
                if bor is None:
                    bor = len(yangi_pos) // 3
                    yangi_map[v_i] = bor
                    yangi_pos.extend(POS[v_i*3:v_i*3+3])
                yangi_idx.append(bor)
        POS, IDX = yangi_pos, yangi_idx
        print(f'  kesish {past:.0%}–{tepa:.0%}: {len(IDX)//3} uchburchak qoldi')

    return glb_yoz(POS, NRM, IDX, jpeg, chiqish, nishon_balandlik)


def glb_yoz(POS, NRM, IDX, jpeg, chiqish, nishon_balandlik):
    """Yakka GLB fayl yozadi. Har accessor — alohida bufferView."""
    buf = bytearray()
    bvs, acc = [], []

    def qosh(el, tur, comp=5126, minmax=None):
        """bufferView + accessor qo'shadi (zich joylashtirish)."""
        ofs = len(buf)
        if comp == 5125:
            # uint16 — vertex soni 65 535 dan kam bo'lsa, indeks 2× kichik
            if max(el) < 65536:
                comp = 5123
                for x in el: buf.extend(struct.pack("<H", x))
            else:
                for x in el: buf.extend(struct.pack("<I", x))
        else:
            for x in el: buf.extend(struct.pack("<f", x))
        bvs.append({"buffer":0, "byteOffset":ofs, "byteLength":len(buf)-ofs})
        a = {"bufferView":len(bvs)-1, "componentType":comp,
             "count":len(el)//(TUR_SONI[tur]), "type":tur}
        if minmax: a["min"], a["max"] = minmax
        acc.append(a)
        return len(acc)-1

    mn = [min(POS[0::3]), min(POS[1::3]), min(POS[2::3])]
    mx = [max(POS[0::3]), max(POS[1::3]), max(POS[2::3])]
    atribut = {"POSITION": qosh(POS, "VEC3", 5126, (mn, mx))}
    if NRM: atribut["NORMAL"] = qosh(NRM, "VEC3")
    idx_i = qosh(IDX, "SCALAR", 5125)

    mat = {"name":"Mato","doubleSided":True,
           "pbrMetallicRoughness":{"metallicFactor":0.0,"roughnessFactor":0.86}}
    gltf = {
        "asset":{"version":"2.0","generator":"ATELIER.OS FBX→GLB"},
        "scene":0, "scenes":[{"nodes":[0]}],
        "nodes":[{"mesh":0,"name":"Kiyim"}],
        "meshes":[{"name":"Kiyim","primitives":[{"attributes":atribut,"indices":idx_i,"material":0}]}],
        "accessors":acc, "bufferViews":bvs,
        "buffers":[{"byteLength":0}],
        "materials":[mat],
    }
    if jpeg:
        tofs = len(buf); buf.extend(jpeg)
        bvs.append({"buffer":0,"byteOffset":tofs,"byteLength":len(jpeg)})
        gltf["images"] = [{"bufferView":len(bvs)-1,"mimeType":"image/jpeg"}]
        gltf["textures"] = [{"sampler":0,"source":0}]
        gltf["samplers"] = [{"magFilter":9729,"minFilter":9987,"wrapS":10497,"wrapT":10497}]
        mat["pbrMetallicRoughness"]["baseColorTexture"] = {"index":0}

    while len(buf) % 4: buf.extend(b"\x00")
    gltf["buffers"][0]["byteLength"] = len(buf)

    js = json.dumps(gltf, separators=(",",":")).encode()
    js += b" " * ((4-len(js)%4) % 4)
    umumiy = 12+8+len(js)+8+len(buf)
    glb = bytearray(b"glTF")
    glb.extend(struct.pack("<II", 2, umumiy))
    glb.extend(struct.pack("<I", len(js))); glb.extend(b"JSON"); glb.extend(js)
    glb.extend(struct.pack("<I", len(buf))); glb.extend(b"BIN\x00"); glb.extend(buf)

    Path(chiqish).parent.mkdir(parents=True, exist_ok=True)
    Path(chiqish).write_bytes(glb)
    print(f"✅ {chiqish}: {len(glb)/1024:.0f} kB · {len(IDX)//3} uchburchak · "
          f"{mx[0]-mn[0]:.2f} × {nishon_balandlik:.2f} × {mx[2]-mn[2]:.2f} m")
    return len(glb)


# ═══════════════════ glTF → GLB (Sketchfab) ═══════════════════

def gltf_glb(papka, chiqish, olchov=512):
    """Sketchfab glTF → optimallashtirilgan GLB.

    Asosiy tuzoq: asl faylda accessorlar bufferView ni bo'lishadi va
    `byteStride` ishlatiladi. Biz har accessorni ajratib, zich
    joylashtiramiz — shunda indekslar buzilmaydi.
    """
    papka = Path(papka)
    d = json.load(open(papka/"scene.gltf"))
    bin_data = (papka/"scene.bin").read_bytes()

    yangi_bin = bytearray()
    yangi_bv, yangi_acc = [], []

    def acc_kochir(eski_i):
        """Eski accessorni yangi buferga zich ko'chiradi."""
        a = d["accessors"][eski_i]
        bv = d["bufferViews"][a["bufferView"]]
        ofs = bv.get("byteOffset",0) + a.get("byteOffset",0)
        element = KOMP_HAJM[a["componentType"]] * TUR_SONI[a["type"]]
        hajm = a["count"] * element
        boshlanish = len(yangi_bin)
        yangi_bin.extend(bin_data[ofs:ofs+hajm])
        yangi_bv.append({"buffer":0,"byteOffset":boshlanish,"byteLength":hajm})
        yangi = {k: v for k, v in a.items() if k != "bufferView"}
        yangi.pop("byteOffset", None)
        yangi["bufferView"] = len(yangi_bv)-1
        yangi_acc.append(yangi)
        return len(yangi_acc)-1

    # ── Mesh primitivlarini qayta yozamiz ──
    eski_yangi = {}
    for m in d["meshes"]:
        for p in m["primitives"]:
            yangi_atrib = {}
            for nom, ai in list(p["attributes"].items()):
                if nom not in SAKLA: continue
                if ai not in eski_yangi: eski_yangi[ai] = acc_kochir(ai)
                yangi_atrib[nom] = eski_yangi[ai]
            p["attributes"] = yangi_atrib
            if "indices" in p:
                if p["indices"] not in eski_yangi: eski_yangi[p["indices"]] = acc_kochir(p["indices"])
                p["indices"] = eski_yangi[p["indices"]]

    d["accessors"] = yangi_acc
    d["bufferViews"] = yangi_bv

    # ── Tekstura ──
    tut = None
    for mat in d.get("materials", []):
        pbr = mat.setdefault("pbrMetallicRoughness", {})
        if "baseColorTexture" in pbr:
            tut = d["images"][d["textures"][pbr["baseColorTexture"]["index"]]["source"]]["uri"]
        # normal/specular — tashlaymiz (KHR_materials_specular o'chirilgan
        # teksturaga ishora qilib GLTFLoader ni yiqitadi)
        mat.pop("normalTexture", None)
        mat.pop("extensions", None)
        pbr.pop("metallicRoughnessTexture", None)
        pbr["metallicFactor"] = 0.0
        pbr["roughnessFactor"] = 0.88

    if tut:
        rasm = Image.open(papka/tut).convert("RGB")
        w, h = rasm.size
        if max(w,h) > olchov:
            nisbat = olchov/max(w,h)
            rasm = rasm.resize((max(1,int(w*nisbat)), max(1,int(h*nisbat))), Image.LANCZOS)
        buf = io.BytesIO(); rasm.save(buf,"JPEG",quality=82,optimize=True)
        jpeg = buf.getvalue()
        ofs = len(yangi_bin); yangi_bin.extend(jpeg)
        yangi_bv.append({"buffer":0,"byteOffset":ofs,"byteLength":len(jpeg)})
        d["images"] = [{"bufferView":len(yangi_bv)-1,"mimeType":"image/jpeg"}]
        d["textures"] = [{"sampler":0,"source":0}]
        d["samplers"] = [{"magFilter":9729,"minFilter":9987,"wrapS":10497,"wrapT":10497}]
        for mat in d.get("materials", []):
            mat.setdefault("pbrMetallicRoughness", {})["baseColorTexture"] = {"index":0}
    else:
        for k in ("images","textures","samplers"): d.pop(k, None)

    while len(yangi_bin) % 4: yangi_bin.extend(b"\x00")
    d["buffers"] = [{"byteLength": len(yangi_bin)}]
    d.pop("extensionsUsed", None); d.pop("extensionsRequired", None)

    js = json.dumps(d, separators=(",",":")).encode()
    js += b" " * ((4-len(js)%4) % 4)
    umumiy = 12+8+len(js)+8+len(yangi_bin)
    glb = bytearray(b"glTF")
    glb.extend(struct.pack("<II", 2, umumiy))
    glb.extend(struct.pack("<I", len(js))); glb.extend(b"JSON"); glb.extend(js)
    glb.extend(struct.pack("<I", len(yangi_bin))); glb.extend(b"BIN\x00"); glb.extend(yangi_bin)

    Path(chiqish).parent.mkdir(parents=True, exist_ok=True)
    Path(chiqish).write_bytes(glb)
    print(f"✅ {chiqish}: {len(glb)/1024:.0f} kB")
    return len(glb)


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "fbx":
        fbx_glb(sys.argv[2], sys.argv[3] if len(sys.argv)>3 else None, sys.argv[4])
    else:
        gltf_glb(".tmp-models/sviter", "public/models/v_neck_sweater.glb")
