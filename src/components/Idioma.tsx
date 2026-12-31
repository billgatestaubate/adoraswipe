"use client";
import { createContext, useCallback, useContext, useRef, useState, useTransition, type ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import type { Res } from "@/lib/acoes";

const C = createContext<Lang>("pt");
const Av = createContext<(m: string) => void>(() => {});
export function Provedor({ lang, children }: { lang: Lang; children: ReactNode }) {
  const [l, setL] = useState<{ id: number; m: string }[]>([]); const n = useRef(0);
  const avisar = useCallback((m: string) => { const id = ++n.current; setL((x) => [...x.slice(-2), { id, m }]); setTimeout(() => setL((x) => x.filter((y) => y.id !== id)), 4800); }, []);
  return <C.Provider value={lang}><Av.Provider value={avisar}>{children}<div className="avisos" role="status" aria-live="polite">{l.map((x) => <div key={x.id}>{x.m}</div>)}</div></Av.Provider></C.Provider>;
}
export function useT() { const lang = useContext(C); return { lang, t: (pt: string, en: string) => (lang === "en" ? en : pt) }; }
export const useAviso = () => useContext(Av);
/** Roda uma ação do servidor, mostra o erro se houver e devolve o resultado quando deu certo. */
export function useAcao() {
  const [ocupado, ini] = useTransition(); const avisar = useAviso(); const { t } = useT();
  const rodar = useCallback(<X,>(p: () => Promise<Res<X>>, ok?: (r: { ok: true } & X) => void, falhou?: () => void) => {
    ini(async () => {
      try { const r = await p(); if (r.ok) ok?.(r as { ok: true } & X); else { avisar(r.erro); falhou?.(); } }
      catch { avisar(t("Sem resposta do servidor. Confira a conexão e tente de novo.", "No response from the server. Check your connection and try again.")); falhou?.(); }
    });
  }, [avisar]); // eslint-disable-line
  return { rodar, ocupado };
}
