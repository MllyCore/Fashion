/**
 * ATELIER.OS — Global UI Holati (Zustand)
 * ==========================================
 * Umumiy UI holatini boshqaradi:
 *   - Faol sahifa
 *   - Toast xabarnomalar
 */

import { create } from "zustand";
import type { Toast, ToastKind, AppPage } from './types.ts';

interface UIState {
  activePage: AppPage;
  toasts: Toast[];

  setPage: (sahifa: AppPage) => void;

  /** Toast xabar ko'rsatish */
  toast: (sarlavha: string, matn?: string, tur?: ToastKind) => void;

  /** Toast xabarni yopish */
  dismissToast: (id: string) => void;
}

const uidYasash = () => Math.random().toString(36).slice(2, 9);

export const useUIStore = create<UIState>((set, get) => ({
  activePage: "studio",
  toasts: [],

  setPage: (sahifa) => set({ activePage: sahifa }),

  toast: (sarlavha, matn, tur = "info") => {
    const id = uidYasash();
    set(h => ({
      toasts: [...h.toasts, { id, title: sarlavha, body: matn, kind: tur }],
    }));
    // 4.5 soniyadan keyin avtomatik yopish
    setTimeout(() => get().dismissToast(id), 4500);
  },

  dismissToast: (id) =>
    set(h => ({ toasts: h.toasts.filter(x => x.id !== id) })),
}));
