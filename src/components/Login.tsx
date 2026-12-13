import { useState, type FormEvent } from "react";
import { INPUT, Logo } from "./ui";
import { useFactoryStore } from "../store/useFactoryStore";

export function Login() {
  const login = useFactoryStore((s) => s.login);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kirishda xatolik");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-[24px] border border-[#f1f5f9] bg-white p-8 shadow-card">
        <div className="flex items-center gap-3">
          <Logo size={40} />
          <div className="leading-tight">
            <div className="text-[18px] font-black tracking-tighter text-slate-900">
              ATELIER<span className="text-amber-600">.</span>OS
            </div>
            <div className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-slate-400">Factory Ops</div>
          </div>
        </div>

        <h1 className="mt-6 text-[13px] font-black uppercase tracking-[0.2em] text-slate-950">Tizimga kirish</h1>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Foydalanuvchi nomi</span>
          <input
            className={INPUT}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoFocus
            required
          />
        </label>
        <label className="mt-4 block">
          <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Parol</span>
          <input
            className={INPUT}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-6 flex min-h-[48px] w-full items-center justify-center rounded-[16px] bg-slate-950 px-8 py-3 text-[13px] font-bold text-white shadow-[0_20px_25px_-5px_rgba(0,0,0,0.1),0_8px_10px_-6px_rgba(0,0,0,0.1)] transition-pro hover:bg-slate-800 active:scale-[0.96] disabled:opacity-50"
        >
          {busy ? "Tekshirilmoqda…" : "Kirish"}
        </button>
      </form>
    </div>
  );
}
