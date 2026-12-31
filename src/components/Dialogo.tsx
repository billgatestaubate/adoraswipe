"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { XIcon } from "@phosphor-icons/react/dist/ssr";
import { useT } from "./Idioma";
export function Dialogo({ aberto, fechar, titulo, larga, children }: { aberto: boolean; fechar: () => void; titulo: string; larga?: boolean; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null); const { t } = useT();
  useEffect(() => { const d = r.current!; if (aberto && !d.open) d.showModal(); if (!aberto && d.open) d.close(); }, [aberto]);
  return (
    <dialog ref={r} className={larga ? "larga" : ""} aria-label={titulo} onClose={fechar} onClick={(e) => { if (e.target === r.current) fechar(); }}>
      {aberto && <div className="pilha g"><div className="lin entre"><h2>{titulo}</h2><button className="bt leve quad peq" onClick={fechar} aria-label={t("Fechar", "Close")}><XIcon size={18} /></button></div>{children}</div>}
    </dialog>
  );
}
