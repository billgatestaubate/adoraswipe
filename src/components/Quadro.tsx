"use client";
import Link from "next/link";
import { useState } from "react";
import { DotsThreeIcon } from "@phosphor-icons/react/dist/ssr";
import type { Resumo } from "@/lib/ofertas";
import { moverQuadro, salvarOferta } from "@/lib/acoes";
import { num } from "@/lib/rotulos";
import { Capa, Variacao } from "./Pecas";
import { useAcao, useAviso, useT } from "./Idioma";
type Item = { o: Resumo; coluna: string; notas: number };
export function Quadro({ inicial }: { inicial: Item[] }) {
  const { t, lang } = useT(); const [itens, setItens] = useState(inicial); const [indo, setIndo] = useState<number | null>(null); const [alvo, setAlvo] = useState(""); const { rodar } = useAcao(); const avisar = useAviso();
  const cols = [["salvas", t("Salvas", "Saved")], ["estudando", t("Estudando", "Studying")], ["modelando", t("Modelando", "Modeling")], ["rodando", t("Rodando", "Running")]];
  const mover = (id: number, coluna: string, antes?: number) => {
    if (id === antes) return; const volta = itens; const x = itens.find((i) => i.o.id === id); if (!x) return;
    const resto = itens.filter((i) => i.o.id !== id); const pos = antes ? resto.findIndex((i) => i.o.id === antes) : resto.length;
    const nova = [...resto.slice(0, pos), { ...x, coluna }, ...resto.slice(pos)]; setItens(nova);
    rodar(() => moverQuadro(id, coluna, nova.filter((i) => i.coluna === coluna).map((i) => i.o.id)), undefined, () => setItens(volta));
  };
  return <div className="quadro">{cols.map(([k, l]) => { const c = itens.filter((i) => i.coluna === k); return <section key={k} className={`coluna ${alvo === k ? "alvo" : ""}`} aria-label={l} onDragOver={(e) => { e.preventDefault(); setAlvo(k); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setAlvo(""); }} onDrop={(e) => { e.preventDefault(); setAlvo(""); if (indo) mover(indo, k, Number((e.target as HTMLElement).closest<HTMLElement>("[data-id]")?.dataset.id) || undefined); setIndo(null); }}>
    <div className="lin entre" style={{ padding: "2px 4px 4px" }}><h3>{l}</h3><span className="p t3 n">{c.length}</span></div>
    {c.map(({ o, notas }) => <article key={o.id} data-id={o.id} className={`cartao ${indo === o.id ? "indo" : ""}`} draggable onDragStart={(e) => { setIndo(o.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(o.id)); }} onDragEnd={() => { setIndo(null); setAlvo(""); }}>
      <div className="lin" style={{ alignItems: "flex-start" }}><Capa id={o.capa} tam={54} /><div className="cresce"><Link href={`/ofertas/${o.slug}`} className="forte duas-l" draggable={false} style={{ lineHeight: 1.25, fontSize: 14 }}>{o.nome}</Link><div className="p n" style={{ marginTop: 5 }}><b>{num(o.ads, lang)}</b> <span className="t2">ads</span> <Variacao v={o.var7} lang={lang} /></div></div>
        <label className="pontos"><DotsThreeIcon size={20} weight="bold" /><select aria-label={t(`Mover ou tirar ${o.nome}`, `Move or remove ${o.nome}`)} value={k} onChange={(e) => { const v = e.target.value; if (v !== "tirar") return mover(o.id, v); if (notas && !confirm(t("As notas desta oferta também serão apagadas. Tirar mesmo assim?", "This offer's notes will be deleted too. Remove anyway?"))) return; rodar(() => salvarOferta(o.id, false), () => { setItens((x) => x.filter((i) => i.o.id !== o.id)); avisar(t("Tirada da Bancada", "Removed from the workbench")); }); }}>{cols.map(([a, b]) => <option key={a} value={a}>{b}</option>)}<option value="tirar">{t("Tirar da Bancada", "Remove from workbench")}</option></select></label></div></article>)}
    {!c.length && <p className="p t3" style={{ padding: 8 }}>{t("Arraste uma oferta para cá.", "Drag an offer here.")}</p>}</section>; })}</div>;
}
