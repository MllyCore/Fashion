/**
 * TexFlow CAD — Global UI State
 */

import { create } from "zustand";
import type { Toast, ToastKind, AppPage } from "../types";

interface UIState {
  activePage: AppPage;
  toasts: Toast[];
  setPage: (p: AppPage) => void;
  toast: (title: string, body?: string, kind?: ToastKind) => void;
  dismissToast: (id: string) => void;
}

const uid = () => Math.random().toString(36).slice(2, 9);

export const useUIStore = create<UIState>((set, get) => ({
  activePage: "studio",
  toasts: [],

  setPage: (p) => set({ activePage: p }),

  toast: (title, body, kind = "info") => {
    const id = uid();
    set((s) => ({ toasts: [...s.toasts, { id, title, body, kind }] }));
    setTimeout(() => get().dismissToast(id), 4500);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
