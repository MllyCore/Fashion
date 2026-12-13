# 3D modellar — qanday ishlaydi

## Hozirgi holat

| Kiyim | Manba | Holat | Uchburchak | Hajm |
|---|---|---|---|---|
| V-bo'yin sviter | `v_neck_sweater_gltf.zip` (18 MB) | ✅ haqiqiy model | 26 439 | 850 kB |
| Puffer jaket | `puffer_jacket.zip` (92 MB, FBX) | ✅ haqiqiy model | 60 578 | 1 283 kB |
| Futbolka | — | ⚠️ procedural | — | — |
| Ko'ylak | — | ⚠️ procedural | — | — |
| Jaket | — | ⚠️ procedural | — | — |
| Short + zanjir | `shorts-with-chains-and-wool-pullover.zip` (195 MB) | ❌ yuklanmagan | — | — |

3D galereyada haqiqiy modeli bor kiyimlarda ko'k **3D** belgisi turadi.

### Render — haqiqiy model

Har ikki model `tools/glb-render.py` bilan render qilingan (software
rasterizator, `public/models/` dagi GLB ning o'zidan):

| V-bo'yin sviter | Puffer jaket |
|---|---|
| ![sviter](sviter-render.png) | ![puffer](puffer-render.png) |

Ikkalasi ham **butunlay boshqa geometriya** — biri yengli sviter, ikkinchisi
panelli puffer jaket. Avvalgi shikoyat («hammaisida bir xil shakl») shu
bilan hal qilindi.

## Nega uchinchi ZIP yo'q

`shorts-with-chains-and-wool-pullover.zip` — **195 MB**. Ish muhitiga fayl
yuklash chegarasi 100 MB, shuning uchun bu fayl avtomatik yuklanmaydi.
Google Drive'ga to'g'ridan-to'g'ri murojaat ham bloklangan.

## Uchinchi modelni qo'shish (ikki yo'l)

### A. ZIP'ni bo'lib yuborish

Eng oddiy: ZIP'ni ~90 MB bo'laklarga bo'lib Drive'ga qo'ying, keyin agentga
ayting — bo'laklar birlashtiriladi va model qo'shiladi.

```bash
# mahalliy kompyuterda
zip -s 90m shorts.zip --out shorts-bo'lak
# shorts-bo'lak.z01, shorts-bo'lak.z02, ..., shorts-bo'lak.zip hosil bo'ladi
```

### B. Faqat model faylini ajratib yuborish

ZIP ichida qaysi fayl kerakligini aniqlang (`.fbx`, `.gltf`+`.bin`, yoki
`.glb`), faqat shuni yuboring — teksturalar 512px qilib qayta yasaladi,
shuning uchun ularni yuborish shart emas.

```bash
unzip -l shorts-with-chains-and-wool-pullover.zip   # ro'yxat
# keyin faqat model faylini Drive'ga yuklang
```

## ZIP qanday qayta ishlanadi

`tools/glb-yasa.py` — uch xil manbani biladi:

```bash
# 1. Sketchfab glTF (scene.gltf + scene.bin + textures/) → GLB
python3 tools/glb-yasa.py

# 2. FBX → GLB  (tekstura ixtiyoriy; UV bo'lmasa tashlanadi)
python3 tools/glb-yasa.py fbx model.fbx tekstura.png public/models/nom.glb
```

Nima qilinadi:

* **glTF**: 9 ta ortiqcha `TEXCOORD` to'plami → faqat `TEXCOORD_0`;
  normal/specular map tashlanadi; `KHR_materials_specular` tozalanadi
  (o'chirilgan teksturaga ishora qilib `GLTFLoader` ni yiqitardi);
  baseColor 512px JPEG.
* **FBX**: 64-bitli ofset parseri (v7500+), `~i` poligon kodlash,
  `uint32` → `uint16` indekslar, pozitsiya bo'yicha deduplikatsiya,
  normallar yuzalardan hisoblanadi.

Har accessor uchun **alohida bufferView** yasaladi. Bu muhim: asl faylda
bir nechta accessor bitta bufferView ni bo'lishadi va `byteStride`
ishlatiladi. BufferView ni bir marta nusxalab, keyingi accessorlarni ustiga
yozsangiz — indekslar buziladi (409 o'rniga 3 239 235 649) va model
"blob" bo'lib ko'rinadi.

## Ilovaga ulash

1. GLB ni `public/models/` ga qo'ying.
2. `src/studio/lib/glb.ts` da `GLB_MODELLAR` ga yozing:

```ts
export const GLB_MODELLAR: Partial<Record<GarmentType, string>> = {
  v_neck_sweater: "/models/v_neck_sweater.glb",
  puffer_jacket: "/models/puffer_jacket.glb",
  shorts_chain: "/models/shorts_chain.glb",   // ← yangi
};
```

3. Balandlikni bering (`glbBalandlik`) — model shu balandlikka masshtablanadi.

Model bo'lmasa ilova avtomatik chizilgan andoza yoki procedural zaxiraga
o'tadi — sahna hech qachon bo'sh qolmaydi.

## Tekshirish

```bash
npm run test:glb     # 16 ta tekshiruv
npm run check        # to'liq zanjir
```

Testlar GLB **faylining o'zini** o'qiydi: konteyner, geometriya, tekstura,
indekslar yaroqliligi (buzilgan modelni ushlaydi), proporsiya, hajm.

Render bilan ko'z bilan tekshirish uchun `.tmp-models/render.py` dan
foydalanish mumkin — u software rasterizator bilan GLB ni PNG ga chiqaradi.
