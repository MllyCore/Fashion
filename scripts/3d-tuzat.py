#!/usr/bin/env python3
"""
ATELIER.OS — 3D qulash/freeze tuzatish skripti
==============================================

Muammo
------
`three@0.187` da `Object3D.position / rotation / scale / quaternion / up`
`writable:false, set:false` data-property. Shuning uchun quyidagi naqsh
sahna yuklanishida TypeError tashlaydi:

    Object.assign(light, { position: new THREE.Vector3(...) });

Natijada ErrorBoundary ishga tushadi -> "3D Studiya yuklanmadi".

Bu skript ikki qatlamli himoya o'rnatadi:

  1. MANBA  — `Object.assign(x, { position|rotation|scale ... })` naqshini
              `.position.set(...)` / `.copy(...)` ga aylantiradi.
  2. RUNTIME — `src/app/three-himoya.ts` mavjudligini ta'minlaydi va
              `main.tsx` da React dan OLDIN import qilinishini kafolatlaydi.

Dizayn tamoyillari
------------------
* STRUKTURAGA BOG'LIQ EMAS — aniq fayl yo'llari yoki import qatorlariga
  anchor qo'yilmaydi. `src/**` bo'ylab skan qilinadi, entry nuqta
  `index.html` orqali topiladi.
* IDEMPOTENT — qayta ishga tushirilsa hech narsani buzmaydi.
* XAVFSIZ — tuzatib bo'lmaydigan holatda faylni tegmaydi, ogohlantiradi.
* HISOBOT — nima o'zgargani aniq ko'rsatiladi.

Ishlatish
---------
    git reset --hard origin/main
    python3 scripts/3d-tuzat.py          # tuzatish
    python3 scripts/3d-tuzat.py --check  # faqat tekshirish (CI uchun)
    python3 scripts/3d-tuzat.py --verbose

Chiqish kodi: 0 = toza, 1 = tuzatish kerak (--check) yoki xato.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

# ────────────────────────────  Sozlamalar  ────────────────────────────

SRC = Path("src")
GUARD = Path("src/app/three-himoya.ts")
INDEX = Path("index.html")

#: THREE obyektlarida read-only bo'lgan vektor xossalar
VEKTOR_XOSSALAR = ("position", "rotation", "scale", "quaternion", "up", "matrix")

#: Skan qilinadigan kengaytmalar
KENGAYTMALAR = {".ts", ".tsx", ".js", ".jsx", ".mjs"}

#: `Object.assign(...)` chaqiruvini topish (bir darajali qavslar bilan)
ASSIGN_RE = re.compile(r"Object\.assign\s*\(", re.M)

#: Guard faylida bo'lishi shart bo'lgan belgilar
GUARD_BELGILARI = ("threeHimoyasiniO", "isObject3D", "VEKTOR_XOSSALAR")


class Hisobot:
    """Konsol hisoboti."""

    def __init__(self, verbose: bool = False) -> None:
        self.verbose = verbose
        self.tuzatilgan: list[str] = []
        self.tekshirilgan = 0
        self.muammolar: list[str] = []

    def ozgartirildi(self, fayl: Path, tafsilot: str) -> None:
        self.tuzatilgan.append(f"{fayl}: {tafsilot}")
        print(f"  \033[32m✓\033[0m {fayl}  {tafsilot}")

    def muammo(self, matn: str) -> None:
        self.muammolar.append(matn)
        print(f"  \033[31m✗\033[0m {matn}")

    def info(self, matn: str) -> None:
        if self.verbose:
            print(f"  \033[90m·\033[0m {matn}")


# ──────────────────────  Qavslarni topish yordamchisi  ──────────────────────


def chaqiruv_chegarasi(matn: str, boshlanish: int) -> int | None:
    """`matn[boshlanish]` — `Object.assign(` ning `(` pozitsiyasi.

    Balanslangan qavslar bo'yicha yopiluvchi `)` indeksini qaytaradi.
    Satr literallari va izohlarni hisobga oladi (soddalashtirilgan).
    """
    chuqurlik = 0
    i = boshlanish
    ichida_satr: str | None = None
    while i < len(matn):
        c = matn[i]

        # Satr literal
        if ichida_satr:
            if c == "\\":
                i += 2
                continue
            if c == ichida_satr:
                ichida_satr = None
            i += 1
            continue
        if c in "\"'`":
            ichida_satr = c
            i += 1
            continue

        # Izohlar
        if c == "/" and i + 1 < len(matn):
            if matn[i + 1] == "/":
                j = matn.find("\n", i)
                i = len(matn) if j < 0 else j
                continue
            if matn[i + 1] == "*":
                j = matn.find("*/", i + 2)
                i = len(matn) if j < 0 else j + 2
                continue

        if c in "([{":
            chuqurlik += 1
        elif c in ")]}":
            chuqurlik -= 1
            if chuqurlik == 0:
                return i
        i += 1
    return None


def argumentlarni_ajrat(ichki: str) -> list[str]:
    """Vergul bo'yicha yuqori darajali argumentlarga ajratadi."""
    natija: list[str] = []
    chuqurlik = 0
    joriy: list[str] = []
    ichida_satr: str | None = None
    i = 0
    while i < len(ichki):
        c = ichki[i]
        if ichida_satr:
            joriy.append(c)
            if c == "\\" and i + 1 < len(ichki):
                joriy.append(ichki[i + 1])
                i += 2
                continue
            if c == ichida_satr:
                ichida_satr = None
            i += 1
            continue
        if c in "\"'`":
            ichida_satr = c
            joriy.append(c)
            i += 1
            continue
        if c in "([{":
            chuqurlik += 1
        elif c in ")]}":
            chuqurlik -= 1
        if c == "," and chuqurlik == 0:
            natija.append("".join(joriy))
            joriy = []
            i += 1
            continue
        joriy.append(c)
        i += 1
    if joriy:
        natija.append("".join(joriy))
    return natija


def asosiy_ifoda_ajrat(ifoda: str) -> str:
    """`position: new THREE.Vector3(1,2,3)` -> `new THREE.Vector3(1,2,3)`."""
    # Faqat birinchi yuqori darajali `:` ni topamiz
    chuqurlik = 0
    ichida_satr: str | None = None
    for i, c in enumerate(ifoda):
        if ichida_satr:
            if c == ichida_satr:
                ichida_satr = None
            continue
        if c in "\"'`":
            ichida_satr = c
            continue
        if c in "([{":
            chuqurlik += 1
        elif c in ")]}":
            chuqurlik -= 1
        elif c == ":" and chuqurlik == 0:
            return ifoda[i + 1 :].strip()
    return ifoda.strip()


# ────────────────────────  Manba tuzatish  ────────────────────────


def sodda_ifoda(ifoda: str) -> bool:
    """Qiymatni bir marta baholab bo'ladimi (nojo'ya ta'sirsiz)?"""
    if "await " in ifoda or "yield " in ifoda:
        return False
    if "++" in ifoda or "--" in ifoda:
        return False
    return True


def assign_tuzat(matn: str) -> tuple[str, list[str]]:
    """Bitta fayl ichidagi xavfli `Object.assign` naqshlarini tuzatadi.

    `Object.assign(nishon, { position: X, castShadow: true })` ni
    read-only xossalarga `.copy()` qiladigan, oddiy xossalarni esa
    to'g'ridan-to'g'ri yozadigan kodga aylantiradi.

    Ikki shakl:
      * qator boshida (operator holati)  -> ketma-ket yozuvlar
      * ifoda ichida                     -> IIFE (har joyda ishlaydi)
    """
    ozgarishlar: list[str] = []
    natija: list[str] = []
    oxirgi = 0

    for mos in ASSIGN_RE.finditer(matn):
        if mos.start() < oxirgi:
            continue

        # Izoh ichidami?
        qator_boshi = matn.rfind("\n", 0, mos.start()) + 1
        oldingi = matn[qator_boshi : mos.start()]
        if "//" in oldingi or oldingi.strip().startswith("*"):
            continue

        ochilish = mos.end() - 1  # `(`
        yopilish = chaqiruv_chegarasi(matn, ochilish)
        if yopilish is None:
            continue

        ichki = matn[ochilish + 1 : yopilish]
        arguments = argumentlarni_ajrat(ichki)
        if len(arguments) != 2:
            continue

        nishon = arguments[0].strip()
        manba = arguments[1].strip()

        if not (manba.startswith("{") and manba.endswith("}")):
            continue
        if not nishon or not sodda_ifoda(nishon):
            continue

        juftlar = argumentlarni_ajrat(manba[1:-1])
        kalitlar: list[tuple[str, str]] = []
        yaroqli = True
        for juft in juftlar:
            if not juft.strip():
                continue
            km = re.match(r"\s*([A-Za-z_$][\w$]*)\s*:", juft)
            if not km:
                yaroqli = False
                break
            qiymat = juft[km.end() :].strip()
            if not qiymat or not sodda_ifoda(qiymat):
                yaroqli = False
                break
            kalitlar.append((km.group(1), qiymat))
        if not yaroqli or not kalitlar:
            continue

        xavfli = [k for k, _ in kalitlar if k in VEKTOR_XOSSALAR]
        if not xavfli:
            continue

        # Yozuv qatorlarini yasaymiz
        yozuvlar: list[str] = []
        for kalit, qiymat in kalitlar:
            if kalit in VEKTOR_XOSSALAR and qiymat.startswith("new "):
                yozuvlar.append(f"_o.{kalit}.copy({qiymat})")
            else:
                yozuvlar.append(f"_o.{kalit} = {qiymat}")

        operator = oldingi.strip() == ""          # qator boshida
        if operator:
            # const x = Object.assign(...) ko'rinishi bo'lsa - IIFE kerak
            oldingi_qator = matn[qator_boshi:mos.start()]
            operator = "=" not in oldingi_qator and not oldingi_qator.strip()

        if operator and re.fullmatch(r"[A-Za-z_$][\w$.\[\]]*", nishon):
            almashtirish = (
                "/* 3d-tuzat: Object3D vektor xossalari read-only */ "
                + "; ".join(y.replace("_o.", nishon + ".") for y in yozuvlar)
            )
        else:
            almashtirish = (
                "/* 3d-tuzat: Object.assign -> read-only xavfsiz shakl */ "
                f"(() => {{ const _o = {nishon}; " + "; ".join(yozuvlar) + "; return _o; })()"
            )

        natija.append(matn[oxirgi : mos.start()])
        natija.append(almashtirish)
        oxirgi = yopilish + 1
        ozgarishlar.append(f"{len(xavfli)} ta read-only xossa")

    if not ozgarishlar:
        return matn, []

    natija.append(matn[oxirgi:])
    return "".join(natija), ozgarishlar


def guard_tekshir() -> bool:
    """Guard fayli mavjud va to'g'rimi?"""
    if not GUARD.exists():
        return False
    matn = GUARD.read_text(encoding="utf-8")
    return all(b in matn for b in GUARD_BELGILARI)


def guard_yarat(hisobot: Hisobot) -> None:
    GUARD.parent.mkdir(parents=True, exist_ok=True)
    GUARD.write_text(GUARD_SHRIFT, encoding="utf-8")
    hisobot.ozgartirildi(GUARD, "yangilandi")


def kirish_nuqtasini_top() -> Path | None:
    """`index.html` orqali asosiy TS/TSX kirish faylini topadi."""
    if not INDEX.exists():
        return None
    html = INDEX.read_text(encoding="utf-8")
    for mos in re.finditer(r"""<script[^>]+src=["']([^"']+)["']""", html):
        yol = mos.group(1).lstrip("./")
        for nomzod in (Path(yol), SRC / yol, SRC / Path(yol).name):
            if nomzod.suffix in KENGAYTMALAR and nomzod.exists():
                return nomzod
    # Fallback: src/app/main.tsx yoki src/main.tsx
    for nomzod in (Path("src/app/main.tsx"), Path("src/main.tsx"), Path("src/main.ts")):
        if nomzod.exists():
            return nomzod
    return None


def guardni_ulang(hisobot: Hisobot) -> None:
    """Kirish nuqtasida guard importi borligini kafolatlaydi."""
    kirish = kirish_nuqtasini_top()
    if kirish is None:
        hisobot.muammo("Kirish fayli topilmadi — guard import qilinmadi")
        return

    matn = kirish.read_text(encoding="utf-8")
    if "three-himoya" in matn:
        hisobot.info(f"{kirish}: guard allaqachon ulangan")
        return

    # Guard faylga nisbatan yo'lni hisoblaymiz
    try:
        nisbiy = GUARD.relative_to(kirish.parent)
    except ValueError:
        import os

        nisbiy = Path(os.path.relpath(GUARD.resolve(), kirish.parent.resolve()))

    yol = "./" + str(nisbiy).replace("\\", "/")
    if not yol.endswith(".ts"):
        yol += ".ts"

    # Import qatorlaridan keyin qo'shamiz
    qatorlar = matn.splitlines(keepends=True)
    oxirgi_import = -1
    for i, qator in enumerate(qatorlar):
        if re.match(r"\s*import\b", qator) or re.match(r"\s*[^/]*from\s+[\"']", qator):
            oxirgi_import = i

    if oxirgi_import >= 0 and not qatorlar[oxirgi_import].rstrip().endswith(";"):
        qatorlar[oxirgi_import] = qatorlar[oxirgi_import].rstrip() + ";\n"

    izoh = (
        "/* 3D himoyasi — React dan OLDIN yuklanishi shart.\n"
        "   `Object.assign` ni THREE Object3D uchun xavfsiz qiladi. */\n"
    )
    import_qator = f"import '{yol}';\n"
    kirish.write_text(
        izoh + import_qator + "".join(qatorlar), encoding="utf-8"
    )
    hisobot.ozgartirildi(kirish, f"guard import qo'shildi ({yol})")


# ────────────────────────  Kamera tekshiruvi  ────────────────────────


def kamera_tekshir(hisobot: Hisobot) -> None:
    """Kamera sahna markaziga qaraganini va fov mantiqiy ekanini tekshiradi."""
    studio = next(
        (p for p in SRC.rglob("Studio.tsx") if "studio" in str(p).lower()),
        None,
    )
    if studio is None:
        hisobot.info("Studio.tsx topilmadi — kamera tekshiruvi o'tkazib yuborildi")
        return

    matn = studio.read_text(encoding="utf-8")

    fov = re.search(r"PerspectiveCamera\(\s*([\d.]+)", matn)
    if not fov:
        hisobot.info(f"{studio}: fov topilmadi")
    else:
        qiymat = float(fov.group(1))
        if not 10 <= qiymat <= 120:
            hisobot.muammo(f"{studio}: fov={qiymat} mantiqsiz")

    if "lookAt" not in matn:
        hisobot.muammo(f"{studio}: `lookAt` yo'q — sahna kadrda bo'lmasligi mumkin")
    else:
        hisobot.info(f"{studio}: lookAt ✓")

    # 0 ga bo'lish himoyasi
    if re.search(r"clientWidth\s*/\s*el\.clientHeight", matn):
        hisobot.muammo(
            f"{studio}: `clientWidth / el.clientHeight` — 0 ga bo'lish xavfi "
            "(Math.max(el.clientHeight, 1) kerak)"
        )


def loop_tozalash_tekshir(hisobot: Hisobot) -> None:
    """`requestAnimationFrame` va `cancelAnimationFrame` juftligini tekshiradi."""
    muammoli: list[str] = []
    for fayl in SRC.rglob("*"):
        if fayl.suffix not in KENGAYTMALAR or not fayl.is_file():
            continue
        matn = fayl.read_text(encoding="utf-8", errors="ignore")
        rAF = matn.count("requestAnimationFrame")
        cRAF = matn.count("cancelAnimationFrame")
        if rAF and not cRAF:
            muammoli.append(str(fayl))
    if muammoli:
        for f in muammoli:
            hisobot.muammo(f"{f}: requestAnimationFrame bor, cancelAnimationFrame yo'q — freeze xavfi")
    else:
        hisobot.info("rAF/cAF juftligi ✓")


# ────────────────────────  Asosiy  ────────────────────────


def main() -> int:
    parser = argparse.ArgumentParser(
        description="ATELIER.OS 3D qulash/freeze tuzatish",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("--check", action="store_true", help="faqat tekshirish, o'zgartirmaslik")
    parser.add_argument("--verbose", "-v", action="store_true", help="batafsil chiqish")
    args = parser.parse_args()

    if not SRC.exists():
        print(f"\033[31m✗\033[0m {SRC} topilmadi — repo ildizida ishga tushiring")
        return 1

    hisobot = Hisobot(verbose=args.verbose)
    print("\n\033[1mATELIER.OS — 3D himoya tekshiruvi\033[0m\n")

    # 1) Manba skaneri
    print("1) Manba: xavfli Object.assign naqshlari")
    fayllar = [
        f
        for f in SRC.rglob("*")
        if f.suffix in KENGAYTMALAR and f.is_file() and f != GUARD
    ]
    for fayl in sorted(fayllar):
        hisobot.tekshirilgan += 1
        try:
            matn = fayl.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        if "Object.assign" not in matn:
            continue
        yangi, ozgarishlar = assign_tuzat(matn)
        if not ozgarishlar:
            continue
        if args.check:
            hisobot.muammo(f"{fayl}: {len(ozgarishlar)} ta xavfli Object.assign")
        else:
            fayl.write_text(yangi, encoding="utf-8")
            hisobot.ozgartirildi(fayl, f"{len(ozgarishlar)} ta naqsh tuzatildi")
    if not hisobot.tuzatilgan:
        print("  \033[32m✓\033[0m xavfli naqsh topilmadi")

    # 2) Guard fayl
    print("\n2) Runtime guard: src/app/three-himoya.ts")
    bor = guard_tekshir()
    if bor:
        print("  \033[32m✓\033[0m guard mavjud va to'g'ri")
    elif args.check:
        hisobot.muammo("guard fayli yo'q yoki to'liq emas")
    else:
        guard_yarat(hisobot)

    # 3) Guard ulanishi
    print("\n3) Guard ulanishi (kirish nuqtasi)")
    if args.check:
        kirish = kirish_nuqtasini_top()
        if kirish is None:
            hisobot.muammo("kirish fayli topilmadi")
        elif "three-himoya" not in kirish.read_text(encoding="utf-8"):
            hisobot.muammo(f"{kirish}: guard import qilinmagan")
        else:
            print(f"  \033[32m✓\033[0m {kirish}: ulangan")
    else:
        guardni_ulang(hisobot)
        if not hisobot.muammolar:
            print("  \033[32m✓\033[0m ulanish joyida")

    # 4) Kamera
    print("\n4) Kamera sozlamalari")
    kamera_tekshir(hisobot)
    if not hisobot.muammolar:
        print("  \033[32m✓\033[0m kamera sozlamalari to'g'ri")

    # 5) rAF/cAF
    print("\n5) Render loop tozalash (freeze xavfi)")
    loop_tozalash_tekshir(hisobot)

    # Xulosa
    print("\n" + "─" * 62)
    if hisobot.muammolar:
        print(f"\033[31m✗ {len(hisobot.muammolar)} muammo topildi\033[0m")
        for m in hisobot.muammolar:
            print(f"    · {m}")
        print("\nKeyingi qadam: `npx tsc --noEmit && npx vite build && node scripts/check-three.mjs`")
        return 1

    if hisobot.tuzatilgan:
        print(f"\033[32m✓ {len(hisobot.tuzatilgan)} ta fayl tuzatildi\033[0m")
        print("\nKeyingi qadam: `npx tsc --noEmit && npx vite build`")
    else:
        print(f"\033[32m✓ Hammasi joyida ({hisobot.tekshirilgan} fayl tekshirildi)\033[0m")
    return 0


if __name__ == "__main__":
    sys.exit(main())
