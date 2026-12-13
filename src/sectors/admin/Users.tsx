/**
 * ATELIER.OS — Users: hisoblar, rollar va amallar jurnali. Faqat admin uchun.
 */

import { useEffect, useState, type FormEvent } from "react";
import { Badge, Card, INPUT } from "../../components/ui";
import { ROLE_LABEL, useFactoryStore, type Role } from "../../store/useFactoryStore";
import { fmtAge } from "../../utils/format";

const ROLES: Role[] = ["workshop", "qc", "warehouse", "admin"];

const SELECT =
  "h-9 rounded-xl border border-slate-200 bg-white px-2 text-[12px] font-semibold text-slate-800 outline-none transition-pro focus:border-slate-900 disabled:bg-slate-100 disabled:text-slate-400";

const LABEL = "mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500";
const PRIMARY_BTN =
  "flex min-h-[44px] items-center justify-center rounded-[16px] bg-slate-950 px-5 py-2 text-[12px] font-bold text-white transition-pro hover:bg-slate-800 active:scale-[0.96] disabled:opacity-50";
const LINK_BTN = "text-[11px] font-semibold text-slate-500 transition-pro hover:text-slate-900 disabled:opacity-30";

export function Users() {
  const me = useFactoryStore((s) => s.user);
  const users = useFactoryStore((s) => s.users);
  const audit = useFactoryStore((s) => s.audit);
  const busy = useFactoryStore((s) => s.busy);
  const loadUsers = useFactoryStore((s) => s.loadUsers);
  const loadAudit = useFactoryStore((s) => s.loadAudit);
  const createUser = useFactoryStore((s) => s.createUser);
  const updateUser = useFactoryStore((s) => s.updateUser);
  const resetPassword = useFactoryStore((s) => s.resetPassword);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("workshop");
  const [resetId, setResetId] = useState<number | null>(null);
  const [resetPw, setResetPw] = useState("");

  useEffect(() => {
    void (async () => {
      await loadUsers();
      await loadAudit();
    })();
  }, [loadUsers, loadAudit]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await createUser({ username: username.trim().toLowerCase(), password, role });
    if (ok) {
      setUsername("");
      setPassword("");
    }
  };

  const doReset = async (e: FormEvent) => {
    e.preventDefault();
    if (resetId === null) return;
    const ok = await resetPassword(resetId, resetPw);
    if (ok) {
      setResetId(null);
      setResetPw("");
    }
  };

  return (
    <div className="animate-fade-in space-y-5">
      <Card idx="01" title="Foydalanuvchilar" pad="p-5" right={<Badge>{users.length} ta</Badge>}>
        <div className="divide-y divide-slate-100">
          {users.map((u) => (
            <div key={u.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold text-slate-900">{u.username}</span>
                    {u.id === me?.id && <Badge>Men</Badge>}
                    {!u.active && <Badge className="bg-rose-50 text-rose-700 ring-rose-200">O'chirilgan</Badge>}
                  </div>
                  <div className="idx mt-0.5 text-[10px] text-slate-400">
                    {u.lastLoginAt ? `oxirgi kirish: ${fmtAge(u.lastLoginAt)} oldin` : "hali kirmagan"}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    className={SELECT}
                    value={u.role}
                    onChange={(e) => updateUser(u.id, { role: e.target.value as Role })}
                    disabled={u.id === me?.id || busy !== null}
                    aria-label={`${u.username} roli`}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                  {u.id !== me?.id && (
                    <>
                      <button type="button" onClick={() => setResetId(resetId === u.id ? null : u.id)} className={LINK_BTN}>
                        Parolni tiklash
                      </button>
                      <button
                        type="button"
                        onClick={() => updateUser(u.id, { active: !u.active })}
                        disabled={busy !== null}
                        className={`text-[11px] font-semibold transition-pro disabled:opacity-30 ${
                          u.active ? "text-slate-500 hover:text-rose-600" : "text-emerald-600 hover:text-emerald-700"
                        }`}
                      >
                        {u.active ? "O'chirish" : "Faollashtirish"}
                      </button>
                    </>
                  )}
                </div>
              </div>
              {resetId === u.id && (
                <form onSubmit={doReset} className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    className={`${INPUT} sm:w-72`}
                    type="password"
                    value={resetPw}
                    onChange={(e) => setResetPw(e.target.value)}
                    placeholder="Yangi parol (kamida 12 belgi)"
                    minLength={12}
                    autoComplete="new-password"
                    required
                  />
                  <button type="submit" className={PRIMARY_BTN}>
                    Saqlash
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card idx="02" title="Yangi foydalanuvchi" pad="p-5">
        <form onSubmit={create} className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
          <label className="md:col-span-5">
            <span className={LABEL}>Foydalanuvchi nomi</span>
            <input
              className={INPUT}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              pattern="[A-Za-z0-9_.\-]{3,32}"
              title="3–32 ta belgi: harf, raqam, _ . -"
              autoComplete="off"
              required
            />
          </label>
          <label className="md:col-span-4">
            <span className={LABEL}>Parol (kamida 12 belgi)</span>
            <input
              className={INPUT}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={12}
              autoComplete="new-password"
              required
            />
          </label>
          <label className="md:col-span-2">
            <span className={LABEL}>Rol</span>
            <select className={INPUT} value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
          <div className="md:col-span-1">
            <button type="submit" className={`${PRIMARY_BTN} w-full px-3`}>
              Qo'shish
            </button>
          </div>
        </form>
      </Card>

      <Card idx="03" title="Amallar jurnali" pad="p-5" right={<Badge>{audit.length} ta</Badge>}>
        {audit.length ? (
          <div className="divide-y divide-slate-100">
            {audit.slice(0, 60).map((a) => (
              <div key={a.id} className="grid grid-cols-1 gap-1 py-2.5 text-[12px] md:grid-cols-12 md:gap-3">
                <span className="idx text-slate-400 md:col-span-2">{fmtAge(a.at)} oldin</span>
                <span className="font-semibold text-slate-800 md:col-span-2">{a.username ?? "—"}</span>
                <span className="idx text-slate-700 md:col-span-3">{a.action}</span>
                <span className="truncate text-slate-500 md:col-span-5">
                  {a.details ? JSON.stringify(a.details) : a.entity ? `${a.entity} #${a.entityId ?? ""}` : ""}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-[12px] text-slate-400">Jurnal bo'sh</div>
        )}
      </Card>
    </div>
  );
}
