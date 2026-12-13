"""
ATELIER.OS API — Testlar
========================
POST /api/v1/jobs qabul qilish, majburiy fayllar validatsiyasi,
API key autentifikatsiyasi, ro'yxat va yuklab olish.

Ishga tushirish:
    cd api && python -m pytest tests/ -v
"""

import io
import json

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("STORAGE_DIR", str(tmp_path))
    monkeypatch.setenv("API_KEYS", "test-key-123")
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    from app.main import app

    return TestClient(app)


def job_sheet_bytes(**ozgarish) -> bytes:
    varaq = {
        "designCode": "TX-2501",
        "name": "Oxford shirt",
        "version": 3,
        "designer": "Dilnoza",
        "garmentType": "shirt",
        "sizes": {"XS": 0, "S": 40, "M": 80, "L": 90, "XL": 50, "XXL": 20},
        "fabric": {"type": "Oxford cotton", "colorName": "White", "colorHex": "#f1f5f9", "widthCm": 150},
        "consumption": {"metersPerUnit": 1.85, "wastePercent": 7.4},
        "marker": {"ratio": "1:2:3:1:1", "lengthMeters": 12.4},
        "notes": "Seam allowance 10 mm; notches on armhole.",
        "files": {"preview": "design.pdf", "cut": "marker.dxf", "source": ""},
    }
    varaq.update(ozgarish)
    return json.dumps(varaq).encode("utf-8")


HEADERS = {"X-API-Key": "test-key-123"}


def job_qismi():
    return ("job", ("job.json", io.BytesIO(job_sheet_bytes()), "application/json"))


def preview_qismi():
    return ("preview", ("design.pdf", io.BytesIO(b"%PDF-1.7 fake preview"), "application/pdf"))


def cut_qismi():
    return ("cut", ("marker.dxf", io.BytesIO(b"0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF\n"), "application/dxf"))


def toliq_sorov(qoshimcha=None, tashlab=()):
    asosiy = [q for q in [job_qismi(), preview_qismi(), cut_qismi()] if q[0] not in tashlab]
    asosiy.extend(qoshimcha or [])
    return asosiy


def test_health(client):
    javob = client.get("/health")
    assert javob.status_code == 200
    assert javob.json() == {"status": "ok", "service": "atelier-os-api"}


def test_api_keysiz_rad(client):
    javob = client.post("/api/v1/jobs", files=toliq_sorov())
    assert javob.status_code == 401
    assert "API" in javob.json()["detail"] or "authenticated" in javob.json()["detail"]


def test_api_kalit_bilan_qabul(client):
    javob = client.post("/api/v1/jobs", files=toliq_sorov(), headers=HEADERS)
    assert javob.status_code == 201, javob.text
    malumot = javob.json()
    assert malumot["holat"] == "yangi"
    assert malumot["id"]
    nomlar = [f["nom"] for f in malumot["files"]]
    assert "job.json" in nomlar
    assert "design.pdf" in nomlar
    assert "marker.dxf" in nomlar


def test_cut_majburiy(client):
    javob = client.post("/api/v1/jobs", files=toliq_sorov(tashlab=("cut",)), headers=HEADERS)
    assert javob.status_code == 422


def test_preview_majburiy(client):
    javob = client.post("/api/v1/jobs", files=toliq_sorov(tashlab=("preview",)), headers=HEADERS)
    assert javob.status_code == 422


def test_bir_nechta_cut_marker(client):
    """Har bir marker uchun alohida cut fayl."""
    qoshimcha = [
        ("cut", ("marker-1.dxf", io.BytesIO(b"DXF1"), "application/dxf")),
        ("cut", ("marker-2.dxf", io.BytesIO(b"DXF2"), "application/dxf")),
        ("job", ("job.json", io.BytesIO(job_sheet_bytes(
            files={"preview": "design.pdf", "cut": "marker-1.dxf", "source": ""})), "application/json")),
    ]
    javob = client.post("/api/v1/jobs", files=toliq_sorov(qoshimcha, tashlab=("cut", "job")), headers=HEADERS)
    assert javob.status_code == 201, javob.text
    nomlar = [f["nom"] for f in javob.json()["files"]]
    assert "marker-1.dxf" in nomlar and "marker-2.dxf" in nomlar


def test_notogri_kengaytma_rad(client):
    qoshimcha = [("preview", ("design.exe", io.BytesIO(b"MZ"), "application/octet-stream"))]
    javob = client.post("/api/v1/jobs", files=toliq_sorov(qoshimcha, tashlab=("preview",)), headers=HEADERS)
    assert javob.status_code == 422


def test_job_sheet_yaroqsiz(client):
    qoshimcha = [("job", ("job.json", io.BytesIO(b"{not json"), "application/json"))]
    javob = client.post("/api/v1/jobs", files=toliq_sorov(qoshimcha, tashlab=("job",)), headers=HEADERS)
    assert javob.status_code == 422


def test_nom_mos_emas_ogohlantirish(client):
    javob = client.post("/api/v1/jobs", files=toliq_sorov(), headers=HEADERS)
    assert javob.status_code == 201
    # files.cut='marker.dxf' yuborilgan fayl bilan mos — ogohlantirish bo'lmasligi kerak
    assert javob.json()["ogohlantirish"] == []


def test_royxat_va_tafsilot(client):
    javob = client.post("/api/v1/jobs", files=toliq_sorov(), headers=HEADERS)
    job_id = javob.json()["id"]

    royxat = client.get("/api/v1/jobs", headers=HEADERS)
    assert royxat.status_code == 200
    assert any(j["id"] == job_id for j in royxat.json())

    tafsilot = client.get(f"/api/v1/jobs/{job_id}", headers=HEADERS)
    assert tafsilot.status_code == 200
    assert tafsilot.json()["designCode"] == "TX-2501"


def test_dizayner_id_karta(client):
    """Studio yuboradi: X-Designer-Id manifestga muhrlanadi."""
    javob = client.post("/api/v1/jobs", files=toliq_sorov(), headers={**HEADERS, "X-Designer-Id": "ATL-DES-TEST"})
    assert javob.status_code == 201, javob.text
    job_id = javob.json()["id"]
    tafsilot = client.get(f"/api/v1/jobs/{job_id}", headers=HEADERS).json()
    assert tafsilot["designerId"] == "ATL-DES-TEST"
    # ID kartasiz ham ishlaydi (tashqi dizayn tizimi uchun)
    javob2 = client.post("/api/v1/jobs", files=toliq_sorov(), headers=HEADERS)
    assert javob2.status_code == 201
    tafsilot2 = client.get(f"/api/v1/jobs/{javob2.json()['id']}", headers=HEADERS).json()
    assert tafsilot2["designerId"] == ""


def test_bulut_loyiha_saqlash_va_ochish(client):
    """Bulut loyihalari: saqlash → ro'yxat → ochish."""
    loyiha = {
        "nom": "Ko'ylak · TX-2501",
        "kiyimTuri": "shirt",
        "matoRangNomi": "Ecru",
        "matoRangHex": "#e8e0d2",
        "jami": 280,
        "bo_laklarSoni": 7,
        "malumot": {"versiya": 1, "bo_laklar": [{"id": "front", "nom": "OLD PANEL"}]},
    }
    javob = client.post("/api/v1/projects", json=loyiha, headers={**HEADERS, "X-Designer-Id": "ATL-DES-1"})
    assert javob.status_code == 201, javob.text
    job_id = javob.json()["id"]

    royxat = client.get("/api/v1/projects", headers=HEADERS).json()
    topilgan = [p for p in royxat if p["id"] == job_id]
    assert topilgan and topilgan[0]["nom"] == "Ko'ylak · TX-2501"
    assert topilgan[0]["designerId"] == "ATL-DES-1"

    tafsilot = client.get(f"/api/v1/projects/{job_id}", headers=HEADERS).json()
    assert tafsilot["malumot"]["versiya"] == 1
    assert tafsilot["jami"] == 280


def test_bulut_loyiha_keysiz(client):
    javob = client.post("/api/v1/projects", json={"nom": "x", "kiyimTuri": "shirt", "matoRangNomi": "w",
                                                  "matoRangHex": "#ffffff", "jami": 1, "bo_laklarSoni": 1})
    assert javob.status_code == 401


def test_fayl_yuklab_olish(client):
    javob = client.post("/api/v1/jobs", files=toliq_sorov(), headers=HEADERS)
    job_id = javob.json()["id"]

    fayl = client.get(f"/api/v1/jobs/{job_id}/files/marker.dxf", headers=HEADERS)
    assert fayl.status_code == 200
    assert b"SECTION" in fayl.content

    yoq = client.get(f"/api/v1/jobs/{job_id}/files/yoq.dxf", headers=HEADERS)
    assert yoq.status_code == 404
