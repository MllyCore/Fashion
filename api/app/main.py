"""
ATELIER.OS API — Ish (job) qabul qilish
=======================================
Dizayn tomoni tizimi ish varaqasi (job sheet) va fayllarni
shu manzilga POST qiladi — ish Workspace da ko'rinadi.

Majburiy fayllar (ikkalasi ham shart!):
  · PREVIEW — PDF (yoki SVG) — ishchilar tekshiradigan yakuniy ko'rinish
  · CUT     — DXF — aniq o'lchamdagi kesish fayli (har marker uchun bitta)
Ixtiyoriy: source (.cdr/.ai/.eps/.psd), thumbnail (.png), qo'shimcha cut (.plt)

Muhit o'zgaruvchilari:
  API_KEYS      — kalitlar (vergul bilan); bo'sh = dev rejim
  CORS_ORIGINS  — ruxsat etilgan domenlar (vergul bilan)
  STORAGE_DIR   — saqlash papkasi (default: api/storage)
  MAX_FILE_MB   — fayl uchun maksimum (default: 50)
"""

import json
import os
from pathlib import Path

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .auth import talab_qilinadigan_api_key
from .models import JobFile, JobResponse, JobSheet, LoyihaInput
from .storage import (
    MAX_FILE_MB,
    ish_papkasi,
    ish_saqla,
    ishlar_royxati,
    loyiha_ochi,
    loyiha_yoz,
    loyihalar_royxati,
    manifest_oqi,
    xavfsiz_nomi,
)

app = FastAPI(
    title="ATELIER.OS API",
    version="1.0.0",
    description=(
        "ATELIER.OS — ish (job) qabul qilish. Dizayn tizimi ish varaqasi va "
        "fayllarni yuboradi, ish Workspace'da ko'rinadi."
    ),
)

# CORS — frontend domenlaridan so'rovlarga ruxsat
_cors = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

RUXSAT_ETILGAN = {
    "preview": {".pdf", ".svg", ".png"},
    "cut": {".dxf", ".plt"},
    "source": {".cdr", ".ai", ".eps", ".psd"},
    "thumbnail": {".png"},
    "job": {".json"},
}

MEDIA_TUR = {
    ".pdf": "application/pdf",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".dxf": "application/dxf",
    ".plt": "application/vnd.hp-HPGL",
    ".json": "application/json",
    ".eps": "application/postscript",
    ".ai": "application/pdf",
    ".psd": "image/vnd.adobe.photoshop",
    ".cdr": "application/octet-stream",
}


@app.get("/health")
async def health() -> dict:
    return {"status": "ok", "service": "atelier-os-api"}


async def _oqi(upload: UploadFile, tur: str) -> tuple[str, bytes]:
    """Faylni o'qish + kengaytma/hajm tekshiruvi."""
    nom = xavfsiz_nomi(upload.filename or f"{tur}.bin")
    kengaytma = Path(nom).suffix.lower()
    if kengaytma not in RUXSAT_ETILGAN[tur]:
        izoh = kengaytma or "yo'q"
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"'{tur}' fayl uchun ruxsat etilmagan kengaytma: {izoh} "
                   f"(ruxsat etilgan: {sorted(RUXSAT_ETILGAN[tur])})",
        )
    baytlar = await upload.read()
    if len(baytlar) > MAX_FILE_MB * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"'{nom}' juda katta ({len(baytlar)} bayt) — maksimum {MAX_FILE_MB} MB",
        )
    if not baytlar:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"'{nom}' fayli bo'sh",
        )
    return nom, baytlar


@app.post("/api/v1/jobs", response_model=JobResponse, status_code=status.HTTP_201_CREATED)
async def ish_qabul(
    job: UploadFile = File(..., description="Ish varaqasi — job.json (JSON)"),
    preview: UploadFile = File(..., description="Preview — PDF (yoki SVG) — MAJBURIY"),
    cut: list[UploadFile] = File(..., description="Cut — DXF — MAJBURIY (har marker uchun bitta)"),
    source: UploadFile | None = File(None, description="Manba — .cdr/.ai/.eps/.psd (ixtiyoriy)"),
    thumbnail: UploadFile | None = File(None, description="PNG miniatyura (ixtiyoriy)"),
    x_designer_id: str = Header(default="", alias="X-Designer-Id",
                                description="Dizayner ID kartasi raqami (ixtiyoriy, studio yuboradi)"),
    _: str = Depends(talab_qilinadigan_api_key),
) -> JSONResponse:
    """
    Ish varaqasi va fayllarni qabul qilish.

    **Preview va cut — ikkalasi ham majburiy.** Preview ishchilar
    tekshiradigan hujjat; cut — plotter kesadigan fayl. Chizimdan
    (PDF) cut faylni generatsiya qilib bo'lmaydi.
    """
    ogohlantirish: list[str] = []

    # 1. Ish varaqasi
    nom_job, bayt_job = await _oqi(job, "job")
    try:
        sheet = JobSheet.model_validate(json.loads(bayt_job.decode("utf-8")))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Ish varaqasi (job sheet) yaroqsiz: {e}",
        )

    # 2. Majburiy fayllar
    nom_preview, bayt_preview = await _oqi(preview, "preview")

    cut_fayllar: list[tuple[str, bytes]] = []
    for c in cut:
        nom_cut, bayt_cut = await _oqi(c, "cut")
        cut_fayllar.append((nom_cut, bayt_cut))
    if not cut_fayllar:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Cut fayl MAJBURIY — kamida bitta DXF yuboring (har marker uchun bitta)",
        )

    # 3. Ixtiyoriy fayllar
    qolgan: list[tuple[str, str, bytes]] = []
    if source is not None:
        nom_src, bayt_src = await _oqi(source, "source")
        qolgan.append((nom_src, "source", bayt_src))
    if thumbnail is not None:
        nom_th, bayt_th = await _oqi(thumbnail, "thumbnail")
        qolgan.append((nom_th, "thumbnail", bayt_th))

    # 4. Fayl nomlari ish varaqasidagi `files` bilan mosligini tekshirish
    if sheet.files.preview != nom_preview:
        ogohlantirish.append(
            f"files.preview='{sheet.files.preview}' yuborilgan fayl nomi bilan mos emas ('{nom_preview}')"
        )
    cut_nomlari = [n for n, _ in cut_fayllar]
    if sheet.files.cut not in cut_nomlari:
        ogohlantirish.append(
            f"files.cut='{sheet.files.cut}' yuborilgan cut fayllar orasida yo'q ({cut_nomlari})"
        )
    if sheet.files.source and source is None:
        ogohlantirish.append(f"files.source='{sheet.files.source}' ko'rsatilgan, lekin fayl yuborilmagan")
    if source is not None and not sheet.files.source:
        ogohlantirish.append("Manba fayl yuborildi, lekin ish varaqasida files.source bo'sh")

    # 4b. Ishlab chiqarish normasi (AI qabul tahlili)
    if sheet.consumption.wastePercent >= 8:
        ogohlantirish.append(
            f"Chiqindi {sheet.consumption.wastePercent}% — norma (8%) dan yuqori"
        )
    if sum(sheet.sizes.values()) == 0:
        ogohlantirish.append("Razmerlar bo'yicha dona soni kiritilmagan (hammasi 0)")
    if sheet.garmentType not in ("tshirt", "shirt", "jacket"):
        ogohlantirish.append(f"garmentType='{sheet.garmentType}' standart ro'yxatda yo'q (tshirt|shirt|jacket)")

    # 5. Saqlash
    fayllar: list[tuple[str, str, bytes]] = [
        (nom_job, "job", bayt_job),
        (nom_preview, "preview", bayt_preview),
    ]
    for n, b in cut_fayllar:
        fayllar.append((n, "cut", b))
    fayllar.extend(qolgan)

    manifest = ish_saqla(sheet, fayllar, ogohlantirish, designer_id=x_designer_id)

    javob = {
        "id": manifest["id"],
        "holat": "yangi",
        "qabul": manifest["qabul"],
        "files": manifest["files"],
        "ogohlantirish": ogohlantirish,
    }
    return JSONResponse(status_code=status.HTTP_201_CREATED, content=javob)


@app.get("/api/v1/jobs")
async def ishlar_royxati_api(_: str = Depends(talab_qilinadigan_api_key)) -> list[dict]:
    """Barcha ishlar (Workspace ro'yxati)."""
    return ishlar_royxati()


@app.get("/api/v1/jobs/{job_id}")
async def ish_tafsilot(job_id: str, _: str = Depends(talab_qilinadigan_api_key)) -> dict:
    """Bitta ish tafsiloti."""
    m = manifest_oqi(job_id)
    if not m:
        raise HTTPException(status_code=404, detail="Ish topilmadi")
    return m


@app.get("/api/v1/jobs/{job_id}/files/{nom}")
async def ish_fayli(
    job_id: str, nom: str, _: str = Depends(talab_qilinadigan_api_key)
) -> FileResponse:
    """Ish faylini yuklab olish."""
    m = manifest_oqi(job_id)
    if not m:
        raise HTTPException(status_code=404, detail="Ish topilmadi")
    xavfsiz = xavfsiz_nomi(nom)
    fayl = ish_papkasi(job_id) / xavfsiz
    if not fayl.is_file():
        raise HTTPException(status_code=404, detail="Fayl topilmadi")
    return FileResponse(
        fayl,
        media_type=MEDIA_TUR.get(fayl.suffix.lower(), "application/octet-stream"),
        filename=xavfsiz,
    )


# ═══════════ Bulut loyihalar ═══════════

@app.get("/api/v1/projects")
async def loyihalar_royxati_api(_: str = Depends(talab_qilinadigan_api_key)) -> list[dict]:
    """Bulutdagi loyihalar ro'yxati (meta) — Bosh sahifa uchun."""
    return loyihalar_royxati()


@app.post("/api/v1/projects", status_code=status.HTTP_201_CREATED)
async def loyiha_saqla(
    loyiha: LoyihaInput,
    x_designer_id: str = Header(default="", alias="X-Designer-Id"),
    _: str = Depends(talab_qilinadigan_api_key),
) -> dict:
    """Loyihani bulutga saqlash (to'liq JSON bilan)."""
    data = loyiha.model_dump()
    data["designerId"] = x_designer_id
    if not data.get("yaratilgan"):
        import time
        data["yaratilgan"] = int(time.time() * 1000)
    job_id = loyiha_yoz(data)
    return {"id": job_id, "holat": "saqlandi"}


@app.get("/api/v1/projects/{loyiha_id}")
async def loyiha_tafsilot(loyiha_id: str, _: str = Depends(talab_qilinadigan_api_key)) -> dict:
    """To'liq loyiha (ochish uchun)."""
    d = loyiha_ochi(loyiha_id)
    if not d:
        raise HTTPException(status_code=404, detail="Loyiha topilmadi")
    d["id"] = loyiha_id
    return d
