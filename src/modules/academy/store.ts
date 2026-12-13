/**
 * ATELIER.OS — Akademiya Holati (Zustand + localStorage)
 * =========================================================
 * Foydalanuvchi akademiya progressini saqlaydi.
 * localStorage orqali saqlanadi — sahifa yopilganda progress yo'qolmaydi.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SimResult } from '../../shared/types.ts';

/** Sertifikat uchun talab qilinadigan XP miqdori */
export const CERT_THRESHOLD = 300;

interface AcademyState {
  xp: number;
  completedModules: string[];
  lastSimResult: SimResult | null;
  simBusy: boolean;

  /** XP qo'shish */
  addXp: (miqdor: number) => void;

  /** Modulni tugallangan deb belgilash va XP berish */
  completeModule: (modulId: string, xpMukofot: number) => void;

  /** Modulning tugallanganligini tekshirish */
  isCompleted: (modulId: string) => boolean;

  /** Simulyator natijasini yangilash */
  setSimResult: (natija: SimResult | null, band?: boolean) => void;
}

export const useAcademyStore = create<AcademyState>()(
  persist(
    (set, get) => ({
      xp: 180,
      completedModules: [],
      lastSimResult: null,
      simBusy: false,

      addXp: (miqdor) => set(h => ({ xp: h.xp + miqdor })),

      completeModule: (modulId, xpMukofot) => {
        // Allaqachon tugallangan bo'lsa XP berilmaydi
        if (get().isCompleted(modulId)) return;
        set(h => ({
          completedModules: [...h.completedModules, modulId],
          xp: h.xp + xpMukofot,
        }));
      },

      isCompleted: (modulId) => get().completedModules.includes(modulId),

      setSimResult: (natija, band = false) =>
        set({ lastSimResult: natija, simBusy: band }),
    }),
    {
      name: "atelier-os-akademiya",
      partialize: (h) => ({
        xp: h.xp,
        completedModules: h.completedModules,
      }),
    },
  ),
);
