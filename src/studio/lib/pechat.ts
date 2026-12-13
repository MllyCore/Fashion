/**
 * ATELIER.OS Studio — Pechatga yuborish (ID karta bilan)
 * ========================================================
 * Tayyor dizaynni ishlab chiqarishga (pechat/kesish) yuborish.
 * Har bir yuborish DIZAYNER ID KARTASI bilan muhrlanadi:
 *   · job sheet `designer` maydoni: "Ism Familiya · ID: ATL-DES-XXXX"
 *   · API so'rovi sarlavhasi: X-Designer-Id
 *
 * Backend ulangan bo'lsa → POST /api/v1/jobs (preview + cut + job sheet).
 * Ulanmagan bo'lsa → paket fayllari yuklab olinadi (qo'lda yuborish uchun).
 */

import type { PatternPiece } from "../../shared/types.ts";
import { faoliyatQosh } from "../../shared/faoliyat.ts";
import type { EksportOpsiya } from "./export.ts";
import { pdfYasash, yuklabOl } from "./export.ts";
import { dxfYasash } from "./cut.ts";
import { jobSheetYasash, paketNomlari, type IshVaraqasiKiritish } from "./jobSheet.ts";

const SERVER_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "";
const API_KEY: string = (import.meta.env.VITE_API_KEY as string | undefined) ?? "";

export interface IdKarta {
  ism: string;
  familiya: string;
  dizaynerId: string;
  lavozim: string;
  kompaniya: string;
}

/** Yuborish yo'nalishi */
export interface Manzil {
  tur: "ichki" | "tashqi";
  /** Qabul qiluvchi bo'lim */
  bolim: "tikuv-materiallar";
}

/**
 * ATELIER.OS Factory Ops — machine API (intake).
 * Frontend → POST /api/uzat (server proxy) → Factory Ops POST /api/v1/jobs.
 * API kaliti faqat serverda (FACTORY_API_KEY) — bundle'da ko'rinmaydi.
 * Manba: https://54-206-19-175.sslip.io/openapi.yaml
 */
export const FACTORY_OPS_URL = "/api/uzat";

export const STANDART_MANZIL: Manzil = { tur: "tashqi", bolim: "tikuv-materiallar" };

export interface PechatNatija {
  ok: boolean;
  xabar: string;
  jobId?: string;
  /** Fallback rejimda yuklab olingan fayllar */
  fayllar?: string[];
}

export const pechatBackendUlangan = (): boolean => SERVER_URL.length > 0;

/**
 * Dizaynni pechatga yuborish.
 * @param k — ish varaqasi kiritishi (designer maydoni ID karta bilan almashtiriladi)
 * @param manzil — yo'nalish: ichki ish maydoni yoki tashqi «Tikuv / materiallar bo'limi»
 */
export async function pechatgaYubor(
  k: IshVaraqasiKiritish,
  pieces: PatternPiece[],
  o: EksportOpsiya,
  idKarta: IdKarta,
  manzil: Manzil = STANDART_MANZIL,
): Promise<PechatNatija> {
  const muhrlangan: IshVaraqasiKiritish = {
    ...k,
    designer: `${idKarta.ism} ${idKarta.familiya} · ID: ${idKarta.dizaynerId}`,
    notes: `${k.notes}${k.notes ? " · " : ""}Yo'nalish: ${manzil.bolim === "tikuv-materiallar" ? "Tikuv / materiallar bo'limi" : manzil.bolim}`,
  };

  const nomlar = paketNomlari(k.designCode, null);
  const varaq = jobSheetYasash(muhrlangan, { preview: nomlar.preview, cut: nomlar.cut, source: "" });
  const jobJson = JSON.stringify(varaq, null, 2);
  const opsiyaBlok: EksportOpsiya = {
    ...o,
    blok: {
      designCode: k.designCode,
      name: k.name,
      fabric: `${k.fabric.type || "fabric"} · ${k.fabric.colorName} · ${k.fabric.widthCm}cm`,
      sizes: Object.entries(k.sizes).filter(([, v]) => Number(v) > 0).map(([s, v]) => `${s}:${v}`).join("  "),
    },
  };
  const pdf = pdfYasash(pieces, opsiyaBlok);
  const dxf = dxfYasash(pieces, o);

  /* ── Yuboriladigan qismlar (bir xil: tashqi/ichki) ── */
  const formYasash = () => {
    const form = new FormData();
    form.append("job", new Blob([jobJson], { type: "application/json" }), nomlar.job);
    form.append("preview", new Blob([new Uint8Array(pdf)], { type: "application/pdf" }), nomlar.preview);
    form.append("cut", new Blob([dxf], { type: "application/dxf" }), nomlar.cut);
    return form;
  };

  /* ── Tashqi yo'nalish: Factory Ops (Tikuv / materiallar bo'limi) ──
     Server proxy orqali: /api/uzat → Factory Ops. API kaliti serverda. */
  if (manzil.tur === "tashqi") {
    try {
      const sarlavhalar: Record<string, string> = {
        "X-Designer-Id": idKarta.dizaynerId,
        "X-Department": "tikuv-materiallar",
      };

      const javob = await fetch(FACTORY_OPS_URL, {
        method: "POST",
        body: formYasash(),
        headers: sarlavhalar,
      });

      if (!javob.ok) {
        let sabab = `Tashqi tizim xatosi: ${javob.status}`;
        try {
          const data = await javob.json();
          if (data?.error) sabab = String(data.error);
          else if (data?.detail) sabab = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
          else if (data?.message) sabab = String(data.message);
        } catch { /* standart xabar */ }
        return { ok: false, xabar: sabab };
      }
      const data = await javob.json().catch(() => ({}));
      const id = data?.id ? String(data.id) : undefined;
      const holat = data?.holat ? String(data.holat) : "yangi";
      const ogohl = Array.isArray(data?.ogohlantirish) && data.ogohlantirish.length
        ? ` · ${data.ogohlantirish.join("; ")}` : "";
      faoliyatQosh("yuborish", `Yuborildi: ${k.designCode} → Tikuv / materiallar bo'limi (#${id ?? "?"})`);
      return {
        ok: true,
        jobId: id,
        xabar: `Tikuv / materiallar bo'limiga yuborildi · ish #${id ?? "?"} · holat: ${holat}${ogohl}`,
      };
    } catch (e) {
      return { ok: false, xabar: `Tashqi tizimga ulanib bo'lmadi: ${(e as Error).message}` };
    }
  }

  /* ── Ichki API (ish maydoni) ── */
  if (SERVER_URL) {
    try {
      const sarlavhalar: Record<string, string> = { "X-Designer-Id": idKarta.dizaynerId };
      if (API_KEY) sarlavhalar["X-API-Key"] = API_KEY;

      const javob = await fetch(`${SERVER_URL}/api/v1/jobs`, {
        method: "POST",
        body: formYasash(),
        headers: sarlavhalar,
      });
      if (!javob.ok) {
        let sabab = `API xatosi: ${javob.status}`;
        try {
          const data = await javob.json();
          if (data?.detail) sabab = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
        } catch { /* standart xabar */ }
        return { ok: false, xabar: sabab };
      }
      const malumot = await javob.json();
      const ogohl = Array.isArray(malumot.ogohlantirish) && malumot.ogohlantirish.length
        ? ` · ogohlantirish: ${malumot.ogohlantirish.join("; ")}` : "";
      faoliyatQosh("yuborish", `Yuborildi: ${k.designCode} → ish maydoni (#${malumot.id})`);
      return {
        ok: true,
        jobId: malumot.id,
        xabar: `Pechatga yuborildi · ish #${malumot.id}${ogohl}`,
      };
    } catch (e) {
      return { ok: false, xabar: `Ulanish xatosi: ${(e as Error).message}` };
    }
  }

  /* ── Backend yo'q: paketni yuklab olish ── */
  const fayllar: string[] = [];
  yuklabOl(pdf, nomlar.preview, "application/pdf");
  fayllar.push(nomlar.preview);
  await new Promise((r) => setTimeout(r, 250));
  yuklabOl(dxf, nomlar.cut, "application/dxf");
  fayllar.push(nomlar.cut);
  await new Promise((r) => setTimeout(r, 250));
  yuklabOl(jobJson, nomlar.job, "application/json");
  fayllar.push(nomlar.job);

  faoliyatQosh("eksport", `Paket yuklab olindi: ${k.designCode} (3 fayl)`);
  return {
    ok: true,
    fayllar,
    xabar: `Ichki API ulanmagan — paket (${fayllar.join(", ")}) yuklab olindi. Asosiy yo'nalish: «Tikuv / materiallar bo'limi» (Factory Ops). ID karta muhri: ${idKarta.dizaynerId}`,
  };
}
