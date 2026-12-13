/**
 * TexFlow CAD — Academy State (Zustand)
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SimResult } from "../types";

export const CERT_THRESHOLD = 300;

export interface AcademyState {
  xp: number;
  completedModules: string[];
  lastSimResult: SimResult | null;
  simBusy: boolean;

  addXp: (n: number) => void;
  completeModule: (id: string, xpReward: number) => void;
  isCompleted: (id: string) => boolean;
  setSimResult: (r: SimResult | null, busy?: boolean) => void;
  get isCertified(): boolean;
  get xpProgress(): number; // 0..100
}

export const useAcademyStore = create<AcademyState>()(
  persist(
    (set, get) => ({
      xp: 180,
      completedModules: [],
      lastSimResult: null,
      simBusy: false,

      addXp: (n) => set((s) => ({ xp: s.xp + n })),
      completeModule: (id, xpReward) => {
        if (get().completedModules.includes(id)) return;
        set((s) => ({
          completedModules: [...s.completedModules, id],
          xp: s.xp + xpReward,
        }));
      },
      isCompleted: (id) => get().completedModules.includes(id),
      setSimResult: (r, busy = false) => set({ lastSimResult: r, simBusy: busy }),

      get isCertified() { return get().xp >= CERT_THRESHOLD; },
      get xpProgress() { return Math.min(100, Math.round((get().xp / CERT_THRESHOLD) * 100)); },
    }),
    {
      name: "texflow-academy",
      partialize: (s) => ({ xp: s.xp, completedModules: s.completedModules }),
    },
  ),
);
