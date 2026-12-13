/**
 * ATELIER.OS — Xatolik chegarasi (Error Boundary)
 * =================================================
 * Biror komponent ishdan chiqsa, butun sahifa oq bo'lib qolmasligi uchun
 * xatoni ushlab, foydalanuvchiga tushunarli xabar ko'rsatadi.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  nom?: string;
  /** Xato bo'lsa "saqlangan sahnani tozalash" tugmasini ko'rsatish */
  saqlanganHolatniTozala?: boolean;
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
    console.error("[ATELIER.OS] Komponent xatosi:", xato, info);
  }

  qaytaYuklash = () => {
    this.setState({ xato: null });
    if (typeof window !== "undefined") window.location.reload();
  };

  /** Buzilgan saqlangan holatni tozalash */
  sahnaniTozala = () => {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem("atelier-os-sahna");
        localStorage.removeItem("atelier-os-profil");
      }
    } catch { /* noop */ }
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
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={this.qaytaYuklash}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-semibold text-white smooth hover:bg-ink-3"
            >
              Qayta yuklash
            </button>
            {this.props.saqlanganHolatniTozala && (
              <button
                onClick={this.sahnaniTozala}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-white px-5 text-[12.5px] font-semibold text-graphite smooth hover:border-line-2 hover:bg-surface"
              >
                Saqlangan sahnani tozalash
              </button>
            )}
          </div>
          {this.props.saqlanganHolatniTozala && (
            <p className="mt-2 text-[11px] leading-relaxed text-faint">
              Studio ochilmasa — saqlangan loyiha formati eskirgan bo'lishi mumkin.
              Tozalash uni o'chiradi va yangi sahna boshlanadi.
            </p>
          )}
        </div>
      </div>
    );
  }
}
