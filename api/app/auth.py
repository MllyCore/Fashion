"""
ATELIER.OS API — API key autentifikatsiyasi
==========================================
Hamkor tizimi `X-API-Key` sarlavhasi bilan yuboradi.
Kalitlar `API_KEYS` muhit o'zgaruvchisida (vergul bilan ajratilgan).
API_KEYS bo'sh bo'lsa — autentifikatsiya o'chirilgan (lokal ishlab chiqish).
"""

import os

from fastapi import Header, HTTPException, status


def api_kalitlar() -> set[str]:
    xom = os.environ.get("API_KEYS", "")
    return {k.strip() for k in xom.split(",") if k.strip()}


def talab_qilinadigan_api_key(x_api_key: str = Header(default="", alias="X-API-Key")) -> str:
    kalitlar = api_kalitlar()
    if not kalitlar:
        # Lokal rejim — autentifikatsiya o'chirilgan
        return "dev"
    if x_api_key not in kalitlar:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated: yaroqsiz yoki yetishmayotgan API kaliti (X-API-Key)",
        )
    return x_api_key
