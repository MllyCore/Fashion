#!/usr/bin/env python3
"""
ATELIER.OS — prezentatsiya generatori (PPTX)
============================================
public/presentatsiya.html bilan bir xil mazmun.
Ishga tushirish:  python tools/presentatsiya-yasa.py
Natija:          prezentatsiya/ATELIER.OS-Skill-Space.pptx
"""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Inches, Pt

BG = RGBColor(0x0F, 0x1C, 0x22)
INK = RGBColor(0xEE, 0xF4, 0xF6)
MUTE = RGBColor(0x9D, 0xB4, 0xBD)
ACCENT = RGBColor(0x7F, 0xE3, 0xF2)
GOLD = RGBColor(0xF0, 0xB4, 0x29)

SLAYDLAR = [
    ("ATELIER.OS", "Lekalo topshirish darvozasi", [
        "Skill Space · Мода × IT × ИИ · 2026",
        "Dizayner lekaloni chizadi — bir tugmada ishlab chiqarishga tayyor paket:",
        "preview (PDF) + cut (DXF, aniq mm) + ish varaqasi (JSON)",
        "AI sifatni tekshiradi, sex tasdiqlaydi — hammasi o'zimizda, xavfsiz",
    ]),
    ("Muammo", "Dizayn topshirishda tartibsizlik", [
        "Konstruktor fayllarni qo'lda yig'adi: PNG, Excelda vedomost…",
        "Texnolog PDF'dan kesolmaydi — plotter ANIQ geometriya talab qiladi",
        "Yetishmagan fayl = to'xtagan sex · noto'g'ri sarf = mato chiqindisi (norma 8%)",
        "Kimni qutqaradi: konstrukterni (topshirish) · texnologni (qabul) · sexni (kesish) — har kuni",
    ]),
    ("Yechim", "Bir tugma — tayyor ish", [
        "Studio (lekalo · 3D · mato) → Ish paketi → AI tahlil → Factory Ops (tasdiq · plotter)",
        "1. Preview (majburiy) — tech-pack PDF, ishchilar aynan shuni tekshiradi",
        "2. Cut (majburiy) — DXF R12, aniq mm, notch + chok (CUT/SEAM/NOTCH/TEXT)",
        "3. Ish varaqasi (majburiy) — JSON shartnomasi, ID karta muhri bilan",
    ]),
    ("Jonli demo · 60 soniya", "Shu yerda, shu zahoti", [
        "0–5s · Studio ochiq — tayyor ko'ylak lekalo to'plami",
        "5–20s · «Pechatga yuborish» → AI tahlil paneli (ball, topilmalar)",
        "20–35s · «ID karta bilan yuborish» → Factory Ops: holat: yangi",
        "35–50s · Workspace — preview ✓ cut ✓, tasdiqlash darvozasi",
        "50–60s · cut'siz yuboramiz → 422 RAD — «PDF'dan kesib bo'lmaydi»",
    ]),
    ("Cut fayl", "Plotter eydigan aniq geometriya", [
        "DXF R12 qatlamlari: CUT (kontur) · SEAM (chok) · NOTCH · TEXT",
        "Bezier → zich polyline, mm aniqlikda · HPGL/PLT ham chiqadi",
        "Marker joylashtirish optimizatori (bottom-left) — Excel/Canva qilmaydi",
        "designCode + version — idempotent qabul (dublikat yaratilmaydi)",
    ]),
    ("AI — nima qiladi", "To'rtta AI ishi — ma'lumot chiqmaydi", [
        "Lekalo Yordamchisi: «chok paylayini 12 mm qil» — tabiiy tilda buyruq",
        "Varaqa tekshiruvi: eslatmadagi 10 mm ↔ bo'lakdagi 8 mm — xatoni topadi",
        "ML bashorat: geometriyadan sarf, chiqindi, tannarx — shaffof",
        "Sifat tahlili + marker optimizatori — ish tayyorligi balli 0–100",
        "KOD DARAJASIDA QULF: tashqi AI RAD — model faqat lokal/ichki tarmoqda",
    ]),
    ("Xavfsizlik", "Ma'lumot bizda qoladi", [
        "API kaliti faqat server proxy'da — brauzerda ko'rinmaydi",
        "ID karta muhri — har bir ish kim tomonidan yuborilgani aniq",
        "Audit jurnali — AI so'rovlari, qabullar, yuborishlar qayd etiladi",
        "Origin allowlist · SSRF himoyasi · HTTPS/HSTS · 50 MB/fayl limiti",
    ]),
    ("Ikkala tasma", "Fashion ↔ IT/AI dalillar", [
        "Real muammo: API cut'siz ishni RAD ETADI (422) — shu o'zi dalil",
        "Foydalanuvchi: «Kim birinchi bosadi» paneli — konstruktor → texnolog",
        "Jarayon: Lekalo → O'lchov → Ishlab chiqarish — kundalik oqim",
        "Chinakam AI/IT: CAD yadrosi + marker + ML + AI yordamchi",
        "Tech zarurligi: texnikasiz bu ish qo'lda — biz avtomatlashtirdik",
    ]),
    ("Raqamlar", "Ishonch uchun", [
        "230+ avtomatik test (11 to'plam) — har pushda",
        "56 AI testi — shundan 8 tasi xavfsizlik qulfi",
        "0 tashqi AI so'rovi — kodda qulflangan",
        "6 format: PDF · SVG · DXF · HPGL · PSD · AI",
        "Chiqindi normasi 8% — avtomatik nazorat",
    ]),
    ("Keyingi qadamlar", "Yo'l xaritasi", [
        "Plotter bridge — cut faylni avtomatik yuborish",
        "RAG o'qituvchi (Akademiya) · qog'oz lekalo → DXF (vision)",
        "Maqsad: topshirish 10 daqiqa → 1 daqiqa, chiqindi doimo norma ichida",
        "Rahmat! Savollar? · osatelier.vercel.app",
    ]),
]


def qur():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    bo_sh = prs.slide_layouts[6]  # to'liq bo'sh

    for sarlavha, kichik, qatorlar in SLAYDLAR:
        s = prs.slides.add_slide(bo_sh)
        s.background.fill.solid()
        s.background.fill.fore_color.rgb = BG

        # Sarlavha
        quti = s.shapes.add_textbox(Inches(0.7), Inches(0.6), Inches(12), Inches(1.2))
        p = quti.text_frame.paragraphs[0]
        p.text = sarlavha
        p.font.size = Pt(44)
        p.font.bold = True
        p.font.color.rgb = INK

        # Kichik sarlavha
        quti2 = s.shapes.add_textbox(Inches(0.7), Inches(1.6), Inches(12), Inches(0.8))
        p2 = quti2.text_frame.paragraphs[0]
        p2.text = kichik
        p2.font.size = Pt(26)
        p2.font.color.rgb = GOLD

        # Matn
        quti3 = s.shapes.add_textbox(Inches(0.7), Inches(2.6), Inches(12), Inches(4.4))
        tf = quti3.text_frame
        tf.word_wrap = True
        for i, qator in enumerate(qatorlar):
            par = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            par.text = "•  " + qator
            par.font.size = Pt(18)
            par.font.color.rgb = MUTE if i else INK
            par.space_after = Pt(10)

    chiqish = Path(__file__).resolve().parent.parent / "prezentatsiya"
    chiqish.mkdir(exist_ok=True)
    fayl = chiqish / "ATELIER.OS-Skill-Space.pptx"
    prs.save(fayl)
    print(f"Tayyor: {fayl} ({len(SLAYDLAR)} slayd)")


if __name__ == "__main__":
    qur()
