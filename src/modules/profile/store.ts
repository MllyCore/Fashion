/**
 * ATELIER.OS — Profil Holati (Zustand + localStorage)
 * =====================================================
 * Foydalanuvchi profili, saqlangan loyihalar va sozlamalar.
 *
 * Hozircha autentifikatsiya yo'q — ma'lumotlar brauzerda saqlanadi.
 * Backend tayyor bo'lgach, `services/api.ts` orqali serverga ulanadi.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

/* ─────────────────── Turlar ─────────────────── */

export type FoydalanuvchiRoli = "dizayner" | "operator" | "talaba" | "admin";

export interface SaqlanganLoyiha {
  id: string;
  nom: string;
  kiyimTuri: string;
  matoRangNomi: string;
  matoRangHex: string;
  jami: number;
  bo_laklarSoni: number;
  yaratilgan: number;
}

export interface Konikma {
  nom: string;
  foiz: number;     // 0..100
  daraja: "Boshlang'ich" | "O'rta" | "Yuqori" | "Ekspert";
}

export interface Tajriba {
  id: string;
  kompaniya: string;
  lavozim: string;
  davr: string;
  tavsif: string;
  hozirgi: boolean;
}

export interface Sertifikat {
  id: string;
  nom: string;
  beruvchi: string;
  sana: string;
  kod: string;
  faol: boolean;
}

export interface ProfilSozlamalari {
  /** O'lchov birligi */
  birlik: "mm" | "sm";
  /** Grid snap qiymati (mm) */
  snap: number;
  /** Mavzu */
  mavzu: "yoriq" | "qorong'i";
  /** Til */
  til: "uz" | "en";
  /** Ko'rsatish: 3D avtomatik aylanish */
  avtoAylanish: boolean;
}

interface ProfilHolat {
  /* ── Shaxsiy ma'lumot ── */
  ism: string;
  familiya: string;
  email: string;
  rol: FoydalanuvchiRoli;
  kompaniya: string;
  avatarRang: string;
  bio: string;
  shahar: string;
  kasb: string;
  tajribaYil: number;
  /** Dizayner ID kartasi — ish yuborishda muhrlanadi (ATL-DES-XXXX) */
  dizaynerId: string;

  /* ── Ko'nikmalar / tajriba / sertifikatlar ── */
  konikmalar: Konikma[];
  tajribalar: Tajriba[];
  sertifikatlar: Sertifikat[];

  /* ── Loyihalar ── */
  loyihalar: SaqlanganLoyiha[];

  /* ── Sozlamalar ── */
  sozlamalar: ProfilSozlamalari;

  /* ── Amallar ── */
  profilYangila: (ozgarish: Partial<Pick<ProfilHolat,
    "ism" | "familiya" | "email" | "rol" | "kompaniya" | "bio" | "shahar" | "avatarRang">>) => void;

  loyihaQosh: (loyiha: Omit<SaqlanganLoyiha, "id" | "yaratilgan">) => SaqlanganLoyiha;
  loyihaOchir: (id: string) => void;
  loyihalarniTozala: () => void;

  konikmaYangila: (nom: string, foiz: number) => void;
  konikmaQosh: (konikma: Konikma) => void;
  konikmaOchir: (nom: string) => void;
  tajribaQosh: (tajriba: Omit<Tajriba, "id">) => void;
  tajribaOchir: (id: string) => void;
  sertifikatQosh: (sert: Omit<Sertifikat, "id">) => void;
  sertifikatOchir: (id: string) => void;

  sozlamaOzgartir: <K extends keyof ProfilSozlamalari>(kalit: K, qiymat: ProfilSozlamalari[K]) => void;
  sozlamalarniQayta: () => void;
}

/* ─────────────────── Standart qiymatlar ─────────────────── */

const STANDART_SOZLAMALAR: ProfilSozlamalari = {
  birlik: "mm",
  snap: 10,
  mavzu: "yoriq",
  til: "uz",
  avtoAylanish: true,
};

const uid = () => Math.random().toString(36).slice(2, 10);

/* ─────────────────── Store ─────────────────── */

export const useProfilStore = create<ProfilHolat>()(
  persist(
    (set) => ({
      /* Shaxsiy — demo ma'lumotlar */
      ism: "Aziza",
      familiya: "Karimova",
      email: "aziza@atelier.os",
      rol: "dizayner",
      kompaniya: "ATELIER Studio",
      avatarRang: "#d97706",
      bio: "Kiyim dizayneri · 3D CAD mutaxassisi. CLO 3D va Lectra bilan ishlagan.",
      shahar: "Toshkent",
      kasb: "Katta kiyim dizayneri",
      dizaynerId: `ATL-DES-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      tajribaYil: 6,

      konikmalar: [
        { nom: "Lekalo CAD", foiz: 92, daraja: "Ekspert" },
        { nom: "3D modellashtirish", foiz: 85, daraja: "Yuqori" },
        { nom: "Mato bilimi", foiz: 78, daraja: "Yuqori" },
        { nom: "Razmer gradatsiyasi", foiz: 70, daraja: "O'rta" },
        { nom: "Texnik paket", foiz: 64, daraja: "O'rta" },
        { nom: "Marker optimallashtirish", foiz: 55, daraja: "O'rta" },
      ],

      tajribalar: [
        {
          id: "t1",
          kompaniya: "ATELIER Studio",
          lavozim: "Katta kiyim dizayneri",
          davr: "2023 — hozir",
          tavsif: "3D CAD bo'yicha jamoani boshqarish, kolleksiya lekalolarini ishlab chiqish.",
          hozirgi: true,
        },
        {
          id: "t2",
          kompaniya: "TexStyle MChJ",
          lavozim: "CAD operatori",
          davr: "2020 — 2023",
          tavsif: "Lectra Modaris'da lekalo, gradatsiya va marker tuzish.",
          hozirgi: false,
        },
        {
          id: "t3",
          kompaniya: "Erkin dizayner",
          lavozim: "Kiyim dizayneri",
          davr: "2018 — 2020",
          tavsif: "Kichik brendlar uchun individual lekalolar va texnik paketlar.",
          hozirgi: false,
        },
      ],

      sertifikatlar: [
        {
          id: "s1",
          nom: "ATELIER.OS CAD Operatori",
          beruvchi: "ATELIER.OS Academy",
          sana: "2024-11-12",
          kod: "AOS-CAD-2411",
          faol: true,
        },
        {
          id: "s2",
          nom: "3D Kiyim Modellashtirish",
          beruvchi: "ATELIER.OS Academy",
          sana: "2025-02-03",
          kod: "AOS-3D-2502",
          faol: true,
        },
      ],

      loyihalar: [],
      sozlamalar: { ...STANDART_SOZLAMALAR },

      profilYangila: (ozgarish) => set(ozgarish),

      loyihaQosh: (loyiha) => {
        const yangi: SaqlanganLoyiha = {
          ...loyiha,
          id: uid(),
          yaratilgan: Date.now(),
        };
        set((h) => ({ loyihalar: [yangi, ...h.loyihalar].slice(0, 50) }));
        return yangi;
      },

      loyihaOchir: (id) =>
        set((h) => ({ loyihalar: h.loyihalar.filter((l) => l.id !== id) })),

      loyihalarniTozala: () => set({ loyihalar: [] }),

      konikmaYangila: (nom, foiz) =>
        set((h) => ({
          konikmalar: h.konikmalar.map((k) =>
            k.nom === nom
              ? {
                  ...k,
                  foiz,
                  daraja: foiz >= 85 ? "Ekspert" : foiz >= 70 ? "Yuqori" : foiz >= 40 ? "O'rta" : "Boshlang'ich",
                }
              : k,
          ),
        })),

      konikmaQosh: (konikma) =>
        set((h) => ({ konikmalar: [...h.konikmalar, konikma] })),

      konikmaOchir: (nom) =>
        set((h) => ({ konikmalar: h.konikmalar.filter((k) => k.nom !== nom) })),

      tajribaQosh: (tajriba) =>
        set((h) => ({
          tajribalar: [{ ...tajriba, id: uid() }, ...h.tajribalar],
        })),

      tajribaOchir: (id) =>
        set((h) => ({ tajribalar: h.tajribalar.filter((t) => t.id !== id) })),

      sertifikatQosh: (sert) =>
        set((h) => ({
          sertifikatlar: [{ ...sert, id: uid() }, ...h.sertifikatlar],
        })),

      sertifikatOchir: (id) =>
        set((h) => ({ sertifikatlar: h.sertifikatlar.filter((s) => s.id !== id) })),

      sozlamaOzgartir: (kalit, qiymat) =>
        set((h) => ({ sozlamalar: { ...h.sozlamalar, [kalit]: qiymat } })),

      sozlamalarniQayta: () => set({ sozlamalar: { ...STANDART_SOZLAMALAR } }),
    }),
    {
      name: "atelier-os-profil",
      version: 1,
    },
  ),
);

/* ─────────────────── Yordamchi funksiyalar ─────────────────── */

/** To'liq ism */
export const toliqIsm = (ism: string, familiya: string): string =>
  `${ism} ${familiya}`.trim();

/** Bosh harflar (avatar uchun) */
export const boshHarflar = (ism: string, familiya: string): string =>
  `${ism.charAt(0)}${familiya.charAt(0)}`.toUpperCase();

/** Rol nomi (o'zbekcha) */
export const ROL_NOMLARI: Record<FoydalanuvchiRoli, string> = {
  dizayner: "3D Dizayner",
  operator: "CAD Operatori",
  talaba: "Talaba",
  admin: "Administrator",
};

/** Sana formati */
export const sanaFormat = (ts: number): string =>
  new Date(ts).toLocaleDateString("uz-UZ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
