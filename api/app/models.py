"""
ATELIER.OS API — Modellar
=========================
Ish varaqasi (job sheet) tuzilmasi AYNAN shartnomadagi kabi.
Manba: docs/DESIGN_SIDE_HANDOFF.md
"""

from typing import Literal

from pydantic import BaseModel, Field


class Fabric(BaseModel):
    type: str = Field(description="Mato turi, masalan 'Oxford cotton'")
    colorName: str = Field(description="Rang nomi, masalan 'White'")
    colorHex: str = Field(pattern=r"^#[0-9a-fA-F]{6}$", description="Rang hex")
    widthCm: float = Field(gt=0, description="Mato eni (sm)")


class Consumption(BaseModel):
    metersPerUnit: float = Field(ge=0, description="Sarfiyat (m/dona)")
    wastePercent: float = Field(ge=0, le=100, description="Chiqindi (%)")


class Marker(BaseModel):
    ratio: str = Field(description="Razmerlar nisbati, masalan '1:2:3:1:1'")
    lengthMeters: float = Field(gt=0, description="Marker uzunligi (m)")


class JobFiles(BaseModel):
    preview: str = Field(description="Preview fayl nomi (majburiy)")
    cut: str = Field(description="Cut fayl nomi (majburiy)")
    source: str = Field(description="Manba fayl nomi (ixtiyoriy, bo'sh bo'lishi mumkin)")


class JobSheet(BaseModel):
    """Ish varaqasi — aynan shartnoma tuzilmasi."""

    designCode: str = Field(min_length=1, description="Dizayn kodi, masalan 'TX-2501'")
    name: str = Field(min_length=1, description="Dizayn nomi")
    version: int = Field(ge=1, description="Versiya raqami")
    designer: str = Field(description="Dizayner ismi")
    garmentType: str = Field(description="Kiyim turi: tshirt | shirt | jacket")
    sizes: dict[str, int] = Field(description="Razmerlar bo'yicha dona soni")
    fabric: Fabric
    consumption: Consumption
    marker: Marker
    notes: str = Field(default="", description="Eslatmalar")
    files: JobFiles


class JobFile(BaseModel):
    nom: str
    tur: Literal["job", "preview", "cut", "source", "thumbnail"]
    hajm: int = Field(description="Baytlar")


class Job(BaseModel):
    """Qabul qilingan ish."""

    id: str
    designCode: str
    name: str
    version: int
    designer: str
    garmentType: str
    sizes: dict[str, int]
    fabric: Fabric
    consumption: Consumption
    marker: Marker
    notes: str
    files: list[JobFile]
    qabul: str = Field(description="Qabul vaqti (ISO 8601)")
    holat: Literal["yangi", "korildi", "qabul", "rad"] = "yangi"
    ogohlantirish: list[str] = Field(default_factory=list)


class JobResponse(BaseModel):
    """POST /api/v1/jobs javobi."""

    id: str
    holat: Literal["yangi"] = "yangi"
    qabul: str
    files: list[JobFile]
    ogohlantirish: list[str] = Field(default_factory=list)


# ═══════════ Bulut loyihalar ═══════════

class LoyihaInput(BaseModel):
    """Bulutga saqlanadigan loyiha."""

    nom: str = Field(min_length=1)
    kiyimTuri: str
    matoRangNomi: str
    matoRangHex: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    jami: int = Field(ge=0)
    bo_laklarSoni: int = Field(ge=0)
    yaratilgan: int = Field(default=0, description="Unix timestamp (ms)")
    malumot: dict = Field(default_factory=dict, description="To'liq loyiha JSON (bo'laklar, o'lchamlar)")


class LoyihaMeta(BaseModel):
    id: str
    nom: str
    kiyimTuri: str
    matoRangNomi: str
    matoRangHex: str
    jami: int
    bo_laklarSoni: int
    yaratilgan: int
    designerId: str = ""


class Loyiha(LoyihaMeta):
    malumot: dict = Field(default_factory=dict)
