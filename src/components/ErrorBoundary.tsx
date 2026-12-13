/**
 * TexFlow CAD — Xatolik chegarasi (Error Boundary)
 * =================================================
 * Biror komponent ishdan chiqsa, butun sahifa oq bo'lib qolmasligi uchun
 * xatoni ushlab, foydalanuvchiga tushunarli xabar ko'rsatadi.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  nom?: string;
}

interface State {
  xato: Error | null;
}

export class XatolikChegarasi extends Component<Props, State> {
  state: State = { xato: null };

  static getDerivedStateFromError(xato: Error): State {
    return { xato };
  }

  componentDidCatch(xato: Error, info: ErrorInfo) {
    console.error("[TexFlow] Komponent xatosi:", xato, info);
  }

  qaytaYuklash = () => {
    this.setState({ xato: null });
    if (typeof window !== "undefined") window.location.reload();
  };

  render() {
    if (!this.state.xato) return this.props.children;

    return (
      <div className="flex min-h-[420px] items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl border border-line bg-white p-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-danger">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 4l9 16H3l9-16zM12 10v5M12 17.5v.5" />
            </svg>
          </div>
          <h2 className="mt-3 text-[15px] font-bold text-ink">
            {this.props.nom ?? "Bo'lim"} yuklanmadi
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-500">
            Kutilmagan xatolik yuz berdi. Sahifani qayta yuklab ko'ring.
            Muammo davom etsa, brauzer konsolini tekshiring.
          </p>
          <pre className="mt-3 max-h-24 overflow-auto rounded-lg bg-surface p-2.5 text-left text-[10px] leading-relaxed text-slate-500">
            {this.state.xato.message}
          </pre>
          <button
            onClick={this.qaytaYuklash}
            className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-ink px-5 text-[12.5px] font-semibold text-white smooth hover:bg-ink-2"
          >
            Qayta yuklash
          </button>
        </div>
      </div>
    );
  }
}
