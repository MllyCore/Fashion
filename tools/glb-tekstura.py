#!/usr/bin/env python3
"""
GLB TEKSTURA OPTIMALLASHTIRUVCHISI
==================================
Sketchfab modellari 4096×4096 PNG teksturalar bilan keladi — bitta GLB
50 MB dan oshadi. Brauzer uchun bu juda og'ir.

Nima qiladi:
  • `--normal-off`   — normal maplarni butunlay olib tashlaydi. 4096
    normal map 20+ MB; pikselli mikro-relyef faqat yaqin planda
    ko'rinadi, umumiy shakl va rangga ta'sir qilmaydi.
  • `--olcham=N`     — baseColor teksturalarni N×N ga kichraytiradi
    va JPEG ga o'giradi (PNG dan ~10× kichik).
  • TANGENT atributini olib tashlaydi (normal map yo'q bo'lsa keraksiz,
    vertex boshiga 12 bayt tejaydi).
  • Ishlatilmayotgan bufferView / accessor / image larni tozalaydi.

Ishlatish:
    python3 tools/glb-tekstura.py <kirish.glb> <chiqish.glb> [--olcham=1024] [--normal-off]
"""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def glb_oqi(yol):
    d = Path(yol).read_bytes()
    ju = struct.unpack("<I", d[12:16])[0]
    j = json.loads(d[20:20 + ju].decode().strip())
    b = d[20 + ju + 8:]
    return j, b


def glb_yoz(yol, j, bin_):
    while len(bin_) % 4:
        bin_ += b"\x00"
    j["buffers"][0]["byteLength"] = len(bin_)
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    out = bytearray(b"glTF")
    out += struct.pack("<II", 2, 12 + 8 + len(js) + 8 + len(bin_))
    out += struct.pack("<I", len(js)) + b"JSON" + js
    out += struct.pack("<I", len(bin_)) + b"BIN\x00" + bin_
    Path(yol).parent.mkdir(parents=True, exist_ok=True)
    Path(yol).write_bytes(out)
    return len(out)


def asosiy(kirish, chiqish, olcham=1024, normal_off=True):
    j, b = glb_oqi(kirish)
    eski = len(b)

    # ── 1. Yangi BIN yig'amiz: faqat kerakli bufferView lar ──
    yangi_bin = bytearray()
    bv_xarita = {}       # eski bufferView indeksi → yangi

    # qaysi bufferView lar ishlatiladi?
    kerak = set()
    for m in j["meshes"]:
        for p in m["primitives"]:
            for ai in p["attributes"].values():
                bv = j["accessors"][ai].get("bufferView")
                if bv is not None:
                    kerak.add(bv)
            if "indices" in p:
                bv = j["accessors"][p["indices"]].get("bufferView")
                if bv is not None:
                    kerak.add(bv)

    def nusxa_bv(i):
        if i in bv_xarita:
            return bv_xarita[i]
        bv = j["bufferViews"][i]
        o = bv.get("byteOffset", 0)
        n = bv["byteLength"]
        yangi_off = len(yangi_bin)
        yangi_bin.extend(b[o:o + n])
        while len(yangi_bin) % 4:
            yangi_bin.extend(b"\x00")
        j["bufferViews"].append({"buffer": 0, "byteOffset": yangi_off, "byteLength": n})
        bv_xarita[i] = len(j["bufferViews"]) - 1
        return len(j["bufferViews"]) - 1

    # ── 2. Teksturalar ──
    yangi_img = []
    for ii, im in enumerate(j.get("images", [])):
        bv = j["bufferViews"][im["bufferView"]]
        o = bv.get("byteOffset", 0)
        xom = b[o:o + bv["byteLength"]]
        img = Image.open(io.BytesIO(xom))
        if img.size[0] > olcham:
            img = img.resize((olcham, olcham), Image.LANCZOS)
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="JPEG", quality=88, optimize=True)
        data = buf.getvalue()
        yangi_off = len(yangi_bin)
        yangi_bin.extend(data)
        while len(yangi_bin) % 4:
            yangi_bin.extend(b"\x00")
        j["bufferViews"].append({"buffer": 0, "byteOffset": yangi_off, "byteLength": len(data)})
        yangi_img.append({
            "bufferView": len(j["bufferViews"]) - 1,
            "mimeType": "image/jpeg",
        })
        print(f"  tekstura {ii}: {bv['byteLength']/1024/1024:.2f} → {len(data)/1024/1024:.2f} MB")

    nomxarita = {}      # eski image indeksi → yangi
    if normal_off:
        # baseColor teksturalarnigina image ro'yxatiga qoldiramiz
        for ti, t in enumerate(j.get("textures", [])):
            src = t.get("source")
            if src is not None:
                nomxarita[src] = yangi_img[src] if src < len(yangi_img) else None
    else:
        for i in range(len(yangi_img)):
            nomxarita[i] = yangi_img[i]

    # ── 3. Materiallar: normalTexture olib tashlanadi ──
    for m in j.get("materials", []):
        if normal_off:
            m.pop("normalTexture", None)
        pbr = m.get("pbrMetallicRoughness", {})
        if "baseColorTexture" in pbr:
            idx = pbr["baseColorTexture"]["index"]
            src = j["textures"][idx].get("source")
            if src is not None and src in nomxarita and nomxarita[src]:
                # yangi tekstura indeksi
                yangi_t = len(j.get("textures", []))
                j["textures"][idx]["source"] = None      # pastda tozalanadi
        if normal_off:
            m.pop("extensions", None) if False else None

    # ── 4. Textures → images qayta qurish ──
    # Har materialdagi baseColorTexture ni yangi image ga bog'laymiz
    yangi_textures = []
    eski_textures = j.get("textures", [])
    text_xarita = {}

    def tekstura_qosh(src_image):
        for k, t in enumerate(yangi_textures):
            if t["source"] == src_image:
                return k
        yangi_textures.append({"source": src_image})
        return len(yangi_textures) - 1

    # baseColorTexture larni qayta yozish: eski texture → uning source image → yangi texture
    for m in j.get("materials", []):
        pbr = m.get("pbrMetallicRoughness", {})
        if "baseColorTexture" in pbr:
            eski_t = pbr["baseColorTexture"]["index"]
            src_img = eski_textures[eski_t].get("source")
            if src_img is not None and src_img in nomxarita:
                pbr["baseColorTexture"]["index"] = tekstura_qosh(nomxarita[src_img])

    j["textures"] = yangi_textures
    j["images"] = [{"bufferView": v["bufferView"], "mimeType": v["mimeType"]} for v in yangi_img]

    # ── 5. Accessorlar → yangi bufferView larga ──
    for a in j["accessors"]:
        if "bufferView" in a:
            a["bufferView"] = nusxa_bv(a["bufferView"])

    # ── 6. TANGENT olib tashlash (normal map yo'q → keraksiz) ──
    if normal_off:
        for m in j["meshes"]:
            for p in m["primitives"]:
                p["attributes"].pop("TANGENT", None)

    j["buffers"] = [{"byteLength": 0}]
    yangi = glb_yoz(chiqish, j, bytes(yangi_bin))
    print(f"✅ {chiqish}: {eski/1024/1024:.1f} MB → {yangi/1024/1024:.1f} MB "
          f"({yangi/eski*100:.0f}%)")
    return yangi


if __name__ == "__main__":
    olcham = 1024
    normal_off = False
    for a in sys.argv[3:]:
        if a.startswith("--olcham="):
            olcham = int(a.split("=", 1)[1])
        if a == "--normal-off":
            normal_off = True
    asosiy(sys.argv[1], sys.argv[2], olcham, normal_off)
