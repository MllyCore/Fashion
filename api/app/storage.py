"""
ATELIER.OS API — Fayl saqlash
=============================
Har bir ish STORAGE_DIR/jobs/{id}/ papkasida saqlanadi:
  manifest.json — ish varaqasi + fayllar ro'yxati
  {fayllar}     — preview · cut · source · thumbnail
"""

import json
import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path

from .models import Job, JobFile, JobSheet

MAX_FILE_MB = int(os.environ.get("MAX_FILE_MB", "50"))


def storage_papkasi() -> Path:
    return Path(os.environ.get("STORAGE_DIR", str(Path(__file__).resolve().parent.parent / "storage")))


def ishlar_papkasi() -> Path:
    return storage_papkasi() / "jobs"


def ish_papkasi(job_id: str) -> Path:
    return ishlar_papkasi() / job_id


def xavfsiz_nomi(nomi: str) -> str:
    """Fayl nomini sanitizatsiya qilish (path traversal himoyasi)."""
    toza = re.sub(r"[^\w.\-]+", "-", Path(nomi).name)
    return toza.strip(".-") or "file"


def yangi_id() -> str:
    return uuid.uuid4().hex[:12]


def hozirgi_vaqt() -> str:
    return datetime.now(timezone.utc).isoformat()


def manifest_yoz(job_id: str, manifest: dict) -> None:
    papka = ish_papkasi(job_id)
    papka.mkdir(parents=True, exist_ok=True)
    (papka / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def manifest_oqi(job_id: str) -> dict | None:
    fayl = ish_papkasi(job_id) / "manifest.json"
    if not fayl.is_file():
        return None
    return json.loads(fayl.read_text(encoding="utf-8"))


def ishlar_royxati() -> list[dict]:
    p = ishlar_papkasi()
    if not p.is_dir():
        return []
    natija = []
    for papka in sorted(p.iterdir()):
        m = manifest_oqi(papka.name)
        if m:
            natija.append(m)
    natija.sort(key=lambda m: m.get("qabul", ""), reverse=True)
    return natija


def ish_saqla(
    sheet: JobSheet,
    fayllar: list[tuple[str, str, bytes]],
    ogohlantirish: list[str],
    designer_id: str = "",
) -> dict:
    """(nom, tur, baytlar) ro'yxatini disklarga yozadi, manifest qaytaradi."""
    job_id = yangi_id()
    papka = ish_papkasi(job_id)
    papka.mkdir(parents=True, exist_ok=True)

    fayl_meta: list[dict] = []
    for nom, tur, baytlar in fayllar:
        xavfsiz = xavfsiz_nomi(nom)
        (papka / xavfsiz).write_bytes(baytlar)
        fayl_meta.append({"nom": xavfsiz, "tur": tur, "hajm": len(baytlar)})

    manifest = {
        "id": job_id,
        "designCode": sheet.designCode,
        "name": sheet.name,
        "version": sheet.version,
        "designer": sheet.designer,
        "designerId": designer_id,
        "garmentType": sheet.garmentType,
        "sizes": sheet.sizes,
        "fabric": sheet.fabric.model_dump(),
        "consumption": sheet.consumption.model_dump(),
        "marker": sheet.marker.model_dump(),
        "notes": sheet.notes,
        "files": fayl_meta,
        "qabul": hozirgi_vaqt(),
        "holat": "yangi",
        "ogohlantirish": ogohlantirish,
    }
    manifest_yoz(job_id, manifest)
    return manifest


# ═══════════ Bulut loyihalar ═══════════

def loyihalar_papkasi() -> Path:
    return storage_papkasi() / "projects"


def loyiha_fayli(job_id: str) -> Path:
    return loyihalar_papkasi() / f"{xavfsiz_nomi(job_id)}.json"


def loyiha_yoz(data: dict) -> str:
    """Loyihani disklarga yozadi, id qaytaradi."""
    job_id = yangi_id()
    p = loyihalar_papkasi()
    p.mkdir(parents=True, exist_ok=True)
    loyiha_fayli(job_id).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return job_id


def loyiha_ochi(job_id: str) -> dict | None:
    f = loyiha_fayli(job_id)
    if not f.is_file():
        return None
    return json.loads(f.read_text(encoding="utf-8"))


def loyihalar_royxati() -> list[dict]:
    p = loyihalar_papkasi()
    if not p.is_dir():
        return []
    natija = []
    for f in p.glob("*.json"):
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
            natija.append({k: d.get(k, v) for k, v in {
                "id": f.stem, "nom": "", "kiyimTuri": "", "matoRangNomi": "", "matoRangHex": "#000000",
                "jami": 0, "bo_laklarSoni": 0, "yaratilgan": 0, "designerId": "",
            }.items()})
        except (json.JSONDecodeError, OSError):
            continue
    natija.sort(key=lambda d: d.get("yaratilgan", 0), reverse=True)
    return natija
