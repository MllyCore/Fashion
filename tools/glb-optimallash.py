#!/usr/bin/env python3
"""Yuklangan GLB ni optimallashtirish — haqiqiy modelni saqlab.

NEGA KERAK
----------
Foydalanuvchi Drive'dan tayyor `.glb` yuklaydi. Ular to'g'ridan-to'g'ri
ishlatilishi mumkin, lekin:

  • 6,5 MB → SPA uchun og'ir (futbolka: 122 543 vertex, 237 938 uchburchak);
  • ko'p vertex dublikat (har panel alohida, chegaralar ustma-ust);
  • normallar ko'pincha yo'q yoki notekis.

Bu vosita modelni **buzmaydi** — faqat ortiqchasini olib tashlaydi:

  1. Vertexlarni pozitsiya bo'yicha birlashtiradi (weld) — ko'rinish o'zgarmaydi;
  2. Normallarni yuzalardan qayta hisoblaydi (silliq);
  3. `uint16` indekslar (vertex 65 535 dan kam bo'lsa);
  4. Ishlatilmaydigan accessor/bufferView larni tashlaydi.

Ishlatish:
    python3 tools/glb-optimallash.py kirish.glb chiqish.glb [--kesish past,tepa]
"""

import json
import struct
import sys
from pathlib import Path

import numpy as np

KOMP = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
TUR = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
SAKLA = ("POSITION", "NORMAL", "TEXCOORD_0")


def glb_oqi(yol):
    d = Path(yol).read_bytes()
    ju = struct.unpack("<I", d[12:16])[0]
    j = json.loads(d[20:20 + ju].decode().strip())
    bb = 20 + ju
    bu = struct.unpack("<I", d[bb:bb + 4])[0]
    return j, d[bb + 8:bb + 8 + bu]


def accessor(j, b, i):
    """Accessor ma'lumotini numpy massiv sifatida qaytaradi."""
    a = j["accessors"][i]
    bv = j["bufferViews"][a["bufferView"]]
    ofs = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    n = TUR[a["type"]]
    dt = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]
    hajm = a["count"] * n * np.dtype(dt[1:]).itemsize
    return np.frombuffer(b[ofs:ofs + hajm], dtype=np.dtype(dt)).reshape(a["count"], n)


def optimallash(kirish, chiqish, kesish=None, weld=False, nishon_balandlik=None, saqla_mesh=None, mesh_raqam=None):
    j, b = glb_oqi(kirish)

    # ── Barcha geometriyani yig'amiz (node transformlari bilan) ──
    POS, UV, NRM, IDX = [], [], [], []
    ofs = 0
    for node in j.get("nodes", []):
        if "mesh" not in node:
            continue
        # Faqat nomi mos mesh larni olamiz (masalan, kiyimni — tanani emas)
        if saqla_mesh:
            nom = (node.get("name") or "").lower()
            if not any(x.lower() in nom for x in saqla_mesh):
                print(f"  o'tkazib yuborildi: {node.get('name')}")
                continue
        # Ichki qatlam (lining) ni tashlaymiz — tashqi qatlam bilan
        # ayni geometriya, faqat normallar teskari. Ikkalasi chizilsa
        # z-fighting (kulrang dog'lar) paydo bo'ladi.
        if mesh_raqam is not None and node["mesh"] not in mesh_raqam:
            print(f"  ichki qatlam: {node.get('name')}")
            continue
        s = np.array(node.get("scale", [1, 1, 1]), dtype=np.float64)
        t = np.array(node.get("translation", [0, 0, 0]), dtype=np.float64)
        for p in j["meshes"][node["mesh"]]["primitives"]:
            v = accessor(j, b, p["attributes"]["POSITION"]).astype(np.float64) * s + t
            pos_global = len(POS)
            POS.append(v)
            if "TEXCOORD_0" in p["attributes"]:
                UV.append(accessor(j, b, p["attributes"]["TEXCOORD_0"]).astype(np.float64))
            else:
                UV.append(np.zeros((len(v), 2)))
            if "NORMAL" in p.get("attributes", {}):
                NRM.append(accessor(j, b, p["attributes"]["NORMAL"]).astype(np.float64))
            else:
                NRM.append(np.zeros((len(v), 3)))
            if "indices" in p:
                IDX.append(accessor(j, b, p["indices"]).reshape(-1).astype(np.int64))
            else:
                IDX.append(np.arange(len(v), dtype=np.int64))

    POSAL = np.vstack(POS)
    UVAL = np.vstack(UV)
    NORMAL_ASL = np.vstack(NRM) if NRM else None
    IDXAL = np.concatenate(IDX).astype(np.int64)   # lokal, weld uchun

    # Har mesh ning boshlanishi va hajmi — weld ni mesh ichida qilish uchun
    mesh_vertex, mesh_index = [], []
    for v, i in zip(POS, IDX):
        mesh_vertex.append(len(v))
        mesh_index.append(i)        # allaqachon shu mesh ichidagi lokal indeks
    print(f"  yig'ildi: {len(POSAL)} vertex · {len(IDXAL)//3} uchburchak")

    # ── Kesish (ixtiyoriy) — balandlik nisbatlarida ──
    if kesish:
        past, tepa = kesish
        y0, y1 = POSAL[:, 1].min(), POSAL[:, 1].max()
        yp, yt = y0 + past * (y1 - y0), y0 + tepa * (y1 - y0)
        tri = IDXAL.reshape(-1, 3)
        markaz = POSAL[tri].mean(axis=1)[:, 1]
        saqla = (markaz >= yp) & (markaz <= yt)
        tri = tri[saqla]
        # ishlatilgan vertexlarni qayta raqamlash
        ishl = np.unique(tri)
        remap = np.full(len(POSAL), -1, dtype=np.int64)
        remap[ishl] = np.arange(len(ishl))
        POSAL = POSAL[ishl]
        UVAL = UVAL[ishl]
        if NORMAL_ASL is not None:
            NORMAL_ASL = NORMAL_ASL[ishl]
        IDXAL = remap[tri].reshape(-1).astype(np.uint32)
        print(f"  kesish {past:.0%}–{tepa:.0%}: {len(IDXAL)//3} uchburchak")

    # ── Vertexlarni birlashtirish (weld) ──
    #
    # MUHIM: weld FAQAT bitta mesh ichida. Turli mesh lar bir-birining
    # ko'zgu nusxasi (chap/o'ng yeng), ularning vertexlari fazoda ustma-ust
    # tushadi — global weld ularni aralashtirib modelni buzadi.
    indeks_global = False   # weld dan keyin IDXAL global indekslarga o'tadi
    if weld and len(POSAL):
        # Har mesh ALOHIDA weldb qilinadi. Turli mesh lar bir-birining
        # ko'zgu nusxasi (chap/o'ng yeng) bo'ladi — global weld ularni
        # aralashtirib, modelni buzadi.
        natija_pos, natija_uv, natija_idx, natija_nrm = [], [], [], []
        siljish = 0          # yangi POSAL dagi joriy vertex soni
        v_bosh = 0           # eski POSAL dagi mesh boshlanishi
        for mv, mi in zip(mesh_vertex, mesh_index):
            v = POSAL[v_bosh:v_bosh + mv]
            uv = UVAL[v_bosh:v_bosh + mv]
            nr = NORMAL_ASL[v_bosh:v_bosh + mv] if NORMAL_ASL is not None else None
            lokal = mi                 # lokal indekslar (global emas)

            kalit = np.round(v, 5)
            _, birinchi, teskari = np.unique(
                kalit, axis=0, return_index=True, return_inverse=True
            )
            v2, uv2 = v[birinchi], uv[birinchi]
            i2 = teskari.reshape(-1)[lokal]

            # ishlatilgan vertexlarni qayta raqamlash
            ishl = np.unique(i2)
            remap = np.full(len(v2), -1, dtype=np.int64)
            remap[ishl] = np.arange(len(ishl))

            natija_pos.append(v2[ishl])
            natija_uv.append(uv2[ishl])
            if nr is not None:
                natija_nrm.append(nr[birinchi][ishl])
            natija_idx.append(remap[i2].astype(np.uint32) + siljish)

            siljish += len(ishl)
            v_bosh += mv

        POSAL = np.vstack(natija_pos)
        UVAL = np.vstack(natija_uv)
        if natija_nrm:
            NORMAL_ASL = np.vstack(natija_nrm)
        IDXAL = np.concatenate(natija_idx)
        # MUHIM: mesh_vertex/mesh_index ni yangilaymiz — weld dan keyin
        # vertex soni o'zgargan. Yangilamasak, primitive chegaralari siljib
        # indekslar noto'g'ri accessor ga tushadi (model buziladi).
        mesh_vertex = [len(x) for x in natija_pos]
        mesh_index = [x for x in natija_idx]
        indeks_global = True
        print(f"  weld (har mesh alohida): {len(POSAL)} vertex · mesh: {mesh_vertex}")

    # ── O'lchamni tashqi ko'rinishga keltirish ──
    qamrov = POSAL.max(0) - POSAL.min(0)
    if nishon_balandlik:
        k = nishon_balandlik / qamrov[1] if qamrov[1] > 1e-9 else 1.0
        markaz = (POSAL.max(0) + POSAL.min(0)) / 2
        POSAL = (POSAL - markaz) * k
        POSAL[:, 1] -= POSAL[:, 1].min()   # pol Y=0
        qamrov = POSAL.max(0) - POSAL.min(0)
        print(f"  o'lcham: {k:.3f}× → {qamrov[0]:.2f} × {qamrov[1]:.2f} × {qamrov[2]:.2f}")

    # ── Normallar ──
    # ASL normallar bo'lsa ularni ishlatamiz: panellar turli winding
    # tartibida, qayta hisoblash ba'zi panellarni teskari qilib qo'yadi
    # va yorug'likda kulrang dog'lar paydo bo'ladi (tekshirilgan).
    if NORMAL_ASL is not None and len(NORMAL_ASL) == len(POSAL):
        NRM = NORMAL_ASL / np.maximum(
            np.linalg.norm(NORMAL_ASL, axis=1, keepdims=True), 1e-12)
        NRM = np.nan_to_num(NRM)
        print("  normallar: asl (qayta hisoblanmadi)")
    else:
        NRM = np.zeros_like(POSAL)
        tri = IDXAL.reshape(-1, 3)
        u = POSAL[tri[:, 1]] - POSAL[tri[:, 0]]
        v = POSAL[tri[:, 2]] - POSAL[tri[:, 0]]
        n = np.cross(u, v)
        for k in range(3):
            np.add.at(NRM, tri[:, k], n)
        uzun = np.linalg.norm(NRM, axis=1, keepdims=True)
        uzun[uzun < 1e-12] = 1.0
        NRM /= uzun
        print("  normallar: yuzalardan qayta hisoblandi")

    # ── GLB yozish: har mesh ALOHIDA primitive ──
    # Nega alohida: uint16 indeks faqat 65 535 vertex gacha ishlaydi.
    # Bitta katta primitive da 120 972 vertex bor — uint32 kerak (2× xotira).
    # Har mesh 24 000 dan kam, shuning uchun alohida bo'lsa uint16 sig'adi.
    buf = bytearray()
    bvs, acc = [], []

    def qosh(el, tur, comp=5126, minmax=None, norm=False):
        ofs = len(buf)
        if comp == 5123:
            buf.extend(struct.pack(f"<{len(el)}H", *el))
        elif comp == 5125:
            buf.extend(struct.pack(f"<{len(el)}I", *el))
        elif comp == 5120:      # byte — int8 normallar (4× kichik)
            buf.extend(struct.pack(f"<{len(el)}b", *el))
        else:
            buf.extend(struct.pack(f"<{len(el)}f", *np.asarray(el, dtype=np.float32).ravel()))
        bvs.append({"buffer": 0, "byteOffset": ofs, "byteLength": len(buf) - ofs})
        a = {"bufferView": len(bvs) - 1, "componentType": comp,
             "count": len(el) // TUR[tur], "type": tur}
        if norm:
            a["normalized"] = True
        if minmax:
            a["min"], a["max"] = minmax
        acc.append(a)
        return len(acc) - 1

    primitives = []
    v_bosh = 0
    i_bosh = 0
    for mv, mi in zip(mesh_vertex, mesh_index):
        v = POSAL[v_bosh:v_bosh + mv]
        nrm = NRM[v_bosh:v_bosh + mv]
        uv = UVAL[v_bosh:v_bosh + mv]
        # IDXAL — GLOBAL indekslar (weld paytida siljish qo'shilgan).
        # Primitive esa o'z vertexlarini noldan boshlaydi → lokalga aylantiramiz.
        idx = IDXAL[i_bosh:i_bosh + len(mi)].astype(np.int64)
        if indeks_global:
            idx = idx - np.int64(v_bosh)

        mn = v.min(0).tolist()
        mx = v.max(0).tolist()
        p_i = qosh(v.ravel(), "VEC3", 5126, (mn, mx))
        # Normallar int8 (normalized) — float32 dan 4× kichik.
        # Sifat deyarli sezilmaydi (±0.008 xato).
        n8 = np.clip(np.round(nrm * 127.0), -127, 127).astype(np.int8)
        n_i = qosh(n8.ravel(), "VEC3", 5120, norm=True)
        u_i = qosh(uv.ravel(), "VEC2")
        if idx.max() < 65536:
            i_i = qosh(idx.astype(np.uint16), "SCALAR", 5123)
        else:
            i_i = qosh(idx.astype(np.uint32), "SCALAR", 5125)

        primitives.append({
            "attributes": {"POSITION": p_i, "NORMAL": n_i, "TEXCOORD_0": u_i},
            "indices": i_i,
            "material": 0,
        })
        v_bosh += mv
        i_bosh += len(mi)

    gltf = {
        "asset": {"version": "2.0", "generator": "ATELIER.OS GLB optimallash"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0}],
        "meshes": [{"primitives": primitives}],
        "accessors": acc,
        "bufferViews": bvs,
        "buffers": [{"byteLength": 0}],
        "materials": [{"name": "Mato", "doubleSided": False,
                       "pbrMetallicRoughness": {"metallicFactor": 0.0, "roughnessFactor": 0.85}}],
    }

    while len(buf) % 4:
        buf.extend(b"\x00")
    gltf["buffers"][0]["byteLength"] = len(buf)

    js = json.dumps(gltf, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    umumiy = 12 + 8 + len(js) + 8 + len(buf)
    glb = bytearray(b"glTF")
    glb.extend(struct.pack("<II", 2, umumiy))
    glb.extend(struct.pack("<I", len(js)))
    glb.extend(b"JSON")
    glb.extend(js)
    glb.extend(struct.pack("<I", len(buf)))
    glb.extend(b"BIN\x00")
    glb.extend(buf)

    Path(chiqish).parent.mkdir(parents=True, exist_ok=True)
    Path(chiqish).write_bytes(glb)
    print(f"✅ {chiqish}: {len(glb)/1024:.0f} kB · {len(IDXAL)//3} uchburchak · {len(primitives)} primitive")
    return len(glb)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__)
        raise SystemExit(1)
    kes = None
    balandlik = None
    saqla = None
    raqam = None
    for a in sys.argv[3:]:
        if a.startswith("--mesh="):
            raqam = [int(x) for x in a.split("=", 1)[1].split(",")]
        if a.startswith("--saqla="):
            saqla = a.split("=", 1)[1].split(",")
        if a.startswith("--kesish="):
            p, t = a.split("=", 1)[1].split(",")
            kes = (float(p), float(t))
        if a.startswith("--balandlik="):
            balandlik = float(a.split("=", 1)[1])
    optimallash(sys.argv[1], sys.argv[2], kes, False, balandlik, saqla, raqam)
